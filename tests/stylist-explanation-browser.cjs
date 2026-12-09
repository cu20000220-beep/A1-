'use strict';
// Routed local copy of public assets; no merchant navigation or external AI.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='https://stylist-qa.a1fashion.pages.dev';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({locale:'ko-KR',viewport:{width:390,height:850}}),requests=[],errors=[];
  let waitForObserved;
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   assert.equal(url.origin,origin);assert.equal(req.method(),'GET');assert.ok(!url.pathname.startsWith('/api/'));requests.push(url.pathname);
   if(waitForObserved&&url.pathname==='/assets/observed-products.json')await waitForObserved();
   const file=path.resolve(root,url.pathname.slice(1));
   assert.ok(file.startsWith(root+'/'));
   if(!fs.existsSync(file)){await route.fulfill({status:404,body:''});return;}
   await route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream'});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  page.setDefaultTimeout(10000);
  await page.goto(origin+'/stylist.html',{waitUntil:'networkidle'});
  const send=async msg=>{
   await page.evaluate(()=>window.qaLastReply=document.querySelector('#stylist-chat').lastElementChild);
   await page.locator('#stylist-message').fill(msg);await page.locator('#stylist-send').click();
   await page.waitForFunction(()=>!document.querySelector('#stylist-send').disabled&&document.querySelector('#stylist-chat').lastElementChild!==qaLastReply);
  };
  const answer=page.locator('[data-stylist-explanation]'),card=page.locator('[data-discovery-id]');
  const urls=()=>page.locator('[data-discovery-buy]').evaluateAll(nodes=>nodes.map(node=>node.href));
  await send('왜?');assert.match(await answer.innerText(),/설명할 일치 상품이 없습니다/);
  assert.equal(await card.count(),0);
  await send('검정 반팔 티셔츠 XL');
  await page.locator('[data-discovery-buy][href$="variant=330289201"]').waitFor();
  await page.waitForLoadState('networkidle');
  // A disclosure scroll may trigger a previously lazy image; only catalog
  // reads count here, and the original card nodes must remain untouched.
  const catalogReads=()=>requests.filter(url=>/\/(?:observed-products|approved-products|product-images)\.json$/.test(url)).length;
  const before=await urls(),beforeFetch=catalogReads();
  await page.evaluate(()=>window.qaPriorCards=[...document.querySelectorAll('[data-discovery-id]')]);
  assert.equal(before.length,2,'first page is limited to the cards it showed');
  await send('왜 추천했어요?');
  const why=await answer.innerText();
  assert.match(why,/Globe black t-shirt|Wikipedia|위키/);
  assert.match(why,/색상 일치: 검정/);assert.match(why,/소매 표기 일치: 반팔/);assert.match(why,/사이즈 표기 일치: XL/);
  assert.match(why,/사이즈 미확인/);
  assert.match(why,/실제 착용감.*확인하지 못했습니다/);
  assert.equal(await answer.locator('li').count(),2);
  assert.equal(await answer.locator('a').count(),0);
  assert.equal(catalogReads(),beforeFetch);
  assert.ok(await page.evaluate(()=>qaPriorCards.every(card=>card.isConnected)));
  assert.deepEqual(await urls(),before);
  await send('다른 거');await page.waitForFunction(n=>document.querySelectorAll('[data-discovery-buy]').length>n,before.length);
  const after=await urls();
  assert.equal(after.length,new Set(after).size);
  assert.equal(after.filter(url=>!before.includes(url)).length,1);
  await send('네이비 긴팔 티셔츠 XL');
  await page.locator('[data-stylist-discovery]').last().getByText(/조건에 맞는 상품이 없습니다/).waitFor();
  await send('왜?');assert.match(await answer.innerText(),/설명할 일치 상품이 없습니다/);
  assert.doesNotMatch(await answer.innerText(),/Globe black t-shirt|Wikipedia|위키/);
  await page.locator('#stylist-clear').click();
  assert.equal(await card.count(),0);
  await page.evaluate(()=>A1I18n.setLanguage('en'));
  await send('why this?');assert.match(await answer.innerText(),/There are no matching products/);
  await page.evaluate(()=>A1I18n.setLanguage('ko'));
  const preference=page.locator('details.stylist-preferences > summary');
  const consent=page.locator('#stylist-analysis-consent');
  await preference.click();await page.locator('[name=budget]').fill('50000');
  await page.locator('[name=category]').selectOption('tops');
  await page.locator('details.stylist-analysis > summary').click();await consent.check();
  await page.locator('[name=shoulderHipRatio]').fill('1.37');await page.locator('[name=legTorsoRatio]').fill('1.42');
  await send('검정 반팔 티셔츠 XL');
  await page.locator('#stylist-chat [data-discovery-buy]').first().waitFor();
  const requestCount=catalogReads();
  await send('조건 초기화');
  assert.equal(await card.count(),0);assert.equal(await page.locator('[data-stylist-more]').count(),0);
  assert.equal(await page.locator('[data-stylist-body-suggestions]').count(),0);
  assert.equal(await consent.isChecked(),true);
  assert.equal(await page.locator('[name=shoulderHipRatio]').inputValue(),'1.37');
  assert.equal(await page.locator('[name=budget]').inputValue(),'');
  assert.equal(await page.locator('[name=category]').inputValue(),'all');
  await send('왜?');assert.match(await answer.innerText(),/설명할 일치 상품이 없습니다/);
  await send('다른 거');await send('베이지로');
  assert.equal(await card.count(),0);assert.equal(catalogReads(),requestCount);
  await send('흰 셔츠');
  const fresh=page.locator('[data-stylist-conditions]').last();
  assert.match(await fresh.innerText(),/흰색/);
  assert.doesNotMatch(await fresh.innerText(),/XL|50,000|검정/);
  await page.locator('#stylist-clear').click();
  assert.equal(await consent.isChecked(),false);
  assert.equal(await page.locator('[name=shoulderHipRatio]').inputValue(),'');
  // Hold the first observation response on reload until after reset.
  let release,signal;
  const blocked=new Promise(resolve=>release=resolve),started=new Promise(resolve=>signal=resolve);
  waitForObserved=()=>{signal();return blocked;};
  await page.reload({waitUntil:'domcontentloaded'});
  await send('검정 반팔 티셔츠 XL');
  await Promise.race([started,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('catalog was not requested')),8000);t.unref();})]);
  await send('처음부터 다시');
  await page.evaluate(()=>A1I18n.setLanguage('en'));
  waitForObserved=null;release();await page.waitForLoadState('networkidle');
  assert.equal(await card.count(),0);assert.equal(await page.locator('[data-stylist-more]').count(),0);
  await send('show more');assert.equal(await card.count(),0);
  await send('reset filters');assert.match(await page.locator('#stylist-status').innerText(),/Recommendation filters reset/);
  assert.equal(new URL(page.url()).origin,origin);assert.deepEqual(errors,[]);
  console.log('Actual Chromium: explain last visible black XL cards with exact reason labels; no request or new cards; pagination, no-match, Clear and English no-result verified. Typed reset cancelled late results, preserved consent, and removed old filter/history controls.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
