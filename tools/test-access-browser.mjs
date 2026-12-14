// Local HTTPS integration, with a transient test owner and test-only content.
import {chromium} from 'playwright';
import https from 'node:https';
import {readFile,mkdtemp,writeFile,rm,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createAccess} from '../server/access.mjs';
import {createArchive,ARCHIVE_COMMIT} from '../server/archive.mjs';
import {setup,png,fixture} from './test-support.mjs';
const temp=await mkdtemp(path.join(os.tmpdir(),'portfolio-browser-'));
let server,browser;
try {
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(temp,'key.pem'),'-out',path.join(temp,'cert.pem'),'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 const s=setup(),archive=createArchive({store:s.store,fetchSource:async url=>new Response(execFileSync('git',['show',ARCHIVE_COMMIT+':'+new URL(url).pathname.split('/').slice(4).join('/')],{maxBuffer:10000000}))}),handle=createAccess({store:s.store,env:s.env,archive,now:s.now});
 server=https.createServer({key:await readFile(path.join(temp,'key.pem')),cert:await readFile(path.join(temp,'cert.pem'))},async(req,res)=>{
  try {
   const origin=`https://localhost:${server.address().port}`;
   if(req.url.startsWith('/api/')) {
    const chunks=[];for await(const chunk of req) chunks.push(chunk);
    const response=await handle(new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
   }
   const relative=new URL(req.url,origin).pathname;
   const file=path.resolve('dist','.'+relative+(relative.endsWith('/')?'index.html':''));
   if(!file.startsWith(path.resolve('dist')+path.sep)) throw Error('bad path');
   const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png'};
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(await readFile(file));
  } catch {res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`https://localhost:${server.address().port}`;
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:950}});
 const owner=await context.newPage();const errors=[];owner.on('pageerror',e=>errors.push(e.message));
 await owner.route('https://fonts.googleapis.com/**',r=>r.abort());
 await owner.goto(base+'/owner/');
 assert(!await owner.locator('#resetDialog').isVisible(),'Reset dialog must be hidden before login');
 await owner.locator('#ownerPassword').fill('wrong');await owner.locator('#ownerLogin button').click();await owner.getByText('Nieprawidłowe hasło.',{exact:true}).waitFor();
 await owner.locator('#ownerPassword').fill(s.password);await owner.locator('#ownerLogin button').click();await owner.locator('#panel').waitFor();assert(!await owner.locator('#resetDialog').isVisible(),'Reset dialog must stay hidden until requested');
 assert.equal(await owner.locator('#days').inputValue(),'7');await owner.locator('#noExpiry').check();assert(await owner.locator('#days').isDisabled());
 await owner.locator('#label').fill('Browser test company');await owner.locator('#recipientPassword').fill('My browser test phrase!');await owner.locator('#create button').click();await owner.locator('#secretBox').waitFor();
 const password=await owner.locator('#newPassword').inputValue();assert.equal(password,'My browser test phrase!');
 for(const width of [375,768,1440]) {
  await owner.setViewportSize({width,height:950});
  assert(!await owner.evaluate(()=>document.documentElement.scrollWidth>innerWidth), 'Owner overflow at '+width+' '+JSON.stringify(await owner.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,id:e.id,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right})).slice(0,25))));
 }
 if(process.env.PORTFOLIO_TEST_SCREENSHOTS){await mkdir('work',{recursive:true});await owner.locator('.grant-table').scrollIntoViewIfNeeded();await owner.screenshot({path:'work/owner-table.png'});}
 assert.equal(await owner.locator('.grant-table tbody tr').count(),1);assert.equal(await owner.locator('.grant-table thead th').count(),6);
 assert(await owner.getByText('Nie było użyte',{exact:true}).isVisible());assert(await owner.getByText('Bez daty wygaśnięcia',{exact:true}).isVisible());
 const bundle=path.join(temp,'fixture.json');await writeFile(bundle,JSON.stringify(fixture('data:image/png;base64,'+png.toString('base64'))));
 await owner.locator('summary').click();await owner.locator('#bundle').setInputFiles(bundle);await owner.locator('#upload button').click();await owner.getByText(/^Projekty wgrane\./).waitFor();
 const recipientContext=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:375,height:900}});const recipient=await recipientContext.newPage();recipient.on('pageerror',e=>errors.push(e.message));
 await recipient.route('https://fonts.googleapis.com/**',r=>r.abort());
 await recipient.goto(base+'/#more-projects');await recipient.locator('#lockPass').fill('wrong');await recipient.locator('#lockBtn').click();await recipient.locator('#lockErr').filter({hasText:"That password doesn't seem to be correct."}).waitFor();
 await recipient.locator('#lockPass').fill(password);await recipient.locator('#lockBtn').click();await recipient.locator('#more-grid .card').first().waitFor();
 assert.equal(await recipient.locator('#more-grid .card').count(),12);
 assert(await recipient.locator('#more-grid .card[href="#private/tauron-search"]').isVisible());
 const src=await recipient.locator('#more-grid .card[href="#private/test-only"] img').getAttribute('src');assert(src.startsWith('/api/private/images/'));
 await recipient.locator('#more-grid .card[href="#private/test-only"] img').scrollIntoViewIfNeeded();
 await recipient.locator('#more-grid .card[href="#private/test-only"] img').evaluate(i=>i.decode());
 await recipient.reload();await recipient.locator('#more-grid .card').first().waitFor();
 await recipient.locator('#more-grid .card[href="#private/test-only"]').click();await recipient.locator('#caseRoot h1').waitFor();assert.equal(await recipient.locator('#caseRoot h1').textContent(),'Test fixture');
 // Exercise every moved case with its original narrative and protected images.
 const privateSlugs=['tauron-search','swissprive','bezkartek','gratefulme','krainazdrowia','newsletters','ticketly','traininfo'];
 for(const width of [375,768,1440]) {
  await recipient.setViewportSize({width,height:950});
  for(const slug of privateSlugs) {
   await recipient.goto(base+'/#private/'+slug);
   await recipient.locator('#caseRoot h1').waitFor();
   assert(!await recipient.evaluate(()=>document.documentElement.scrollWidth>innerWidth),slug+' overflow '+width);
   if(['gratefulme','bezkartek','swissprive','krainazdrowia'].includes(slug)) {
    const gallery=recipient.locator('.showcase-gallery');
    const main=gallery.locator('.showcase-main img');
    await gallery.waitFor();
    assert.equal(await main.count(),1);
    const cover=recipient.locator('.showcase-header .case-hero img');
    assert.equal(await cover.count(),1);
    const coverSrc=await cover.getAttribute('src');
    assert(!await gallery.locator('.showcase-thumbs img').evaluateAll((imgs,src)=>imgs.some(img=>img.getAttribute('src')===src),coverSrc));
    assert.equal(await gallery.getByRole('button',{name:/View all images|Expand image/}).count(),0);
    for(const arrow of await gallery.locator('.showcase-arrow').all()){
     assert(await arrow.evaluate(el=>{
      const a=el.getBoundingClientRect(),b=el.querySelector('svg').getBoundingClientRect();
      return Math.abs(a.x+a.width/2-b.x-b.width/2)<1 && Math.abs(a.y+a.height/2-b.y-b.height/2)<1;
     }));
    }
    const total=await gallery.locator('[data-gallery-select]').count();
    assert(total>1);
    const counter=gallery.locator('.showcase-counter');
    assert.match(await counter.textContent(),/^01 \/ /);
    await gallery.getByRole('button',{name:'Next image',exact:true}).click();
    assert.match(await counter.textContent(),/^02 \/ /);
    const selected=await main.getAttribute('src');
    assert(selected.startsWith('/api/private/images/'));
    await main.evaluate(img=>img.decode());
    const mainButton=gallery.getByRole('button',{name:'Enlarge current image'});
    await mainButton.focus();
    await recipient.keyboard.press('Enter');
    await recipient.locator('#lb.is-on').waitFor();
    assert.equal(await recipient.locator('#lbC').textContent(),'2 / '+total);
    await recipient.keyboard.press('Escape');
    assert.equal(await main.getAttribute('src'),selected);
    assert(await mainButton.evaluate(el=>el===document.activeElement));
    await recipient.locator('.case-more').scrollIntoViewIfNeeded();
    assert.equal(await main.getAttribute('src'),selected);
    assert.equal(await gallery.evaluate(el=>getComputedStyle(el).position),width>=960?'sticky':'static');
   }
   for(const image of await recipient.locator('#caseRoot .case-hero img,#caseRoot figure img').all()) {
    await image.scrollIntoViewIfNeeded();await image.evaluate(i=>i.decode());
    assert((await image.getAttribute('src')).startsWith('/api/private/images/'));
    const size=await image.evaluate(i=>({w:i.getBoundingClientRect().width,h:i.getBoundingClientRect().height,nw:i.naturalWidth,nh:i.naturalHeight}));
    const column=await image.evaluate(img=>{
      if(!img.closest('.long-body > figure'))return null;
      const body=img.closest('.long-body').getBoundingClientRect();
      const rect=img.getBoundingClientRect();
      return {width:body.width,dx:rect.x-body.x,dw:rect.width-body.width};
    });
    if(column)assert(column.width<=721 && Math.abs(column.dx)<=1 && Math.abs(column.dw)<=1,slug+' image outside reading column at '+width);
    else assert(size.w<=size.nw+1,slug+' image enlarged at '+width);
    assert(Math.abs(size.w/size.h-size.nw/size.nh)<0.015,slug+' distorted image at '+width);
   }
   if(process.env.PORTFOLIO_TEST_SCREENSHOTS && width===1440 && slug==='gratefulme'){await recipient.evaluate(()=>window.scrollTo(0,0));await recipient.screenshot({path:'work/gratefulme-wide.png'});}
  }
  console.log('PASS private archive: 8 cases and protected images at '+width+'px');
 }
 await recipient.goto(base+'/#private/test-only');await recipient.locator('#caseRoot h1').waitFor();
 await owner.locator('#refresh').click();await owner.locator('.grant-table tbody tr td').nth(3).filter({hasText:/\d{2}:\d{2}/}).waitFor();
 owner.on('dialog',d=>d.accept());await owner.getByRole('button',{name:/^Resetuj hasło:/}).click();await owner.locator('#resetPassword').fill(password);await owner.getByRole('button',{name:'Zapisz nowe hasło',exact:true}).click();await owner.locator('#resetError').filter({hasText:'To hasło było już'}).waitFor();await owner.locator('#resetPassword').fill('My reset test phrase!');await owner.getByRole('button',{name:'Zapisz nowe hasło',exact:true}).click();await owner.getByText('Hasło zostało zresetowane.',{exact:true}).waitFor();
 assert(!await owner.locator('#resetDialog').isVisible(),'Reset dialog must close after saving');
 const resetPassword=await owner.locator('#newPassword').inputValue();assert.notEqual(resetPassword,password);
 assert.equal((await recipient.request.get(base+src)).status(),401);
 await recipient.reload();await recipient.locator('#lockPass').waitFor();
 await recipient.locator('#lockPass').fill(password);await recipient.locator('#lockBtn').click();await recipient.locator('#lockErr').filter({hasText:"That password doesn't seem to be correct."}).waitFor();
 await recipient.locator('#lockPass').fill(resetPassword);await recipient.locator('#lockBtn').click();await recipient.locator('#caseRoot h1').waitFor();
 await recipient.goto(base+'/#all-projects');
 await recipient.locator('#moreOpen').waitFor();
 await Promise.all([recipient.waitForResponse('**/api/access/logout'),recipient.locator('#lockAgain').click()]);
 await recipient.locator('#moreLocked .teaser-category').first().waitFor();
 assert(await recipient.locator('#moreOpen').isHidden());
 await recipient.locator('#lockPass').fill(resetPassword);
 await recipient.locator('#lockBtn').click();
 await recipient.locator('#moreOpen').waitFor();
 s.advance(86400001);
 await recipient.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await recipient.locator('#moreLocked .teaser-category').first().waitFor();
 assert(await recipient.locator('#moreOpen').isHidden());
 await owner.reload();
 await owner.locator('#ownerPassword').fill(s.password);
 await owner.locator('#ownerLogin button').click();
 await owner.locator('#panel').waitFor();
 await recipient.locator('#lockPass').fill(resetPassword);
 await recipient.locator('#lockBtn').click();
 await recipient.locator('#moreOpen').waitFor();
 await recipient.goto(base+'/#private/test-only');await recipient.locator('#caseRoot h1').waitFor();
 await owner.getByRole('button',{name:/^Wyłącz:/}).click();await owner.getByText('Dostęp został wyłączony.',{exact:true}).waitFor();
 assert.equal((await recipient.request.get(base+'/api/private/content')).status(),401);
 await recipient.evaluate(()=>window.dispatchEvent(new Event('focus')));await recipient.locator('#moreLocked').waitFor();
 owner.removeAllListeners('dialog');owner.once('dialog',d=>d.dismiss());
 await owner.getByRole('button',{name:/^Usuń:/}).click();assert.equal(await owner.locator('.grant-table tbody tr').count(),1);
 let releaseDelete,failDelete=true;
 await owner.route('**/api/owner/grants/*/delete',async route=>{
  await new Promise(resolve=>{releaseDelete=resolve;});
  if(failDelete) await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Test: spróbuj ponownie.'})});
  else await route.continue();
 });
 for(const fail of [true,false]) {
  failDelete=fail;releaseDelete=null;
  owner.once('dialog',d=>d.accept());await owner.getByRole('button',{name:/^Usuń:/}).click();
  await owner.locator('.grant-table-loader').waitFor();
  assert.equal(await owner.locator('#grants').getAttribute('aria-busy'),'true');
  assert(await owner.locator('.grant-table-wrap').evaluate(e=>e.inert));
  assert(await owner.getByRole('button',{name:/^Usuń:/,includeHidden:true}).isDisabled());
  assert(releaseDelete);releaseDelete();
  if(fail) {
   await owner.getByText('Test: spróbuj ponownie.',{exact:true}).waitFor();
   assert.equal(await owner.locator('.grant-table-loader').count(),0);assert.equal(await owner.locator('.grant-table tbody tr').count(),1);
   assert(!await owner.locator('.grant-table-wrap').evaluate(e=>e.inert));
  }
 }
 await owner.getByText('Wpis został usunięty.',{exact:true}).waitFor();assert.equal(await owner.locator('.grant-table tbody tr').count(),0);
 await owner.getByText('Brak dostępów. Utwórz pierwszy powyżej.',{exact:true}).waitFor();
 await owner.locator('#logout').click();await owner.locator('#login').waitFor();assert.equal((await owner.request.get(base+'/api/owner/grants')).status(),401);
 assert.deepEqual(errors,[]);
 console.log('PASS local HTTPS browser: owner login/create/upload/reset/revoke/logout; recipient wrong password/unlock/image/reload/private case/session invalidation; mobile layout.');
 await context.close();await recipientContext.close();
} finally {
 await browser?.close();if(server) {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await rm(temp,{recursive:true,force:true});
}
