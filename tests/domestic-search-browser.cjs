'use strict';
// Official navigation is intercepted locally. This verifies our links and
// interactions, not merchant availability, stock, CAPTCHA or acceptance.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='https://domestic-browser.a1fashion.pages.dev',out='/workspace/work/domestic-search';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const retailerHosts=new Set(['www.musinsa.com','www.29cm.co.kr','search.shopping.naver.com','shopping.naver.com','www.coupang.com','www.uniqlo.com']);
const input='남성 검정 와이드 슬랙스 출근용 5만원 이하 secretword 키170cm 몸무게60kg';
const forbidden=/secretword|170|60kg|shoulderHipRatio|legTorsoRatio|1\.428571|2\.083333|photo|metrics|50000|50,000/i;
function assertSearch(url){const u=new URL(url);assert.equal(u.protocol,'https:');assert.ok(retailerHosts.has(u.hostname));assert.equal(u.username,'');assert.equal(u.password,'');assert.equal(u.hash,'');if(u.hostname==='www.uniqlo.com'){assert.equal(u.pathname,'/kr/ko/search');assert.equal(u.search,'');return u;}
 const endpoint={'www.musinsa.com':['/search/goods','keyword'],'www.29cm.co.kr':['/store/search','keyword'],'search.shopping.naver.com':['/search/all','query'],'www.coupang.com':['/np/search','q']}[u.hostname];assert.ok(endpoint);assert.equal(u.pathname,endpoint[0]);assert.deepEqual([...u.searchParams.keys()],[endpoint[1]]);const values=[...u.searchParams.values()].join(' ');assert.match(values,/슬랙스/);assert.match(values,/검정|블랙/);assert.match(values,/와이드/);assert.match(values,/출근/);assert.doesNotMatch(decodeURIComponent(u.href),forbidden);assert.ok([...u.searchParams.keys()].every(k=>['q','query','keyword','searchTerm'].includes(k)),'only reviewed search parameters');return u;}
async function routeContext(context,calls){
 await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());assert.equal(req.method(),'GET');calls.push({url:u.href,navigation:req.isNavigationRequest()});
  if(u.pathname==='/assets/product-images.json'){await route.fulfill({contentType:'application/json',body:JSON.stringify({version:1,authorization:JSON.parse(fs.readFileSync(path.join(root,'assets/product-images.json'),'utf8')).authorization,products:[]})});return;}
  if(u.origin!==origin){assert.equal(req.isNavigationRequest(),true,'no retailer background requests');assertSearch(u.href);await route.fulfill({contentType:'text/html',body:'<!doctype html><title>Official search navigation intercepted locally</title><p>Merchant acceptance is not tested.</p>'});return;}
  assert.ok(!u.pathname.startsWith('/api/'),'Preview UI must not call APIs');for(const[k,v]of u.searchParams){assert.equal(k,'v');assert.match(v,/^[a-z0-9-]+$/);}
  if(['/stylist.html','/avatar-lab.html','/product-lab.html'].includes(u.pathname)){await route.fulfill({status:308,headers:{Location:u.pathname.slice(0,-5)},body:''});return;}
  const relative=u.pathname==='/'?'index.html':['/stylist','/avatar-lab','/product-lab'].includes(u.pathname)?u.pathname.slice(1)+'.html':u.pathname.slice(1),file=path.resolve(root,relative);assert.ok(file.startsWith(root+'/'));
  const policy=u.pathname==='/stylist'?fs.readFileSync(path.join(root,'_headers'),'utf8').match(/^\/stylist\*\n\s+Content-Security-Policy:\s*([^\r\n]+)/m)?.[1]:null;
  await route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream',...(policy?{headers:{'Content-Security-Policy':policy}}:{})});
 });
}
async function assertDomesticRows(page,selector){
 if(selector==='#shopping-search-results'){
  const disclosure=page.locator('#shopping-search > .a1-retailer-search');
  if(!await disclosure.evaluate(node=>node.open))await disclosure.locator(':scope > summary').click();
  assert.equal(await page.locator(selector).isVisible(),true);
 }
 const groups=page.locator(selector+' .preview-retailer-actions');assert.equal(await groups.count(),5);const hosts=[];
 for(let i=0;i<5;i++){const group=groups.nth(i),anchors=group.locator('a');assert.equal(await anchors.count(),2);const search=assertSearch(await anchors.first().getAttribute('href'));hosts.push(search.hostname);const home=new URL(await anchors.nth(1).getAttribute('href'));assert.equal(home.protocol,'https:');assert.ok(retailerHosts.has(home.hostname));assert.equal(home.pathname,home.hostname==='www.uniqlo.com'?'/kr/ko/':'/');assert.equal(home.search,'');assert.equal(await anchors.first().getAttribute('referrerpolicy'),'no-referrer');assert.equal(await group.locator('[data-preview-copy=copyTerm]').count(),1);assert.equal(await group.locator('[data-preview-copy=copyUrl]').count(),1);}
 assert.equal(new Set(hosts).size,5);assert.ok(hosts.includes('www.musinsa.com'));assert.ok(hosts.some(h=>h.endsWith('29cm.co.kr')));assert.ok(hosts.includes('search.shopping.naver.com'));assert.ok(hosts.includes('www.coupang.com'));return groups;
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const cases=process.env.A1_DOMESTIC_ONE?[[390,844,'ko']]:[[390,844,'ko'],[390,844,'en'],[820,1180,'ko'],[820,1180,'en'],[1180,820,'ko']];let caseIndex=0;
 for(const[width,height,lang]of cases){const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,locale:lang==='ko'?'ko-KR':'en-US'}),calls=[],errors=[],csp=[];await routeContext(context,calls);
  await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copiedSearch=value;}}});document.addEventListener('securitypolicyviolation',e=>{window.domesticCspViolations??=[];window.domesticCspViolations.push(e.effectiveDirective);});});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/',{waitUntil:'networkidle'});await page.evaluate(l=>A1I18n.setLanguage(l),lang);
  assert.equal(await page.locator('main > #shopping-search').evaluate(section=>Boolean(
   section.compareDocumentPosition(document.querySelector('#main-fitting-studio'))&Node.DOCUMENT_POSITION_FOLLOWING
  )),true,'clothing search precedes photo analysis and fitting');
  await page.locator('#shopping-query').fill(input);await page.locator('#shopping-search-form button').click();
  const interpreted=await page.locator('#shopping-interpreted').innerText();for(const word of lang==='ko'?[/슬랙스/,/검정|블랙/,/와이드/,/출근/,/50,000/]:[/slacks/i,/black/i,/wide/i,/work|office/i,/50,000/])assert.match(interpreted,word);
  assert.doesNotMatch(interpreted,/secretword|170|60kg/);assert.match(await page.locator('#shopping-search').innerText(),lang==='ko'?/승인 상품 피드 등록 0개/:/0 approved feed products/);assert.equal(await page.locator('[data-catalog-id]').count(),0);
  let groups=await assertDomesticRows(page,'#shopping-search-results');await groups.first().locator('[data-preview-copy=copyTerm]').click();const copied=await page.evaluate(()=>window.copiedSearch);assert.match(copied,/와이드/);assert.match(copied,/출근/);assert.doesNotMatch(copied,forbidden);
  // Embedded Safari may deny the Clipboard API. Keep a selectable safe fallback.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));await groups.first().locator('[data-preview-copy=copyUrl]').click();const copyField=groups.first().locator('textarea');assert.equal(await copyField.isVisible(),true);assertSearch(await copyField.inputValue());assert.ok((await groups.first().locator('[role=status]').innerText()).trim().length>0);
  await page.locator('#shopping-style-button').click();const generic=await page.locator('#shopping-style-advice').innerText();assert.match(generic,lang==='ko'?/규칙 기반/:/rule-based/i);assert.equal(await page.locator('#shopping-analysis-consent').isChecked(),false);
  // Reuse the existing analysis event contract: no image/model/network needed.
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('a1:analysis-ready',{detail:{metrics:{shoulderHipRatio:1.428571,legTorsoRatio:2.083333}}})));assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),false);assert.equal(await page.locator('#shopping-analysis-consent').isChecked(),false);
  await page.locator('#shopping-analysis-consent').check();await page.locator('#shopping-style-button').click();assert.notEqual(await page.locator('#shopping-style-advice').innerText(),generic,'consented local ratio advice changes');await assertDomesticRows(page,'#shopping-search-results');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('a1:analysis-cleared',{detail:{reason:'user'}})));assert.equal(await page.locator('#shopping-analysis-consent').isChecked(),false);assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),true);assert.equal(await page.locator('#shopping-style-advice').innerText(),'');
  if(width===390&&lang==='ko'){
   await page.locator('#shopping-query').fill('셔츠 5만원 이상');await page.locator('#shopping-search-form button').click();assert.match(await page.locator('#shopping-query-status').innerText(),/예산|이하|미만/);assert.equal(await page.locator('#shopping-interpreted').isVisible(),false);assert.equal(await page.locator('#shopping-search-results a').count(),0,'unsupported lower-bound budget must clear old official search links');
  }
  await page.locator('#shopping-query').fill('남성 검정 와이드 슬랙스 출근용 5만원 이하');await page.locator('#shopping-search-form button').click();await page.locator('#shopping-search').screenshot({path:path.join(out,`domestic-${lang}-${width}x${height}.png`),style:'header{visibility:hidden!important}'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['a1-fashion:language']);
  // Rules and official search alternatives use the same intent in the stylist.
  await page.goto(origin+'/stylist',{waitUntil:'networkidle'});await page.locator('#stylist-message').fill(input);await page.locator('#stylist-send').click();await page.waitForSelector('.stylist-message:not(.is-user)');await assertDomesticRows(page,'.stylist-search-links');assert.equal(await page.locator('.stylist-product').count(),0);assert.equal(await page.locator('#stylist-analysis-consent').isChecked(),false);assert.match(await page.locator('#stylist-chat').innerText(),lang==='ko'?/규칙|GPT.*호출하지|실제 GPT/:/rule|no GPT|not.*GPT/i);
  await page.locator('#stylist-clear').click();assert.equal(await page.locator('.stylist-message').count(),0);csp.push(...await page.evaluate(()=>window.domesticCspViolations||[]));
  // Each store receives one genuine browser click across the cases. Requests
  // are fulfilled with a local placeholder, never a live retailer response.
  await page.goto(origin+'/',{waitUntil:'networkidle'});await page.locator('#shopping-query').fill('남성 검정 와이드 슬랙스 출근용 5만원 이하');await page.locator('#shopping-search-form button').click();groups=await assertDomesticRows(page,'#shopping-search-results');const link=groups.nth(caseIndex++%4).locator('a').first(),url=await link.getAttribute('href');await link.evaluate(el=>el.click());assert.equal(new URL(page.url()).origin,origin,'synthetic click must not navigate');await link.click();assert.equal(page.url(),new URL(url).href);assertSearch(page.url());
  for(const request of calls)assert.doesNotMatch(request.url,/secretword|shoulderHipRatio|legTorsoRatio|1\.428571|2\.083333|170cm|60kg/);assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.equal(calls.filter(r=>new URL(r.url).pathname.startsWith('/api/')).length,0);
  console.log(`Domestic ${lang} ${width}x${height}: clothing/color/fit/use/budget, four official search/home links, copy fallback, free rule advice, explicit ratio consent/delete, stylist parity and trusted navigation passed. Retailer responses intercepted; no merchant acceptance claim.`);await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
