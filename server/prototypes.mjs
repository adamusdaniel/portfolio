import {gunzipSync} from 'node:zlib';
export const prototypeCsp="sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";
export function validatePrototype(bytes){
 if(bytes.length>3000000)throw Error('Prototyp musi mieć maksymalnie 3 MB po kompresji.');
 const html=new TextDecoder('utf-8',{fatal:true}).decode(gunzipSync(bytes,{maxOutputLength:8000000}));
 if(!/^\s*<!doctype html>/i.test(html) || !/<html\b/i.test(html))throw Error('Wymagany samodzielny prototyp HTML skompresowany gzip.');
 return html;
}
