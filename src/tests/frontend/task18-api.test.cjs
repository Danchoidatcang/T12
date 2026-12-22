'use strict';
// Dependency-free checks for the API helper and date/math logic in app.js.
// A tiny document stub loads the module without initiating the page's UI.
// This is not a browser or backend integration test.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const source = fs.readFileSync(path.join(__dirname,'../../public/js/app.js'),'utf8');
function harness(fetch) {
  const node = () => ({
    setAttribute() {}, append() {}, addEventListener() {}, classList:{toggle(){}}
  });
  const redirects=[];
  const ctx = vm.createContext({
    fetch, Intl, Date, URLSearchParams, console, Node: class {},
    location:{replace:p=>redirects.push(p)},
    document:{body:{dataset:{page:'test'},append(){}},querySelector(){return node();},querySelectorAll(){return [];},createElement:node,addEventListener(){}}
  });
  // Expose only the pure/helper functions in this temporary in-memory copy; do not ship a test hook in the production JS.
  const instrumented = source.replace(/  init\(\)\.catch\(error => \{[\s\S]*?\n  \}\);\n\}\)\(\);\s*$/, '  globalThis.helpers = {api,rate,vietnamParts,showDate,showTime,id};\n})();');
  assert.notEqual(instrumented,source);
  vm.runInContext(instrumented,ctx);
  return {h:ctx.helpers,redirects};
}
function response(status,data) {
  return {status,ok:status>=200&&status<300,headers:{get:()=> 'application/json'},json:async()=>data};
}

test('same-origin API login forwards JSON and does not store or infer credentials',async()=>{
  let received;
  const {h}=harness(async (url,options)=>{received={url,options};return response(200,{user:{status:'MEMBER'},next:'/member/events.html'});});
  const r=await h.api('/auth/login',{method:'POST',credentialsRequest:true,body:{email:'member1@example.edu',password:'test-fixture'}});
  assert.equal(received.url,'/api/auth/login');
  assert.equal(received.options.credentials,'same-origin');
  assert.equal(received.options.method,'POST');
  assert.equal(received.options.headers['Content-Type'],'application/json');
  assert.deepEqual(JSON.parse(received.options.body),{email:'member1@example.edu',password:'test-fixture'});
  assert.equal(r.next,'/member/events.html');
});
test('server rejects login without redirect or success',async()=>{
  const {h,redirects}=harness(async()=>response(401,{code:'INVALID_CREDENTIALS',message:'Invalid credentials.'}));
  await assert.rejects(h.api('/auth/login',{method:'POST',credentialsRequest:true}),{message:'Invalid credentials.'});
  assert.equal(redirects.length,0);
});
test('protected expired session and forbidden redirect to correct pages',async()=>{
  let status=401;let code='SESSION_EXPIRED';
  const {h,redirects}=harness(async()=>response(status,{code,message:'Session expired.'}));
  await assert.rejects(h.api('/registrations/mine'));
  assert.equal(redirects.pop(),'/session-expired.html');
  status=403;code='FORBIDDEN';
  const f=harness(async()=>response(403,{code,message:'Forbidden.'}));
  await assert.rejects(f.h.api('/admin/members'));
  assert.equal(f.redirects.pop(),'/403.html');
});
test('conflict does not become a successful registration',async()=>{
  const {h,redirects}=harness(async()=>response(409,{code:'EVENT_FULL',message:'This event is full.'}));
  await assert.rejects(h.api('/events/11/registrations',{method:'POST'}),{message:'This event is full.'});
  assert.equal(redirects.length,0);
});
test('Vietnam display timezone, date and attendance rates',()=>{
  const {h}=harness(async()=>response(200,{}));
  const parts=h.vietnamParts('2035-05-10T02:30:00.000Z');
  assert.equal(parts.date,'2035-05-10');
  assert.equal(parts.time,'09:30');
  assert.equal(h.showTime('2035-05-10T02:30:00.000Z'),'09:30');
  assert.equal(h.rate(2,3),67); assert.equal(h.rate(0,0),0);
  assert.throws(()=>h.id('not-a-number')); assert.equal(h.id('22'),22);
});
test('network error and non-JSON success are not silently accepted',async()=>{
  const {h}=harness(async()=>{throw new Error('network');});
  await assert.rejects(h.api('/events/public',{publicRequest:true}),/Cannot connect/);
  const noJson=harness(async()=>({status:200,ok:true,headers:{get:()=> 'text/html'}}));
  await assert.rejects(noJson.h.api('/events/public',{publicRequest:true}),/unexpected response/);
});
