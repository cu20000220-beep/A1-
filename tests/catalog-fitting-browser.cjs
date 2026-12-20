'use strict';
const { confirmAnalysisCrop } = require('./helpers/confirm-analysis-crop.cjs');
// Synthetic reviewed records exist only in memory and intercepted responses.
// Royal / Black checks use the unchanged licensed local Wikimedia originals.
// No test product, permission, image or price is written to the public catalog.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {PNG}=require('pngjs');
const {compileCatalog}=require('../scripts/lib/product-catalog.cjs'),{catalogPublicHeaders}=require('../scripts/lib/catalog-public-headers.cjs');
const {inspectProductImage}=require('../scripts/lib/product-image-file.cjs');
const root=path.resolve(__dirname,'..'),origin='https://catalog-fitting.a1fashion.pages.dev',out=process.env.A1_LAYERED_FIT_EVIDENCE||fs.mkdtempSync(path.join(os.tmpdir(),'a1-catalog-fitting-'));
fs.mkdirSync(out,{recursive:true});
const itemId='SYNTHETIC-ONLY',purchase='https://www.musinsa.com/products/SYNTHETIC-ONLY';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.bin':'application/octet-stream'};
const neckRgb=[17,233,81];
const knitStripeRgb=[28,142,186];
const layerTest=[
 {id:'PRIVATE-OUTFIT-BOTTOM',category:'bottoms',type:'slacks',color:'black',rgb:[23,52,151]},
 {id:'PRIVATE-OUTFIT-TOP',category:'tops',type:'tshirt',color:'white',rgb:[25,191,153]},
 {id:'PRIVATE-OUTFIT-JACKET',category:'outerwear',type:'jacket',color:'brown',rgb:[119,63,37]},
 {id:'PRIVATE-OUTFIT-CHANGE',category:'tops',type:'tshirt',color:'navy',rgb:[211,44,113]},
 {id:'PRIVATE-OUTFIT-OPAQUE',category:'tops',type:'tshirt',color:'black',rgb:[21,91,24]},
 {id:'PRIVATE-OUTFIT-DISPLAY-ONLY',category:'tops',type:'tshirt',color:'black',rgb:[211,221,223]}
];
function layerRaster(item){
 const png=new PNG({width:84,height:104});
 for(let y=0;y<png.height;y++)for(let x=0;x<png.width;x++){
  const inset=x>=8&&x<76&&y>=8&&y<96;
  const opening=item.category==='outerwear'&&x>=25&&x<59;
  const legs=item.category==='bottoms'&&x>=37&&x<47&&y>=38;
  const hasCollar=item.id.endsWith('-TOP');
  const collar=hasCollar&&x>=34&&x<50&&y<25;
  const bodice=y>=25&&(x>=24&&x<60||y<33||y<75&&(x<22||x>=62));
  if(item.id.endsWith('OPAQUE')||inset&&!opening&&!legs&&(!hasCollar||collar||bodice)){
   const stripe=hasCollar&&x>=27&&x<57&&y>=36&&(y-36)%12<4;
   png.data.set([...(collar?neckRgb:stripe?knitStripeRgb:item.rgb),255],(y*png.width+x)*4);
  }
 }
 return PNG.sync.write(png);
}
function fixture(fitting=true,now=Date.now(),layers=[],stock='unknown'){
 const approval={id:'LOCAL-FITTING-TEST',seller:'Synthetic reviewed merchant',domains:['www.musinsa.com'],imageDomains:['images.retailer.example'],rightsConfirmed:true,displayApproved:true,...(fitting?{fittingUseApproved:true}:{}),validUntil:new Date(now+3600000).toISOString(),evidenceRef:'AUTOMATED TEST ONLY — NOT REAL MERCHANT PERMISSION',sourceUrl:'https://www.musinsa.com/approved-test-feed',retentionHours:1};
 const product={id:itemId,approvalId:approval.id,name:'SYNTHETIC GARMENT — NOT A REAL SALE LISTING',brand:'LOCAL SYNTHETIC ONLY',category:'bottoms',type:'slacks',color:'black',styles:['classic'],occasions:['work'],gender:'men',price:39000,currency:'KRW',sizes:['M'],sizeChart:{unit:'cm',kind:'garment',rows:[{size:'M',waist:80,inseam:78}]},imageUrl:'https://images.retailer.example/authorized.jpg',...(fitting?{fittingImageUrl:'https://images.retailer.example/fitting.jpg'}:{}),retailer:approval.seller,purchaseUrl:purchase,sourceUrl:approval.sourceUrl,permissionChecked:true,lastChecked:new Date(now-1000).toISOString(),stock,tags:['straight'],designTagsComplete:true};
 const products=[product,...layers.map(item=>{
  const {fittingImageUrl,...base}=product;
  const imageUrl='https://images.retailer.example/'+item.id+'.png';
  return {...base,id:item.id,name:`SYNTHETIC ${item.category} — NOT A REAL SALE LISTING`,category:item.category,type:item.type,color:item.color,stock:item.category==='outerwear'?'out_of_stock':stock,imageUrl,purchaseUrl:'https://www.musinsa.com/products/'+item.id,...(item.id.endsWith('DISPLAY-ONLY')?{}:{fittingImageUrl:imageUrl})};
 })];
 return compileCatalog({version:1,products},{version:1,sources:[approval]},{now,inspect:true}).snapshot;
}
function pose(){window.Pose=class{setOptions(){}onResults(fn){this.result=fn;}async initialize(){}async reset(){}async close(){}async send(){const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:.99}));for(const[i,[x,y]]of Object.entries({11:[.3,.2],12:[.7,.2],23:[.36,.45],24:[.64,.45],25:[.36,.65],26:[.64,.65],27:[.36,.9],28:[.64,.9]}))p[i]={x,y,visibility:.99};this.result({poseLandmarks:p});}};}
async function routeContext(context,snapshot,calls,{cors=true}={}){
 const headers=catalogPublicHeaders(fs.readFileSync(path.join(root,'_headers'),'utf8'),snapshot.products);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());assert.equal(req.method(),'GET','no photo upload or paid request');assert.ok(!u.pathname.startsWith('/api/'),'Preview APIs remain isolated');calls.push({url:u.href,navigation:req.isNavigationRequest()});
  if(u.origin!==origin){
   if(u.hostname==='images.retailer.example'){
    if(!cors&&u.pathname==='/fitting.jpg'){await route.abort('blockedbyresponse');return;}
    assert.equal(req.isNavigationRequest(),false);assert.equal(u.search,'');
    const layer=layerTest.find(item=>u.pathname==='/'+item.id+'.png');
    if(layer){assert.ok(snapshot.products.some(product=>product.imageUrl===u.href));await route.fulfill({contentType:'image/png',headers:{'Access-Control-Allow-Origin':origin},body:layerRaster(layer)});return;}
    assert.ok(['/authorized.jpg','/fitting.jpg'].includes(u.pathname));await route.fulfill({contentType:'image/jpeg',headers:cors||u.pathname==='/authorized.jpg'?{'Access-Control-Allow-Origin':origin}:{},body:fs.readFileSync(path.join(root,'assets/photos/coat.jpg'))});return;
   }
   assert.ok(snapshot.products.some(product=>product.productUrl===u.href),'only an exact reviewed item page can be opened');assert.equal(req.isNavigationRequest(),true);await route.fulfill({contentType:'text/html',body:'<!doctype html><title>Individual product navigation intercepted locally</title><p>SYNTHETIC ONLY; merchant acceptance and availability not tested.</p>'});return;
  }
  for(const[k,v]of u.searchParams){assert.equal(k,'v');assert.match(v,/^[a-z0-9-]+$/);}
  if(u.pathname==='/assets/approved-products.json'){await route.fulfill({contentType:'application/json',body:JSON.stringify(snapshot)});return;}
  if(['/product-lab.html','/avatar-lab.html'].includes(u.pathname)){await route.fulfill({status:308,headers:{Location:u.pathname.slice(0,-5)},body:''});return;}
  const relative=u.pathname==='/'?'index.html':['/product-lab','/avatar-lab','/stylist','/gltf-proof','/assets/fitting-studio-view'].includes(u.pathname)?u.pathname.slice(1)+'.html':u.pathname.slice(1),file=path.resolve(root,relative);assert.ok(file.startsWith(root+path.sep));
  const section=u.pathname==='/product-lab'?'/product-lab*':u.pathname==='/stylist'?'/stylist*':u.pathname==='/fitting-studio.html'?'/fitting-studio*':null,policy=section?headers.split(section+'\n')[1].split('\n\n')[0].match(/Content-Security-Policy: (.*)/)[1]:null;
  await route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream',...(policy?{headers:{'Content-Security-Policy':policy}}:{})});
 });
}
async function prepare(context,snapshot,calls,{lang='ko',cors=true}={}){
 await routeContext(context,snapshot,calls,{cors});await context.addInitScript(pose);const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/',{waitUntil:'networkidle'});await page.evaluate(lang=>A1I18n.setLanguage(lang),lang);await page.locator('#shopping-query').fill('남성 검정 슬랙스 5만원 이하');await page.locator('#shopping-search-form button[type=submit]').click();await page.waitForSelector('[data-catalog-id="'+itemId+'"]');return {page,errors};
}
async function analyze(page){await page.locator('#ai-photo').setInputFiles(path.join(root,'assets/photos/man.jpg'));await page.locator('#ai-analyze').click();await confirmAnalysisCrop(page);await page.waitForFunction(()=>!document.querySelector('#ai-result').hidden);}
async function verifyOptionalManualProfile(browser){
 const context=await browser.newContext({viewport:{width:744,height:1133},hasTouch:true,isMobile:true}),calls=[];
 const {page,errors}=await prepare(context,fixture(),calls);
 try{
  await page.locator('[data-catalog-fit="'+itemId+'"]').click();
  const portrait=page.locator('#studio-personal-model[data-state="ready"]');
  const fittingTarget=page.locator('#lab-local-fit-target'),result=page.locator('#lab-local-photo-result');
  const originalCanvas=async()=>portrait.locator('canvas').evaluate(canvas=>canvas.toDataURL());
  await portrait.waitFor();
  const defaultShape=await originalCanvas();
  const measurements=page.locator('#avatar-proportion-input');
  await measurements.locator('summary').click();
  await measurements.locator('[data-proportion-field="shoulderWidthCm"]').fill('50');
  await measurements.locator('[data-proportion-field="hipWidthCm"]').fill('33');
  await measurements.locator('#avatar-proportion-apply').click();
  assert.equal(await originalCanvas(),defaultShape,'unconsented measurements cannot change the default portrait');
  const consent=measurements.locator('#avatar-proportion-consent');
  await consent.check();
  await portrait.waitFor();
  assert.notEqual(await originalCanvas(),defaultShape);
  assert.equal(await fittingTarget.inputValue(),'portrait-headless');
  await page.locator('#lab-local-photo-consent').check();
  await page.locator('#lab-local-photo-fit').click();
  await result.waitFor();
  assert.equal(await result.getAttribute('data-product-id'),itemId);
  assert.equal(await result.locator('[data-result-catalog-buy]').getAttribute('href'),purchase);
  assert.equal(await page.locator('#ai-photo').inputValue(),'');
  assert.equal(await page.locator('#ai-result').isVisible(),false);
  await consent.uncheck();
  await portrait.waitFor();
  assert.equal(await originalCanvas(),defaultShape);
  assert.equal(await result.isVisible(),false);
  assert.equal(await page.locator('#lab-local-photo-canvas').evaluate(c=>c.width*c.height),1);
  assert.equal(await measurements.locator('[data-proportion-field="shoulderWidthCm"]').inputValue(),'');
  assert.ok(!calls.some(call=>/shoulderWidth|hipWidth|mediapipe\/|\.glb(?:\?|$)/i.test(call.url)));
  assert.deepEqual(errors,[]);
  console.log('Optional manual profile: MODEL A/B works without photo analysis, opt-in changes the default proportions, and revocation erases fitting pixels and measurements.');
 }finally{await context.close();}
}
async function verifyRefreshedSelection(browser){
 const context=await browser.newContext({viewport:{width:820,height:1180}}),calls=[],snapshot=fixture();
 const product={...snapshot.products[0],sourceProductId:'TEST-STYLE',variantId:'TEST-BLACK-M'};
 snapshot.products[0]=product;
 const {page,errors}=await prepare(context,snapshot,calls);
 try{
  const fit=page.locator('[data-catalog-fit="'+itemId+'"]');
  await fit.click();
  const studio=page.locator('#catalog-fitting-studio-link:not([hidden])');await studio.waitFor();
  const studioUrl=new URL(await studio.getAttribute('href'),origin);
  assert.match(studioUrl.hash,/fit-key=[a-f0-9]{64}$/);
  await page.locator('#lab-selected-catalog[data-image-state="ready"]').waitFor();
  assert.equal(calls.filter(row=>row.url.endsWith('/fitting.jpg')).length,1,'the current approved item is fetched without a photo');
  for(const [products,message] of [
   [[{...product,variantId:'TEST-NAVY-M'}],/옵션 또는 원본 이미지/],
   [[{...product,fittingImageUrl:null,fittingRightsVerified:false}],/권한/],
   [[],/상품 자료/]
  ]){
   snapshot.products=products;
   await fit.click();
   await page.locator('#catalog-fitting-status').filter({hasText:message}).waitFor();
   assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
   assert.equal(await studio.isVisible(),false);
  }
  snapshot.products=[{...product,variantId:'TEST-NAVY-M'}];
  const reopened=await context.newPage();
  await reopened.goto(studioUrl.href);
  await reopened.locator('#catalog-fitting-status').filter({hasText:/옵션 또는 원본 이미지/}).waitFor();
  assert.equal(await reopened.evaluate(()=>A1CatalogFitting.current()),null);
  assert.equal(new URL(reopened.url()).hash,'');
  assert.equal(calls.filter(row=>row.url.endsWith('/fitting.jpg')).length,1,'stale selections must never fetch another garment');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
 console.log('Fresh selection rejects changed variants, rights revocation and deleted products, including a stale studio handoff.');
}
async function verifySameItemHandoffRetry(browser){
 const observations=JSON.parse(fs.readFileSync(path.join(root,'assets/observed-products.json'),'utf8'));
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/product-images.json'),'utf8'));
 const now=Math.max(observations.observedAt,...manifest.products.map(row=>row.checkedAt))+1000;
 const id=observations.products.find(row=>row.variantId==='330289201').id;
 const exact=require('../assets/product-images.js').fittingProduct(manifest,observations,id,{now});
 assert.ok(exact,'known exact black XL photo is authorized in the fixture time window');
 const fields=['id','approvalId','sourceProductId','variantId','color','offerSize','sizeSystem','productUrl','imageUrl','fittingImageUrl','sourceImageUrl','imageSha256','imageWidth','imageHeight','fittingImageSha256','fittingImageWidth','fittingImageHeight','sha256','width','height'];
 const digest=require('node:crypto').createHash('sha256').update(JSON.stringify(fields.map(key=>exact[key]??null))).digest('hex');
 const fragment='#'+new URLSearchParams({'fit-observed-product':id,'fit-key':digest});
 for(const pathname of ['/','/fitting-studio.html']){
  const context=await browser.newContext(), calls=[];
  try {
   await routeContext(context,{version:1,products:[]},calls);
   const page=await context.newPage();
   await page.clock.setFixedTime(new Date(now));
   let observedRequests=0;
   await page.route('**/assets/observed-products.json',async route=>{
    if(++observedRequests===1)await route.fulfill({status:503,contentType:'application/json',body:'{}'});
    else await route.fallback();
   });
   await page.goto(origin+pathname+fragment);
   const retry=page.locator('#catalog-fitting-retry');await retry.waitFor({state:'visible'});
   assert.equal(new URL(page.url()).hash,fragment,'public exact identity survives transport error');
   assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
   await retry.click();
   const seller=page.locator('[data-selected-catalog-buy="'+id+'"]');await seller.waitFor({state:'visible'});
   assert.equal(await seller.getAttribute('href'),exact.productUrl);
   assert.equal(new URL(page.url()).hash,'');
   assert.equal(await retry.isVisible(),false);
   assert.equal(observedRequests,2);
   assert.equal(await page.locator('#ai-result').isVisible(),false);
   await page.locator('#lab-clear').click();
   assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
   assert.equal(await seller.count(),0);
  }finally{await context.close();}
 }
 console.log('Home and standalone studio recover the same black XL public option after a routed catalog 503.');
}
async function verifyRoyalOutline(browser){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'ko-KR'}),calls=[];
 const observations=require('../assets/observed-products.json'),manifest=require('../assets/product-images.json');
 const royal='wikimedia-93069306-217722766',black='wikimedia-144573623-330289201';
 try{
  await routeContext(context,{version:1,products:[]},calls);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(Math.max(observations.observedAt,...manifest.products.map(row=>row.checkedAt))+1000));
  await page.goto(origin+'/',{waitUntil:'networkidle'});
  const submit=async text=>{
   await page.locator('#shopping-query').fill(text);
   await page.locator('#shopping-search-form button[type=submit]').click();
  };
  const select=async id=>{
   await page.locator('#shopping-discovery [data-discovery-fit="'+id+'"]').click();
   await page.locator('#lab-selected-catalog[data-image-state=ready] [data-selected-catalog-buy="'+id+'"]').waitFor();
   assert.equal(await page.locator('#lab-local-photo-consent').isChecked(),false);
   assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);
  };
  await submit('파랑으로');await submit('반팔 티셔츠 XL');await select(royal);
  await page.locator('#catalog-fitting-studio-link[href]').waitFor();
  assert.ok(await page.locator('#ai-clear').isDisabled());
  await page.locator('#avatar-conversation-input').fill('검정 반팔 티셔츠 XL');
  await page.locator('#avatar-conversation-send').click();
  await page.locator('#avatar-recommendation-results [data-discovery-id="'+black+'"]').waitFor();
  await page.locator('#lab-clear').click();
  assert.equal(await page.locator('#shopping-query').inputValue(),'');
  assert.equal(await page.locator('[data-discovery-id], #avatar-conversation-replies article, #catalog-fitting-studio-link[href], [data-selected-catalog-buy]').count(),0);
  assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
  await submit('검정으로');
  assert.equal(await page.locator('#shopping-interpreted').isVisible(),false,'a color no longer revives the previous shirt');
  await page.locator('#shopping-search-reset').click();
  await submit('파랑으로');await submit('반팔 티셔츠 XL');await select(royal);
  const suggestion=page.locator('#lab-garment-outline-suggested'),preview=page.locator('#lab-garment-photo-preview');
  const fit=page.locator('#lab-local-photo-fit'),result=page.locator('#lab-local-photo-result');
  await suggestion.waitFor();
  assert.equal(await preview.evaluate(c=>c.getContext('2d').getImageData(1,1,1,1).data[3]),255,'guide leaves the full photograph visible');
  await page.locator('#ai-sample-check summary').click();await page.locator('#ai-sample-manual').click();
  await page.locator('#ai-reference-face-confirm').check();await page.locator('#ai-reference-apply').click();
  await page.locator('#ai-reference-continue').click();
  await suggestion.waitFor();
  await fit.click();assert.equal(await result.isVisible(),false,'an unconfirmed guide cannot be fitted');
  await suggestion.click();
  const pixels=await preview.evaluate(c=>{
   const ctx=c.getContext('2d'),sample=(x,y)=>Array.from(ctx.getImageData(Math.round(c.width*x),Math.round(c.height*y),1,1).data);
   return {corner:sample(.02,.02),left:sample(.11,.24),right:sample(.89,.29),hem:sample(.59,.96),body:sample(.40,.62),logo:sample(.49,.36)};
  });
  assert.equal(pixels.corner[3],0);
  for(const p of [pixels.left,pixels.right,pixels.hem,pixels.body])assert.ok(p[3]===255&&p[2]>p[0]+60,JSON.stringify(pixels));
  assert.ok(pixels.logo[0]>140&&pixels.logo[1]>140&&pixels.logo[2]>140,'the white globe stays on the shirt');
  const consent=page.locator('#lab-local-photo-consent');
  assert.equal(await consent.isChecked(),false);
  await fit.click();assert.equal(await result.isVisible(),false,'outline approval never grants photo consent');
  await consent.check();await fit.click();await result.waitFor();
  assert.equal(await result.getAttribute('data-product-id'),royal);
  assert.equal(await result.getAttribute('data-fit-target'),'photo');
  assert.equal(await result.locator('[data-result-catalog-buy]').getAttribute('href'),observations.products.find(p=>p.id===royal).productUrl);
  const canvas=page.locator('#lab-local-photo-canvas');
  const bluePixels=()=>canvas.evaluate(c=>{
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let count=0;for(let i=0;i<data.length;i+=4)if(data[i+2]>data[i]+85&&data[i+2]>data[i+1]+40)count++;
   return count;
  });
  const placement=()=>page.evaluate(()=>['x','y','scale'].map(id=>Number(document.querySelector('#lab-local-photo-'+id).value)));
  assert.deepEqual(await placement(),[48,19,42]);
  const after=await bluePixels();
  await page.locator('#lab-larger').click();
  assert.equal((await placement())[2],45);
  assert.ok(await bluePixels()>after);
  await page.locator('#lab-move').click();
  const rect=await canvas.boundingBox(),session=await context.newCDPSession(page);
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  await touch('touchStart',rect.x+rect.width*.48,rect.y+rect.height*.19);
  await touch('touchMove',rect.x+rect.width*.58,rect.y+rect.height*.29);
  await touch('touchEnd');
  assert.deepEqual(await placement(),[58,29,45]);
  await page.locator('#lab-restore').click();
  assert.equal(await page.locator('#lab-move').getAttribute('aria-pressed'),'false');
  assert.deepEqual(await placement(),[48,19,42]);
  assert.equal(await bluePixels(),after);
  await page.locator('#lab-local-photo-before').check();
  assert.equal(await page.locator('#lab-placement').isVisible(),false);
  assert.ok(after>await bluePixels()+1000,'the approved blue raster changes the actual fitted image');
  await page.locator('#lab-garment-outline-redraw').click();
  assert.equal(await result.isVisible(),false);
  assert.equal(await page.locator('#lab-local-photo-before').isChecked(),false);
  await preview.click({position:{x:30,y:80}});
  assert.equal(await suggestion.isVisible(),false);
  await page.locator('#lab-garment-outline-undo').click();await suggestion.waitFor();
  await submit('검정 반팔 티셔츠 XL');await select(black);
  assert.equal(await suggestion.isVisible(),false,'Royal cannot be carried into a black selection');
  assert.equal(await canvas.evaluate(c=>c.width*c.height),1);
  await page.locator('#lab-clear').click();
  assert.equal(await page.locator('#ai-clean-canvas').evaluate(c=>c.width*c.height),1);
  assert.equal(await page.locator('[data-discovery-id], [data-result-catalog-buy], #catalog-fitting-studio-link[href]').count(),0);
  assert.deepEqual(errors,[]);
  assert.ok(calls.every(call=>new URL(call.url).origin===origin));
  console.log('Royal XL original on mobile Chromium: explicit outline, manual redraw, public photo replacement, separate consent, actual pixels and exact link, then Black XL.');
 }finally{await context.close();}
}
async function verifyLocalImagePin(browser){
 const sourcePath='/assets/photos/coat.jpg';
 const {sha256,width,height}=inspectProductImage(fs.readFileSync(path.join(root,sourcePath)));
 for(const pinMatches of [true,false]){
  const context=await browser.newContext({viewport:{width:820,height:1180}}),calls=[],snapshot=fixture();
  Object.assign(snapshot.products[0],{fittingImageUrl:origin+sourcePath,
   fittingImageSha256:pinMatches?sha256:'0'.repeat(64),fittingImageWidth:width,fittingImageHeight:height});
  const {page,errors}=await prepare(context,snapshot,calls);
  try{
   await analyze(page);await page.locator('[data-catalog-fit="'+itemId+'"]').click();
   const state=pinMatches?'ready':'source-mismatch';
   await page.locator('#lab-selected-catalog[data-image-state="'+state+'"]').waitFor();
   if(pinMatches){
    await page.locator('#lab-local-photo-consent').check();
    await page.locator('#lab-local-photo-fit').click();
    await page.locator('#lab-local-photo-result:not([hidden])').waitFor();
   }else assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);
   assert.equal(calls.filter(row=>row.url===origin+sourcePath&&!row.navigation).length,1);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 console.log('Same-origin garment bytes must match the reviewed hash before decoding or fitting; corrupt pins are blocked.');
}
async function verifyLayeredOutfit(browser){
 const context=await browser.newContext({viewport:{width:744,height:1133},hasTouch:true,isMobile:true,deviceScaleFactor:2}),calls=[];
 const snapshot=fixture(true,Date.now(),layerTest),{page,errors}=await prepare(context,snapshot,calls);
 try{
  const [bottom,top,jacket,replacement,opaque,displayOnly]=layerTest;
  const first=[top.id,bottom.id,jacket.id],second=[replacement.id,bottom.id,jacket.id];
  const consent=page.locator('#lab-local-photo-consent'),target=page.locator('#lab-local-fit-target'),result=page.locator('#lab-local-photo-result');
  const open=ids=>page.evaluate(ids=>A1CatalogFitting.openOutfit(ids),ids);
  const draw=async()=>{await consent.check();await page.locator('#lab-local-photo-fit').click();await result.waitFor();};
  const colorCounts=()=>page.locator('#lab-local-photo-canvas').evaluate((canvas,colors)=>{
   const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
   return colors.map(([r,g,b])=>{let n=0;for(let i=0;i<data.length;i+=4)if(data[i]===r&&data[i+1]===g&&data[i+2]===b)n++;return n;});
  },[bottom.rgb,top.rgb,jacket.rgb,replacement.rgb,knitStripeRgb]);

  await page.locator('#ai-photo').setInputFiles(path.join(root,'assets/photos/man.jpg'));
  await page.locator('#ai-analyze-fit').click();
  await confirmAnalysisCrop(page);
  await page.locator('#studio-personal-model[data-state=ready]').waitFor();
  await open([displayOnly.id,bottom.id]);
  assert.equal(await page.evaluate(()=>A1CatalogFitting.currentOutfit()),null,'display alone cannot grant outfit fitting');
  await open([opaque.id,bottom.id]);
  await page.locator('#lab-selected-catalog[data-image-state=outfit-cutout]').waitFor();
  assert.equal(await result.isVisible(),false,'opaque source photos do not become synthetic 2D cutouts');
  await open(first);
  await page.locator('#lab-selected-catalog[data-image-state=ready]').waitFor();
  assert.equal(await consent.isChecked(),false);await page.locator('#lab-local-photo-fit').click();assert.equal(await result.isVisible(),false);
  await draw();assert.equal(await result.getAttribute('data-fit-target'),'photo');
  const photoPixels=await colorCounts();assert.ok(photoPixels.slice(0,3).every(n=>n>70)&&photoPixels[4]>20,JSON.stringify(photoPixels));
  await result.screenshot({path:path.join(out,'PRIVATE-layered-photo-744.png')});
  const firstCollarPixel=()=>page.locator('#lab-local-photo-canvas').evaluate((canvas,[r,g,b])=>{
   const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
   for(let i=0;i<data.length;i+=4){
    const delta=Math.abs(data[i]-r)+Math.abs(data[i+1]-g)+Math.abs(data[i+2]-b);
    if(delta<6)return Math.floor(i/4/canvas.width);
   }
   return null;
  },neckRgb);
  const photoCollar=await firstCollarPixel();
  assert.ok(photoCollar!==null&&photoCollar<5,'face-cropped photos keep the original collar inside the visible frame');

  await target.selectOption('portrait-headless');
  assert.equal(await consent.isChecked(),false,'switching from photo requires fresh consent');
  assert.equal(await result.isVisible(),false);
  await draw();assert.equal(await result.getAttribute('data-fit-target'),'portrait-headless');
  assert.equal(await result.getAttribute('data-outfit-ids'),[bottom.id,top.id,jacket.id].join(','));
  assert.ok(await page.locator('#lab-local-photo-canvas').evaluate(canvas=>canvas.height<document.querySelector('#studio-personal-model-output canvas').height));
  const firstPortrait=await colorCounts();assert.ok(firstPortrait.slice(0,3).every(n=>n>55)&&firstPortrait[4]>12,JSON.stringify(firstPortrait));
  const lengths=await page.locator('#lab-local-photo-canvas').evaluate((canvas,colors)=>{
   const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height-25);
   return colors.map(([r,g,b])=>{
    let top=canvas.height,bottom=-1;
    for(let i=0;i<data.length;i+=4)if(data[i]===r&&data[i+1]===g&&data[i+2]===b){
     const row=Math.floor(i/4/canvas.width);top=Math.min(top,row);bottom=Math.max(bottom,row);
    }
    return {top,bottom};
   });
  },[top.rgb,bottom.rgb]);
  assert.ok(lengths[1].bottom>lengths[0].bottom&&lengths[0].top<lengths[1].top,'the trouser layer extends below the top');
  const portraitCollar=await firstCollarPixel();
  const portraitShoulders=await page.evaluate(()=>{
   const source=A1StudioPortrait.fittingTarget();
   return source.fittingLandmarks[0].y-Math.ceil(source.height*.19);
  });
  assert.ok(portraitCollar!==null&&portraitCollar<portraitShoulders-5,'the original raised collar sits above the portrait shoulder line');
  await result.screenshot({path:path.join(out,'PRIVATE-layered-headless-744.png')});

  await open(second);await page.locator('#lab-selected-catalog[data-image-state=ready]').waitFor();
  assert.equal(await consent.isChecked(),false);assert.equal(await result.isVisible(),false);
  await target.selectOption('portrait-headless');await draw();
  const switched=await colorCounts();assert.ok(switched[0]>55&&switched[2]>55&&switched[3]>55&&switched[1]===0&&switched[4]===0,JSON.stringify(switched));
  for(const id of [bottom.id,replacement.id,jacket.id]){
   const url=snapshot.products.find(product=>product.id===id).productUrl;
   assert.equal(await result.locator('[data-result-catalog-buy="'+id+'"]').getAttribute('href'),url);
  }
  assert.equal(await result.locator('[data-result-catalog-buy="'+top.id+'"]').count(),0);
  assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);
  assert.deepEqual(errors,[]);
  assert.ok(calls.every(call=>!/shoulderHipRatio|legTorsoRatio|memberEmail|metrics/.test(call.url)));
  const replacementPurchase=snapshot.products.find(item=>item.id===replacement.id).productUrl;
  await result.locator('[data-result-catalog-buy="'+replacement.id+'"]').click();assert.equal(page.url(),replacementPurchase);
  const screenshot='PRIVATE-layered-headless-744.png';
  fs.writeFileSync(path.join(out,'layered-fit-result.json'),JSON.stringify({passed:true,privateFixture:true,merchantNavigationIntercepted:true,realRetailerImageBytes:false,nativeSafari:false,viewport:{width:744,height:1133,devicePixelRatio:2},photoPixels,headlessPixels:firstPortrait,replacementPixels:switched,headlessLayerLengths:lengths,sourceStripePixelIndex:4,exactReplacementPurchase:replacementPurchase,screenshot},null,2)+'\n');
  console.log(`Layered private fixture 744 touch: exact detail URLs, separate consent, layer colors and stripe pixels, distinct lengths, replacement, opaque/display-only block. Screenshot ${out}/${screenshot}`);
 }finally{await context.close();}
}
(async()=>{const publishedBefore=fs.readFileSync(path.join(root,'assets/approved-products.json'),'utf8'),executablePath=process.env.A1_CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),browser=await chromium.launch({executablePath,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 await verifyRoyalOutline(browser);
 for(const[width,lang]of [[820,'ko'],[390,'en']]){
  const stock=width===820?'unknown':'out_of_stock';
  const snapshot=fixture(true,Date.now(),[],stock),context=await browser.newContext({viewport:{width,height:1180},hasTouch:true,isMobile:true,locale:lang==='ko'?'ko-KR':'en-US'}),calls=[];const {page,errors}=await prepare(context,snapshot,calls,{lang});
  const buy=page.locator('[data-catalog-id="'+itemId+'"] [data-catalog-buy]');assert.equal(await buy.getAttribute('href'),purchase);await buy.evaluate(a=>{a.href='https://www.musinsa.com/products/UNREVIEWED-ITEM';});await buy.click();assert.equal(new URL(page.url()).origin,origin,'tampered known-merchant item URL must not navigate');await buy.evaluate((a,url)=>{a.href=url;},purchase);
  if(width===390){
   // The stylist transfers only a public ID. Choosing the visitor-photo target
   // then requires new local analysis and separate consent. No private handoff.
   await page.goto(origin+'/stylist',{waitUntil:'networkidle'});await page.evaluate(()=>A1I18n.setLanguage('en'));await page.locator('#stylist-message').fill('남성 검정 슬랙스 5만원 이하');await page.locator('#stylist-send').click();await page.waitForSelector('[data-discovery-approved-fit="'+itemId+'"]');await page.locator('[data-discovery-approved-fit="'+itemId+'"]').click();await page.waitForURL(origin+'/');await page.waitForFunction(id=>window.A1CatalogFitting?.current()?.id===id,itemId);assert.equal(new URL(page.url()).hash,'','public handoff fragment is removed');assert.equal(await page.locator('#ai-result').isVisible(),false);await analyze(page);
  }else{
   await page.locator('[data-catalog-fit="'+itemId+'"]').click();
   const studio=page.locator('#catalog-fitting-studio-link:not([hidden])');await studio.waitFor();
   assert.match(await studio.getAttribute('href'),new RegExp('^fitting-studio\\.html#fit-product='+itemId+'&fit-key=[a-f0-9]{64}$'));
   const studioPage=await context.newPage();await studioPage.goto(origin+'/'+await studio.getAttribute('href'));
   await studioPage.waitForFunction(id=>window.A1CatalogFitting?.current()?.id===id,itemId);
   assert.equal(new URL(studioPage.url()).hash,'');assert.equal(await studioPage.locator('#ai-form').count(),1);
   assert.equal(await studioPage.locator('[data-selected-catalog-buy="'+itemId+'"]').getAttribute('href'),purchase);
   assert.equal(await studioPage.locator('#ai-result').isVisible(),false);await studioPage.close();
   await analyze(page);
  }
  await page.waitForSelector('#lab-selected-catalog:not([hidden])');await page.waitForFunction(()=>!document.querySelector('#lab-garment-photo-figure').hidden);assert.equal(await page.locator('.lab-card').count(),0,'catalog fitting must not turn on fictional garments');assert.match(await page.locator('#lab-selected-catalog').innerText(),/SYNTHETIC GARMENT/);assert.equal(await page.locator('#lab-local-photo-consent').isChecked(),false,'a reviewed garment image does not grant consent to use the personal image');
  await page.locator('#lab-local-photo-fit').click();assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);await page.locator('#lab-local-photo-consent').check();await page.locator('#lab-local-photo-fit').click();await page.waitForSelector('#lab-local-photo-result:not([hidden])');assert.equal(await page.locator('#lab-local-photo-result').getAttribute('data-product-id'),itemId);
  const changed=await page.evaluate(()=>{const source=document.querySelector('#ai-clean-canvas'),result=document.querySelector('#lab-local-photo-canvas'),base=document.createElement('canvas');base.width=result.width;base.height=result.height;base.getContext('2d').drawImage(source,0,0,base.width,base.height);const a=base.getContext('2d').getImageData(0,0,base.width,base.height-50).data,b=result.getContext('2d').getImageData(0,0,result.width,result.height-50).data;let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30)n++;return n;});assert.ok(changed>1000,'authorized raster must actually change fitting pixels, apart from the watermark');
  await page.locator('#lab-local-photo-result').screenshot({path:path.join(out,`catalog-overlay-${lang}-${width}.png`)});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['a1-fashion:language']);
  if(width===820){await page.locator('#ai-clear').click();assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);assert.equal(await page.locator('#lab-selected-catalog').isVisible(),false);assert.equal(await page.locator('#lab-local-photo-canvas').evaluate(c=>c.width*c.height),1,'explicit delete erases all fitting pixels and public selection');await analyze(page);await page.locator('[data-catalog-fit="'+itemId+'"]').click();await page.waitForSelector('#lab-selected-catalog:not([hidden])');assert.equal(await page.locator('#lab-local-photo-consent').isChecked(),false,'a new selection never restores prior personal-photo consent');}
  const selectedBuy=page.locator('[data-selected-catalog-buy="'+itemId+'"]');assert.equal(await selectedBuy.getAttribute('href'),purchase);await selectedBuy.evaluate(a=>a.click());assert.equal(new URL(page.url()).origin,origin,'synthetic click is blocked');await selectedBuy.click();assert.equal(page.url(),purchase,'no new seller search is needed');assert.deepEqual(errors,[]);for(const call of calls)assert.doesNotMatch(call.url,/shoulderHipRatio|legTorsoRatio|1\.428571|metrics|memberEmail/);
  console.log(`SYNTHETIC catalog fitting ${lang} ${width}, stock ${stock}: reviewed image→separate personal-photo consent→real raster pixels→exact item page; known-merchant guard and tampering checks passed. Merchant response intercepted, never published.`);await context.close();
 }
 // Display permission alone cannot create a fitting capability or import an ID.
 {const context=await browser.newContext(),calls=[];const {page,errors}=await prepare(context,fixture(false),calls);assert.equal(await page.locator('[data-catalog-fit]').count(),0);await page.evaluate(id=>A1CatalogFitting.open(id),itemId);assert.match(await page.locator('#catalog-fitting-status').innerText(),/권한|permission/i);await page.evaluate(()=>A1CatalogFitting.open('FORGED-ITEM'));assert.match(await page.locator('#catalog-fitting-status').innerText(),/상품 자료|product data/i);assert.equal(calls.filter(r=>r.url.includes('/fitting.jpg')).length,0);assert.deepEqual(errors,[]);await context.close();console.log('Display-only/forged catalog IDs: no fitting-image request and distinct permission/data messages.');}
 // Model the browser blocking a cross-origin image response. Intercepted
 // fulfill responses do not consistently enforce native CORS headers. An image
 // denial must show a local fallback, never trigger a proxy/bypass retry.
 {const context=await browser.newContext({viewport:{width:820,height:1180}}),calls=[];const {page,errors}=await prepare(context,fixture(),calls,{cors:false});await analyze(page);await page.locator('[data-catalog-fit="'+itemId+'"]').click();await page.waitForFunction(()=>document.querySelector('#lab-local-photo-status')?.textContent.includes('판매처 이미지'));assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);assert.equal(await page.locator('#lab-garment-photo').isVisible(),true,'safe local-file alternative remains usable');assert.equal(await page.locator('#lab-garment-photo-rights').isChecked(),false);assert.deepEqual(errors,[]);assert.equal(calls.filter(r=>r.url.includes('/fitting.jpg')).length,1,'no proxy or automatic bypass retry');await context.close();console.log('Simulated cross-origin response block: visible explanation, no pixels/proxy/retry, local garment-photo fallback remains.');}
 await verifyOptionalManualProfile(browser);
 await verifyRefreshedSelection(browser);
 await verifySameItemHandoffRetry(browser);
 await verifyLocalImagePin(browser);
 await verifyLayeredOutfit(browser);
 assert.equal(fs.readFileSync(path.join(root,'assets/approved-products.json'),'utf8'),publishedBefore);assert.equal(JSON.parse(publishedBefore).products.length,0,'real public catalog remains empty');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
