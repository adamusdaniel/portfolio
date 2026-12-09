import {chromium} from 'playwright';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import https from 'node:https';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createAccess} from '../server/access.mjs';
import {setup} from './test-support.mjs';
const actual=Boolean(process.env.PRIVATE_PROTOTYPE_FILE);
const packed=actual?await readFile(process.env.PRIVATE_PROTOTYPE_FILE):gzipSync('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><button id="count">0</button><script>let n=0;document.getElementById("count").onclick=()=>document.getElementById("count").textContent=String(++n);</script></body></html>');
const s=setup(),owner=s.cookie(await s.request('owner/login',{data:{password:s.password}}));
const upload=await s.request('owner/prototypes',{cookie:owner,data:{base64:packed.toString('base64')}});assert.equal(upload.status,200);const {url}=await upload.json();
const data={cards:[{slug:'prototype-fixture',title:'Private prototype fixture',desc:'Local test only',tags:[],cover:'typographic'}],cases:{'prototype-fixture':{type:'long',title:'Private prototype fixture',details:[],blocks:[{t:'prototype',v:'fixture',title:'Interactive test',description:'Search for **taryfy**. Test only'}]}},img:{},prototypes:{fixture:url}};
data.cards.push({slug:'external-fixture',title:'External fixture',desc:'Test only',tags:[],cover:'typographic'});data.cases['external-fixture']={type:'long',title:'External fixture',details:[],blocks:[{t:'prototype',v:'external-test',title:'External interactive fixture',externalUrl:'https://teleporady-rejestracja-wizyty-prototyp.lovable.app/'}]};
assert.equal((await s.request('owner/content/import',{cookie:owner,data})).status,200);
const grant=await(await s.request('owner/grants',{cookie:owner,data:{label:'Browser test',password:'PrototypeTest123',noExpiry:true}})).json();
const temp=await mkdtemp('/tmp/prototype-browser-');let server,browser;
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',temp+'/key.pem','-out',temp+'/cert.pem','-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 const handle=createAccess({store:s.store,env:s.env,now:s.now});
 server=https.createServer({key:await readFile(temp+'/key.pem'),cert:await readFile(temp+'/cert.pem')},async(req,res)=>{
  try{
   const origin='https://localhost:'+server.address().port;
   if(req.url.startsWith('/api/')){const chunks=[];for await(const chunk of req)chunks.push(chunk);const response=await handle(new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;}
   const pathname=new URL(req.url,origin).pathname,file=path.resolve('dist','.'+pathname+(pathname.endsWith('/')?'index.html':''));assert(file.startsWith(path.resolve('dist')+'/'));const raw=await readFile(file);res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(file)]||'application/octet-stream'});res.end(raw);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='https://localhost:'+server.address().port;
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 let ctx=await browser.newContext({ignoreHTTPSErrors:true});const requests=[];let page=await ctx.newPage();await page.addInitScript(()=>{Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});});page.setDefaultTimeout(15000);page.on('request',r=>requests.push(r.url()));await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 assert.equal((await ctx.request.get(base+url)).status(),401);
 assert.equal((await ctx.request.post(base+'/api/access/login',{headers:{Origin:base},data:{password:grant.password}})).status(),200);
 const raw=await(await ctx.request.get(base+url)).body();assert.equal(createHash('sha256').update(raw).digest('hex'),createHash('sha256').update(gunzipSync(packed)).digest('hex'));
 for(const width of (process.env.PROTOTYPE_VIEWPORT?[Number(process.env.PROTOTYPE_VIEWPORT)]:[375,768,1440])){
  await ctx.close();ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:Number(process.env.PROTOTYPE_HEIGHT)||950}});assert.equal((await ctx.request.post(base+'/api/access/login',{headers:{Origin:base},data:{password:grant.password}})).status(),200);page=await ctx.newPage();await page.addInitScript(()=>{Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});});page.setDefaultTimeout(15000);page.on('request',r=>requests.push(r.url()));await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  await page.goto(base+'/#private/prototype-fixture');await page.waitForLoadState('networkidle');
  await page.waitForLoadState('load');
  await page.waitForTimeout(100); // Let the route's deferred top reset finish before positioning the frame.
  await page.locator('[data-prototype] iframe').evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-120,behavior:'instant'}));
  assert.equal(await page.locator('.case-prototype p strong').textContent(),'taryfy');
  const frame=page.frameLocator('[data-prototype] iframe');await frame.locator('button').first().waitFor();
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame());
  await child.evaluate(()=>document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
  assert(await child.evaluate(()=>{try{void parent.document.body;return false;}catch{return true;}}));
  assert(await child.evaluate(async()=>{try{await fetch('https://example.invalid/prototype-canary');return false;}catch{return true;}}));
  assert(!requests.some(u=>u.includes('prototype-canary')));
  assert(!await child.evaluate(()=>document.documentElement.scrollWidth>innerWidth));assert.equal(await child.evaluate(()=>document.compatMode),'CSS1Compat');
  const frameUrl=child.url();
  for(const target of ['_self','_top','_blank']){
   const prevented=await child.evaluate(target=>{const a=document.createElement('a');a.href='#';a.target=target;a.textContent='Navigation test';document.body.append(a);const allowed=a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));a.remove();return !allowed;},target);
   assert(prevented,'Prototype links cannot navigate '+target);
  }
  assert.equal(child.url(),frameUrl);assert.equal(ctx.pages().length,1);assert(page.url().endsWith('#private/prototype-fixture'));
  if(actual){
   assert(await frame.locator('.iphone-device').isVisible());assert.deepEqual(await frame.locator('.iphone-screen').evaluate(el=>[el.clientWidth,el.clientHeight]),[357,812]);
   await frame.getByRole('button',{name:'Dowiedz się więcej›',exact:true}).click();
   await frame.getByRole('status').waitFor();assert.equal(child.url(),frameUrl);await frame.getByRole('button',{name:'Dowiedz się więcej›',exact:true}).click();
   await child.evaluate(()=>{window.__events=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__events.push({type,button:e.target.closest('button')?.textContent.trim(),x:e.clientX,y:e.clientY}),true);});
   for(const label of ['Jestem klientem','Dom','Prąd']){
    await frame.getByRole('button',{name:label,exact:true}).click();
    try{await child.waitForFunction(label=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()===label&&getComputedStyle(b).backgroundColor==='rgb(226, 0, 122)'),label,{timeout:2000});}catch{throw Error('Selection '+width+' '+label+' '+JSON.stringify(await child.evaluate(()=>window.__events)));}
   }
   await frame.getByRole('button',{name:'Dalej',exact:true}).click();
   for(const [query,result,alt] of [['taryfy','Zmiana taryfy – formularz','Formularz dedykowany'],['taryfy','Zmiana taryfy i grupy taryfowej prądu online','Strona informacyjna'],['xyznotfound','Napisz do nas','Formularz ogólny']]){
    await frame.getByPlaceholder('Opisz swoją sprawę').fill(query);await frame.getByRole('button',{name:new RegExp(result)}).click();await frame.getByAltText(alt,{exact:true}).evaluate(img=>img.decode());await frame.getByRole('button',{name:'Wstecz',exact:true}).click();assert.equal(await frame.getByPlaceholder('Opisz swoją sprawę').inputValue(),query);await frame.getByRole('button',{name:new RegExp(result)}).waitFor();
   }
  }else{await frame.locator('#count').click();assert.equal(await frame.locator('#count').textContent(),'1');}
  if(width===375){
   await page.locator('[data-prototype-fullscreen]').click();await page.waitForFunction(()=>document.querySelector('.prototype-player.is-expanded')?.open);assert(await child.evaluate(()=>document.compatMode==='CSS1Compat'));assert.equal(child.url(),frameUrl);if(!actual)assert.equal(await frame.locator('#count').textContent(),'1');if(actual){assert(await frame.locator('.iphone-device').isVisible());assert(await child.evaluate(()=>Array.from(document.querySelectorAll('a')).length===0));}await frame.locator('body').click({position:{x:3,y:3}});await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('.prototype-player.is-expanded'));if(!actual)assert.equal(await frame.locator('#count').textContent(),'1');
  }
  await page.locator('[data-prototype-restart]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.locator('[data-prototype-restart]').click();
  if(actual)await frame.getByRole('button',{name:'Jestem klientem',exact:true}).waitFor();else await frame.locator('#count').filter({hasText:'0'}).waitFor();
  assert(await page.locator('[data-prototype] iframe').isVisible());
  if(actual)await page.locator('[data-prototype] iframe').screenshot({path:'/tmp/prototype-phone-'+width+'.png'});
  assert.equal(await page.locator('[data-prototype-launch]').count(),0);
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));console.log('PASS '+width+'px: phone frame, emphasized query, retained search, blocked navigation, fullscreen, restart, isolation and no overflow.');
 }
 for(const width of [375,768,1440]){
  await page.setViewportSize({width,height:950});
  let remoteLoads=0;
  await page.route('https://teleporady-rejestracja-wizyty-prototyp.lovable.app/**',route=>{
   remoteLoads++;assert.equal(route.request().headers().cookie,undefined);
   return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><button id="demo">0</button><script>let n=0;document.querySelector("button").onclick=()=>document.querySelector("button").textContent=++n;</script></body></html>'});
  });
  await page.goto(base+'/?external-test='+width+'#private/external-fixture');
  const remote=page.frameLocator('[data-prototype] iframe');await remote.locator('#demo').waitFor();
  assert.equal(remoteLoads,1);assert.deepEqual(await page.locator('[data-prototype] iframe').evaluate(el=>[el.clientWidth,el.clientHeight]),[357,812]);
  assert.equal(await page.locator('[data-prototype] iframe').getAttribute('sandbox'),'allow-scripts allow-same-origin');
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame());assert(await child.evaluate(()=>{try{void parent.document.body;return false;}catch{return true;}}));
  await page.waitForLoadState('load');
  await page.waitForTimeout(100); // Let the route's deferred top reset finish before positioning the frame.
  await page.locator('[data-prototype] iframe').evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-120,behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await remote.locator('#demo').click();await remote.locator('#demo').filter({hasText:/^1$/}).waitFor();
  await page.locator('[data-prototype-restart]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.locator('[data-prototype-restart]').click();await remote.locator('#demo').filter({hasText:'0'}).waitFor();assert.equal(remoteLoads,2);
  if(width===375){await remote.locator('#demo').click();await remote.locator('#demo').filter({hasText:/^1$/}).waitFor();await page.locator('[data-prototype-fullscreen]').click();await page.waitForFunction(()=>document.querySelector('.prototype-player.is-expanded')?.open);assert.equal(await remote.locator('#demo').textContent(),'1');await page.locator('[data-prototype-exit]').click();assert.equal(await remote.locator('#demo').textContent(),'1');assert.equal(remoteLoads,2);}
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
  await page.unroute('https://teleporady-rejestracja-wizyty-prototyp.lovable.app/**');
  console.log('PASS external '+width+'px: mocked Lovable origin, automatic embed, phone size, restart, fullscreen, cross-origin isolation and no portfolio cookie forwarding.');
 }
 await page.locator('[data-prototype-fullscreen]').click();await page.locator('.prototype-player.is-expanded').waitFor();
 await s.request(`owner/grants/${grant.grant.id}/revoke`,{cookie:owner,data:{version:grant.grant.version}});await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.locator('#moreLocked').waitFor();assert.equal(await page.locator('[data-prototype] iframe').count(),0);assert.equal((await ctx.request.get(base+url)).status(),401);assert(!await page.evaluate(()=>document.documentElement.classList.contains('prototype-expanded')));
 console.log('PASS revocation removes a running prototype and denies its direct URL.');
 const admin=await browser.newContext({ignoreHTTPSErrors:true});assert.equal((await admin.request.post(base+'/api/owner/login',{headers:{Origin:base},data:{password:s.password}})).status(),200);
 const adminPage=await admin.newPage();await adminPage.goto(base+'/owner/');await adminPage.locator('#panel').waitFor();
 await writeFile(temp+'/packed.gz',packed);const downloading=adminPage.waitForEvent('download',{timeout:15000});await adminPage.locator('#exportRepository').click();const download=await downloading;const backup=temp+'/backup.zip';await download.saveAs(backup);
 execFileSync('python3',['-c',"import zipfile,sys,json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; remote=json.loads(z.read('projects/external-fixture/project.json')); assert remote['case']['blocks'][0]['externalUrl']=='https://teleporady-rejestracja-wizyty-prototyp.lovable.app/'; assert not remote.get('prototypes'); p=json.loads(z.read('projects/prototype-fixture/project.json')); assert z.read('projects/prototype-fixture/'+p['prototypes']['fixture'])==open(sys.argv[2],'rb').read()",backup,temp+'/packed.gz']);
 await admin.close();console.log('PASS owner ZIP preserves the executable prototype bytes.');

}catch(error){if(browser){for(const c of browser.contexts())for(const p of c.pages()){await p.screenshot({path:'/tmp/prototype-failure.png'}).catch(()=>{});console.log(await p.frameLocator('[data-prototype] iframe').locator('body').innerText().catch(()=>''));}}throw error;}finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(temp,{recursive:true,force:true});}
