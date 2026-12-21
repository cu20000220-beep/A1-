'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'../assets/'+name),'utf8');
const coreSource=read('local-fashion-core.js'),bootstrapSource=read('public-beta-bootstrap.js');
const validPolicy={localFashionEnabled:true,freeBetaMode:true,billingEnabled:false,accountRequiredForSaving:true};
const metrics={shoulderHipRatio:1.2,legTorsoRatio:1.8};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
class Events{
 constructor(){this.listeners=new Map();this.events=[];}
 addEventListener(type,handler,options){const list=this.listeners.get(type)||[];list.push({handler,once:options?.once});this.listeners.set(type,list);}
 removeEventListener(type,handler){this.listeners.set(type,(this.listeners.get(type)||[]).filter(row=>row.handler!==handler));}
 dispatchEvent(event){this.events.push(event);for(const row of [...(this.listeners.get(event.type)||[])]){if(!(this.listeners.get(event.type)||[]).includes(row))continue;if(row.once)this.removeEventListener(event.type,row.handler);row.handler(event);}return true;}
}
class Element extends Events{
 constructor(tag){super();this.tagName=tag;this.children=[];this.hidden=false;}
 append(...nodes){this.children.push(...nodes);}
 before(node){this.previous=node;}
 setAttribute(key,value){this[key]=value;}
 remove(){this.removed=true;}
 scrollIntoView(){this.scrolled=true;}
 click(){this.dispatchEvent({type:'click'});}
}
function response(policy=validPolicy,overrides={}){
 return {status:200,ok:true,redirected:false,url:'https://a1fashion.pages.dev/api/policy',headers:{get:()=> 'application/json; charset=utf-8'},json:async()=>policy,...overrides};
}
function load({host='a1fashion.pages.dev',origin='https://'+host,fetchImpl=async()=>response(),globals={},withCore=true,readyState='complete'}={}){
 const window=Object.assign(new Events(),globals),document=new Events(),calls=[],timers=new Map(),warnings=[];
 let timerId=0,reloads=0;
 const result={hidden:false,isConnected:true,parentHidden:false,rects:1,closest(){return this.parentHidden?{}:null;},getClientRects(){return Array(this.rects).fill({});}};
 const shopping=new Element('section'),analysis=new Element('div');shopping.hidden=true;
 document.result=result;document.readyState=readyState;
 document.querySelector=selector=>selector==='#ai-result'?document.result:selector==='#shopping-search'?shopping:selector==='#ai-result .ai-result-copy'?analysis:null;
 document.createElement=tag=>new Element(tag);
 window.A1I18n={language:'ko',register(){},t:value=>value,setText(element,value){element.textContent=value;}};
 const noStorage=new Proxy({},{get(){throw Error('No browser storage may be read');},set(){throw Error('No browser storage may be written');}});
 Object.defineProperty(document,'cookie',{get(){throw Error('No cookies may be read');},set(){throw Error('No cookies may be written');}});
 const context={window,document,URL,URLSearchParams,AbortController,location:{hostname:host,origin,reload(){reloads++;}},
  console:{warn:value=>warnings.push(value)},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},
  localStorage:noStorage,sessionStorage:noStorage,
  setTimeout(callback,delay){const id=++timerId;timers.set(id,{callback,delay});return id;},clearTimeout(id){timers.delete(id);},
  fetch(url,options){calls.push({url,options});return fetchImpl(url,options);}};
 if(withCore)vm.runInNewContext(coreSource,context);
 vm.runInNewContext(bootstrapSource,context);
 return {window,document,calls,timers,warnings,result,shopping,analysis,get reloads(){return reloads;},runAgain:()=>vm.runInNewContext(bootstrapSource,context),
  emit:(type,detail)=>document.dispatchEvent({type,detail}),page:(type,fields={})=>window.dispatchEvent({type,...fields})};
}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
test('shared core creates the same frozen local helpers without granting rights or making requests',async()=>{
 const f=load({fetchImpl:async()=>response({...validPolicy,freeBetaMode:false})});await flush();
 const factory=f.window.A1LocalFashionCore;
 assert.equal(Object.isFrozen(factory),true);assert.equal(Object.getOwnPropertyDescriptor(f.window,'A1LocalFashionCore').configurable,false);
 for(const scope of ['preview','public-beta']){
  const core=factory.create({I:f.window.A1I18n,scope});
  assert.equal(Object.isFrozen(core),true);assert.equal(Object.isFrozen(core.pairs),true);assert.equal(Object.isFrozen(core.pairs.privacy),true);assert.equal(Object.isFrozen(core.stores),true);assert.equal(Object.isFrozen(core.stores[0]),true);
  assert.deepEqual(Object.keys(core).sort(),['retailers','retailerActions','consult','safeLink','validMetrics','t','tx','source','node','links','stores','pairs'].sort());
  const answer=core.consult({message:'office outfit',language:'en',intent:'style',preferences:{country:'US'},consents:{analysis:false}});
  assert.equal(answer.mode,'DEMO');assert.equal(answer.products.length,0);assert.equal(answer.discounts.length,0);assert.equal(answer.usage,null);
  assert.equal(core.retailers({country:'KR'}).retailers.length,5);
  assert.match(core.source('notice'),scope==='preview'?/미리보기 체험/:/서버 정책/);
  assert.match(core.source('account'),scope==='preview'?/회원·찜 저장·알림에 연결하지 않습니다/:/서버에서 확인/);
  assert.throws(()=>{core.stores[0][2]='https://attacker.test';},TypeError);
 }
 assert.throws(()=>factory.create({I:f.window.A1I18n,scope:'member'}));
 assert.equal(f.calls.length,1);assert.equal(f.window.A1PublicBeta,undefined);
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');
});
test('only the strict server policy publishes immutable local fashion and beta once, using a fixed credential-free GET',async()=>{
 const pending=deferred(),f=load({fetchImpl:()=>pending.promise,globals:{A1_FREE_BETA_MODE:true,freeBetaMode:true}});
 assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);
 f.emit('a1:policy-ready',{freeBetaMode:true});f.emit('a1:public-beta-ready',{freeBetaMode:true});f.emit('a1:public-local-ready',{localFashionEnabled:true});
 assert.equal(f.window.A1PublicBeta,undefined);assert.throws(()=>{f.window.A1PublicBeta={mode:'server-free-beta-local'};},TypeError);
 assert.equal(f.window.A1PublicLocal,undefined);assert.throws(()=>{f.window.A1PublicLocal={mode:'server-public-local'};},TypeError);
 const call=f.calls[0];assert.equal(call.url,'/api/policy');
 for(const [key,value]of Object.entries({method:'GET',credentials:'omit',cache:'no-store',redirect:'error',mode:'same-origin'}))assert.equal(call.options[key],value);
 assert.equal(call.options.headers.Accept,'application/json');assert.equal(call.options.signal.aborted,false);
 const before=f.document.events.length;pending.resolve(response());await flush();
 const api=f.window.A1PublicBeta;assert.equal(api.mode,'server-free-beta-local');assert.equal(Object.isFrozen(api),true);assert.equal(f.window.A1Preview,undefined);
 const local=f.window.A1PublicLocal;assert.equal(local.mode,'server-public-local');assert.equal(Object.isFrozen(local),true);
 assert.deepEqual(f.document.events.slice(before).map(event=>event.type),['a1:public-local-ready','a1:public-beta-ready']);
 for(const key of ['A1PublicBeta','A1PublicLocal']){
  const descriptor=Object.getOwnPropertyDescriptor(f.window,key);assert.equal(descriptor.configurable,false);assert.equal(descriptor.set,undefined);
 }
 assert.throws(()=>{api.mode='member';},TypeError);assert.throws(()=>{delete f.window.A1PublicBeta;},TypeError);
 f.runAgain();await flush();assert.equal(f.calls.length,1);assert.equal(f.timers.size,0);
});
test('a valid public policy with free beta off publishes only local fashion and replays analysis once',async()=>{
 const pending=deferred(),f=load({fetchImpl:()=>pending.promise}),received=[];
 f.document.addEventListener('a1:public-local-ready',()=>f.document.addEventListener('a1:analysis-ready',event=>received.push(event.detail)));
 f.emit('a1:analysis-ready',{metrics,photo:'PRIVATE-PHOTO'});
 pending.resolve(response({...validPolicy,freeBetaMode:false}));await flush();
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');assert.equal(f.window.A1PublicBeta,undefined);
 assert.equal(f.document.events.filter(event=>event.type==='a1:public-local-ready').length,1);
 assert.equal(f.document.events.filter(event=>event.type==='a1:public-beta-ready').length,0);
 assert.equal(received.length,1);assert.equal(JSON.stringify(received[0]),JSON.stringify({metrics}));
});
test('disabled, malformed, extended and client-only policies fail closed',async()=>{
 const {localFashionEnabled,...oldPolicy}=validPolicy;
 for(const policy of [null,[],{},false,oldPolicy,{...validPolicy,localFashionEnabled:false},{...validPolicy,localFashionEnabled:'true'},
  {...validPolicy,freeBetaMode:'true'},{...validPolicy,billingEnabled:true},{...validPolicy,accountRequiredForSaving:false},
  {...validPolicy,plan:'PREMIUM'},{freeBetaMode:true,billingEnabled:false}]){
  const f=load({fetchImpl:async()=>response(policy),globals:{A1_FREE_BETA_MODE:'true'}});
  f.emit('a1:policy-ready',{freeBetaMode:true});f.emit('a1:analysis-ready',{metrics});await flush();
  assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);
  assert.equal(f.document.events.filter(event=>['a1:public-local-ready','a1:public-beta-ready'].includes(event.type)).length,0);assert.equal(f.timers.size,0);
 }
});
test('network, JSON, MIME, status, redirect and response URL failures cannot publish local beta',async()=>{
 const failures=[async()=>{throw Error('offline');},
  async()=>response(validPolicy,{json:async()=>{throw Error('invalid JSON');}}),
  async()=>response(validPolicy,{headers:{get:()=> 'text/html'}}),
  async()=>response(validPolicy,{headers:{get:()=> 'application/jsonp'}}),
  async()=>response(validPolicy,{status:201}),async()=>response(validPolicy,{ok:false}),async()=>response(validPolicy,{redirected:true}),
  ...['','https://attacker.test/api/policy','https://a1fashion.pages.dev/api/policy?enabled=true','https://a1fashion.pages.dev/api/policy/','https://preview.a1fashion.pages.dev/api/policy'].map(url=>async()=>response(validPolicy,{url}))];
 for(const fetchImpl of failures){const f=load({fetchImpl});await flush();assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);assert.equal(f.document.events.length,0);}
});
test('Preview, unknown hosts and missing dependencies issue no bootstrap GET',async()=>{
 for(const host of ['preview.a1fashion.pages.dev','34004414.a1fashion.pages.dev','localhost','a1fashion.pages.dev.attacker.test','a.b.a1fashion.pages.dev','a1fashion.pages.dev.']){
  const f=load({host});await flush();assert.equal(f.calls.length,0);assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);
 }
 for(const options of [{origin:'http://a1fashion.pages.dev'},{withCore:false}]){const f=load(options);await flush();assert.equal(f.calls.length,0);assert.equal(f.window.A1PublicBeta,undefined);}
 for(const key of ['A1PublicBeta','A1PublicLocal']){
  const f=load({globals:{[key]:Object.freeze({mode:'client-fake'})}});await flush();assert.equal(f.calls.length,0);assert.equal(f.warnings.length,1);assert.equal(f.document.events.length,0);
 }
});
test('policy timeout aborts and ignores late success',async()=>{
 const pending=deferred(),f=load({fetchImpl:()=>pending.promise});f.emit('a1:analysis-ready',{metrics});
 const deadline=[...f.timers.values()][0];assert.equal(deadline.delay,5000);deadline.callback();
 assert.equal(f.calls[0].options.signal.aborted,true);pending.resolve(response());await flush();
 assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);
 assert.equal(f.document.events.filter(event=>['a1:public-local-ready','a1:public-beta-ready'].includes(event.type)).length,0);
 assert.deepEqual([...f.timers.values()].map(t=>t.delay),[750]);
 f.page('pagehide');assert.equal(f.timers.size,0);
});
test('a slow first request retries just once and only a fresh valid response may replay current metrics',async()=>{
 const late=deferred(),next=deferred(),responses=[late,next];
 const f=load({fetchImpl:()=>responses.shift().promise});
 const tick=ms=>[...f.timers.values()].find(t=>t.delay===ms).callback();
 tick(5000);assert.equal(f.calls[0].options.signal.aborted,true);
 f.emit('a1:analysis-ready',{metrics,photo:'private'});
 tick(750);assert.equal(f.calls.length,2);
 assert.equal(f.calls[1].options.credentials,'omit');
 assert.equal(f.calls[1].options.cache,'no-store');
 assert.equal(f.calls[1].options.priority,'high');
 assert.notEqual(f.calls[1].options.signal,f.calls[0].options.signal);
 late.resolve(response());await flush();assert.equal(f.window.A1PublicLocal,undefined);
 const replayed=[];
 f.document.addEventListener('a1:public-local-ready',()=>f.document.addEventListener('a1:analysis-ready',e=>replayed.push(e.detail)));
 next.resolve(response({...validPolicy,freeBetaMode:false}));await flush();
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');
 assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.timers.size,0);
 assert.equal(JSON.stringify(replayed),JSON.stringify([{metrics}]));
});
test('transport retry is bounded, cancelled on exit, and never triggered by a policy refusal or malformed response',async()=>{
 for(const cause of ['transport','leave','offline','deny','wrong-type','http']){
  const f=load({
   globals:{navigator:{onLine:cause!=='offline'}},
   fetchImpl:async()=>{
    if(cause==='deny')return response({...validPolicy,localFashionEnabled:false});
    if(cause==='wrong-type')return response(validPolicy,{headers:{get:()=> 'text/html'}});
    if(cause==='http')return response(validPolicy,{status:403});
    throw Error('network');
   }
  });
  await flush();
  if(cause==='transport'){[...f.timers.values()].find(t=>t.delay===750).callback();await flush();}
  if(cause==='leave')f.page('pagehide');
  assert.equal(f.calls.length,cause==='transport'?2:1);
  assert.equal(f.timers.size,0);
  assert.equal(f.window.A1PublicLocal,undefined);
 }
});
test('an unavailable policy shows recovery without publishing. Only a newly verified retry restores the current local analysis',async()=>{
 const responses=[async()=>{throw Error('offline');},async()=>response({...validPolicy,billingEnabled:true}),async()=>response({...validPolicy,freeBetaMode:false})];
 const f=load({fetchImpl:()=>responses.shift()()}),received=[];
 f.document.addEventListener('a1:public-local-ready',()=>f.document.addEventListener('a1:analysis-ready',event=>received.push(event.detail)));
 await flush();
 const notice=f.shopping.previous,inline=f.analysis.children[0];
 const [message,retry]=notice.children;
 assert.equal(message.role,'status');assert.match(message.textContent,/한 번 더/);
 assert.equal(retry.type,'button');assert.equal(retry.disabled,false);assert.equal(inline.children[1].disabled,false);
 assert.equal(f.window.A1PublicLocal,undefined);assert.equal(f.calls.length,1);
 retry.click();inline.children[1].click();
 assert.equal(retry.disabled,true);assert.equal(f.calls.length,2);
 await flush();
 assert.equal(f.window.A1PublicLocal,undefined);assert.equal(retry.disabled,false);assert.equal(f.analysis.children.length,1);
 f.emit('a1:analysis-ready',{metrics,photo:'PRIVATE-PHOTO'});
 inline.children[1].click();await flush();
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');assert.equal(f.window.A1PublicBeta,undefined);
 assert.equal(notice.removed,true);assert.equal(inline.removed,true);assert.equal(f.reloads,0);
 assert.equal(JSON.stringify(received),JSON.stringify([{metrics}]));
 retry.click();assert.equal(f.calls.length,3);assert.equal(f.timers.size,0);
 for(const {url,options} of f.calls){
   assert.equal(url,'/api/policy');assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');
   assert.equal(options.cache,'no-store');assert.equal(options.body,undefined);
 }
});
test('a timed-out response cannot publish or cancel a retry, and a revoked analysis cannot reappear',async()=>{
 const a=deferred(),b=deferred(),queue=[a,b];
 const f=load({fetchImpl:()=>queue.shift().promise});
 f.document.dispatchEvent({type:'click',target:{closest:()=>true},preventDefault(){}});
 const box=f.shopping.previous,[message,retry]=box.children;
 assert.ok(box.scrolled);assert.equal(retry.hidden,true);assert.match(message.textContent,/준비/);
 [...f.timers.values()].find(t=>t.delay===5000).callback();
 assert.equal(retry.hidden,false);assert.ok(f.calls[0].options.signal.aborted);
 f.emit('a1:analysis-ready',{metrics});retry.click();
 a.resolve(response());await flush();
 assert.equal(f.window.A1PublicLocal,undefined);assert.equal(f.calls[1].options.signal.aborted,false);
 assert.equal(f.timers.size,1);assert.ok(retry.disabled);f.emit('a1:analysis-revoked');
 b.resolve(response());await flush();
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');assert.equal(f.timers.size,0);
 assert.equal(f.document.events.filter(event=>event.type==='a1:analysis-ready').length,1);
 assert.equal(f.document.events.filter(event=>event.type==='a1:public-local-ready').length,1);
});
test('the network budget includes JSON decoding and excludes deferred consumer initialization',async()=>{
 const slow=deferred(),f=load({readyState:'interactive',fetchImpl:async()=>response(validPolicy,{json:()=>slow.promise})});
 await flush();assert.ok([...f.timers.values()].some(t=>t.delay===5000));
 slow.resolve(validPolicy);await flush();
 assert.equal(f.window.A1PublicLocal,undefined);assert.ok(![...f.timers.values()].some(t=>t.delay===5000));
 f.emit('DOMContentLoaded');await flush();
 assert.equal(f.window.A1PublicLocal.mode,'server-public-local');assert.equal(f.timers.size,0);
});
test('leaving during a retry aborts it, removes both notices and blocks late policy publication',async()=>{
 const pending=deferred();let first=true;
 const f=load({fetchImpl:()=>{if(first){first=false;return response(validPolicy,{status:503});}return pending.promise;}});
 await flush();const box=f.shopping.previous,button=box.children[1];
 button.click();f.page('pagehide');button.click();pending.resolve(response());await flush();
 assert.equal(f.calls.length,2);assert.ok(f.calls[1].options.signal.aborted);
 assert.ok(box.removed&&f.analysis.children[0].removed);assert.equal(f.window.A1PublicLocal,undefined);
 assert.equal(f.timers.size,0);assert.equal(f.document.listeners.get('a1:analysis-ready').length,0);
});
test('current early metrics replay after ready listeners initialize, with no other event data',async()=>{
 const pending=deferred(),f=load({fetchImpl:()=>pending.promise}),received=[],order=[];
 f.document.addEventListener('a1:public-local-ready',()=>order.push('local'));
 f.document.addEventListener('a1:public-beta-ready',()=>{order.push('beta');f.document.addEventListener('a1:analysis-ready',event=>{order.push('analysis');received.push(event.detail);});});
 f.emit('a1:analysis-ready',{metrics,photo:'PRIVATE-PHOTO',rawText:'PRIVATE-TEXT'});pending.resolve(response());await flush();
 assert.deepEqual(order,['local','beta','analysis']);assert.equal(received.length,1);assert.deepEqual(Object.keys(received[0]),['metrics']);assert.deepEqual(Object.keys(received[0].metrics).sort(),Object.keys(metrics).sort());
 assert.equal(JSON.stringify(received[0].metrics),JSON.stringify(metrics));assert.equal(Object.isFrozen(received[0]),true);assert.equal(Object.isFrozen(received[0].metrics),true);
 assert.doesNotMatch(JSON.stringify(received),/PRIVATE|photo|rawText/);
});
test('policy publication waits for deferred consumers at DOMContentLoaded and aborts that wait on pagehide',async()=>{
 for(const readyState of ['loading','interactive'])for(const hide of [false,true]){
  const f=load({readyState}),received=[];f.emit('a1:analysis-ready',{metrics});await flush();
  assert.equal(f.window.A1PublicBeta,undefined);
  f.document.addEventListener('a1:public-beta-ready',()=>f.document.addEventListener('a1:analysis-ready',event=>received.push(event.detail.metrics)));
  if(hide)f.page('pagehide');
  f.document.readyState='interactive';f.emit('DOMContentLoaded');await flush();
  assert.equal(Boolean(f.window.A1PublicBeta),!hide);assert.equal(received.length,hide?0:1);assert.equal(f.timers.size,0);
 }
});
test('a DOMContentLoaded event while policy is pending is remembered even while readyState remains interactive',async()=>{
 const pending=deferred(),f=load({readyState:'interactive',fetchImpl:()=>pending.promise});
 f.emit('DOMContentLoaded');pending.resolve(response());await flush();assert.equal(f.window.A1PublicBeta.mode,'server-free-beta-local');assert.equal(f.timers.size,0);
});
test('clear, revoke, auth changes, invalid metrics and hidden or replaced results discard pending replay',async()=>{
 const changes=[f=>f.emit('a1:analysis-cleared',{reason:'user'}),f=>f.emit('a1:analysis-revoked'),f=>f.emit('a1:auth-changed'),f=>f.page('storage',{key:'a1-fashion:auth-event'}),
  f=>f.emit('a1:analysis-ready',{metrics:{...metrics,photo:'PRIVATE'}}),f=>{f.result.hidden=true;},f=>{f.result.isConnected=false;},f=>{f.result.parentHidden=true;},f=>{f.result.rects=0;},f=>{f.document.result={...f.result};}];
 for(const change of changes){
  const pending=deferred(),f=load({fetchImpl:()=>pending.promise}),received=[];
  f.document.addEventListener('a1:public-beta-ready',()=>f.document.addEventListener('a1:analysis-ready',event=>received.push(event)));
  f.emit('a1:analysis-ready',{metrics});change(f);pending.resolve(response());await flush();
  assert.equal(f.window.A1PublicBeta.mode,'server-free-beta-local');assert.equal(received.length,0);
 }
});
test('a newer analysis or clear during ready listeners prevents stale replay',async()=>{
 for(const type of ['a1:analysis-ready','a1:analysis-cleared']){
  const pending=deferred(),f=load({fetchImpl:()=>pending.promise}),received=[];
  f.document.addEventListener('a1:public-beta-ready',()=>{
   f.document.addEventListener('a1:analysis-ready',event=>received.push(event.detail.metrics));
   f.emit(type,{metrics:{shoulderHipRatio:1.5,legTorsoRatio:2}});
  });
  f.emit('a1:analysis-ready',{metrics});pending.resolve(response());await flush();
  assert.equal(received.length,type==='a1:analysis-ready'?1:0);
  if(received.length)assert.equal(received[0].shoulderHipRatio,1.5);
 }
});
test('pagehide aborts pending policy, revokes exposure and BFCache restoration reloads for fresh policy',async()=>{
 for(const earlySuccess of [false,true]){
  const pending=deferred(),f=load({fetchImpl:()=>pending.promise});f.emit('a1:analysis-ready',{metrics});
  if(earlySuccess){pending.resolve(response());await flush();assert.ok(f.window.A1PublicBeta);assert.ok(f.window.A1PublicLocal);}
  f.page('pagehide');assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);assert.equal(f.calls[0].options.signal.aborted,true);assert.equal(f.timers.size,0);
  if(!earlySuccess){pending.resolve(response());await flush();assert.equal(f.document.events.filter(event=>['a1:public-local-ready','a1:public-beta-ready'].includes(event.type)).length,0);}
  f.page('pageshow',{persisted:true});assert.equal(f.reloads,1);assert.equal(f.window.A1PublicBeta,undefined);assert.equal(f.window.A1PublicLocal,undefined);assert.equal(f.calls.length,1);
 }
});

test('free-beta presentation reuses verified local policy once and ignores premature readiness notifications', async () => {
 for(const enabled of [true,false]){
  const start=deferred(), f=load({fetchImpl:()=>start.promise});
  const select=f.document.querySelector;
  f.document.querySelector=k=>k==='script[src="assets/public-beta-bootstrap.js"]'?{}:select(k);
  f.document.querySelectorAll=()=>[];
  f.window.A1I18n.refresh=()=>{};
  const notices=[];
  f.document.addEventListener('a1:policy-ready', e=>notices.push(e.detail.freeBetaMode));
  vm.runInNewContext(read('free-beta.js'),{document:f.document,window:f.window,
    location:{origin:'https://a1fashion.pages.dev'},fetch(){assert.fail('unexpected second request');},
    CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}}});
  f.emit('a1:public-local-ready',{freeBetaMode:true});
  assert.deepEqual(notices,[]);
  start.resolve(response({...validPolicy,freeBetaMode:enabled}));await flush();
  f.emit('a1:public-local-ready',{freeBetaMode:!enabled});
  assert.deepEqual(notices,[enabled]);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].options.credentials,'omit');
 }
});
