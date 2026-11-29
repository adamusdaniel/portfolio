import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {setup} from './test-support.mjs';
const packed=gzipSync('<!doctype html><html><body><button>Test only</button></body></html>');
const content=url=>({cards:[{slug:'interactive-fixture',title:'Fixture',desc:'Test only',tags:[],cover:'typographic'}],cases:{'interactive-fixture':{type:'long',title:'Fixture',details:[],blocks:[{t:'prototype',v:'demo',title:'Interactive fixture'}]}},img:{},prototypes:{demo:url}});
test('private executable prototypes require owner/publisher writes and current recipient access on every read',async()=>{
 const s=setup(undefined,undefined,{verifySync:async request=>{if(request.headers.get('authorization')!=='Bearer fixture')throw Error();}});
 const login=await s.request('owner/login',{data:{password:s.password}}),owner=s.cookie(login);
 assert.equal((await s.request('owner/prototypes',{data:{base64:packed.toString('base64')}})).status,401);
 const upload=await s.request('owner/prototypes',{cookie:owner,data:{base64:packed.toString('base64')}});assert.equal(upload.status,200);const {url}=await upload.json();
 assert.equal((await s.request('owner/content/import',{cookie:owner,data:content(url)})).status,200);
 assert.equal((await s.request(url.replace('/api/',''))).status,401);
 assert.equal((await s.request(url.replace('/api/',''),{cookie:owner})).status,401);
 const a=await(await s.request('owner/grants',{cookie:owner,data:{label:'A',password:'FixtureA123'}})).json(),b=await(await s.request('owner/grants',{cookie:owner,data:{label:'B',password:'FixtureB123'}})).json();
 const ac=s.cookie(await s.request('access/login',{data:{password:a.password}})),bc=s.cookie(await s.request('access/login',{data:{password:b.password}}));
 assert.equal((await s.request('owner/prototypes',{cookie:ac,data:{base64:packed.toString('base64')}})).status,401);
 const response=await s.request(url.replace('/api/',''),{cookie:ac});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),packed);
 assert.match(response.headers.get('content-security-policy'),/sandbox allow-scripts;/);assert(!response.headers.get('content-security-policy').includes('allow-same-origin'));assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('content-encoding'),'gzip');
 const backup=await s.request(url.replace('/api/private/','owner/'),{cookie:owner});assert.equal(backup.status,200);assert.equal(backup.headers.get('content-encoding'),null);assert.deepEqual(Buffer.from(await backup.arrayBuffer()),packed);
 assert.equal((await s.request('owner/content',{cookie:owner})).status,200);
 assert.equal((await s.request(`owner/grants/${a.grant.id}/reset`,{cookie:owner,data:{version:a.grant.version,password:'ChangedA123'}})).status,200);
 assert.equal((await s.request(url.replace('/api/',''),{cookie:ac})).status,401);assert.equal((await s.request(url.replace('/api/',''),{cookie:bc})).status,200);
 await s.request(`owner/grants/${b.grant.id}/revoke`,{cookie:owner,data:{version:b.grant.version}});assert.equal((await s.request(url.replace('/api/',''),{cookie:bc})).status,401);
 const fresh=s.cookie(await s.request('access/login',{data:{password:'ChangedA123'}}));s.advance(8*86400000);assert.equal((await s.request(url.replace('/api/',''),{cookie:fresh})).status,401);
 const sync=await s.request('sync/prototypes',{data:{base64:packed.toString('base64')},headers:{Authorization:'Bearer fixture',Origin:'https://actions.test'}});assert.equal(sync.status,200);
 assert.equal((await s.request('owner/content',{headers:{Authorization:'Bearer fixture'}})).status,401);
});
test('invalid, oversized and missing prototype artifacts cannot replace private content',async()=>{
 const s=setup(),owner=s.cookie(await s.request('owner/login',{data:{password:s.password}}));
 for(const bytes of [Buffer.from('invalid'),gzipSync(Buffer.alloc(8000001)),Buffer.alloc(3000001)])assert.equal((await s.request('owner/prototypes',{cookie:owner,data:{base64:bytes.toString('base64')}})).status,400);
 assert.equal((await s.request('owner/content/import',{cookie:owner,data:content('/api/private/prototypes/'+'a'.repeat(64))})).status,400);
 assert.equal(await s.store.get('content-current'),null);
 const unsafe=content('https://public.test/app');assert.equal((await s.request('owner/content/import',{cookie:owner,data:unsafe})).status,400);
});
test('only the explicitly approved external prototype can be embedded in authenticated content',async()=>{
 const s=setup(),owner=s.cookie(await s.request('owner/login',{data:{password:s.password}}));
 const data=content('unused');delete data.prototypes;const block=data.cases['interactive-fixture'].blocks[0];block.externalUrl='https://teleporady-rejestracja-wizyty-prototyp.lovable.app/';
 assert.equal((await s.request('owner/content/import',{cookie:owner,data})).status,200);
 assert.equal((await s.request('private/content')).status,401);
 const grant=await(await s.request('owner/grants',{cookie:owner,data:{label:'External fixture',password:'FixtureRemote123'}})).json();
 const cookie=s.cookie(await s.request('access/login',{data:{password:grant.password}}));
 assert.equal((await s.request('private/content',{cookie})).status,200);
 for(const externalUrl of ['https://evil.test/','javascript:alert(1)','https://teleporady-rejestracja-wizyty-prototyp.lovable.app.evil.test/','https://teleporady-rejestracja-wizyty-prototyp.lovable.app/?redirect=evil','https://user:password@teleporady-rejestracja-wizyty-prototyp.lovable.app/']){
  block.externalUrl=externalUrl;assert.equal((await s.request('owner/content/import',{cookie:owner,data})).status,400);
 }
 await s.request(`owner/grants/${grant.grant.id}/revoke`,{cookie:owner,data:{version:grant.grant.version}});
 assert.equal((await s.request('private/content',{cookie})).status,401);
});
