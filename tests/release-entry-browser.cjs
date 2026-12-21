'use strict';
// Run after build-site.cjs. All requests, including the policy, stay local.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const origin='https://a1fashion.pages.dev',root=path.resolve(__dirname,'../dist');
const policy={localFashionEnabled:true,freeBetaMode:false,billingEnabled:false,accountRequiredForSaving:true};
const engine=process.env.A1_ENTRY_ENGINE==='webkit'?webkit:chromium;

async function check(browser,entry,width,scenario){
 const page=await browser.newPage({viewport:{width,height:width>600?1180:844},hasTouch:true,isMobile:true,locale:'ko-KR',serviceWorkers:'block'});
 const errors=[];
 let release,releaseDictionary,reads=0;
 const gate=new Promise(resolve=>{release=resolve;});
 const dictionary=new Promise(resolve=>{releaseDictionary=resolve;});
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(request.method()!=='GET'||url.origin!==origin){errors.push(request.method()+' '+request.url());return route.abort();}
  if(scenario==='late-dictionary'&&url.pathname==='/assets/i18n-main.js')await dictionary;
  if(url.pathname==='/api/policy'){
   reads++;
   if(reads===1&&scenario==='timeout')return; // Leave the first response pending until the client aborts.
   await gate;
   return route.fulfill({json:policy});
  }
  const file=path.resolve(root,url.pathname==='/'?'index.html':url.pathname.slice(1));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  return route.fulfill({path:file});
 });
 const visible=selector=>page.locator(selector).evaluate(el=>{
  const r=el.getBoundingClientRect();
  return r.top>=document.querySelector('header').getBoundingClientRect().bottom-1&&r.top<innerHeight;
 });
 try{
  if(scenario==='late-dictionary'){
   // Start policy while translations are still in flight. Do not publish
   // before the deferred shopping and fitting consumers are installed.
   const reading=page.waitForRequest(origin+'/api/policy',{timeout:4000});
   await Promise.all([reading,page.goto(origin+'/'+entry,{waitUntil:'commit'})]);
   const response=page.waitForResponse(origin+'/api/policy');
   release();
   await (await response).finished();
   assert.ok(await page.evaluate(()=>!window.A1PublicLocal&&document.querySelector('#shopping-search').hidden));
   releaseDictionary();
   await page.waitForLoadState('load');
  }else{
   await page.goto(origin+'/'+entry,{waitUntil:'load'});
  }
  if(scenario==='click')await page.locator('.a1-hero-actions a[href="#shopping-search"]').tap();
  if(scenario!=='late-dictionary'){
   await page.locator('#public-local-recovery').waitFor({timeout:9000});
   assert.ok(await page.locator('#shopping-search').isHidden());
  }
  if(scenario==='scroll'){
   await page.locator('#ai-photo').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  }
  const photoTop=await page.locator('#ai-photo').evaluate(el=>el.getBoundingClientRect().top);
  release();
  await page.locator('#shopping-search:visible').waitFor({timeout:13000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(reads,scenario==='timeout'?2:1);
  assert.equal(await page.locator('#public-local-recovery').count(),0);
  assert.equal(await page.locator('#ai-analyze-fit').count(),1);
  if(scenario==='scroll'){
   const after=await page.locator('#ai-photo').evaluate(el=>el.getBoundingClientRect().top);
   assert.ok(Math.abs(photoTop-after)<3,'User scrolled to the photo input, which moved from '+photoTop+' to '+after);
  }else if(scenario==='home'||scenario==='late-dictionary'){
   assert.equal(await page.evaluate(()=>scrollY),0);
  }else if(scenario==='timeout'){
   assert.ok(await visible('#main-fitting-title')&&await visible('#ai-photo'),'Photo picker should stay in view');
  }else{
   assert.ok(await visible('#shopping-query'),'Show the requested search field');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log(engine.name(),width,scenario,'passed');
 }finally{release();releaseDictionary();await page.close();}
}
(async()=>{
 const executablePath=engine===chromium?process.env.A1_CHROMIUM_PATH:webkit.executablePath();
 const browser=await engine.launch({executablePath});
 try{
  await check(browser,'',820,'late-dictionary');
  await check(browser,'#main-fitting-studio',390,'timeout');
  await check(browser,'#shopping-search',390,'search');
  await check(browser,'',320,'click');
  await check(browser,'',820,'scroll');
  await check(browser,'',390,'home');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
