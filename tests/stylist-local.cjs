'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'../assets/'+name),'utf8');
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.dataset={};this.attributes={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this._text='';this.classList={toggle(){}};}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ');}
  set textContent(value){this._text=String(value);this.replaceChildren();}
  get isConnected(){return this.root===true||Boolean(this.parentNode?.isConnected);}
  append(...nodes){for(const node of nodes){node.remove();node.parentNode=this;this.children.push(node);}}
  prepend(node){node.remove();node.parentNode=this;this.children.unshift(node);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}
  replaceChildren(...nodes){for(const node of this.children)node.parentNode=null;this.children=[];this.append(...nodes);}
  get firstElementChild(){return this.children[0];}
  setAttribute(name,value){this.attributes[name]=value;}
  addEventListener(name,callback){(this.listeners[name]??=[]).push(callback);}
  dispatchEvent(event){return Promise.all((this.listeners[event.type]||[]).map(fn=>fn(event)));}
  find(predicate){for(const child of this.children){if(predicate(child))return child;const found=child.find(predicate);if(found)return found;}return null;}
  querySelector(selector){if(selector.startsWith('#'))return this.find(el=>el.id===selector.slice(1));if(selector.startsWith('[data-')){const key=selector.slice(6,-1).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return this.find(el=>Object.hasOwn(el.dataset,key));}return null;}
  scrollIntoView(){this.scrolled=true;}
  focus(){this.focused=true;}
}
function setup({view=true,results=null,handoff=false}={}){
  const document=new Element('document');document.root=true;document.createElement=tag=>new Element(tag);document.hidden=false;
  const mount=(id,tag='div',parent=document)=>{const el=new Element(tag);el.id=id;parent.append(el);return el;};
  const form=mount('stylist-form','form');form.elements={};
  const values={gender:'all',style:'all',category:'all',budget:'',currency:'KRW',destination:'KR',intent:'style',shoulderHipRatio:'',legTorsoRatio:''};
  for(const [key,value]of Object.entries(values)){const el=new Element('input');el.name=key;el.value=el.defaultValue=value;form.elements[key]=el;form.append(el);}
  for(const id of ['stylist-message','stylist-external-consent','stylist-analysis-consent','stylist-send','stylist-analysis-imported','stylist-status'])mount(id,id==='stylist-message'?'textarea':'input',form);
  const panel=mount('analysis-controls','details',form);panel.open=false;
  document.querySelector('#stylist-analysis-consent').closest=selector=>selector==='details'?panel:null;
  form.reset=()=>{for(const [key,value]of Object.entries(values))form.elements[key].value=value;};
  mount('stylist-chat');mount('stylist-config');mount('stylist-clear','button');mount('stylist-welcome','div',document.querySelector('#stylist-chat'));
  const window=new Element('window'),dictionary={};
  window.A1I18n={language:'ko',locale:'ko-KR',register(map){Object.assign(dictionary,map);},t(source,values){let out=this.language==='en'?dictionary[source]||source:source;for(const [k,v]of Object.entries(values||{}))out=out.replaceAll('{'+k+'}',String(v));return out;},setText(el,source,values){el.textContent=this.t(source,values);}};
  const requests=[],searches=[],views=[],timers=new Map();let nextTimer=0;
  const location={hostname:'a1fashion.pages.dev',origin:'https://a1fashion.pages.dev',href:'https://a1fashion.pages.dev/stylist.html',hash:'',pathname:'/stylist.html',search:''};
  if(handoff){location.hash='#analysis=a1-public-fixture-20261204';window.opener={postMessage(){}};}
  const context={window,document,location,history:{replaceState(){}},console,URL,URLSearchParams,AbortController,Intl,Date,Set,Map,queueMicrotask,matchMedia:()=>({matches:true}),
    FormData:class{constructor(form){this.rows=Object.entries(form.elements).filter(([,el])=>!el.disabled).map(([name,el])=>[name,el.value]);}[Symbol.iterator](){return this.rows[Symbol.iterator]();}},
    fetch:async(url,options)=>{requests.push({url,options});throw Error('network blocked');},
    setTimeout(fn,delay){const id=++nextTimer;timers.set(id,{fn,delay});return id;},clearTimeout(id){timers.delete(id);},navigator:{}};
  vm.createContext(context);
  vm.runInContext(read('shopping-query.js'),context);window.A1ShoppingQuery=context.A1ShoppingQuery;
  vm.runInContext(read('shopping-conversation.js'),context);window.A1ShoppingConversation=context.A1ShoppingConversation;
  vm.runInContext(read('local-fashion-core.js'),context);
  vm.runInContext(read('proportion-profile.js'),context);window.A1ProportionProfile=context.A1ProportionProfile;
  vm.runInContext(read('i18n-stylist.js'),context);
  function attachView(){window.A1ProductDiscoveryView={create(target,options){
    let productUrls=[],state='idle',revision=0,disposed=false;
    const view={target,search(conditions,flags){
      const token=++revision;state='loading';productUrls=[];
      searches.push({conditions:JSON.parse(JSON.stringify(conditions)),flags,options});
      return Promise.resolve().then(()=>results?results(conditions,flags):[]).then(urls=>{
        if(disposed||token!==revision)return false;
        productUrls=urls;state='ready';options.onSettled?.(view.summary());return true;
      },()=>{if(disposed||token!==revision)return false;state='error';options.onSettled?.(view.summary());return false;});
    },summary(){return {state,productUrls,explanations:productUrls.map((url,i)=>({name:'Fixture '+i,reasons:['사이즈 표기 일치: XL'],expiresAt:null}))};},dispose(){disposed=true;revision++;state='cleared';productUrls=[];}};
    views.push(view);return view;
  }};}

  if(view)attachView();
  vm.runInContext(read('stylist.js'),context);
  const message=document.querySelector('#stylist-message'),chat=document.querySelector('#stylist-chat');
  const send=async text=>{message.value=text;await form.dispatchEvent({type:'submit',preventDefault(){}});await Promise.resolve();await Promise.resolve();return chat.children.at(-1);};
  return{window,document,form,message,chat,requests,searches,views,timers,send,attachView,change:async(name,value)=>{const el=form.elements[name];el.value=value;await el.dispatchEvent({type:'change'});}};
}
test('analysis import reveals local opt-in, enables ranking only after consent, and honors source clear',async()=>{
 const D=require('../assets/product-discovery.js'), snapshot=JSON.parse(read('observed-products.json'));
 const f=setup({handoff:true,results:(conditions,flags)=>D.search(snapshot,conditions,{profile:flags.profile}).candidates.map(x=>x.product.productUrl)});
 const consent=f.document.querySelector('#stylist-analysis-consent');
 const fromOpener=(type,extra={})=>f.window.dispatchEvent({type:'message',origin:'https://a1fashion.pages.dev',source:f.window.opener,data:{type,nonce:'a1-public-fixture-20261204',...extra}});
 assert.equal(f.document.querySelector('#analysis-controls').open,false);
 await fromOpener('a1:analysis-transfer',{metrics:{shoulderHipRatio:1.78,legTorsoRatio:1.41}});
 assert.equal(f.document.querySelector('#analysis-controls').open,true);
 assert.equal(consent.checked,false);
 assert.equal(f.form.elements.shoulderHipRatio.disabled,true);
 await f.send('흰 셔츠 추천해줘');
 assert.equal(f.searches.at(-1).flags.profile,null);
 assert.match(f.views.at(-1).summary().productUrls[0],/3487996$/);
 consent.checked=true;await consent.dispatchEvent({type:'change'});
 await f.send('흰 셔츠 추천해줘');
 assert.ok(f.searches.at(-1).flags.profile);
 assert.match(f.views.at(-1).summary().productUrls[0],/4358576$/);
 await fromOpener('a1:analysis-cleared');
 assert.equal(f.form.elements.shoulderHipRatio.value,'');
 assert.equal(f.form.elements.legTorsoRatio.value,'');
 assert.equal(consent.checked,false);
 assert.equal(f.chat.children.length,1);
 assert.equal(f.requests.length,0);
});

test('official site answers immediately with blocked APIs; load and greetings never request products',async()=>{
 const f=setup();await Promise.resolve();
 assert.equal(f.requests.length,0);assert.equal(f.searches.length,0);assert.equal(f.window.A1Preview,undefined);assert.equal(f.window.A1PublicLocal,undefined);
 let answer=await f.send('안녕하세요');assert.match(answer.textContent,/무료 기기 내 상담.*규칙 기반 안내/);assert.match(answer.textContent,/원하는 옷의 종류나 색상/);assert.equal(f.searches.length,0);assert.equal(f.requests.length,0);
 answer=await f.send('추천해주세요');assert.equal(f.searches.length,0);assert.equal(answer.querySelector('[data-stylist-discovery]'),null);assert.equal(f.document.querySelector('#stylist-send').disabled,false);
 assert.equal(f.document.querySelector('#stylist-external-consent').disabled,true);assert.equal(f.requests.length,0);
});
test('explicit product request uses exact criteria; follow-ups preserve previous color, type and budget',async()=>{
 const f=setup();await f.send('남성 검정 출근 바지 20만원 이하 사이즈 M');assert.equal(f.searches.length,1);assert.equal(f.searches[0].flags.requested,true);
 assert.equal(f.searches[0].conditions.type,'trousers');assert.equal(f.searches[0].conditions.color,'black');assert.equal(f.searches[0].conditions.budget,200000);assert.equal(f.searches[0].conditions.size,'M');
 await f.send('좀 더 편한 핏으로');assert.equal(f.searches.length,2);assert.equal(f.searches[1].conditions.type,'trousers');assert.equal(f.searches[1].conditions.color,'black');assert.equal(f.searches[1].conditions.budget,200000);assert.equal(f.searches[1].conditions.fit,'any');
 await f.change('budget','150000');await f.send('그 조건으로 찾아주세요');assert.equal(f.searches.at(-1).conditions.budget,150000);
 const before=f.searches.length;const answer=await f.send('티셔츠 세탁 방법을 설명해주세요');assert.match(answer.textContent,/관리 라벨/);assert.equal(f.searches.length,before);await f.send('검정 바지는 어떻게 코디하나요?');assert.equal(f.searches.length,before);assert.equal(f.requests.length,0);
});
test('a standalone won ceiling refines a previous search and survives later color changes',async()=>{
 const f=setup();
 await f.send('5만원 이하로');
 assert.equal(f.searches.length,0);
 await f.send('검정 반팔 티셔츠 XL');
 await f.send('5만원 이하로');
 await f.send('파랑으로');
 await f.send('그럼 예산은 3만원 미만으로 바꿔줘');
 await f.send('25,000원 이하');
 assert.deepEqual(f.searches.map(({conditions:c})=>[c.type,c.sleeve,c.size,c.color,c.budget]),[
  ['tshirt','short','XL','black',null],
  ['tshirt','short','XL','black',50000],
  ['tshirt','short','XL','blue',50000],
  ['tshirt','short','XL','blue',29999],
  ['tshirt','short','XL','blue',25000]
 ]);
 for(const message of ['3만원 이하?','2만원 이하가 좋을까?','1만원~2만원','3만원 이상','-1만원 이하','5.5원 이하']){
  await f.send(message);
  assert.equal(f.searches.length,5,message);
 }
 await f.change('currency','USD');
 assert.match((await f.send('3만원 이하로')).textContent,/KRW/);
 assert.equal(f.searches.length,5);
 assert.equal(f.requests.length,0);
});

test('a new garment request clears earlier spoken filters while modifier-only replies keep them',async()=>{
 for(const nextGarment of ['청바지','jeans']){
  const f=setup();
  await f.send('남성 검정 반팔 티셔츠 XL 출근용 5만원 이하');
  await f.send('그럼 파랑으로');
  const refined=f.searches.at(-1).conditions;
  assert.deepEqual([refined.type,refined.color,refined.sleeve,refined.size,refined.budget],['tshirt','blue','short','XL',50000]);
  const answer=await f.send(nextGarment),current=f.searches.at(-1).conditions;
  assert.deepEqual([current.type,current.category,current.color,current.sleeve,current.size||'',current.gender,current.purpose,current.budget],
   ['jeans','bottoms','any','any','','all','any',null]);
  assert.doesNotMatch(answer.textContent,/사이즈: XL|파랑 청바지|50,000/);
  await f.send('흰 셔츠');
  assert.deepEqual([f.searches.at(-1).conditions.type,f.searches.at(-1).conditions.color,f.searches.at(-1).conditions.size||''],['shirt','white','']);
  assert.equal(f.requests.length,0);
 }
 const replacement=setup();
 await replacement.send('검정 반팔 티셔츠 XL');
 await replacement.send('검정 말고 베이지 청바지 추천해줘');
 const changed=replacement.searches.at(-1).conditions;
 assert.deepEqual([changed.type,changed.color,changed.sleeve,changed.size||''],['jeans','beige','any','']);
});
test('new garments preserve deliberate form preferences after their edit flags have been consumed',async()=>{
 const f=setup();
 for(const [name,value]of [['gender','women'],['style','minimal'],['currency','USD'],['budget','80'],['destination','US']])await f.change(name,value);
 await f.send('검정 반팔 티셔츠 XL');
 await f.send('그럼 파랑으로');
 await f.send('청바지');
 const current=f.searches.at(-1).conditions;
 assert.deepEqual([current.type,current.color,current.size||'',current.sleeve,current.gender,current.style,current.budget,current.currency],
  ['jeans','any','','any','women','minimal',80,'USD']);
 for(const [name,value]of [['gender','women'],['style','minimal'],['currency','USD'],['budget','80'],['destination','US']])assert.equal(f.form.elements[name].value,value);
 await f.send('그럼 검정으로');
 assert.deepEqual([f.searches.at(-1).conditions.type,f.searches.at(-1).conditions.color,f.searches.at(-1).conditions.budget,f.searches.at(-1).conditions.currency],['jeans','black',80,'USD']);
 assert.equal(f.requests.length,0);
});
test('advice survives focus, policy failure and delayed catalogue availability',async()=>{
 const f=setup({view:false});const answer=await f.send('미니멀한 출근 코디 추천해주세요');assert.match(answer.textContent,/단색 니트와 일자 팬츠/);assert.equal(f.searches.length,0);
 const before=f.chat.textContent;await f.window.dispatchEvent({type:'focus'});await f.document.dispatchEvent({type:'visibilitychange'});assert.equal(f.chat.textContent,before);
 f.attachView();await f.document.dispatchEvent({type:'a1:public-local-ready'});await Promise.resolve();assert.equal(f.searches.length,1);assert.equal(f.searches[0].flags.requested,true);assert.equal(f.requests.length,0);
});
test('invalid conditions are retained for correction and never broaden catalogue search',async()=>{
 const f=setup();for(const text of ['검정 말고 흰 바지','바지 5만원~10만원','빨간 티셔츠','연락처 010-1234-5678']){const answer=await f.send(text);assert.equal(f.searches.length,0);assert.equal(f.message.value,text);assert.equal(answer.querySelector('[data-stylist-discovery]'),null);assert.equal(f.document.querySelector('#stylist-send').disabled,false);}
 await f.send('');assert.match(f.document.querySelector('#stylist-status').textContent,/입력해주세요/);assert.equal(f.message.focused,true);
 await f.change('budget','-1');await f.send('검정 티셔츠 추천');assert.match(f.document.querySelector('#stylist-status').textContent,/0보다 큰 금액/);assert.equal(f.searches.length,0);
});
test('ratios stay local, explicit consent gates use and withdrawal clears conversation',async()=>{
 const f=setup();f.form.elements.shoulderHipRatio.value='1.3';f.form.elements.legTorsoRatio.value='1.4';
 await f.send('검정 바지 추천해주세요');assert.equal(f.searches[0].flags.profile,null);
 const consent=f.document.querySelector('#stylist-analysis-consent');consent.checked=true;await consent.dispatchEvent({type:'change'});
 const answer=await f.send('출근 바지 추천해주세요');assert.match(answer.textContent,/사진상 어깨|어깨·골반/);assert.equal(f.requests.length,0);
 const remembered=f.chat.textContent;await f.window.dispatchEvent({type:'focus'});assert.equal(f.chat.textContent,remembered);
 consent.checked=false;await consent.dispatchEvent({type:'change'});assert.equal(f.chat.children.length,1);assert.equal(f.form.elements.shoulderHipRatio.value,'');assert.equal(f.form.elements.legTorsoRatio.value,'');
});

test('new messages honor language changes without erasing earlier advice',async()=>{
 const f=setup();await f.send('출근할 때 단정하게 입고 싶은데 어떤 스타일이 좋을까요?');const before=f.chat.textContent;assert.match(before,/셔츠나 니트에 스트레이트 팬츠/);assert.equal(f.searches.length,0);
 f.window.A1I18n.language='en';f.window.A1I18n.locale='en-US';await f.document.dispatchEvent({type:'a1:language-changed'});assert.equal(f.chat.textContent,before);
 const answer=await f.send('How should I wash my shirt?');assert.match(answer.textContent,/Free on-device consultation/);assert.match(answer.textContent,/Check the care label/);assert.equal(f.searches.length,0);assert.equal(f.requests.length,0);
});

test('garment questions stay advisory while explicit garment recommendations take precedence',async()=>{
 const f=setup();
 for(const message of ['검정 셔츠가 어울리나요?','오버핏 셔츠는 뭐예요?','What is an oversized shirt?']){
  const answer=await f.send(message);assert.equal(f.searches.length,0,message);assert.equal(answer.querySelector('[data-stylist-discovery]'),null,message);
 }
 await f.send('어울리는 색의 셔츠 추천해줘');assert.equal(f.searches.length,1);assert.equal(f.searches[0].conditions.type,'shirt');assert.equal(f.searches[0].flags.requested,true);assert.equal(f.requests.length,0);
});

test('stylist uses the shared size parser and never substitutes unsupported explicit requests',async()=>{
 const f=setup();
 await f.send('검정 티셔츠 XL 추천해줘');
 assert.equal(f.searches.at(-1).conditions.size,'XL');
 await f.send('그 조건에서 사이즈 M으로');
 assert.equal(f.searches.at(-1).conditions.size,'M');
 const before=f.searches.length;
 for(const [message,reason]of [
  ['검정 패딩 추천해주세요',/품목은 현재 검색에서 구분할 수 없습니다/],
  ['초록 셔츠 추천해주세요',/색을 임의의 상품으로 바꾸지 않았습니다/],
  ['나이키 검정 티셔츠 추천해주세요',/브랜드 조건은 현재 자동으로 구분하지 않습니다/],
  ['검정 티셔츠를 추천하지 말아주세요',/요청에 따라 상품을 추천하지 않았습니다/],
  ['검정 티셔츠 사이즈 XL 또는 M',/사이즈는/]
 ]){
  const answer=await f.send(message);
  assert.equal(f.searches.length,before,message);
  assert.equal(answer.querySelector('[data-stylist-discovery]'),null,message);
  assert.match(answer.textContent,reason,message);
 }
 assert.equal(f.requests.length,0);
});

test('other-product button and typed reply keep the accepted conditions and never re-show earlier pages',async()=>{
 const catalog=['https://example.test/1','https://example.test/2','https://example.test/3'];
 const f=setup({results:(_conditions,flags)=>catalog.filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2)});
 let answer=await f.send('남성 검정 출근 바지 20만원 이하 사이즈 M');
 let more=answer.querySelector('[data-stylist-more]');
 assert.ok(more);assert.equal(more.type,'button');assert.equal(f.searches[0].options.cardOnly,true);
 await f.change('budget','150000');
 f.message.value='아직 보내지 않은 입력';
 await more.dispatchEvent({type:'click'});
 assert.equal(f.message.value,'아직 보내지 않은 입력');
 assert.equal(answer.querySelector('[data-stylist-more]'),null);
 assert.deepEqual(f.searches[1].conditions,f.searches[0].conditions);
 assert.deepEqual(Array.from(f.searches[1].flags.excludeProductUrls),catalog.slice(0,2));
 answer=await f.send('다른 거');
 assert.deepEqual(f.searches[2].conditions,f.searches[0].conditions);
 assert.deepEqual(Array.from(f.searches[2].flags.excludeProductUrls),catalog);
 assert.equal(answer.querySelector('[data-stylist-more]'),null);
 assert.equal(answer.textContent.includes('공식 판매처에서 직접 찾기'),false);
 await f.send('그 조건으로 찾아주세요');
 assert.equal(f.searches[3].conditions.budget,150000);
});

test('rapid typed follow-up waits for the current page before excluding its items',async()=>{
 let finish;
 const f=setup({results:(_conditions,flags)=>flags.excludeProductUrls.length?[]:new Promise(resolve=>{finish=resolve;})});
 const first=await f.send('검정 티셔츠 추천해줘');
 assert.equal(first.querySelector('[data-stylist-more]'),null);
 const pending=f.send('다른 거 보여줘');
 await Promise.resolve();
 assert.equal(f.searches.length,1);
 finish(['https://example.test/1']);
 await pending;
 assert.equal(f.searches.length,2);
 assert.deepEqual(Array.from(f.searches[1].flags.excludeProductUrls),['https://example.test/1']);
});


test('a recovered internal retry publishes other-products controls and excludes the real visible page',async()=>{
 const D=require('../assets/product-discovery.js'),snapshot=JSON.parse(read('observed-products.json'));
 for(const first of ['empty','failed']){
  let attempt=0;
  const f=setup({results:(conditions,flags)=>{
   if(attempt++===0){if(first==='failed')throw Error('Simulated offline catalog');return [];}
   return D.search(snapshot,conditions).candidates.map(row=>row.product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2);
  }});
  const bubble=await f.send('검정 티셔츠 추천해줘');assert.equal(bubble.querySelector('[data-stylist-more]'),null);
  f.message.value='아직 보내지 않은 질문';
  await f.views[0].search(f.searches[0].conditions,{...f.searches[0].flags,refresh:true});
  const visible=[...f.views[0].summary().productUrls];assert.ok(visible.length);
  const more=bubble.querySelector('[data-stylist-more]');assert.ok(more);assert.equal(f.message.value,'아직 보내지 않은 질문');
  await more.dispatchEvent({type:'click'});await Promise.resolve();await Promise.resolve();
  assert.deepEqual(Array.from(f.searches.at(-1).flags.excludeProductUrls),visible);
  assert.ok(f.views.at(-1).summary().productUrls.every(url=>!visible.includes(url)));
  assert.equal(f.message.value,'아직 보내지 않은 질문');
 }
});

test('a late retry after conversation clearing cannot restore controls or old seen products',async()=>{
 let attempt=0,finish;
 const f=setup({results:()=>attempt++===0?[]:new Promise(resolve=>{finish=resolve;})});
 const bubble=await f.send('검정 티셔츠 추천해줘');
 const retry=f.views[0].search(f.searches[0].conditions,{...f.searches[0].flags,refresh:true});await Promise.resolve();
 await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
 finish(['https://example.test/stale']);await retry;
 assert.equal(bubble.querySelector('[data-stylist-more]'),null);assert.equal(f.chat.querySelector('[data-stylist-more]'),null);
});


test('color-only replacement refines one known garment, or asks for one without searching', async()=>{
 for(const [request,color]of [['검정 말고 베이지','beige'],['베이지로 바꿔줘','beige'],['베이지로','beige'],['검정 말고 네이비','navy']]){
  const f=setup();
  const incomplete=await f.send(request);
  assert.match(incomplete.textContent,/옷의 종류/);
  assert.equal(f.searches.length,0);
  await f.send('여성 검정 티셔츠 XL 추천해줘');
  await f.send(request);
  assert.equal(f.searches.length,2,request);
  assert.equal(f.searches[1].conditions.type,'tshirt');
  assert.equal(f.searches[1].conditions.color,color);
  assert.equal(f.searches[1].conditions.size,'XL');
  assert.equal(f.searches[1].conditions.gender,'women');
  assert.equal(f.requests.length,0);
 }
});

test('a garment answer completes the earlier explicit color clarification before searching real products',async()=>{
 const data=require('../assets/observed-products.json'),D=require('../assets/product-discovery.js');
 const f=setup({results:(conditions,flags)=>D.search(data,conditions,{now:data.observedAt+1000}).candidates
  .map(row=>row.product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2)});
 const incomplete=await f.send('파랑으로');
 assert.match(incomplete.textContent,/옷의 종류/);
 assert.equal(f.searches.length,0);
 assert.equal(incomplete.querySelector('[data-stylist-discovery]'),null);
 const answer=await f.send('반팔 티셔츠 XL');
 const conditions=f.searches.at(-1).conditions;
 assert.deepEqual([conditions.color,conditions.sleeve,conditions.type,conditions.size],['blue','short','tshirt','XL']);
 assert.match(answer.textContent,/파랑 반팔 티셔츠.*사이즈: XL/);
 assert.deepEqual(f.views.at(-1).summary().productUrls,[data.products.find(product=>product.variantId==='217722766').productUrl]);
 assert.equal(f.requests.length,0);
});

for(const color of ['파랑','blue'])test(`standalone color ${color} waits for a garment and retains the exact requested option`,async()=>{
 const data=require('../assets/observed-products.json'),D=require('../assets/product-discovery.js');
  const f=setup({results:(conditions,flags)=>D.search(data,conditions,{now:data.observedAt+1000}).candidates
   .map(row=>row.product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2)});
  const question=await f.send(color);
  assert.equal(f.searches.length,0,color);
  assert.equal(question.querySelector('[data-stylist-discovery]'),null,color);
  await f.send('반팔 티셔츠 XL');
  const current=f.searches.at(-1).conditions;
  assert.deepEqual([current.color,current.sleeve,current.type,current.size],['blue','short','tshirt','XL'],color);
  assert.deepEqual(f.views.at(-1).summary().productUrls,[data.products.find(product=>product.variantId==='217722766').productUrl]);
  await f.send('검정');
  const changed=f.searches.at(-1).conditions;
  assert.deepEqual([changed.color,changed.sleeve,changed.type,changed.size],['black','short','tshirt','XL']);
  assert.equal(f.requests.length,0);
});

test('verified color and explicit size complete a missing-garment clarification',async()=>{
 for(const [messages,color,size]of [
  [['XL'],'any','XL'],[['사이즈 XL'],'any','XL'],
  [['파랑 XL'],'blue','XL'],[['파랑으로','XL'],'blue','XL'],
  [['사이즈 XL','파랑으로'],'blue','XL'],[['blue instead of black','size XL'],'blue','XL']
 ]){
  const f=setup();
  for(const message of messages){
   const question=await f.send(message);
   assert.match(question.textContent,/옷의 종류/,message);
   assert.equal(question.querySelector('[data-stylist-discovery]'),null,message);
   assert.equal(f.searches.length,0,message);
  }
  await f.send('반팔 티셔츠');
  const current=f.searches.at(-1).conditions;
  assert.deepEqual([current.color,current.size,current.type,current.sleeve],
   [color,size,'tshirt','short'],messages.join(' -> '));
  assert.equal(f.requests.length,0);
 }
});

test('partial requests keep sleeves until a compatible garment is supplied or the request is cleared',async()=>{
 for(const [parts,garment,color,sleeve]of [
  [['파랑 반팔'],'티셔츠 XL','blue','short'],
  [['파랑으로','반팔','XL'],'티셔츠','blue','short'],
  [['navy long-sleeve','size XL'],'shirt','navy','long'],
  [['파랑 긴팔','검정으로'],'반팔 티셔츠 XL','black','short'],
  [['파랑 반팔'],'청바지 XL','blue','any'],
  [['파랑 반팔','조건 초기화'],'티셔츠 XL','any','any']
 ]){
  const f=setup();
  for(const part of parts)await f.send(part);
  assert.equal(f.searches.length,0,parts.join(' → '));
  await f.send(garment);
  const current=f.searches.at(-1).conditions;
  assert.deepEqual([current.color,current.sleeve,current.size],[color,sleeve,'XL'],parts.join(' → '));
  await f.send('가디건');
  assert.equal(f.searches.at(-1).conditions.sleeve,'any');
  assert.equal(f.requests.length,0);
 }
});

test('new explicit color and size override clarification values and a completed search consumes them',async()=>{
 const direct=setup();
 await direct.send('파랑 XL');await direct.send('검정 반팔 티셔츠 M');
 assert.deepEqual([direct.searches.at(-1).conditions.color,direct.searches.at(-1).conditions.size],['black','M']);
 const staged=setup();
 for(const message of ['파랑 XL','검정으로','사이즈 M'])await staged.send(message);
 assert.equal(staged.searches.length,0);
 await staged.send('반팔 티셔츠');
 assert.deepEqual([staged.searches.at(-1).conditions.color,staged.searches.at(-1).conditions.size],['black','M']);
 await staged.send('셔츠');
 assert.deepEqual([staged.searches.at(-1).conditions.color,staged.searches.at(-1).conditions.size||''],['any','']);
});

test('clearing, rejected requests and unrelated advice discard unfinished color and size',async()=>{
 for(const interruption of [
  '조건 초기화','처음부터 다시','clear-button',
  '검정 티셔츠를 추천하지 말아주세요','초록 반팔 티셔츠 XL',
  '나이키 검정 티셔츠 추천해주세요','파랑 또는 검정','티셔츠 세탁 방법을 설명해주세요'
 ]){
  const f=setup();await f.send('파랑 XL');
  if(interruption==='clear-button')await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
  else await f.send(interruption);
  assert.equal(f.searches.length,0,interruption);
  await f.send('반팔 티셔츠');
  const current=f.searches.at(-1).conditions;
  assert.deepEqual([current.color,current.size||''],['any',''],interruption);
  assert.equal(f.requests.length,0);
 }
});

test('form validation failure cannot restore an unfinished clarification on a later request',async()=>{
 const f=setup();await f.send('파랑 XL');
 await f.change('budget','-1');await f.send('반팔 티셔츠');
 assert.equal(f.searches.length,0);
 await f.change('budget','');await f.send('반팔 티셔츠');
 assert.deepEqual([f.searches.at(-1).conditions.color,f.searches.at(-1).conditions.size||''],['any','']);
});


test('natural Korean and English color replacements search the requested color, never the rejected one', async()=>{
 const phrases=['검정 대신 베이지 티셔츠 추천해줘','검정 말고 베이지 티셔츠 추천해줘',
  '그럼 베이지로','베이지로 부탁해요','beige instead of black','beige T-shirt rather than black'];
 for(const message of phrases){
  const f=setup();
  await f.send('여성 검정 티셔츠 XL 추천해줘');
  await f.send(message);
  assert.equal(f.searches.length,2,message);
  assert.equal(f.searches[1].conditions.color,'beige',message);
  assert.equal(f.searches[1].conditions.type,'tshirt',message);
  assert.equal(f.searches[1].conditions.size,'XL',message);
  assert.equal(f.searches[1].conditions.gender,'women',message);
 }
 const fresh=setup();
 await fresh.send('검정 대신 베이지 티셔츠 추천해줘');
 assert.equal(fresh.searches[0].conditions.color,'beige');
 for(const message of ['black or blue instead of size XL','검정 대신 나이키 베이지 티셔츠 추천해줘',
  '검정 대신 빨간 티셔츠 추천해줘','검정 대신 베이지 티셔츠 XL 또는 M 추천해줘',
  '검정 대신 베이지 티셔츠를 추천하지 말아주세요']){
  const f=setup();
  await f.send('검정 티셔츠 추천해줘'); await f.send(message);
  assert.equal(f.searches.length,1,message);
 }
});

test('natural Korean color particles do not lose the current garment and size',async()=>{
 const f=setup();
 for(const [phrase,color] of [
  ['그럼 파랑으로','blue'],['파란색으로 부탁해요','blue'],
  ['검정 말고 파랑으로 바꿔줘','blue'],['회색으로','grey']
 ]){
  await f.send('검정 티셔츠 XL 추천해줘');
  const before=f.searches.length;
  await f.send(phrase);
  assert.equal(f.searches.length,before+1,phrase);
  const result=f.searches.at(-1).conditions;
  assert.equal(result.color,color,phrase);assert.equal(result.type,'tshirt');assert.equal(result.size,'XL');
 }
 const fresh=setup();
 const reply=await fresh.send('파랑으로');
 assert.match(reply.textContent,/찾는 옷의 종류나 용도/);
 assert.equal(fresh.searches.length,0);
 assert.equal(fresh.requests.length,0);
});

test('stylist sends only sleeve-matching real IDs and keeps conditions in follow-ups',async()=>{
 const catalog=require('../assets/observed-products.json'),D=require('../assets/product-discovery.js');
 const matched=({conditions,flags})=>D.search(catalog,conditions,{now:catalog.observedAt+1000})
  .candidates.map(({product})=>product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2);
 const f=setup({results:(conditions,flags)=>matched({conditions,flags})});
 let reply=await f.send('black short-sleeve T-shirt XL');
 assert.match(reply.textContent,/검정 반팔 티셔츠/);
 assert.ok(f.views.at(-1).summary().productUrls.some(url=>url.endsWith('variant=330289201')));
 await f.send('다른 거');
 assert.equal(f.searches.at(-1).conditions.sleeve,'short');
 assert.equal(f.searches.at(-1).flags.excludeProductUrls.length,2);
 reply=await f.send('긴팔로');
 assert.match(reply.textContent,/검정 긴팔 티셔츠/);
 assert.deepEqual(f.views.at(-1).summary().productUrls,[]);
 assert.equal(f.searches.at(-1).conditions.color,'black');
 assert.equal(f.searches.at(-1).conditions.type,'tshirt');
 assert.equal(f.searches.at(-1).conditions.size,'XL');
 assert.equal(f.requests.length,0);
 const fresh=setup({results:(conditions,flags)=>matched({conditions,flags})});
 await fresh.send('흰 긴팔 셔츠');
 assert.deepEqual(fresh.views.at(-1).summary().productUrls,['https://www.29cm.co.kr/products/3423465']);
});

test('combined live-data controls preserve blue XL and sleeve intent across natural follow-ups',async()=>{
 const catalog=require('../assets/observed-products.json'),D=require('../assets/product-discovery.js');
 const f=setup({results:(conditions,flags)=>D.search(catalog,conditions,{now:catalog.observedAt+1000})
  .candidates.map(({product})=>product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2)});
 const current=()=>f.searches.at(-1).conditions;
 const variants=()=>f.views.at(-1).summary().productUrls.map(url=>new URL(url).searchParams.get('variant'));
 for(const change of ['그럼 파랑으로','검정 말고 파랑으로 바꿔줘']){
  await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
  await f.send('검정 반팔 티셔츠 XL 추천해줘');
  assert.ok(variants().includes('330289201'));
  let answer=await f.send(change);
  assert.match(answer.textContent,/파랑 반팔 티셔츠/);
  assert.deepEqual(variants(),['217722766']);
  assert.equal(current().sleeve,'short');assert.equal(current().size,'XL');
  await f.send('다른 거');
  assert.deepEqual(variants(),[]);
  assert.equal(current().color,'blue');assert.equal(current().sleeve,'short');assert.equal(current().size,'XL');
  answer=await f.send('긴팔로');
  assert.match(answer.textContent,/파랑 긴팔 티셔츠/);
  assert.deepEqual(variants(),[]);
  assert.equal(current().color,'blue');assert.equal(current().sleeve,'long');assert.equal(current().size,'XL');
 }
 assert.equal(f.requests.length,0);
});

test('verified 29CM beige short sleeves retain M after a color change without inventing XL or long sleeves',async()=>{
 const catalog=require('../assets/observed-products.json'),D=require('../assets/product-discovery.js');
 const exact='https://www.29cm.co.kr/products/3239399';
 const f=setup({results:(conditions,flags)=>D.search(catalog,conditions,{now:catalog.observedAt+1000})
  .candidates.map(({product})=>product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url)).slice(0,2)});
 const links=()=>f.views.at(-1).summary().productUrls;
 await f.send('검정 반팔 티셔츠 M 추천해줘');
 assert.ok(links().some(url=>url.endsWith('variant=330289195')));
 await f.send('베이지로');
 assert.equal(f.searches.at(-1).conditions.size,'M');
 assert.equal(f.searches.at(-1).conditions.sleeve,'short');
 assert.deepEqual(links(),[exact]);
 await f.send('다른 거');
 assert.deepEqual(links(),[]);
 for(const [request,expected] of [
  ['베이지 반팔 티셔츠 M',[exact]],
  ['베이지 반팔 티셔츠 S',[]],
  ['베이지 반팔 티셔츠 XL',[]],
  ['베이지 긴팔 티셔츠 M',[]]
 ]){
  await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
  await f.send(request);
  assert.deepEqual(links(),expected,request);
 }
 const beige=catalog.products.find(row=>row.id==='29cm-3239399');
 assert.equal(beige.stock,'in_stock');
 assert.deepEqual(beige.sizes,['M']);
 assert.equal(beige.price,46800);
 assert.equal(f.requests.length,0);
});

test('explicit unisex keeps only supported options through typed and dropdown flows',async()=>{
 const D=require('../assets/product-discovery.js'), snapshot=JSON.parse(read('observed-products.json'));
 const opts={results:conditions=>D.search(snapshot,conditions).candidates.map(x=>x.product.productUrl)};
 const black='variant=330289201', blue='variant=217722766';
 for(const source of ['ko','en','control']){
  const f=setup(opts);
  if(source==='control')await f.change('gender','unisex');
  await f.send(source==='control'?'유니섹스':source==='en'?'unisex':'공용');
  assert.equal(f.searches.length,0);
  const answer=await f.send(source==='control'?'검정 반팔 티셔츠 XL':source==='en'?'unisex black short-sleeve T-shirt XL':'공용 검정 반팔 티셔츠 XL');
  assert.equal(f.searches.at(-1).conditions.gender,'unisex');
  assert.match(answer.textContent,/유니섹스/);
  assert.equal(f.views.at(-1).summary().productUrls.length,1);
  assert.ok(f.views.at(-1).summary().productUrls[0].endsWith(black));
  await f.send('그럼 파랑으로');
  const {gender,color,sleeve,size}=f.searches.at(-1).conditions;
  assert.deepEqual({gender,color,sleeve,size},{gender:'unisex',color:'blue',sleeve:'short',size:'XL'});
  assert.equal(f.views.at(-1).summary().productUrls.length,1);
  assert.ok(f.views.at(-1).summary().productUrls[0].endsWith(blue));
  await f.send('다른 거');
  assert.equal(f.searches.at(-1).conditions.gender,'unisex');
 }
 const f=setup(opts);
 await f.send('유니섹스 네이비 가디건');
 assert.equal(f.views.at(-1).summary().productUrls.length,0);
 await f.send('전체 컬렉션');
 assert.equal(f.searches.at(-1).conditions.gender,'all');
 assert.match(f.views.at(-1).summary().productUrls[0],/4145774$/);
});

test('explanation reads the last settled results without a search or reset of fresh and seen matches',async()=>{
 const D=require('../assets/product-discovery.js'), snapshot=JSON.parse(read('observed-products.json'));
 const f=setup({results:(conditions,flags)=>D.search(snapshot,conditions).candidates.map(x=>x.product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url))});
 assert.match((await f.send('왜?')).textContent,/최근 검색에서 설명할 일치 상품이 없습니다/);
 assert.equal(f.searches.length,0);
 await f.send('검정 반팔 티셔츠 XL');
 const seen=f.views.at(-1).summary().productUrls;
 assert.ok(seen.some(url=>url.endsWith('variant=330289201')));
 for(const text of ['왜 추천했어요?','추천 이유 알려줘','why this?']){
  assert.match((await f.send(text)).textContent,/Fixture 0.*사이즈 표기 일치: XL.*실제 착용감.*확인하지 못했습니다/);
  assert.equal(f.searches.length,1);
  assert.deepEqual(f.views.at(-1).summary().productUrls,seen);
 }
 await f.send('다른 거');
 assert.deepEqual(new Set(f.searches.at(-1).flags.excludeProductUrls),new Set(seen));
 assert.match((await f.send('왜?')).textContent,/이미 모두 보여드렸습니다.*설명할 새 상품은 없습니다.*검정 반팔 티셔츠 · XL/);
 await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
 assert.match((await f.send('why this?')).textContent,/설명할 일치 상품이 없습니다/);
 assert.equal(f.searches.length,2);
 assert.equal(f.requests.length,0);
});

test('why during a pending new search cannot describe older cards',async()=>{
 let release;
 const wait=new Promise(resolve=>{release=resolve;});
 const f=setup({results:conditions=>conditions.color==='blue'?wait:['https://example.invalid/old']});
 await f.send('검정 반팔 티셔츠 XL');
 await f.send('파랑 반팔 티셔츠 XL');
 const loading=await f.send('왜?');
 assert.match(loading.textContent,/아직 불러오는 중/);
 assert.doesNotMatch(loading.textContent,/Fixture/);
 assert.equal(f.searches.length,2);
 release([]);await Promise.resolve();await Promise.resolve();
 assert.match((await f.send('왜?')).textContent,/현재 조건에 일치하는 확인 상품이 없어 설명할 추천이 없습니다/);
});

test('typed reset discards the garment, edits and pagination, not analysis consent',async()=>{
 for(const command of ['조건 초기화','처음부터 다시','start over','reset filters']){
  const f=setup({results:()=>['https://example.invalid/black-xl']});
  const consent=f.document.querySelector('#stylist-analysis-consent');
  consent.checked=true;await consent.dispatchEvent({type:'change'});
  f.form.elements.shoulderHipRatio.value='1.37';f.form.elements.legTorsoRatio.value='1.42';
  await f.change('budget','50000');await f.change('category','tops');
  await f.send('검정 반팔 티셔츠 XL');await f.send('왜?');
  assert.match((await f.send(command)).textContent,/추천 조건을 초기화했습니다/);
  assert.equal(f.form.elements.budget.value,'');assert.equal(f.form.elements.category.value,'all');
  assert.equal(consent.checked,true);assert.equal(f.form.elements.shoulderHipRatio.value,'1.37');
  assert.equal(f.form.elements.legTorsoRatio.value,'1.42');assert.equal(f.form.elements.shoulderHipRatio.disabled,false);
  assert.equal(f.views[0].target.isConnected,false);assert.equal(f.chat.querySelector('[data-stylist-more]'),null);
  assert.equal(f.chat.querySelector('[data-stylist-conditions]'),null);
  assert.match((await f.send('왜?')).textContent,/설명할 일치 상품이 없습니다/);
  assert.match((await f.send('다른 거')).textContent,/찾는 옷의 종류나 용도/);
  assert.match((await f.send('베이지로')).textContent,/찾는 옷의 종류나 용도/);
  assert.equal(f.searches.length,1);
  await f.send('흰 셔츠');
  const {size,budget,sleeve,color}=f.searches.at(-1).conditions;
  assert.deepEqual({size,budget,sleeve,color},{size:'',budget:null,sleeve:'any',color:'white'});
  assert.equal(f.searches.at(-1).flags.excludeProductUrls.length,0);
  await f.document.querySelector('#stylist-clear').dispatchEvent({type:'click'});
  assert.equal(consent.checked,false);assert.equal(f.form.elements.shoulderHipRatio.value,'');
 }
});

test('reset invalidates pending result and language switch cannot restore old conditions',async()=>{
 let release;
 const f=setup({results:()=>new Promise(resolve=>{release=resolve;})});
 await f.send('검정 반팔 티셔츠 XL');
 await f.send('조건 초기화');
 f.window.A1I18n.language='en';
 await f.document.dispatchEvent({type:'a1:language-changed'});
 release(['https://example.invalid/late']);
 await Promise.resolve();await Promise.resolve();
 assert.equal(f.chat.querySelector('[data-stylist-discovery]'),null);
 assert.equal(f.chat.querySelector('[data-stylist-more]'),null);
 await f.send('show more');
 assert.equal(f.searches.length,1);
});

test('combined color, size alias and sleeve changes retain the garment without broadening',async()=>{
 const data=require('../assets/observed-products.json'),discovery=require('../assets/product-discovery.js');
 const f=setup({results:(conditions,flags)=>discovery.search(data,conditions).candidates
  .map(row=>row.product.productUrl).filter(url=>!flags.excludeProductUrls.includes(url))});
 await f.send('검정 반팔 티셔츠 M');
 let answer=await f.send('검정 말고 파랑 X-Large로');
 assert.match(answer.textContent,/파랑 반팔 티셔츠.*사이즈: XL/);
 assert.deepEqual(f.views.at(-1).summary().productUrls.map(url=>new URL(url).searchParams.get('variant')),['217722766']);
 await f.send('다른 거');
 assert.equal(f.views.at(-1).summary().productUrls.length,0);
 await f.send('네이비 긴팔로');
 const conditions=f.searches.at(-1).conditions;
 assert.deepEqual([conditions.type,conditions.color,conditions.size,conditions.sleeve],['tshirt','navy','XL','long']);
 assert.equal(f.views.at(-1).summary().productUrls.length,0);
 answer=await f.send('왜 추천했어');
 assert.match(answer.textContent,/일치하는 확인 상품이 없어.*네이비 긴팔 티셔츠 · XL/);
 await f.send('파랑이나 베이지 XL로');
 assert.equal(f.searches.at(-1).conditions.color,'navy');
});

test('size and comfort refinement preserve a named cut and keep 080 distinct from body measurements',async()=>{
 const f=setup();
 assert.match((await f.send('사이즈 080 추천해줘')).textContent,/옷의 종류나 용도/);
 assert.equal(f.searches.length,0);
 await f.send('출근용 검정 세미와이드 슬랙스 추천해줘');
 await f.send('사이즈는 080');
 await f.send('신축성 좋은 걸 추천해줘');
 assert.deepEqual([f.searches.at(-1).conditions.type,f.searches.at(-1).conditions.fit,f.searches.at(-1).conditions.size],['slacks','semiwide','080']);
 assert.equal(f.searches.at(-1).flags.preferences.comfort,'stretch');
 await f.send('좀 더 편하게');
 await f.send('다른 거');
 assert.equal(f.searches.at(-1).conditions.fit,'semiwide');
 assert.equal(f.searches.at(-1).flags.preferences.comfort,'stretch');
 await f.send('루즈핏으로 바꿔줘');
 assert.equal(f.searches.at(-1).conditions.fit,'relaxed');
 assert.equal(f.searches.at(-1).conditions.size,'080');
});
