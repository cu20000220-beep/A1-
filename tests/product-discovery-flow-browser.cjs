'use strict';
// Private routed metadata fixtures only; no fictional retail items are published.
// Real merchant responses and native Safari are not certified by these tests.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),origin='https://discovery-flow.a1fashion.pages.dev',out='/workspace/work/product-discovery-flow';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
function fixture(){const now=Date.now()-1000;const base={brand:'PRIVATE TEST FACT',retailerName:'PRIVATE TEST ONLY',type:'slacks',category:'bottoms',color:'black',gender:'men',fit:'relaxed',price:44900,currency:'KRW',priceKind:'page-observation',priceNote:'Private synthetic test observation; never published.',sizes:['M'],checkedAt:now,stock:'unknown',imageUrl:null,imageRights:'unverified',fittingRights:'unverified',sourceNote:'PRIVATE ROUTE FIXTURE ONLY',observedFeatures:['PRIVATE TEST']};const rows=[
 {id:'SYNTHETIC-OBSERVATION-1',name:'PRIVATE TEST BLACK SLACKS',productUrl:'https://www.musinsa.com/products/1168906'},
 {id:'SYNTHETIC-OBSERVATION-2',name:'PRIVATE TEST UNKNOWN PRICE',productUrl:'https://www.musinsa.com/products/4644434',price:null,priceKind:'unconfirmed',stock:'in_stock',checkedAt:now-25*60*60*1000},
 {id:'SYNTHETIC-OBSERVATION-3',name:'PRIVATE TEST OVER BUDGET',productUrl:'https://www.29cm.co.kr/products/3423465',price:160000},
 {id:'SYNTHETIC-OBSERVATION-4',name:'PRIVATE TEST WHITE SHIRT',productUrl:'https://www.29cm.co.kr/products/3487996',type:'shirt',category:'tops',color:'white',price:15900,stock:'in_stock'}
 ];return{version:1,observedAt:now,products:rows.map(p=>({...base,...p,sourceUrl:p.productUrl}))};}
function approvedFixture(){
 const now=Date.now()-1000;
 const base={approvalId:'PRIVATE-APPROVAL',brand:'PRIVATE TEST GARMENT',category:'bottoms',type:'slacks',color:'black',gender:'men',styles:[],occasions:[],tags:[],sizes:['M'],sizeChart:null,sourceVerified:true,imageUrl:origin+'/assets/placeholder.svg',checkedAt:now,expiresAt:now+3600000,stock:'in_stock'};
 const products=[
  // Same comfort evidence. The one-second freshness tie-break initially puts
  // STRAIGHT first so a later change must come from the consented body profile.
  {id:'PRIVATE-STRAIGHT',name:'PRIVATE STRAIGHT SLACKS',fit:'straight',stretch:'moderate',price:39000,currency:'KRW',retailerName:'PRIVATE KR SELLER',productUrl:'https://kr-retail.example/products/straight',sourceUrl:'https://kr-retail.example/catalog',shippingCountries:['KR']},
  {id:'PRIVATE-ROOMY',checkedAt:now-1000,name:'PRIVATE ROOMY SLACKS',fit:'relaxed',price:42000,currency:'KRW',retailerName:'PRIVATE INTERNATIONAL SELLER',productUrl:'https://international-retail.example/products/roomy',sourceUrl:'https://international-retail.example/catalog',shippingCountries:['KR','US']},
  {id:'PRIVATE-USD',name:'PRIVATE USD SLACKS',fit:'relaxed',price:49,currency:'USD',retailerName:'PRIVATE INTERNATIONAL SELLER',productUrl:'https://international-retail.example/products/usd',sourceUrl:'https://international-retail.example/catalog',shippingCountries:['US']}
 ];
 return {version:1,generatedAt:now,products:products.map(product=>({...base,...product}))};
}
function csp(relative){if(relative!=='stylist.html')return undefined;return fs.readFileSync(path.join(root,'_headers'),'utf8').split('/stylist*\n')[1].split('\n\n')[0].match(/Content-Security-Policy:\s*(.*)/)[1];}
async function prepare(browser,profile,{mode='normal',published=false,delayed=false,approved}={}){
 const context=await browser.newContext({viewport:{width:profile.width,height:1180},hasTouch:true,isMobile:true,locale:profile.lang==='ko'?'ko-KR':'en-US'}),calls=[],errors=[],violations=[];
 let allowMerchant=null,failed=mode==='error',release,started,delayedOnce=false;
 const gate=new Promise(r=>release=r),seen=new Promise(r=>started=r);const data=published?JSON.parse(fs.readFileSync(path.join(root,'assets/observed-products.json'),'utf8')):mode==='empty'?{version:1,observedAt:Date.now()-1000,products:[]}:fixture();
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());assert.equal(req.method(),'GET');calls.push(u.href);assert.ok(!u.pathname.startsWith('/api/'));
  if(u.origin!==origin){assert.equal(req.isNavigationRequest(),true);assert.equal(u.href,allowMerchant);await route.fulfill({contentType:'text/html',body:'<!doctype html><title>PRIVATE INTERCEPTED NAVIGATION</title>Retailer acceptance not tested.'});return;}
  for(const[k,v]of u.searchParams){assert.equal(k,'v');assert.match(v,/^[a-z0-9-]+$/);}
  if(u.pathname==='/assets/product-images.json'){await route.fulfill({contentType:'application/json',body:JSON.stringify({version:1,authorization:null,products:[]})});return;}
  if(approved&&u.pathname==='/assets/approved-products.json'){await route.fulfill({contentType:'application/json',body:JSON.stringify(approved)});return;}
  if(u.pathname==='/assets/observed-products.json'){if(delayed&&!delayedOnce){delayedOnce=true;started();await gate;}if(failed){await route.fulfill({status:503,contentType:'application/json',body:'{}'});return;}await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});return;}
  if(u.pathname==='/stylist.html'){await route.fulfill({status:308,headers:{Location:'/stylist'},body:''});return;}
  const rel=u.pathname==='/'?'index.html':u.pathname==='/stylist'?'stylist.html':u.pathname.slice(1),full=path.resolve(root,rel);assert.ok(full.startsWith(root+'/'));
  if(rel==='favicon.ico'&&!fs.existsSync(full)){await route.fulfill({status:204,body:''});return;}
  await route.fulfill({body:fs.readFileSync(full),contentType:mime[path.extname(full)]||'application/octet-stream',...(csp(rel)?{headers:{'Content-Security-Policy':csp(rel)}}:{})});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.exposeFunction('onDiscoveryCsp',v=>violations.push(v));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.onDiscoveryCsp(e.effectiveDirective)));
 return{context,page,calls,errors,violations,data,seen,release,unfail(){failed=false;},merchant(url){allowMerchant=url;}};
}
async function searchMain(page,text){await page.locator('#shopping-query').fill(text);await page.locator('#shopping-search-form button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#shopping-discovery')?.dataset.state==='ready');}
async function sendStylist(page,text){await page.locator('#stylist-message').fill(text);await page.locator('#stylist-send').click();await page.waitForFunction(()=>!document.querySelector('#stylist-send').disabled&&['ready','unsupported'].includes(Array.from(document.querySelectorAll('#stylist-chat [data-stylist-discovery]')).at(-1)?.dataset.state));return page.locator('[data-stylist-discovery]').last();}
(async()=>{assert.ok(fs.existsSync(path.join(root,'assets/observed-products.json')),'The final flow check requires the actual public observations snapshot.');const browser=await chromium.launch({executablePath:process.env.A1_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),report={merchantAcceptanceVerified:false,nativeSafari:false,cases:[]};
try{
 for(const profile of[{width:820,lang:'ko'},{width:390,lang:'en'}]){
  const trial=await prepare(browser,profile),{page}=trial;await page.goto(origin+'/',{waitUntil:'networkidle'});await page.evaluate(l=>A1I18n.setLanguage(l),profile.lang);
  await searchMain(page,'남성 검정 슬랙스 5만원 이하');const section=page.locator('#shopping-discovery'),official=section.locator('[data-discovery-official]');
  assert.equal(await section.locator('[data-discovery-id]').count(),2);
  assert.equal(await official.locator('[data-discovery-id="SYNTHETIC-OBSERVATION-1"]').count(),1,'unknown stock permits a recommendation');
  assert.match(await section.locator('[data-discovery-price-unconfirmed] [data-discovery-budget-unconfirmed]').innerText(),profile.lang==='ko'?/예산 충족 여부 미확정/:/budget match unconfirmed/);
  assert.equal(await section.locator('img').count(),0);assert.equal(await section.locator('[data-discovery-fit],[data-catalog-fit],[data-avatar-garment],[data-avatar-sample]').count(),0);assert.match(await section.innerText(),/44,900/);
  assert.match(await section.locator('[data-discovery-stock="unknown"]').innerText(),profile.lang==='ko'?/재고 미확인/:/stock (?:unknown|unconfirmed)/i);
  assert.match(await section.locator('[data-discovery-stock="stale"]').innerText(),profile.lang==='ko'?/이전 재고 기록 · 현재 재고 미확인/:/earlier stock record · current stock (?:unknown|unconfirmed)/i);
  const link=section.locator('[data-discovery-buy="SYNTHETIC-OBSERVATION-1"]');assert.equal(await link.getAttribute('href'),'https://www.musinsa.com/products/1168906');assert.equal(await link.getAttribute('referrerpolicy'),'no-referrer');
  await link.evaluate(a=>{a.href='https://www.musinsa.com/products/9999999';});await link.click();assert.equal(new URL(page.url()).origin,origin,'tampering must not navigate');await link.evaluate(a=>{a.href='https://www.musinsa.com/products/1168906';});await link.evaluate(a=>a.click());assert.equal(new URL(page.url()).origin,origin,'synthetic clicks must not navigate');
  await page.locator('#shopping-query').fill('010-1234-5678 연락처');await page.locator('#shopping-search-form button[type=submit]').click();assert.equal(await section.isVisible(),false);assert.equal(await section.locator('[data-discovery-id]').count(),0,'invalid input must erase old candidates');
  await searchMain(page,'여성 흰색 셔츠 3만원 이하');assert.equal(await section.locator('[data-discovery-id]').count(),0,'collection mismatch does not broaden search');
  await searchMain(page,'남성 흰색 셔츠 3만원 이하');assert.equal(await official.locator('[data-discovery-id]').count(),1);assert.match(await section.innerText(),/WHITE SHIRT/);
  await page.locator('#shopping-currency').evaluate(el=>{const details=el.closest('details');if(details)details.open=true;});await page.locator('#shopping-currency').selectOption('USD');await page.waitForFunction(()=>['unsupported','cleared'].includes(document.querySelector('#shopping-discovery').dataset.state));assert.equal(await section.locator('[data-discovery-id]').count(),0,'no invented currency conversion');
  await page.locator('#shopping-currency').selectOption('KRW');await searchMain(page,'남성 검정 슬랙스 5만원 이하');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await section.screenshot({path:path.join(out,'main-'+profile.lang+'-'+profile.width+'.png')});
  assert.equal(trial.calls.filter(u=>new URL(u).pathname==='/assets/observed-products.json').length,1,'one static metadata GET per page, no search payload requests');
  await page.goto(origin+'/stylist',{waitUntil:'networkidle'});await page.evaluate(l=>A1I18n.setLanguage(l),profile.lang);let answer=await sendStylist(page,'남성 검정 슬랙스 5만원 이하');assert.equal(await answer.locator('[data-discovery-id]').count(),2);assert.equal(await answer.locator('img').count(),0);assert.equal(await page.locator('.stylist-product').count(),0,'observed facts never masquerade as approved feed products');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await answer.screenshot({path:path.join(out,'stylist-'+profile.lang+'-'+profile.width+'.png')});await page.locator('#stylist-clear').click();assert.equal(await page.locator('[data-stylist-discovery]').count(),0);
  // The same product snapshot and query must not ignore consented body proportions.
  await page.locator('details.stylist-analysis > summary').click();
  await page.locator('#stylist-analysis-consent').check();
  await page.locator('[name=shoulderHipRatio]').fill('1.37');
  await page.locator('[name=legTorsoRatio]').fill('1.42');
  answer=await sendStylist(page,'남성 검정 슬랙스 5만원 이하');
  assert.equal(await answer.locator('[data-discovery-id]').count(),2);
  assert.equal(await answer.locator('[data-proportion-reasons]').count(),2,'consented profile must reach the observed-product ranking');
  await page.locator('#stylist-analysis-consent').uncheck();
  assert.equal(await page.locator('[data-stylist-discovery]').count(),0,'revocation must remove personalized results');
  await page.locator('#stylist-analysis-consent').check();
  await page.locator('[name=shoulderHipRatio]').fill('0.8');
  await page.locator('[name=legTorsoRatio]').fill('1.95');
  answer=await sendStylist(page,'남성 검정 슬랙스 5만원 이하');
  assert.equal(await answer.locator('[data-proportion-evidence="unconfirmed"]').count(),2,'weakly documented candidates do not claim a body match');
  assert.equal(await answer.locator('[data-proportion-reasons]').count(),0,'a different profile cannot claim the same body evidence');
  await page.locator('#stylist-analysis-consent').uncheck();
  answer=await sendStylist(page,'남성 검정 슬랙스 5만원 이하');
  assert.equal(await answer.locator('[data-discovery-id]').count(),2,'generic results remain available after revocation');
  assert.equal(await answer.locator('[data-proportion-reasons]').count(),0);
  await page.locator('#stylist-clear').click();
  assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['a1-fashion:language']);assert.deepEqual(trial.errors,[]);assert.deepEqual(trial.violations,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  for(const url of trial.calls)assert.doesNotMatch(url,/010-1234|shoulderHipRatio|legTorsoRatio|metrics|base64/);
  await page.goto(origin+'/',{waitUntil:'networkidle'});await searchMain(page,'남성 검정 슬랙스 5만원 이하');const genuine=page.locator('[data-discovery-buy="SYNTHETIC-OBSERVATION-1"]').first();trial.merchant(await genuine.getAttribute('href'));await genuine.click();assert.equal(page.url(),'https://www.musinsa.com/products/1168906');report.cases.push({profile,privateFixtures:true,mainAndStylist:true,noImages:true,noPaidAPI:true,guardedDirectNavigation:true});await trial.context.close();
 }
 {const trial=await prepare(browser,{width:744,lang:'ko'},{approved:approvedFixture()}),{page}=trial;
  await page.goto(origin+'/stylist',{waitUntil:'networkidle'});
  const answer=async()=>{await sendStylist(page,'남성 검정 슬랙스 M 사이즈 5만원 이하');return page.locator('.stylist-message:has([data-stylist-discovery])').last();};
  let reply=await answer();assert.equal(await reply.locator('[data-discovery-approved-buy]').first().getAttribute('data-discovery-approved-buy'),'PRIVATE-STRAIGHT');
  await page.locator('details.stylist-analysis > summary').click();await page.locator('#stylist-analysis-consent').check();
  await page.locator('[name=shoulderHipRatio]').fill('1.37');await page.locator('[name=legTorsoRatio]').fill('1.42');
  reply=await answer();assert.equal(await reply.locator('[data-discovery-approved-buy]').first().getAttribute('data-discovery-approved-buy'),'PRIVATE-ROOMY','verified relaxed fit moves ahead when the consented body evidence supports it');
  assert.equal(await reply.locator('[data-approved-recommendation] [data-proportion-reasons]').count(),1);assert.match(await reply.locator('[data-approved-recommendation] [data-proportion-reasons]').innerText(),/어깨.*골반/);
  await page.evaluate(()=>A1I18n.setLanguage('en'));await page.waitForFunction(()=>document.querySelector('[data-approved-recommendation] [data-proportion-reasons]')?.textContent.includes('Shoulder'));
  assert.equal(await reply.locator('[data-discovery-approved-buy]').first().getAttribute('data-discovery-approved-buy'),'PRIVATE-ROOMY','language rerender keeps the private profile');
  await page.locator('[name=shoulderHipRatio]').fill('0.8');await page.locator('[name=legTorsoRatio]').fill('1.95');
  reply=await answer();assert.equal(await reply.locator('[data-discovery-approved-buy]').first().getAttribute('data-discovery-approved-buy'),'PRIVATE-STRAIGHT','a second profile chooses the documented straight fit');
  await page.locator('#stylist-analysis-consent').uncheck();
  assert.equal(await page.locator('[data-stylist-catalog-proportions],[data-proportion-reasons]').count(),0);
  await page.locator('details.stylist-preferences > summary').click();await page.locator('[name=currency]').selectOption('USD');await page.locator('[name=destination]').selectOption('US');await page.locator('[name=budget]').fill('60');
  await sendStylist(page,'men black slacks size M');
  const foreign=page.locator('.stylist-message:has([data-stylist-discovery])').last().locator('[data-discovery-approved-buy]');
  assert.equal(await foreign.count(),1);assert.equal(await foreign.getAttribute('href'),'https://international-retail.example/products/usd');
  assert.match(await foreign.locator('xpath=../..').innerText(),/USD/);
  for(const url of trial.calls)assert.doesNotMatch(url,/shoulderHipRatio|legTorsoRatio|metrics|base64/);
  assert.deepEqual(trial.errors,[]);assert.deepEqual(trial.violations,[]);
  report.cases.push({name:'consented-profile-ranks-approved-domestic-and-foreign-retail-fixtures',privateFixtures:true,revokeRemovesResults:true,noAPI:true,passed:true});await trial.context.close();}
 {const trial=await prepare(browser,{width:820,lang:'ko'}),{page}=trial;await page.goto(origin+'/',{waitUntil:'networkidle'});await searchMain(page,'남성 검정 슬랙스 5만원 이하');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('a1:analysis-ready',{detail:{metrics:{shoulderHipRatio:1.25,legTorsoRatio:1.6}}})));
  await page.locator('#shopping-analysis-consent').check();await page.locator('#shopping-product-filters').locator('xpath=..').locator('summary').click();await page.locator('#shopping-measure-chest').fill('103');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  assert.equal(await page.locator('#shopping-query').inputValue(),'');assert.equal(await page.locator('#shopping-analysis-consent').isChecked(),false);assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),true);assert.equal(await page.locator('#shopping-measure-chest').inputValue(),'');assert.equal(await page.locator('#shopping-discovery [data-discovery-id]').count(),0);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await searchMain(page,'남성 검정 슬랙스 5만원 이하');assert.equal(await page.locator('#shopping-discovery [data-discovery-id]').count(),2);
  assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),true);assert.deepEqual(trial.errors,[]);assert.deepEqual(trial.violations,[]);
  report.cases.push({name:'persisted-page-return-reopens-public-search-only',simulatedLifecycle:true,nativeSafari:false,passed:true});await trial.context.close();}
 {const trial=await prepare(browser,{width:820,lang:'ko'},{delayed:true}),{page}=trial;
  // A transport that ignores abort must still never repopulate the old view or
  // overwrite the new document-lifecycle request's shared loading state.
  await page.addInitScript(()=>{const original=window.fetch;window.fetch=(input,options)=>{if(new URL(typeof input==='string'?input:input.url,location.href).pathname==='/assets/observed-products.json'){options={...options};delete options.signal;}return original(input,options);};});
  await page.goto(origin+'/stylist',{waitUntil:'networkidle'});await page.locator('#stylist-message').fill('남성 검정 슬랙스 5만원 이하');await page.locator('#stylist-send').click();await trial.seen;
  await page.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
  let answer=await sendStylist(page,'남성 흰색 셔츠 3만원 이하');assert.equal(await answer.locator('[data-discovery-id]').count(),1);assert.match(await answer.innerText(),/WHITE SHIRT/);
  trial.release();await page.waitForLoadState('networkidle');assert.equal(await page.locator('[data-stylist-discovery]').count(),1);assert.equal(await answer.locator('[data-discovery-id]').count(),1);assert.equal(trial.calls.filter(u=>new URL(u).pathname==='/assets/observed-products.json').length,2);assert.deepEqual(trial.errors,[]);assert.deepEqual(trial.violations,[]);
  report.cases.push({name:'persisted-return-ignores-late-abort-resistant-read',simulatedLifecycle:true,nativeSafari:false,passed:true});await trial.context.close();}
 for(const mode of['empty','error']){
  const trial=await prepare(browser,{width:744,lang:'ko'},{mode});await trial.page.goto(origin+'/',{waitUntil:'networkidle'});
  assert.equal(await trial.page.locator('#shopping-discovery').isVisible(),false);
  assert.equal(trial.calls.some(url=>new URL(url).pathname==='/assets/observed-products.json'),false);
  await trial.page.locator('#shopping-query').fill('남성 검정 슬랙스 5만원 이하');
  await trial.page.locator('#shopping-search-form button[type=submit]').click();
  await trial.page.waitForFunction(m=>document.querySelector('#shopping-discovery')?.dataset.state===(m==='error'?'error':'ready'),mode);
  assert.equal(await trial.page.locator('[data-discovery-id]').count(),0);
  const homeFallback=trial.page.locator('#shopping-discovery [data-discovery-search-fallback]');assert.equal(await homeFallback.isVisible(),false);assert.equal(await homeFallback.locator('a').count(),0);
  if(mode==='error'){
   trial.unfail();
   await trial.page.locator('#shopping-discovery').getByRole('button',{name:'상품 정보 다시 불러오기'}).click();
   await trial.page.waitForFunction(()=>document.querySelector('#shopping-discovery').dataset.state==='ready');
   const ids=await trial.page.locator('#shopping-discovery [data-discovery-id]').evaluateAll(rows=>rows.map(row=>row.dataset.discoveryId));
   assert.deepEqual(ids,['SYNTHETIC-OBSERVATION-1','SYNTHETIC-OBSERVATION-2'],'retry preserves the request and budget');
  }
  if(mode==='empty'){
   // The home page now uses cards only. Exercise the opt-in retailer links
   // on the full discovery component used by the product lab.
   await trial.page.evaluate(()=>{
    const target=document.createElement('section');target.id='full-discovery';document.body.append(target);
    window.testDiscovery=A1ProductDiscoveryView.create(target);
    return window.testDiscovery.search(A1ShoppingQuery.parse('남성 검정 슬랙스 5만원 이하'),{requested:true});
   });
   const fallback=trial.page.locator('#full-discovery [data-discovery-search-fallback]');
   assert.ok(await fallback.isVisible());assert.equal(await fallback.locator('a').count(),0);
   await fallback.locator('summary').click();
   await fallback.getByRole('link',{name:'GROOVEND · 공식 홈'}).waitFor();
   assert.equal(await fallback.locator('.preview-retailer-actions').count(),12);
   const asos=fallback.getByRole('link',{name:'ASOS · 공식 홈'});
   assert.equal(await asos.getAttribute('href'),'https://www.asos.com/');
   assert.equal(await asos.getAttribute('referrerpolicy'),'no-referrer');
   assert.equal(await asos.getAttribute('target'),'_self');
   await trial.page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(value){window.__copiedRetailerTerm=value;}}}));
   await asos.locator('..').locator('[data-preview-copy="copyTerm"]').click();
   await trial.page.waitForFunction(()=>window.__copiedRetailerTerm==='men black slacks');
   const musinsaUrl=new URL(await fallback.getByRole('link',{name:'무신사 · 공식 검색'}).getAttribute('href'));
   assert.deepEqual([...musinsaUrl.searchParams],[['keyword','남성 검정 슬랙스']]);
   assert.equal(trial.calls.filter(url=>new URL(url).origin!==origin).length,0);
   await fallback.screenshot({path:path.join(out,'multi-retailer-search.png')});
   await trial.page.evaluate(()=>window.testDiscovery.search(A1ShoppingQuery.parse('여성 흰색 셔츠'),{requested:true}));
   assert.equal(await fallback.locator('a').count(),0);
   await fallback.locator('summary').click();
   await fallback.getByRole('link',{name:'ASOS · 공식 홈'}).locator('..').getByText('women white shirt',{exact:true}).waitFor();
   trial.merchant('https://www.asos.com/');
   await Promise.all([trial.page.waitForURL('https://www.asos.com/'),asos.click()]);
  }
  assert.deepEqual(trial.errors,[]);report.cases.push({mode,passed:true});await trial.context.close();
 }
 {const trial=await prepare(browser,{width:820,lang:'ko'},{delayed:true});await trial.page.goto(origin+'/stylist',{waitUntil:'networkidle'});await trial.page.locator('#stylist-message').fill('남성 검정 슬랙스 5만원 이하');await trial.page.locator('#stylist-send').click();await trial.seen;await trial.page.locator('#stylist-clear').click();trial.release();await trial.page.waitForLoadState('networkidle');assert.equal(await trial.page.locator('[data-discovery-id]').count(),0);assert.equal(await trial.page.locator('.stylist-message').count(),0);assert.deepEqual(trial.errors,[]);report.cases.push({name:'clear-during-metadata-load',passed:true});await trial.context.close();}
 {const trial=await prepare(browser,{width:390,lang:'ko'},{published:true}),{page}=trial;
  await page.goto(origin+'/',{waitUntil:'networkidle'});await searchMain(page,'검정 슬랙스');
  const panel=page.locator('#shopping-discovery [data-observed-comparison]');
  assert.equal(await panel.isVisible(),false);
  for(const id of ['musinsa-1168906','musinsa-4644434'])await page.locator('[data-observed-compare="'+id+'"]').click();
  assert.equal(await panel.locator('[data-observed-comparison-item]').count(),2);
  for(const id of ['1168906','4644434']){
   const item=panel.locator('[data-observed-comparison-item="musinsa-'+id+'"]');
   assert.equal(await item.locator('a').getAttribute('href'),'https://www.musinsa.com/products/'+id);
   assert.match(await item.innerText(),/실측 미확인/);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('[data-observed-compare="musinsa-1168906"]').click();
  assert.equal(await panel.locator('[data-observed-comparison-item]').count(),1);
  await searchMain(page,'여성 네이비 가디건');assert.equal(await panel.isVisible(),false);
  report.cases.push({name:'observed-items-compared-without-price-or-photo',passed:true});
  await trial.context.close();
 }
 if(fs.existsSync(path.join(root,'assets/observed-products.json'))){const trial=await prepare(browser,{width:820,lang:'ko'},{published:true});await trial.page.goto(origin+'/',{waitUntil:'networkidle'});
  await searchMain(trial.page,'검정 슬랙스');
  // Reviewed sizes for one Wikimedia design count as a single recommendation.
  const families=new Set(trial.data.products.map(product=>{
   const url=new URL(product.productUrl);
   if(url.hostname==='store.wikimedia.org')url.searchParams.delete('variant');
   return url.href;
  }));
  assert.equal(await trial.page.locator('#shopping-discovery').getAttribute('data-snapshot-count'),String(families.size));assert.ok(families.size>=10);
 const first=trial.page.locator('#shopping-discovery [data-discovery-id]').first(),expected=await first.locator('[data-discovery-buy]').getAttribute('href');
 await first.locator('details').last().locator('summary').click();
 await trial.page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(value){window.__copiedOfficialProduct=value;}}}));
 await first.locator('[data-discovery-copy]').click();await trial.page.waitForFunction(value=>window.__copiedOfficialProduct===value,expected);
 await trial.page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(){throw Error('browser clipboard denied');}}}));
 await first.locator('[data-discovery-copy]').click();assert.equal(await first.locator('.product-discovery-address').inputValue(),expected);assert.equal(await first.locator('.product-discovery-address').getAttribute('readonly'),'');
 assert.match(await first.locator('details').last().innerText(),/Safari/);
 await trial.page.locator('#shopping-discovery').screenshot({path:path.join(out,'published-official-facts.png')});assert.deepEqual(trial.errors,[]);report.cases.push({name:'actual-published-official-observations',count:trial.data.products.length,priceInventoryAndRightsLimitsPreserved:true});await trial.context.close();}
 report.passed=true;
}finally{report.sourceHashes=Object.fromEntries(['assets/product-discovery-view.js','assets/product-discovery-view.css','assets/shopping-search.js','assets/stylist.js','assets/product-discovery.js'].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,merchantAcceptanceVerified:false}));})().catch(error=>{console.error(error);process.exitCode=1;});
