// Local-only responsive audit. Optional private source is read from a separate checkout,
// loaded into a transient store and never written to this repository or the public build.
import {chromium,webkit} from 'playwright';
import {readFile,readdir,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import https from 'node:https';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setup} from './test-support.mjs';
import {createAccess} from '../server/access.mjs';
const s=setup(),owner=s.cookie(await s.request('owner/login',{data:{password:s.password}}));
const data={cards:[],cases:{},img:{},media:{},prototypes:{}};
if(process.env.PORTFOLIO_PRIVATE_ROOT){
 const root=path.resolve(process.env.PORTFOLIO_PRIVATE_ROOT),inline={};
 const order=await readFile(path.join(root,'order.json'),'utf8').catch(error=>{
  if(error.code!=='ENOENT')throw error;
 });
 if(order)data.order=JSON.parse(order);
 for(const name of await readdir(path.join(root,'projects'))){
  const dir=path.join(root,'projects',name),project=JSON.parse(await readFile(path.join(dir,'project.json'),'utf8'));
  data.cards.push(project.card);data.cases[name]=project.case;Object.assign(data.media,project.media||{});Object.assign(inline,project.inlineImages||{});
  for(const [key,file] of Object.entries(project.img||{})){
   const raw=await readFile(path.resolve(dir,file));
   const response=await s.request('owner/images',{cookie:owner,data:{base64:raw.toString('base64')}});assert.equal(response.status,200);data.img[key]=(await response.json()).url;
  }
  for(const [key,file] of Object.entries(project.prototypes||{})){
   const raw=await readFile(path.resolve(dir,file));
   const response=await s.request('owner/prototypes',{cookie:owner,data:{base64:raw.toString('base64')}});assert.equal(response.status,200);data.prototypes[key]=(await response.json()).url;
  }
 }
 for(const [slug,value] of Object.entries(data.cases)){let json=JSON.stringify(value);for(const [old,key]of Object.entries(inline))json=json.split(old).join(data.img[key]);data.cases[slug]=JSON.parse(json);}
 assert.equal((await s.request('owner/content/import',{cookie:owner,data})).status,200);
}
if(!data.cards.length){
 data.cards.push({slug:'mobile-fixture',title:'Mobile test fixture',desc:'Local test only',tags:[],cover:'typographic'});
 data.cases['mobile-fixture']={type:'long',title:'Mobile test fixture',details:[],blocks:[{t:'p',v:'Local responsive test only.'}]};
 assert.equal((await s.request('owner/content/import',{cookie:owner,data})).status,200);
}
const grant=await(await s.request('owner/grants',{cookie:owner,data:{label:'Responsive test '+ 'longlabel'.repeat(10),password:'MobileFixture123',noExpiry:true}})).json();
const screenshotDir=process.env.PORTFOLIO_REVIEW_SCREENSHOTS;
if(screenshotDir)await mkdir(screenshotDir,{recursive:true});
const temp=await mkdtemp('/tmp/portfolio-mobile-');let server,browser;
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',temp+'/key.pem','-out',temp+'/cert.pem','-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 const handle=createAccess({store:s.store,env:s.env,now:s.now});
 server=https.createServer({key:await readFile(temp+'/key.pem'),cert:await readFile(temp+'/cert.pem')},async(req,res)=>{
  try{
   const origin='https://localhost:'+server.address().port;
   if(req.url.startsWith('/api/')){const chunks=[];for await(const chunk of req)chunks.push(chunk);const response=await handle(new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;}
   const pathname=decodeURIComponent(new URL(req.url,origin).pathname),file=path.resolve('dist','.'+pathname+(pathname.endsWith('/')?'index.html':''));assert(file.startsWith(path.resolve('dist')+'/'));
   const raw=await readFile(file);res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp'}[path.extname(file)]||'application/octet-stream'});res.end(raw);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='https://localhost:'+server.address().port;
 const engine=process.env.PORTFOLIO_BROWSER==='webkit'?webkit:chromium;
 browser=await engine.launch(engine===chromium?{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}:{});
 const sizes=process.env.MOBILE_QUICK?[[320,568],[390,844],[844,390],[1440,950]]:[[320,568],[357,812],[375,812],[390,844],[414,896],[430,932],[568,320],[768,1024],[844,390],[1024,768],[1440,950]];
 for(const [width,height]of sizes){
  const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});
  const page=await ctx.newPage();page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  await page.route('https://teleporady-rejestracja-wizyty-prototyp.lovable.app/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Remote fixture, not live Lovable</title><button>Booking fixture</button>'}));
  async function geometry(label){
   const info=await page.evaluate(()=>{
    window.scrollTo({left:100,top:scrollY,behavior:'instant'});
    const clipped=e=>{for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){if(n.classList.contains('wrap'))continue;if(['hidden','clip','auto','scroll'].includes(getComputedStyle(n).overflowX))return true;}return false;};
    const offenders=[...document.querySelectorAll('.view.is-on *, .nav *, main.owner *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&(r.right>innerWidth+1||r.left< -1)&&!clipped(e)&&!e.closest('.outline');}).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,60),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)}));
    return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,x:scrollX,offenders:offenders.slice(0,12)};
   });
   assert.equal(info.x,0,label+' permits horizontal page scrolling '+JSON.stringify(info));
   assert(info.scrollWidth<=info.width+1,label+' document overflow '+JSON.stringify(info));
   assert.deepEqual(info.offenders,[],label+' clipped content: '+JSON.stringify(info));
  }
  await page.addInitScript(()=>{Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});});
  await page.goto(base+'/#home');await page.locator('#featured .card').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);await geometry('home '+width);
  assert.deepEqual(await page.locator('#featured .card').evaluateAll(cards=>cards.map(card=>card.hash)),
   ['#project/loyalty','#project/niewidomi','#project/buchfix']);
  const accessActions=page.locator('#portfolioAccessActions');
  assert(await accessActions.isVisible());
  assert.deepEqual(await accessActions.getByRole('link').allTextContents(),['See all projects','Request access']);
  assert.equal(await page.locator('#filtersMore button').count(),0);
  const review=screenshotDir && (width===375 || width===1440);
  if(review){
   await page.screenshot({path:path.join(screenshotDir,'home-'+width+'.png'),animations:'disabled'});
  }
  for(const id of ['projects','about','skills','contact']){
   await page.locator('#'+id).evaluate(el=>el.scrollIntoView({behavior:'instant'}));await geometry(id+' '+width);
  }
  for(const input of await page.locator('.field input,.field textarea').all())assert(parseFloat(await input.evaluate(e=>getComputedStyle(e).fontSize))>=16,'iOS auto-zoom risk in contact field');
  await accessActions.getByRole('link',{name:'Request access'}).click();
  assert.equal(new URL(page.url()).hash,'#contact');
  await accessActions.getByRole('link',{name:'See all projects'}).click();
  assert.equal(new URL(page.url()).hash,'#all-projects');
  await page.locator('#moreLocked').waitFor();
  await geometry('locked '+width);
  assert.equal(await page.locator('#moreLocked .teaser-category').count(),4);
  assert.equal(await page.locator('#moreLocked .teaser-grid :is(a,button)').count(),0);
  const layout=await page.locator('#moreLocked').evaluate(el=>{
   const form=el.querySelector('#lockForm').getBoundingClientRect();
   const intro=el.querySelector('.protected-intro').getBoundingClientRect();
   const grid=el.querySelector('.teaser-grid').getBoundingClientRect();
   const input=el.querySelector('#lockPass').getBoundingClientRect();
   const unlock=el.querySelector('#lockBtn');
   const button=unlock.getBoundingClientRect();
   const cards=[...el.querySelectorAll('.teaser-category')];
   return {introFirst:intro.bottom<form.top,introLeft:intro.right<form.left,alignedTop:form.top===intro.top,
    gridBelow:grid.top>=Math.max(form.bottom,intro.bottom),equalWidths:Math.abs(form.width-intro.width)<1,
    fullControls:Math.abs(form.width-input.width)<1&&Math.abs(form.width-unlock.offsetWidth)<1,
    rowCount:new Set(cards.map(card=>card.getBoundingClientRect().top)).size,
    immediate:button.bottom<=innerHeight};
  });
  assert(layout.equalWidths&&layout.gridBelow&&layout.fullControls);
  assert.equal(layout.rowCount,width>=1200?1:width<360?4:2);
  if(width>=768)assert(layout.introLeft&&layout.alignedTop);
  else {
   assert(layout.introFirst);
   if(height>=568)assert(layout.immediate,'Unlock button should be reachable in the first mobile viewport');
  }
  if(width>640)await page.waitForFunction(()=>document.activeElement?.id==='lockPass');
  else await page.locator('#lockPass').focus();
  await page.keyboard.press('Tab');
  assert(await page.locator('#lockBtn').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Tab');
  assert(await page.locator('.protected-access a').evaluate(el=>el===document.activeElement));
  if(review){
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.screenshot({path:path.join(screenshotDir,'locked-'+width+'.png'),fullPage:true,animations:'disabled'});
  }
  assert(parseFloat(await page.locator('#lockPass').evaluate(e=>getComputedStyle(e).fontSize))>=16);
  assert.equal((await ctx.request.post(base+'/api/access/login',{headers:{Origin:base},data:{password:grant.password}})).status(),200);
  await page.reload();await page.locator('#moreOpen').waitFor();await geometry('full list '+width);
  const cards=page.locator('#more-grid .card');
  const catalogue=await cards.evaluateAll(links=>links.map(a=>[a.hash,a.dataset.category]));
  assert.equal(catalogue.length,3+data.cards.length);
  assert.equal(new Set(catalogue.map(([hash])=>hash)).size,catalogue.length);
  if(data.order){
   const rank=slug=>{
    const first=data.order.first.indexOf(slug),last=data.order.last.indexOf(slug);
    return first>=0?first:last>=0?data.order.first.length+last+1:data.order.first.length;
   };
   const ordered=catalogue.map(([hash])=>rank(hash.split('/')[1]));
   assert.deepEqual(ordered,[...ordered].sort((a,b)=>a-b));
  }
  for(const filter of await page.locator('#filtersMore button').all()){
   const key=await filter.getAttribute('data-f');
   const expected=catalogue.filter(([,category])=>key==='all'||category===key).map(([hash])=>hash);
   assert(expected.length>0);
   assert((await filter.textContent()).includes('('+expected.length+')'));
   await filter.focus();
   await page.keyboard.press('Enter');
   assert.equal(await filter.getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#catalogueStatus').textContent(),'');
   assert.deepEqual(await cards.filter({visible:true}).evaluateAll(links=>links.map(a=>a.hash)),expected);
  }
  await page.locator('#filtersMore [data-f=all]').click();
  if(review)await page.screenshot({path:path.join(screenshotDir,'unlocked-'+width+'.png')});
  await page.goto(base+'/#projects');
  await page.locator('#portfolioUnlocked').waitFor();
  assert(!(await page.locator('#portfolioAccessActions').isVisible()));
  const slugs=['#project/buchfix','#project/loyalty','#project/niewidomi',...data.cards.map(c=>'#private/'+c.slug)];
  for(const hash of slugs){
   await page.goto(base+'/'+hash);await page.locator('#caseRoot h1').waitFor();
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await geometry(hash+' '+width);
   const broken=await page.locator('#caseRoot .case-hero img,#caseRoot figure img,#caseRoot .x-personas img').evaluateAll(async images=>{
    await Promise.all(images.map(img=>{img.loading='eager';return img.decode().catch(()=>{});}));
    return images.filter(img=>!img.naturalWidth||!img.alt).map(img=>img.getAttribute('src'));
   });
   assert.deepEqual(broken,[],hash+' contains broken images or missing alt text');
   if(review && (hash==='#project/loyalty'||await page.locator('.showcase-case').count() && hash===slugs.find(h=>data.cases[h.split('/')[1]]?.type==='showcase'))){
    await page.screenshot({path:path.join(screenshotDir,(hash.startsWith('#project/')?'long-':'showcase-')+width+'.png')});
   }
   await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await geometry(hash+' bottom '+width);
   const figure=page.locator('#caseRoot figure[data-image-key]').first();
   if(await figure.count()){
    await figure.focus();await page.keyboard.press('Enter');await page.locator('#lb.is-on').waitFor();assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));await page.keyboard.press('Escape');assert(await figure.evaluate(e=>e===document.activeElement));
   }
   const tour=page.locator('[data-consultation-tour]');
   if(await tour.count()){
    const artwork=tour.locator('img[data-image-key]');
    const slides=page.locator('#caseRoot figure[data-image-key] img');
    const count=await slides.count();
    await artwork.focus();
    await page.keyboard.press('Enter');
    await page.locator('#lb.is-on').waitFor();
    const preview=page.locator('#lbImg');
    const checkSlide=async source=>{
     await preview.evaluate(img=>img.decode());
     assert.equal(await preview.getAttribute('src'),await source.getAttribute('src'));
     assert.equal(await preview.getAttribute('alt'),await source.getAttribute('alt'));
    };
    await checkSlide(artwork);
    for(let i=0;i<count;i++){
     await page.keyboard.press('ArrowRight');
     await checkSlide(slides.nth(i));
    }
    await page.locator('#lbN').click();
    await checkSlide(artwork);
    await page.keyboard.press('ArrowLeft');
    await checkSlide(slides.last());
    await page.keyboard.press('Escape');
    assert(await artwork.evaluate(el=>document.activeElement===el));
    const markers=tour.locator('.ct__marker');
    const panel=tour.locator('.ct__panel');
    assert.equal(await markers.count(),6);
    const checkPanel=async()=>{
     const [image,box,...points]=await tour.evaluate(root=>
      ['.ct__image','.ct__panel','.ct__marker'].flatMap(selector=>
       [...root.querySelectorAll(selector)].map(el=>el.getBoundingClientRect().toJSON())));
     if(image.width<680)assert(box.y>=image.y+image.height-1);
     else {
      assert(box.x>=image.x && box.y>=image.y && box.x+box.width<=image.x+image.width+1 && box.y+box.height<=image.y+image.height+1);
      for(const m of points){
       assert(m.x+m.width<=box.x || m.x>=box.x+box.width || m.y+m.height<=box.y || m.y>=box.y+box.height);
      }
     }
    };
    await checkPanel();
    for(const marker of await markers.all()){
     await marker.click();
     await checkPanel();
    }
    await page.keyboard.press('Escape');
    assert.equal(await panel.locator('[data-ct-description]').textContent(),'Select a numbered point to explore the workspace.');
    const control=markers.first();
    await control.focus();
    await page.keyboard.press('Enter');
    assert(await panel.isVisible());
    assert.match(await tour.locator('[data-ct-count]').textContent(),/Section 01 \/ 06/);
    await geometry('interactive figure '+width);
    assert(await page.locator('#lb').isHidden());
    await page.keyboard.press('Escape');
    assert.equal(await panel.locator('[data-ct-description]').textContent(),'Select a numbered point to explore the workspace.');
    assert(await control.evaluate(e=>e===document.activeElement));
   }
   const expander=page.locator('[data-prototype-fullscreen]').first();
   if(await expander.count()){
    await page.locator('[data-prototype] iframe').first().waitFor({state:'visible'});
    const before=await page.locator('[data-prototype] iframe').first().evaluate(e=>e.contentWindow!==null);assert(before);
    await expander.click();await page.locator('.prototype-player.is-expanded').waitFor();
    if(hash==='#private/tauron-search'){const child=page.frames().find(f=>f.parentFrame()===page.mainFrame());await child.waitForFunction(()=>{const stage=document.querySelector('.prototype-stage'),device=document.querySelector('.iphone-device');return stage&&device&&Math.abs(device.getBoundingClientRect().width-371*Math.min(1,(stage.clientWidth-24)/371,(stage.clientHeight-24)/882))<1;});}
    if(process.env.PORTFOLIO_TEST_SCREENSHOTS&&hash==='#private/tauron-search')await page.screenshot({path:'/tmp/portfolio-fullscreen-'+width+'x'+height+'.png'});
    const box=await page.locator('.prototype-player.is-expanded').boundingBox();assert(Math.abs(box.width-width)<2&&Math.abs(box.height-height)<2,'expanded player must fit viewport');
    await page.setViewportSize({width:height,height:width});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const rotated=await page.locator('.prototype-player.is-expanded').boundingBox();assert(Math.abs(rotated.width-height)<2&&Math.abs(rotated.height-width)<2,'expanded player must follow rotation');
    await page.locator('[data-prototype-exit]').first().click();assert(!await page.locator('.prototype-player').evaluate(e=>e.classList.contains('is-expanded')));assert(!await page.evaluate(()=>document.documentElement.classList.contains('prototype-expanded')));
    await page.setViewportSize({width,height});await geometry(hash+' after fullscreen '+width);
   }
  }
  await page.goto(base+'/owner/');await page.locator('#login').waitFor();await geometry('owner login '+width);
  assert.equal((await ctx.request.post(base+'/api/owner/login',{headers:{Origin:base},data:{password:s.password}})).status(),200);
  await page.reload();await page.locator('#panel').waitFor();await geometry('owner panel '+width);
  if(width<=1100)for(const input of await page.locator('.owner input:not([type=checkbox]):not([type=file]),.owner textarea,.owner select').all())assert(parseFloat(await input.evaluate(e=>getComputedStyle(e).fontSize))>=16,'Owner control can trigger iOS auto-zoom');
  await page.locator('.grant-table-wrap').evaluate(el=>{el.scrollLeft=250;});await geometry('owner local table scroll '+width);
  assert.deepEqual(errors,[]);console.log('PASS '+width+'x'+height+': home sections, public/private cases, lock, owner, local scrollers, image preview, input sizing, prototype expansion/rotation and zero page pan.');await ctx.close();
 }
}finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(temp,{recursive:true,force:true});}
