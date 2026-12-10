'use strict';
const { confirmAnalysisCrop } = require('./helpers/confirm-analysis-crop.cjs');
// PRIVATE release-preparation transport tests. Every browser request is routed
// locally, including the exact Production hostname. This never contacts Pages,
// a retailer, a CDN, a provider, an auth service or a database. Garment rasters
// are repository coat.jpg and synthetic masks served only by the test routes.
// Chromium touch viewports do not certify native iPad Safari or real CDN CORS.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist'),origin='https://a1fashion.pages.dev';
const previewOrigin='https://public-beta-private.a1fashion.pages.dev';
const out=process.env.A1_PUBLIC_BETA_EVIDENCE||'/workspace/work/public-beta-flow';fs.mkdirSync(out,{recursive:true});
const trials=[];
const id='musinsa-1168906',query='남성 검정 슬랙스 5만원 이하';
const sellerUrl='https://www.musinsa.com/products/1168906';
const imageManifestPath='assets/product-images.json';
const observationsPath='assets/observed-products.json';
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const tracked=['assets/approved-products.json','catalog/source-approvals.json','assets/observed-products.json','assets/product-images.json'];
const sources=['assets/local-fashion-core.js','assets/public-beta-bootstrap.js','assets/preview-experience.js','assets/shopping-search.js','assets/product-discovery-view.js','assets/catalog-fitting.js','assets/lab-entry.js','assets/lab-loader.js','assets/product-lab.js','assets/stylist.js','assets/ai-studio.js','index.html','stylist.html','product-lab.html','functions/api/policy.js','functions/api/stylist.js','server/free-beta.mjs','server/ai-stylist.mjs','scripts/build-site.cjs','scripts/lib/catalog-public-headers.cjs','assets/photos/coat.jpg',...tracked];
sources.push('fitting-studio.html','gltf-proof.html','assets/fitting-studio-view.html','assets/main-fitting-studio.css','assets/avatar-photo-bridge.js','assets/fitting-studio-3d.js','assets/gltf-proof.js','assets/natural-avatar-fit.js','assets/nova-avatar/avatar.glb','assets/proportion-controls.js','assets/proportion-recommendations.js','assets/shopping-conversation.js','assets/site-navigation.js');
sources.push('assets/product-discovery.js','assets/product-images.js');
sources.push('assets/studio-personal-model.js','assets/studio/male-sheet.png','assets/studio/female-sheet.png');
sources.push('assets/product-catalog.js','assets/product-matching.js','assets/wardrobe-suitability.js','assets/wardrobe-preferences.js','assets/wardrobe-outfits.js');
sources.push('assets/fitting-studio.js','assets/studio/look-study-model.webp','assets/studio/look-study-jacket.webp','assets/studio/look-study-result.webp','scripts/lib/product-catalog.cjs');
function instrumentPage({realPose}){
 const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);window.__betaUrls=new Set();window.__betaSelections=0;window.__betaReady=0;window.__localReady=0;window.__betaFetches=[];window.__betaPolicyResponses=[];
 URL.createObjectURL=blob=>{const url=create(blob);__betaUrls.add(url);return url;};URL.revokeObjectURL=url=>{__betaUrls.delete(url);revoke(url);};
 document.addEventListener('change',event=>{if(event.target.id==='ai-photo')__betaSelections++;});
 document.addEventListener('a1:public-beta-ready',()=>{if(window.A1PublicBeta)__betaReady++;});
 document.addEventListener('a1:public-local-ready',()=>{if(window.A1PublicLocal)__localReady++;});
 const nativeFetch=window.fetch;window.fetch=(input,options={})=>{const record={path:new URL(typeof input==='string'?input:input.url,location.href).pathname,method:options.method||'GET',credentials:options.credentials,cache:options.cache,redirect:options.redirect,mode:options.mode};__betaFetches.push(record);return nativeFetch(input,options).then(response=>{if(record.path==='/api/policy')__betaPolicyResponses.push({credentials:options.credentials,status:response.status,type:response.headers.get('Content-Type')});return response;});};
 if(!realPose)window.Pose=class{setOptions(){}onResults(fn){this.result=fn;}async initialize(){}async reset(){}async close(){}async send(){const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:.99}));for(const[index,[x,y]]of Object.entries({11:[.3,.2],12:[.7,.2],23:[.36,.45],24:[.64,.45],25:[.36,.65],26:[.64,.65],27:[.36,.9],28:[.64,.9]}))p[index]={x,y,visibility:.99};this.result({poseLandmarks:p});}};
}
function staticHeaders(pathname,text=fs.readFileSync(path.join(dist,'_headers'),'utf8')){
 const headers={};let active=false;
 for(const line of text.split(/\r?\n/)){
  if(line.startsWith('/')){const pattern=line.trim();active=pattern.endsWith('*')?pathname.startsWith(pattern.slice(0,-1)):pathname===pattern;continue;}
  const match=active&&line.match(/^\s+([^:]+):\s*(.*)$/);if(match)headers[match[1]]=match[2];
 }
 return headers;
}
function privateApprovedFixture({fallback=false,weighted=false,outfit=false}={}){
 const {compileCatalog}=require('../scripts/lib/product-catalog.cjs');
 const {PNG}=require('pngjs');
 const now=Date.now(),products=[],sources=[],rasters=new Map();
 const chart=(waist,hips)=>({unit:'cm',kind:'garment',circumferenceFields:['waist','hips'],rows:[{size:'M',waist,hips,inseam:76}]});
 const listings=outfit?[
  ['kr','KRW',31000,'regular','white-top',{category:'tops',type:'shirt',color:'white'}],
  ['us','KRW',38000,'slim','beige-top',{category:'tops',type:'shirt',color:'beige'}],
  ['kr','KRW',47000,'wide','black-bottom',{color:'black'}],
  ['us','KRW',59000,'straight','navy-bottom',{color:'navy'}]
 ]:weighted?[
  ['kr','KRW',49000,'wide','wide',{stretch:'low',breathability:'low',mobility:'regular',styles:['casual'],sizeChart:chart(92,110)}],
  ['us','USD',49,'straight','straight',{stretch:'high',breathability:'high',mobility:'free',styles:['classic'],sizeChart:chart(94,112)}],
  ['kr','KRW',41000,'wide','rigid',{stretch:'none',breathability:'moderate',mobility:'regular',styles:['streetwear'],sizeChart:chart(64,83)}],
  ['us','USD',90,'regular','sparse',{}]
 ]:[['kr','KRW',49000,'wide'],['us','USD',49,'straight',undefined,fallback?{}:{stretch:'moderate'}]];
 for(const [market,currency,price,fit,variant,apparel={}] of listings){
  const id='PRIVATE-APPROVED-'+(variant||market).toUpperCase(),seller='Private retailer fixture '+market.toUpperCase(),domain=market+'.retailer.invalid';
  const item=fallback?'tee':variant?'slacks-'+variant:'slacks';
  const sourceUrl='https://'+domain+'/reviewed-feed',purchaseUrl='https://'+domain+'/products/test-'+item+'?variant='+market+'-m';
  const imageUrl='https://images.retailer.invalid/'+market+'-'+item+'.png';
  if(!sources.some(source=>source.id==='source-'+market))sources.push({id:'source-'+market,seller,domains:[domain],imageDomains:['images.retailer.invalid'],rightsConfirmed:true,displayApproved:true,fittingUseApproved:true,storageApproved:true,storageEvidenceRef:'Isolated synthetic storage fixture only',validUntil:new Date(now+3600000).toISOString(),evidenceRef:'Isolated synthetic browser fixture only',sourceUrl,retentionHours:1});
  products.push({id,approvalId:'source-'+market,name:'PRIVATE TEST '+market.toUpperCase()+' '+item.toUpperCase(),brand:'Private test',retailer:seller,category:fallback?'tops':'bottoms',type:fallback?'tshirt':'slacks',fit:fallback?'regular':fit,gender:fallback?'women':'unisex',color:fallback?'beige':'black',styles:[],occasions:[],price,currency,sizes:['M'],offerSize:'M',sizeSystem:market.toUpperCase(),sizeChart:null,imageUrl,fittingImageUrl:imageUrl,sourceUrl,purchaseUrl,permissionChecked:true,stock:'in_stock',lastChecked:new Date(now-1000).toISOString(),tags:[],material:'Cotton test label',shippingCountries:['KR','US'],...apparel});
  // A transparent striped trousers raster checks trim, alpha and aspects. It
  // exists only in a route interception, never in a build or seller feed.
  const png=new PNG({width:120,height:160});
  for(let y=16;y<150;y++)for(let x=20;x<100;x++)if(y<56||x<55||x>=65){
   const i=(y*png.width+x)*4,value=Math.floor(x/7)%2?65:125;
   png.data[i]=value;png.data[i+1]=value;png.data[i+2]=market==='us'?value+25:value-15;png.data[i+3]=255;
  }
  const raster=PNG.sync.write(png),imageSha256=sha(raster);
  rasters.set(imageUrl,raster);
  Object.assign(products.at(-1),{sourceProductId:item,variantId:market+'-m',imageSha256,imageWidth:png.width,imageHeight:png.height,
   fittingImageSha256:imageSha256,fittingImageWidth:png.width,fittingImageHeight:png.height});
 }
 const payload={version:1,products},inputSha256=sha(JSON.stringify(payload));
 const {digests}=compileCatalog(payload,{version:1,sources},{now,inputSha256,inspect:true});
 const approvals={version:1,sources:sources.map(source=>({...source,inputSha256,productsSha256:digests[source.id]}))};
 const {snapshot}=compileCatalog(payload,approvals,{now,inputSha256});
 return {snapshot,rasters};
}
function environment(flag,stats){
 const env={A1_FREE_BETA_MODE:flag,AUTH_ISSUER:'https://private-auth.invalid/',AUTH_AUDIENCE:'private-browser-test',AUTH_JWKS_URL:'https://private-auth.invalid/keys'};
 if(flag==='true'){
  for(const key of['MEMBERSHIP_DB','OPENAI_API_KEY','FIREBASE_WEB_API_KEY'])Object.defineProperty(env,key,{get(){stats.forbiddenBindingReads++;throw Error('PRIVATE beta binding trap: '+key);}});
 }else env.MEMBERSHIP_DB={prepare(){stats.databaseCalls++;throw Error('PRIVATE database trap');}};
 return env;
}
function privateGarmentFixture(){
 const raster=fs.readFileSync(path.join(dist,'assets/photos/coat.jpg'));
 const {bytes,width,height,sha256}=require('../scripts/lib/product-image-file.cjs').inspectProductImage(raster);
 const observations=JSON.parse(fs.readFileSync(path.join(dist,observationsPath),'utf8'));
 const product=observations.products.find(row=>row.id===id);
 const imageUrl='/assets/catalog-images/'+id+'.jpg',now=Date.now();
 // Private image authorization never replaces the published data.
 observations.observedAt=now;
 Object.assign(product,{stock:'unknown',checkedAt:now});
 return {raster,imageUrl,observations,manifest:{
  version:1,authorization:{basis:'operator-attestation',reference:'private-browser-fixture',recordedAt:now,validUntil:now+3600000,display:true,local2DFitting:true,externalProcessing:false},
  products:[{id,productUrl:product.productUrl,sourceImageUrl:'https://image.msscdn.net/thumbnails/images/goods_img/20000101/1/private-fixture.jpg?w=100',
   imageUrl,delivery:'local-copy',sha256,bytes,width,height,imageKind:'unverified',checkedAt:now}]
 }};
}
async function prepare(browser,handlers,{width=820,height=1180,touch=true,dpr=1,lang='ko',entry='/',host=origin,policyMode='true',serverFlag=policyMode==='false'?'false':'true',tamper=false,late=false,realPose=false,imageFixture=null,approvedFixture=null,holdAvatar=false}={}){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch,locale:lang==='ko'?'ko-KR':'en-US',reducedMotion:'reduce',serviceWorkers:'block'});
 const calls=[],errors=[],routeErrors=[],violations=[],apiResponses=[],stats={databaseCalls:0,forbiddenBindingReads:0};
 const env=environment(serverFlag,stats),privateEnv=environment('false',stats);privateEnv.A1_FREE_BETA_MODE=serverFlag;
 let release,notice;const gate=new Promise(r=>release=r),seen=new Promise(r=>notice=r);
 let rejectAvatar;const avatarGate=new Promise(resolve=>rejectAvatar=resolve);
 if(tamper)await context.addCookies([{name:'A1_FREE_BETA_MODE',value:'true',url:host},{name:'paid',value:'true',url:host},{name:'plan',value:'PREMIUM',url:host}]);
 const imageManifest=imageFixture?.manifest||JSON.parse(fs.readFileSync(path.join(dist,imageManifestPath),'utf8'));
 const allowedImages=new Set(imageManifest.products.map(row=>row.imageUrl));
 const approvedHeaders=approvedFixture&&require('../scripts/lib/catalog-public-headers.cjs').catalogPublicHeaders(fs.readFileSync(path.join(dist,'_headers'),'utf8'),approvedFixture.snapshot.products);
 let garmentDeliveryBlocked=false,garmentPermissionRevoked=false,permittedPurchase=null;
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());calls.push({url:url.href,method:request.method(),postData:request.postData(),navigation:request.isNavigationRequest()});
  try{
   if(url.origin!==host){
    if(approvedFixture&&url.href===permittedPurchase&&request.isNavigationRequest()){
     assert.equal(request.method(),'GET');assert.equal(request.postData(),null);assert.ok(!request.headers().referer);
     await route.fulfill({contentType:'text/html',body:'<!doctype html><title>Private intercepted exact product navigation</title>'});return;
    }
    if(approvedFixture?.rasters.has(url.href)){
     assert.equal(request.method(),'GET');assert.equal(request.isNavigationRequest(),false);assert.equal(request.postData(),null);assert.ok(!request.headers().referer);
     await route.fulfill({contentType:'image/png',body:approvedFixture.rasters.get(url.href),headers:{'Access-Control-Allow-Origin':host,'Cache-Control':'no-store'}});return;
    }
    assert.equal(request.method(),'GET');assert.equal(request.isNavigationRequest(),false);assert.ok(allowedImages.has(url.href),'only exact manifest garment references can be privately intercepted');
    assert.equal(request.postData(),null);assert.ok(!request.headers().referer,'private garment raster has no referrer');
    await route.fulfill({contentType:'image/jpeg',body:fs.readFileSync(path.join(dist,'assets/photos/coat.jpg')),headers:{'Access-Control-Allow-Origin':host,'Cache-Control':'no-store'}});return;
   }
   if(url.pathname.startsWith('/api/')){
    assert.equal(host,origin,'Preview must make zero API requests');assert.equal(url.search,'');
    const headers=await request.allHeaders(),body=request.postData();
    const req=new Request(url.href,{method:request.method(),headers,...(body===null?{}:{body})});
    if(url.pathname==='/api/policy'){
     assert.equal(request.method(),'GET');notice();if(late||policyMode==='timeout')await gate;
     if(policyMode==='failed'){await route.fulfill({status:503,contentType:'application/json',body:'{}'});return;}
     const response=await handlers.policy.onRequest({request:req,env});
     const reply={status:response.status,headers:{...Object.fromEntries(response.headers),...(policyMode==='mime'?{'content-type':'text/plain'}:{})},body:await response.text()};
     if(policyMode==='timeout')await route.fulfill(reply).catch(()=>{});else await route.fulfill(reply);return;
    }
    let response;
    if(url.pathname==='/api/stylist')response=await handlers.stylist.onRequest({request:req,env});
    else if(url.pathname==='/api/membership')response=await handlers.membership.onRequest({request:req,env});
    else if(url.pathname.startsWith('/api/global/'))response=await handlers.global.handleGlobalRequest(url.pathname.slice('/api/global/'.length),{request:req,env:privateEnv});
    else throw Error('Unexpected API path: '+url.pathname);
    const text=await response.text(),data=JSON.parse(text);apiResponses.push({path:url.pathname,method:request.method(),status:response.status,data});
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:text});return;
   }
   assert.equal(request.method(),'GET');for(const[key,value]of url.searchParams){assert.equal(key,'v');assert.match(value,/^[a-z0-9-]+$/i);}
   if(holdAvatar&&url.pathname==='/assets/nova-avatar/avatar.glb'){
    await avatarGate;await route.fulfill({status:503,contentType:'text/plain',body:''});return;
   }
   if(approvedFixture&&url.pathname==='/assets/approved-products.json'){assert.equal(url.search,'');await route.fulfill({json:approvedFixture.snapshot});return;}
   if(imageFixture&&url.pathname==='/'+observationsPath){assert.equal(url.search,'');await route.fulfill({json:imageFixture.observations});return;}
   if(imageFixture&&url.pathname==='/'+imageManifestPath){
    assert.equal(url.search,'');await route.fulfill({json:garmentPermissionRevoked?{version:1,authorization:null,products:[]}:imageFixture.manifest});return;
   }
   if(imageFixture&&url.pathname===imageFixture.imageUrl){
    assert.equal(url.search,'');
    if(garmentDeliveryBlocked)await route.abort('blockedbyclient');
    else await route.fulfill({contentType:'image/jpeg',body:imageFixture.raster});
    return;
   }
   if(url.pathname.endsWith('.html')){await route.fulfill({status:308,headers:{Location:url.pathname.slice(0,-5)},body:''});return;}
   const htmlRoute=/^\/(?:stylist|product-lab|fitting-studio|gltf-proof|global|account|assets\/fitting-studio-view)$/.test(url.pathname);
   const relative=url.pathname==='/'?'index.html':url.pathname.slice(1)+(htmlRoute?'.html':''),file=path.resolve(dist,relative);
   assert.ok(file.startsWith(dist+path.sep));if(relative==='favicon.ico'&&!fs.existsSync(file)){await route.fulfill({status:204,body:''});return;}
   assert.ok(fs.existsSync(file),'built static resource exists: '+relative);await route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file),headers:staticHeaders(url.pathname,approvedHeaders||undefined)});
  }catch(error){routeErrors.push(error.message);await route.abort('blockedbyclient').catch(()=>{});}
 });
 await context.addInitScript(instrumentPage,{realPose});
 if(tamper)await context.addInitScript(()=>{window.A1_FREE_BETA_MODE=true;window.freeBetaMode=true;localStorage.setItem('A1_FREE_BETA_MODE','true');localStorage.setItem('plan','PREMIUM');});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.exposeFunction('recordBetaCsp',v=>violations.push(v));await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.recordBetaCsp(e.effectiveDirective)));
 const trial={page,context,calls,errors,routeErrors,violations,apiResponses,stats,seen,release,rejectAvatar,host,
  blockGarmentDelivery(){garmentDeliveryBlocked=true;},revokeGarmentPermission(){garmentPermissionRevoked=true;},permitPurchase(url){permittedPurchase=url;}};trials.push(trial);
 await page.goto(host+entry,{waitUntil:'domcontentloaded'});
 if(host===origin&&!late&&policyMode!=='timeout')await page.waitForFunction(()=>__betaPolicyResponses.some(row=>row.credentials==='omit'));
 await page.evaluate(value=>A1I18n.setLanguage(value),lang);
 return trial;
}
async function assertNoPreview(page){assert.equal(await page.evaluate(()=>typeof A1Preview),'undefined');}
async function ready(page,{free=true}={}){
 await page.waitForFunction(()=>window.A1PublicLocal?.mode==='server-public-local');await assertNoPreview(page);
 assert.equal(await page.evaluate(()=>__localReady),1);assert.equal(await page.evaluate(()=>Object.isFrozen(A1PublicLocal)),true);
 if(free){assert.equal(await page.evaluate(()=>A1PublicBeta?.mode),'server-free-beta-local');assert.equal(await page.evaluate(()=>__betaReady),1);assert.equal(await page.evaluate(()=>Object.isFrozen(A1PublicBeta)),true);}
 else{assert.equal(await page.evaluate(()=>typeof A1PublicBeta),'undefined');assert.equal(await page.evaluate(()=>__betaReady),0);}
}
async function search(page){await page.locator('#shopping-query').fill(query);await page.locator('#shopping-search-form button').click();await page.waitForFunction(()=>document.querySelector('#shopping-discovery')?.dataset.state==='ready');assert.equal(await page.locator('#shopping-discovery [data-discovery-id]').count(),2);}
async function analyze(page){await page.locator('#ai-photo').setInputFiles(path.join(dist,'assets/photos/man.jpg'));await page.locator('#ai-analyze').click();await confirmAnalysisCrop(page);await page.waitForFunction(()=>!document.querySelector('#ai-result').hidden);}
function card(page){return page.locator('#shopping-discovery [data-discovery-id="'+id+'"]');}
async function finishOutline(page){
 const preview=page.locator('#lab-garment-photo-preview'),bounds=await preview.boundingBox();
 for(const [x,y] of [[.15,.15],[.85,.15],[.8,.85],[.2,.85]])await preview.click({position:{x:x*bounds.width,y:y*bounds.height}});
 await page.locator('#lab-garment-outline-apply').click();
}
async function select(page){
 const product=card(page);
 await product.scrollIntoViewIfNeeded();
 await product.locator('[data-discovery-fit="'+id+'"]').click();
 await page.waitForSelector('#lab-garment-photo-figure:not([hidden])');
 await finishOutline(page);
}
async function assertLocalGuards(page){
 assert.equal(await page.locator('#lab-open-compare').isDisabled(),true);assert.equal(await page.locator('#lab-open-avatar').isDisabled(),false);
 assert.equal(await page.locator('#avatar-reference-consent').isChecked(),false);
 for(const selector of['#lab-fixtures','#lab-show-all','#lab-reload-image','#lab-fit-flow','#lab-fit-result'])assert.equal(await page.locator(selector).isVisible(),false,selector+' is unavailable in Production');
 await page.evaluate(()=>{document.querySelector('#lab-fixtures').click();document.querySelector('#lab-show-all').click();document.querySelector('#lab-fit').click();});
 assert.equal(await page.locator('[data-lab-product],[data-lab-select],[data-avatar-garment],[data-lab-catalog-compare],[data-lab-offer-compare]').count(),0);assert.equal(await page.locator('#lab-fit-result').isVisible(),false);assert.equal(await page.locator('#lab-comparison').isVisible(),false);
 for(const surface of ['A1PublicLocal','A1PublicBeta'])assert.equal(await page.evaluate(name=>Object.keys(window[name]).some(key=>/member|entitle|authorize|plan|subscription/i.test(key)),surface),false);
 assert.equal(await page.locator('#avatar-root,#gltf-proof-root').count(),0);
 assert.equal(await page.locator('#main-fitting-studio #main-fitting-lab #lab-local-photo-fitting').count(),1);
}
function networkClean(trial){
 assert.deepEqual(trial.routeErrors,[]);assert.deepEqual(trial.errors,[]);assert.deepEqual(trial.violations,[]);assert.equal(trial.stats.databaseCalls,0);assert.equal(trial.stats.forbiddenBindingReads,0);
 for(const req of trial.calls){assert.doesNotMatch(req.url,/shoulderHipRatio|legTorsoRatio|bodyPhoto|metrics|base64|memberEmail|man\.jpg/);if(req.method!=='GET'){assert.equal(new URL(req.url).pathname,'/api/stylist');const data=JSON.parse(req.postData);assert.equal(data.consents.analysis,false);assert.equal(data.consents.externalAI,false);assert.equal(data.metrics,undefined);assert.doesNotMatch(req.postData,/base64|bodyPhoto|data:image/);}}
}
async function sendStylist(page){await page.locator('#stylist-message').fill(query);await page.locator('#stylist-send').click();await page.waitForFunction(()=>!document.querySelector('#stylist-send').disabled);}
async function anonymousPrivateRequest(page,resource='watchlist'){return page.evaluate(async resource=>{const r=await fetch('/api/global/'+resource,{credentials:'same-origin',headers:{'X-A1-Free-Beta-Mode':'true','X-Plan':'PREMIUM'}});return{status:r.status,data:await r.json()};},resource);}
async function assertFailClosed(trial){await assertNoPreview(trial.page);assert.equal(await trial.page.evaluate(()=>typeof A1PublicBeta),'undefined');assert.equal(await trial.page.evaluate(()=>typeof A1PublicLocal),'undefined');assert.equal(await trial.page.locator('#shopping-search').isVisible(),false);assert.equal(await trial.page.locator('#lab-entry').count(),0);assert.deepEqual(await trial.page.evaluate(()=>[__localReady,__betaReady]),[0,0]);}

function assertEmbeddedTransport(trial,initialUrl){
 assert.equal(trial.page.url(),initialUrl,'photo fitting stays on the homepage at the same URL');
 assert.deepEqual(trial.calls.filter(call=>call.navigation).map(call=>call.url),[trial.host+'/']);
 assert.equal(trial.context.pages().length,1);
 assert.ok(!trial.calls.some(call=>/^\/(?:fitting-studio|gltf-proof)(?:\.html)?(?:\/|$)/.test(new URL(call.url).pathname)),
  'the embedded studio does not fetch a standalone page or a proof HTML template');
}

async function startEmbeddedPhoto(trial,{throughNavigation=false,open3D=true}={}){
 const {page}=trial;
 if(trial.host===origin)await ready(page,{free:false});
 else await page.waitForFunction(()=>Boolean(window.A1Preview));
 if(throughNavigation){
  await page.locator('[data-site-link=fitting]').click();
  await page.waitForURL(trial.host+'/#main-fitting-studio');
 }
 const studio=page.locator('#main-fitting-studio'),photo=studio.locator('#ai-studio');
 const panel=studio.locator('#studio-3d-panel'),avatar=panel.locator('#gltf-proof-root');
 const analysisConsent=photo.locator('#avatar-reference-consent'),initialUrl=page.url();
 assert.equal(await studio.isVisible(),true);
 assert.equal(await photo.count(),1);
 assert.equal(await panel.count(),1,'the live viewer panel belongs to the homepage studio before analysis');
 assert.equal(await page.locator('#ai-photo').count(),1);
 assert.equal(await photo.locator('#ai-photo').isVisible(),true);
 assert.equal(await analysisConsent.isChecked(),false);
 assert.equal(await avatar.isVisible(),false);
 assert.ok(!trial.calls.some(call=>new URL(call.url).pathname==='/assets/fitting-studio-view'));
 assert.ok(!trial.calls.some(call=>new URL(call.url).pathname.endsWith('.glb')),'no model download before the visitor starts fitting');
 await photo.locator('#ai-photo').setInputFiles(path.join(dist,'assets/photos/man.jpg'));
 await photo.locator('#ai-analyze-fit').click();
  await confirmAnalysisCrop(page);
 await studio.locator('#avatar-recommendation-results[data-state="ready"]').waitFor();
 assert.ok(!trial.calls.some(call=>new URL(call.url).pathname.endsWith('.glb')),'recommendations are ready before choosing the optional 3D renderer');
 assert.equal(await analysisConsent.isChecked(),true);
 assert.equal(await page.evaluate(()=>__betaSelections),1);
 if(!open3D){
  assert.equal(await avatar.isVisible(),false);
  assertEmbeddedTransport(trial,initialUrl);
  return {studio,photo,panel,avatar,analysisConsent,initialUrl};
 }
 await photo.locator('#lab-open-avatar').click();
 await page.waitForFunction(()=>{
  const frame=window.A1GltfProof?.snapshot();
  return frame?.state==='ready'&&frame.look==='nova'&&frame.bodyFitted&&frame.bodyFitAxes.length>0&&frame.renderCount>0;
 },null,{timeout:90000});
 await page.waitForFunction(()=>{
  const rect=document.querySelector('#main-fitting-studio #gltf-canvas')?.getBoundingClientRect();
  if(!rect||rect.width<=0||rect.height<=0)return false;
  const visibleHeight=Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0);
  return rect.left>=0&&rect.right<=innerWidth+1&&visibleHeight>=Math.min(220,rect.height/2);
 },null,{timeout:8000}).catch(async error=>{
  const layout=await page.evaluate(()=>({viewport:[innerWidth,innerHeight],scrollY,
   canvas:document.querySelector('#main-fitting-studio #gltf-canvas')?.getBoundingClientRect().toJSON()}));
  console.error('Embedded avatar viewport:',layout);
  await page.screenshot({path:path.join(out,'PRIVATE-embedded-visibility-failure-'+layout.viewport[0]+'.png')});
  throw error;
 });
 assert.equal(await avatar.isVisible(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(trial.calls.filter(call=>new URL(call.url).pathname==='/assets/fitting-studio-view').length,1);
 assertEmbeddedTransport(trial,initialUrl);
 return {studio,photo,panel,avatar,analysisConsent,initialUrl};
}

async function resetEmbeddedPhoto(page,{photo,avatar,analysisConsent}){
 await photo.locator('#ai-clear').click();
 assert.equal(await avatar.isVisible(),false);
 assert.equal(await page.locator('#avatar-recommendation-results').isVisible(),false);
 assert.equal(await page.locator('#avatar-conversation-replies [data-conversation-comparison]').count(),0);
 assert.equal(await analysisConsent.isChecked(),false);
 assert.equal(await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.width*canvas.height),1);
 assert.equal(await page.evaluate(()=>window.A1GltfProof?.snapshot().bodyFitted??false),false);
 assert.equal(await page.evaluate(()=>window.A1StudioPortrait.fittingTarget()),null);
 assert.equal(await page.evaluate(()=>__betaUrls.size),0);
}

async function compareInAvatarChat(trial,studio,message){
 const {page,calls}=trial;
 const reply=studio.locator('#avatar-conversation-replies .shopping-conversation-reply').last();
 const comparison=reply.locator('[data-conversation-comparison]');
 const before=calls.length;
 await studio.locator('#avatar-conversation-input').fill(message);
 await studio.locator('#avatar-conversation-send').click();
 await comparison.waitFor();
 assert.equal(await reply.locator('a[href="#avatar-recommendation-results"]').count(),1);
 assert.equal(await page.locator('#avatar-recommendation-results').isVisible(),true);
 assert.ok(!(await reply.innerText()).includes(message),'a request to compare is not echoed as a new reply');
 assert.ok(calls.slice(before).every(call=>call.method==='GET'&&!new URL(call.url).pathname.startsWith('/api/')
  &&!decodeURIComponent(call.url).includes(message)&&!(call.postData||'').includes(message)),
 'comparison does not send the raw request or call an API');
 return comparison.innerText();
}

async function verifyPhotoToAvatar(trial){
 const {page}=trial;
 await page.waitForSelector('#shopping-search:visible');
 const embedded=await startEmbeddedPhoto(trial,{throughNavigation:true});
 const {studio,avatar,initialUrl}=embedded;
 const results=page.locator('#avatar-recommendation-results'),cards=results.locator('[data-discovery-id]'),canvas=avatar.locator('#gltf-canvas');
 await page.waitForSelector('#avatar-recommendation-results[data-state="ready"]:visible');
 assert.equal(await cards.first().getAttribute('data-discovery-id'),'musinsa-4644434','reported shoulder ratio drives the first result');
 assert.match(await cards.first().locator('[data-proportion-reasons]').innerText(),/어깨와 골반|여유핏/);
 assert.equal(await cards.first().locator('[data-discovery-buy]').getAttribute('href'),'https://www.musinsa.com/products/4644434');
 const fittedFrame=sha(await canvas.screenshot());
 assert.equal(await results.locator('[data-avatar-sample]').count(),0,'retail product cards never substitute a 3D garment');
 assert.match(await avatar.locator('#gltf-garment-title').innerText(),/3D 예시 의상/);
 const sample=avatar.locator('#gltf-garment');
 await sample.selectOption('relaxed-trousers');
 await page.waitForFunction(()=>{const frame=window.A1GltfProof?.snapshot();return frame?.bodyFitted&&frame.garment==='relaxed-trousers';});
 const trouserFrame=sha(await canvas.screenshot());
 assert.notEqual(trouserFrame,fittedFrame,'the independent sample renders on the fitted body');

 const measurements=studio.locator('#avatar-proportion-input');
 await measurements.locator('summary').click();
 await measurements.locator('[data-proportion-field=shoulderWidthCm]').fill('34');
 await measurements.locator('[data-proportion-field=hipWidthCm]').fill('41');
 await measurements.locator('#avatar-proportion-apply').click();
 const cardigan='29cm-4145774';
 await page.waitForFunction(id=>document.querySelector('#avatar-recommendation-results [data-discovery-id]')?.dataset.discoveryId===id,cardigan);
 assert.match(await cards.first().locator('[data-proportion-reasons]').innerText(),/어깨와 골반|카디건/);
 const measuredFrame=sha(await canvas.screenshot());
 assert.notEqual(measuredFrame,trouserFrame,'correcting the profile updates the actual body render');

 assert.equal(await cards.first().locator('[data-avatar-sample]').count(),0);
 await sample.selectOption('navy');
 await page.waitForFunction(()=>{const frame=window.A1GltfProof?.snapshot();return frame?.bodyFitted&&frame.garment==='navy';});
 assert.notEqual(sha(await canvas.screenshot()),measuredFrame,'selecting an admissible sample changes its visible garment');
 await canvas.screenshot({path:path.join(out,'PRIVATE-production-personalized-3d.png')});

 await measurements.locator('#avatar-proportion-reset').click();
 await page.waitForFunction(()=>document.querySelector('#avatar-recommendation-results [data-discovery-id]')?.dataset.discoveryId==='musinsa-4644434');
 const input=studio.locator('#avatar-conversation-input'),send=studio.locator('#avatar-conversation-send'),replies=studio.locator('#avatar-conversation-replies');
 const apiBefore=trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length;
 await input.fill('검정 슬랙스');await send.click();
 await page.waitForFunction(()=>{const ids=[...document.querySelectorAll('#avatar-recommendation-results [data-discovery-id]')].map(card=>card.dataset.discoveryId);return ids.length===2&&ids.includes('musinsa-1168906')&&ids.includes('musinsa-4644434');});
 await replies.getByText(/검정.*슬랙스/).first().waitFor();
 await replies.getByText(/조건에 맞는 추천 후보 2개를 찾았습니다/).first().waitFor();
 const historicalNames=await cards.locator('h4').allTextContents();
 const historicalComparison=await compareInAvatarChat(trial,studio,'compare these');
 assert.match(historicalComparison,/추천 상품의 판매처 정보 비교/);
 for(const name of historicalNames)assert.ok(historicalComparison.includes(name),'comparison keeps the same reference products');
 assert.equal(historicalComparison.match(/49,900/g)?.length,2,'each observation retains its listed price');
 assert.doesNotMatch(historicalComparison,/통화가 달라/);
 await input.fill('와이드핏으로');await send.click();
 await page.waitForFunction(id=>{const cards=document.querySelectorAll('#avatar-recommendation-results [data-discovery-id]');return cards.length===1&&cards[0].dataset.discoveryId===id;},id);
 await replies.getByText(/와이드/).first().waitFor();
 await input.fill('추천 상품 비교해줘');await send.click();
 const singleCandidateReply=replies.locator('.shopping-conversation-reply').last();
 await singleCandidateReply.getByText(/비교할 후보가 두 개 미만/).waitFor();
 assert.equal(await singleCandidateReply.locator('[data-conversation-comparison]').count(),0);
 await studio.locator('#avatar-conversation').screenshot({path:path.join(out,'PRIVATE-production-local-style-chat.png')});
 await input.fill('흰색으로');await send.click();
 await replies.getByText(/현재 확인된 상품 중 이 조건과 맞는 후보가 없습니다/).waitFor();
 assert.equal(await cards.count(),0,'the dialogue returns an empty result rather than unrelated garments');
 assert.equal(trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length,apiBefore,'the immediate dialogue performs no API requests');
 assert.equal(await page.evaluate(()=>window.A1GltfProof.snapshot().bodyFitted),true);
 assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);
 assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['a1-fashion:language']);

 await resetEmbeddedPhoto(page,embedded);
 assertEmbeddedTransport(trial,initialUrl);
 networkClean(trial);
}

async function verifyOfficialStudio(trial){
 const {page}=trial;
 await ready(page,{free:false});
 const open=page.locator('[data-studio-mode=three]');
 assert.equal(await open.isDisabled(),false);
 await open.click();
 await page.waitForFunction(()=>{const frame=window.A1GltfProof?.snapshot();return frame?.state==='ready'&&frame.look==='nova'&&frame.triangles>0;},null,{timeout:30000});
 assert.ok(trial.calls.some(call=>new URL(call.url).pathname==='/assets/nova-avatar/avatar.glb'));
 assert.equal(trial.calls.some(call=>new URL(call.url).pathname==='/assets/natural-avatar/sample.glb'),false);
 networkClean(trial);
}

async function verifyRealInference(trial){
 const {page}=trial;
 const vendor=()=>trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/assets/vendor/mediapipe/'));
 assert.equal(vendor().length,0);
 const embedded=await startEmbeddedPhoto(trial);
 assert.ok(vendor().some(call=>new URL(call.url).pathname.endsWith('/pose_landmark_lite.tflite')));
 assert.ok(vendor().some(call=>new URL(call.url).pathname.endsWith('.wasm')));
 await embedded.studio.locator('#avatar-recommendation-results[data-state="ready"]').waitFor();
 assert.ok(await embedded.studio.locator('#avatar-recommendation-results [data-discovery-id]').count()>0);
 await embedded.avatar.locator('#gltf-canvas').screenshot({path:path.join(out,'PRIVATE-production-real-inference-3d.png')});
 await resetEmbeddedPhoto(page,embedded);
 assertEmbeddedTransport(trial,embedded.initialUrl);
 networkClean(trial);
}

async function verifyMobileConsent(trial){
 const {page}=trial,embedded=await startEmbeddedPhoto(trial),{studio,photo,avatar,analysisConsent,initialUrl}=embedded;
 await page.screenshot({path:path.join(out,'PRIVATE-production-mobile-studio-viewport.png')});
 const results=studio.locator('#avatar-recommendation-results');
 await studio.locator('#avatar-recommendation-results[data-state="ready"]').waitFor();
 const originalPhoto=await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL());
 await studio.locator('#avatar-proportion-consent').uncheck();
 await page.waitForFunction(()=>window.A1GltfProof?.snapshot().bodyFitted===false);
 assert.equal(await analysisConsent.isChecked(),false);
 assert.equal(await results.locator('[data-proportion-reasons]').count(),0);
 assert.equal(await page.evaluate(()=>window.A1StudioPortrait.fittingTarget()),null);
 assert.equal(await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL()),originalPhoto,'withdrawal preserves the existing local analysis for a later choice');
 await analysisConsent.check();
 await photo.locator('#lab-open-avatar').click();
 await page.waitForFunction(()=>window.A1GltfProof?.snapshot().bodyFitted===true);
 await studio.locator('#avatar-recommendation-results[data-state="ready"]').waitFor();
 assert.equal(await page.evaluate(()=>__betaSelections),1);
 await avatar.locator('#gltf-canvas').screenshot({path:path.join(out,'PRIVATE-production-mobile-3d.png')});
 await resetEmbeddedPhoto(page,embedded);
 assertEmbeddedTransport(trial,initialUrl);
 networkClean(trial);
}
async function readOwnedPortrait(page,model){
 return page.evaluate(async model=>{
  const canvas=window.A1StudioPortrait.fittingTarget(),context=canvas.getContext('2d');
  const source=new Image();source.src='/assets/studio/'+model+'-sheet.png';await source.decode();
  const crop=document.createElement('canvas');crop.width=canvas.width;crop.height=90;
  const cropContext=crop.getContext('2d');cropContext.drawImage(source,0,0,crop.width,crop.height,0,0,crop.width,crop.height);
  const owned=cropContext.getImageData(0,0,crop.width,crop.height).data;
  const head=context.getImageData(0,0,crop.width,crop.height).data;
  const [left,right]=canvas.fittingLandmarks;
  return {dims:[canvas.width,canvas.height],headMatches:head.every((value,index)=>value===owned[index]),image:canvas.toDataURL(),
   shoulderWidth:Math.abs(left.x-right.x),landmarkCount:canvas.fittingLandmarks.length};
 },model);
}
async function verifyExpiredImages(trial){
 const {page,host,calls}=trial;
 await ready(page);await search(page);
 await page.waitForSelector('#shopping-discovery[data-image-state="ready"][data-image-count="0"]');
 assert.match(await card(page).innerText(),/49,900/);
 assert.equal(await card(page).locator('[data-discovery-buy]').getAttribute('href'),sellerUrl);
 const status=card(page).locator('[data-discovery-fit-state]');
 assert.equal(await status.isVisible(),true);
 assert.equal(await status.getAttribute('data-discovery-fit-state'),'rights-unconfirmed');
 assert.equal(await card(page).locator('[data-avatar-sample]').count(),0);
 assert.equal(await page.locator('#shopping-discovery .product-discovery-media,#shopping-discovery [data-discovery-fit]').count(),0);
 await page.evaluate(id=>A1CatalogFitting.openObserved(id),id);
 assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
 assert.match(await page.locator('#catalog-fitting-status').innerText(),/이용 권한/);
 assert.ok(calls.every(call=>new URL(call.url).origin===host));
 networkClean(trial);
}
async function verifyRecommendationsWithout3D(trial,fixture){
 const {page}=trial;
 await ready(page,{free:false});
 const studio=page.locator('#main-fitting-studio'),photo=studio.locator('#ai-studio'),results=studio.locator('#avatar-recommendation-results');
 const input=studio.locator('#avatar-conversation-input'),send=studio.locator('#avatar-conversation-send');
 const initialUrl=page.url(),novaPath='/assets/nova-avatar/avatar.glb';
 await analyze(page);
 await results.locator('[data-discovery-id]').first().waitFor();
 assert.equal(await photo.locator('#avatar-reference-consent').isChecked(),false);
 assert.equal(await results.locator('[data-proportion-reasons]').count(),0,'photo-only analysis never personalizes recommendations without permission');
 assert.equal(await page.evaluate(()=>A1StudioPortrait.fittingTarget()),null);
 await photo.locator('#avatar-reference-consent').check();
 await results.locator('[data-proportion-evidence="matched"]').first().waitFor();
 assert.equal(await studio.locator('#avatar-conversation').isVisible(),true);
 assert.ok(!trial.calls.some(call=>new URL(call.url).pathname===novaPath),'personalized recommendations are available without downloading Nova');

 const requested=page.waitForRequest(request=>new URL(request.url()).pathname===novaPath);
 await photo.locator('#lab-open-avatar').click();
 await requested;
 await input.fill('여성 베이지 티셔츠');await send.click();
 const historical=results.locator('[data-discovery-official] [data-discovery-id="29cm-3239399"]');
 await historical.waitFor();
 assert.equal(await historical.getAttribute('data-proportion-evidence'),'unconfirmed');
 assert.equal(await historical.locator('[data-proportion-reasons],[data-discovery-fit]').count(),0);
 const historicalUrl=require('../assets/observed-products.json').products.find(row=>row.id==='29cm-3239399').productUrl;
 assert.equal(await historical.locator('[data-discovery-buy]').getAttribute('href'),historicalUrl);
 for(const product of fixture.snapshot.products){
  const card=results.locator('[data-approved-recommendation="'+product.id+'"]');
  await card.waitFor();
  assert.equal(await card.getAttribute('data-proportion-evidence'),'unconfirmed');
  assert.equal(await card.locator('[data-proportion-reasons]').count(),0);
  assert.equal(await card.locator('[data-discovery-approved-buy]').getAttribute('href'),product.productUrl);
 }
 assert.equal(await page.evaluate(()=>A1GltfProof.snapshot().state),'loading');
 trial.rejectAvatar();
 await page.waitForFunction(()=>window.A1GltfProof?.snapshot().state==='error');
 assert.equal(await historical.isVisible(),true,'the viewer error leaves the product list usable');
 const currentComparison=await compareInAvatarChat(trial,studio,'compare these');
 assert.match(currentComparison,/통화가 달라 가격 순위를 매기지 않습니다/);
 assert.equal(await input.isEnabled(),true);
 assert.equal(await page.evaluate(()=>__betaSelections),1);
 assertEmbeddedTransport(trial,initialUrl);
 await photo.locator('#ai-clear').click();
 assert.equal(await results.isVisible(),false);
 assert.equal(await studio.locator('#avatar-conversation-replies [data-conversation-comparison]').count(),0);
 networkClean(trial);
}
async function verifyRecommendedProduct2D(trial,imageFixture){
 const {page}=trial,embedded=await startEmbeddedPhoto(trial),{studio,photo,initialUrl}=embedded;
 const item=studio.locator('#avatar-recommendation-results [data-discovery-id="'+id+'"]');
 const action=item.locator('[data-discovery-fit="'+id+'"]');
 const lab=studio.locator('#main-fitting-lab #lab-local-photo-fitting');
 const result=lab.locator('#lab-local-photo-result');
 await item.scrollIntoViewIfNeeded();
 await item.locator('[data-discovery-fit-state="available"]').waitFor();
 assert.equal(await item.locator('[data-avatar-sample]').count(),0);
 assert.equal(await item.locator('[data-discovery-buy]').getAttribute('href'),sellerUrl);
 assert.equal(await item.locator('[data-discovery-source]').getAttribute('href'),sellerUrl);
 const originalPhoto=await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL());
 await action.click();
 await lab.locator('#lab-garment-photo-figure:not([hidden])').waitFor();
 const original=lab.locator('#lab-retailer-original-image');
 const renderedOriginal=await original.evaluate(image=>({url:image.currentSrc,source:image.dataset.sourceUrl}));
 assert.equal(renderedOriginal.source,new URL(imageFixture.imageUrl,trial.host).href);
 assert.match(renderedOriginal.url,/^blob:/,'the verified same-origin bytes provide the fitted raster');
 const selected=await page.evaluate(()=>A1CatalogFitting.current());
 assert.equal(selected.id,id);
 assert.equal(selected.stock,'unknown');
 assert.equal(selected.productUrl,sellerUrl);
 assert.equal(selected.fittingImageUrl,imageFixture.imageUrl);
 assert.equal(await lab.locator('[data-selected-catalog-buy="'+id+'"]').getAttribute('href'),sellerUrl);
 assert.equal(await lab.locator('#lab-local-photo-consent').isChecked(),false);
 assert.equal(await result.isVisible(),false);
 await finishOutline(page);
 await lab.locator('#lab-local-photo-consent').check();
 await lab.locator('#lab-local-photo-fit').click();
 await result.waitFor();
 assert.equal(await result.locator('[data-result-catalog-buy="'+id+'"]').getAttribute('href'),sellerUrl);
 assert.notEqual(await lab.locator('#lab-local-photo-canvas').evaluate(canvas=>canvas.toDataURL()),originalPhoto);
 assert.equal(await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL()),originalPhoto);
 assert.equal(await page.evaluate(()=>__betaSelections),1);
 await result.screenshot({path:path.join(out,'PRIVATE-production-recommended-product-local-2d.png')});

 await lab.locator('#lab-local-photo-clear').click();
 trial.blockGarmentDelivery();
 await action.click();
 const failed=lab.locator('#lab-selected-catalog[data-image-state="request-error"]');
 await failed.waitFor();
 assert.equal(await result.isVisible(),false);
 assert.equal(await lab.locator('#lab-garment-photo-figure').isVisible(),false);
 assert.equal(await page.evaluate(()=>window.A1GltfProof.snapshot().garment),'source');
 assert.equal(await item.locator('[data-discovery-buy]').getAttribute('href'),sellerUrl);

 trial.revokeGarmentPermission();
 await page.evaluate(productId=>A1CatalogFitting.openObserved(productId),id);
 assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);
 assert.match(await page.locator('#catalog-fitting-status').innerText(),/이용 권한|피팅을 준비하지 못했습니다/);
 assert.equal(await result.isVisible(),false);
 assert.equal(await item.locator('[data-avatar-sample]').count(),0);
 assert.ok(trial.calls.every(call=>new URL(call.url).origin===trial.host));
 await resetEmbeddedPhoto(page,embedded);
 assertEmbeddedTransport(trial,initialUrl);
 networkClean(trial);
}
async function verifyApprovedJourney(trial,fixture){
 const {page}=trial,embedded=await startEmbeddedPhoto(trial,{open3D:false}),{studio,photo,initialUrl}=embedded;
 const results=studio.locator('#avatar-recommendation-results');
 const kr=fixture.snapshot.products.find(product=>product.currency==='KRW');
 const us=fixture.snapshot.products.find(product=>product.currency==='USD');
 const cards=results.locator('[data-approved-recommendation]');
 const card=product=>cards.filter({has:page.locator('[data-discovery-approved-buy="'+product.id+'"]')});
 const input=studio.locator('#avatar-conversation-input'),send=studio.locator('#avatar-conversation-send');
 const apiBefore=trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length;
 await input.fill('검정 슬랙스');await send.click();
 await card(kr).waitFor();await card(us).waitFor();
 assert.equal(await cards.count(),2);
 for(const product of [kr,us]){
  assert.equal(await card(product).getAttribute('data-approved-recommendation'),product.id);
  assert.equal(await card(product).locator('[data-discovery-approved-buy]').getAttribute('href'),product.productUrl);
  assert.equal(await card(product).locator('[data-discovery-approved-source]').getAttribute('href'),product.sourceUrl);
  assert.equal(await card(product).locator('img').getAttribute('src'),product.imageUrl);
  assert.ok((await card(product).innerText()).includes(`판매처 표기 옵션 ${product.color} · ${product.offerSize} · ${product.sizeSystem}`));
  assert.match(await card(product).innerText(),new RegExp(product.currency));
  assert.equal(await card(product).locator('[data-avatar-sample]').count(),0);
 }
 const approvedComparison=await compareInAvatarChat(trial,studio,'추천 상품 비교해줘');
 assert.match(approvedComparison,/통화가 달라 가격 순위를 매기지 않습니다/);
 assert.match(approvedComparison,/와이드|wide/i);
 assert.match(approvedComparison,/일자|스트레이트|straight/i);
 assert.match(approvedComparison,/어깨.*골반|다리.*몸통/);
 for(const product of [kr,us]){
  assert.ok(approvedComparison.includes(product.name));
  assert.ok(approvedComparison.includes(product.retailerName));
  assert.ok(approvedComparison.includes(product.material));
  assert.ok(approvedComparison.includes(product.price.toLocaleString('ko-KR')+' '+product.currency));
  assert.ok(approvedComparison.includes(new Date(product.checkedAt).toLocaleDateString('ko-KR')));
 }
 const measurements=studio.locator('#avatar-proportion-input');
 const portrait=studio.locator('#studio-personal-model'),modelSelect=portrait.locator('#studio-personal-model-select');
 await modelSelect.selectOption('male');
 await portrait.and(page.locator('[data-state="ready"]')).waitFor();
 const initialModel=await readOwnedPortrait(page,'male');
 assert.deepEqual(initialModel.dims,[341,512]);
 assert.equal(initialModel.landmarkCount,18);
 assert.equal(initialModel.headMatches,true,'MODEL A keeps the head from its own stock sheet');
 await measurements.locator('summary').click();
 await measurements.locator('[data-proportion-field=shoulderWidthCm]').fill('53');
 await measurements.locator('[data-proportion-field=hipWidthCm]').fill('39');
 await measurements.locator('#avatar-proportion-apply').click();
 await page.waitForFunction(id=>document.querySelector('#avatar-recommendation-results [data-approved-recommendation]')?.dataset.approvedRecommendation===id,kr.id);
 assert.match(await card(kr).innerText(),/어깨.*골반|와이드핏/);
 await page.waitForFunction(previous=>{
  const canvas=window.A1StudioPortrait.fittingTarget();
  return canvas&&canvas.toDataURL()!==previous;
 },initialModel.image);
 const adjustedModel=await readOwnedPortrait(page,'male');
 assert.notEqual(adjustedModel.shoulderWidth,initialModel.shoulderWidth,'dimensions change the rendered model landmarks');
 assert.equal(adjustedModel.headMatches,true,'shape adjustments keep the existing MODEL A face unchanged');

 await measurements.locator('#avatar-proportion-reset').click();
 await measurements.locator('[data-proportion-field=shoulderWidthCm]').fill('39');
 await measurements.locator('[data-proportion-field=hipWidthCm]').fill('48');
 await measurements.locator('[data-proportion-field=torsoCm]').fill('44');
 await measurements.locator('[data-proportion-field=legCm]').fill('89');
 await measurements.locator('#avatar-proportion-apply').click();
 await page.waitForFunction(id=>document.querySelector('#avatar-recommendation-results [data-approved-recommendation]')?.dataset.approvedRecommendation===id,us.id);
 assert.match(await card(us).innerText(),/다리.*몸통|일자 실루엣/);
 await modelSelect.selectOption('female');
 await portrait.and(page.locator('[data-state="ready"]')).waitFor();
 const femaleModel=await readOwnedPortrait(page,'female');
 assert.deepEqual(femaleModel.dims,[341,512]);
 assert.equal(femaleModel.headMatches,true,'MODEL B keeps its own stock head rather than using the visitor photo');
 assert.notEqual(femaleModel.image,adjustedModel.image);

 const reply=studio.locator('#avatar-conversation-replies .shopping-conversation-reply').last();
 await input.fill('슬랙스를 보여줘');await send.click();
 await reply.getByText(us.name,{exact:true}).waitFor();
 assert.equal(trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length,apiBefore,'on-device dialogue does not call an API');
 const action=card(us).locator('[data-discovery-approved-fit="'+us.id+'"]');
 const lab=studio.locator('#main-fitting-lab #lab-local-photo-fitting'),result=lab.locator('#lab-local-photo-result');
 const fitTarget=lab.locator('#lab-local-fit-target'),fitConsent=lab.locator('#lab-local-photo-consent'),fit=lab.locator('#lab-local-photo-fit');
 const canvas=lab.locator('#lab-local-photo-canvas'),sourceImage=lab.locator('#lab-retailer-original-image');
 const selectedPanel=lab.locator('#lab-selected-catalog'),buy=result.locator('[data-result-catalog-buy="'+us.id+'"]');
 const identityKeys=['id','sourceProductId','variantId','offerSize','sizeSystem','color','imageUrl','fittingImageUrl','imageSha256','fittingImageSha256','productUrl'];
 const identity=Object.fromEntries(identityKeys.map(key=>[key,us[key]]));
 const evidencePrefix=trial.host===origin?'PRIVATE-approved':'PRIVATE-preview-approved';
 async function assertSameProduct(){
  assert.deepEqual(await page.evaluate(keys=>{
   const selected=A1CatalogFitting.current();return Object.fromEntries(keys.map(key=>[key,selected?.[key]]));
  },identityKeys),identity);
  assert.equal(await sourceImage.evaluate(image=>image.currentSrc),us.fittingImageUrl);
  assert.equal(await selectedPanel.locator('[data-selected-catalog-buy="'+us.id+'"]').getAttribute('href'),us.productUrl);
  assert.match(await selectedPanel.innerText(),/판매처 표기 옵션 M · US/);
 }
 async function fitSameProduct(target){
  await fitConsent.check();await fit.click();await result.waitFor();
  assert.equal(await result.getAttribute('data-fit-target'),target);
  assert.equal(await result.getAttribute('data-product-id'),us.id);
  assert.equal(await buy.getAttribute('href'),us.productUrl);
  assert.match(await result.innerText(),/판매처 표기 옵션 M · US/);
  await assertSameProduct();
 }
 const originalPhoto=await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL());
 await action.click();
 await selectedPanel.and(lab.locator('[data-image-state="ready"]')).waitFor();
 await assertSameProduct();
 const trim=await lab.locator('#lab-garment-photo-preview').evaluate(canvas=>{
  const ctx=canvas.getContext('2d');
  return {size:[canvas.width,canvas.height],stripes:[[0,0],[4,0],[37,70]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data))};
 });
 assert.deepEqual(trim,{size:[80,134],stripes:[[125,125,150,255],[65,65,90,255],[0,0,0,0]]},'trimming preserves aspect, stripe colors and transparent pixels');
 assert.equal(await fitConsent.isChecked(),false);
 assert.equal(await result.isVisible(),false);
 assert.equal(await fitTarget.inputValue(),'photo','the existing photo fitting remains the default target');
 await fitSameProduct('photo');
 const firstPhotoFit=await canvas.evaluate(canvas=>canvas.toDataURL());
 assert.notEqual(firstPhotoFit,originalPhoto);
 await result.screenshot({path:path.join(out,evidencePrefix+'-original-photo-fitting.png')});

 await fitTarget.selectOption('portrait-headless');
 assert.equal(await result.isVisible(),false,'switching the target wipes the previous product preview');
 assert.equal(await canvas.evaluate(canvas=>canvas.width*canvas.height),1);
 assert.equal(await fitConsent.isChecked(),false,'portrait fitting needs its own action even after photo fitting consent');
 await assertSameProduct();
 await fit.click();assert.equal(await result.isVisible(),false);
 await fitSameProduct('portrait-headless');
 const portraitPixels=await canvas.evaluate(canvas=>{
  const base=window.A1StudioPortrait.fittingTarget(),height=canvas.height-40,cropTop=base.height-canvas.height;
  const original=base.getContext('2d').getImageData(0,cropTop,base.width,height).data;
  const fitted=canvas.getContext('2d').getImageData(0,0,canvas.width,height).data;
  let different=0;for(let i=0;i<original.length;i+=4)if(Math.abs(original[i]-fitted[i])+Math.abs(original[i+1]-fitted[i+1])+Math.abs(original[i+2]-fitted[i+2])>30)different++;
  return {width:canvas.width,height:canvas.height,different};
 });
 const [modelWidth,modelHeight]=femaleModel.dims;
 assert.deepEqual([portraitPixels.width,portraitPixels.height],[modelWidth,modelHeight-Math.ceil(modelHeight*.19)]);
 assert.ok(portraitPixels.different>500,'the approved raster changes the studio portrait outside the result caption');
 await result.screenshot({path:path.join(out,evidencePrefix+'-headless-portrait-fitting.png')});

 await fitConsent.uncheck();
 assert.equal(await result.isVisible(),false);
 assert.equal(await canvas.evaluate(canvas=>canvas.width*canvas.height),1);
 await fitTarget.selectOption('photo');
 assert.equal(await fitConsent.isChecked(),false);
 await fitSameProduct('photo');
 assert.equal(await canvas.evaluate(canvas=>canvas.toDataURL()),firstPhotoFit,'switching back preserves the original garment raster and photo');
 assert.equal(await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.toDataURL()),originalPhoto);
 assert.equal(await page.evaluate(()=>__betaSelections),1);
 await buy.evaluate(link=>link.click());
 assertEmbeddedTransport(trial,initialUrl);
 assert.ok(!trial.calls.some(call=>new URL(call.url).pathname.endsWith('.glb')),'the MODEL A/B fitting path does not load any 3D model');
 trial.permitPurchase(us.productUrl);
 await buy.click();await page.waitForURL(us.productUrl);
 networkClean(trial);
 return identity;
}
async function verifyWeightedRecommendations(trial,fixture){
 const {page}=trial,embedded=await startEmbeddedPhoto(trial,{open3D:false}),{studio,photo,initialUrl,analysisConsent}=embedded;
 const workbench=studio.locator('#studio-personal-workbench');
 const results=studio.locator('#avatar-recommendation-results');
 const recommendations=results.locator('[data-approved-recommendation]');
 const product=variant=>fixture.snapshot.products.find(row=>row.id==='PRIVATE-APPROVED-'+variant.toUpperCase());
 const selected=row=>results.locator('[data-approved-recommendation="'+row.id+'"]');
 const [wide,straight,rigid,sparse]=['wide','straight','rigid','sparse'].map(product);
 const measurements=studio.locator('#avatar-proportion-input');
 const wardrobe=workbench.locator('.wardrobe-preferences');
 const input=studio.locator('#avatar-conversation-input');
 const apiCalls=trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length;
 await input.fill('슬랙스');await studio.locator('#avatar-conversation-send').click();
 await selected(wide).waitFor();await selected(straight).waitFor();await selected(sparse).waitFor();
 await measurements.locator('summary').click();
 await wardrobe.locator('summary').click();
 const preference=name=>wardrobe.locator('#avatar-wardrobe-'+name);
 const field=name=>measurements.locator('[data-proportion-field="'+name+'"]');
 const rank=async row=>page.waitForFunction(id=>document.querySelector('#avatar-recommendation-results [data-approved-recommendation]')?.dataset.approvedRecommendation===id,row.id);
 const factor=(row,key)=>selected(row).locator('[data-suitability] [data-suitability-factor="'+key+'"]');
 const fill=async (name,value)=>{await preference(name).fill(String(value));await preference(name).blur();};
 for(const [name,value] of [['size','M'],['waist',80],['hips',99]])await fill(name,value);
 await results.locator('[data-suitability-exclusions]').waitFor();
 assert.equal(await selected(rigid).count(),0,'explicitly non-stretch garment smaller than entered circumference is excluded');
 assert.equal(await factor(wide,'size').getAttribute('data-evidence-state'),'supported');
 assert.equal(await factor(sparse,'size').getAttribute('data-evidence-state'),'unknown');
 assert.equal(await factor(sparse,'comfort').getAttribute('data-evidence-state'),'unknown');

 async function profile({shoulder,hips,torso,legs}){
  for(const [name,value] of [['shoulderWidthCm',shoulder],['hipWidthCm',hips],['torsoCm',torso],['legCm',legs]])await field(name).fill(String(value));
  await measurements.locator('#avatar-proportion-apply').click();
 }
 await profile({shoulder:53,hips:39,torso:49,legs:64});
 await rank(wide);
 assert.equal(await factor(wide,'harmony').getAttribute('data-evidence-state'),'supported');
 assert.match(await selected(wide).locator('[data-proportion-reasons]').innerText(),/어깨.*골반|와이드/);
 const wideFirst=await recommendations.first().getAttribute('data-approved-recommendation');
 await selected(wide).screenshot({path:path.join(out,'PRIVATE-recommendation-profile-wide.png')});

 await profile({shoulder:38,hips:43,torso:43,legs:86});
 await rank(straight);
 assert.equal(await factor(straight,'harmony').getAttribute('data-evidence-state'),'supported');
 assert.match(await selected(straight).locator('[data-proportion-reasons]').innerText(),/다리.*몸통|일자/);
 assert.notEqual(await recommendations.first().getAttribute('data-approved-recommendation'),wideFirst);
 await selected(straight).screenshot({path:path.join(out,'PRIVATE-recommendation-profile-straight.png')});

 await profile({shoulder:41,hips:43,torso:49,legs:64});
 await preference('style').selectOption('casual');
 await rank(wide);
 await preference('style').selectOption('classic');
 await rank(straight);
 assert.equal(await field('shoulderWidthCm').inputValue(),'41');
 assert.equal(await selected(wide).count(),1,'style alone reorders the choices without excluding the other verified item');
 await preference('style').selectOption('any');

 await profile({shoulder:53,hips:39,torso:49,legs:64});await rank(wide);
 await preference('comfort').selectOption('breathable');
 await preference('style').selectOption('classic');
 await rank(straight);
 assert.equal(await field('shoulderWidthCm').inputValue(),'53','changing priorities leaves the body inputs unchanged');
 assert.equal(await selected(wide).count(),0,'documented low breathability conflicts with the user priority');
 assert.equal(await factor(straight,'comfort').getAttribute('data-evidence-state'),'supported');
 assert.match(await factor(straight,'comfort').innerText(),/통기성/);
 assert.equal(await factor(straight,'preference').getAttribute('data-evidence-state'),'supported');
 assert.equal(await selected(straight).locator('[data-discovery-approved-buy]').getAttribute('href'),straight.productUrl);
 assert.equal(await selected(straight).locator('[data-discovery-approved-source]').getAttribute('href'),straight.sourceUrl);
 await preference('comfort').selectOption('any');
 await preference('style').selectOption('any');
 await rank(wide);
 for(const row of [wide,straight]){
  assert.match(await selected(row).innerText(),new RegExp(row.currency));
  assert.equal(await selected(row).locator('[data-discovery-approved-buy]').getAttribute('href'),row.productUrl);
  assert.equal(await selected(row).locator('[data-discovery-approved-source]').getAttribute('href'),row.sourceUrl);
 }
 await recommendations.first().screenshot({path:path.join(out,'PRIVATE-recommendation-domestic.png')});
 await selected(straight).screenshot({path:path.join(out,'PRIVATE-recommendation-international.png')});
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(key=>/wardrobe|measurement|photo/i.test(key))||Object.keys(sessionStorage).some(key=>/wardrobe|measurement|photo/i.test(key))),false);
 assert.equal(trial.calls.filter(call=>new URL(call.url).pathname.startsWith('/api/')).length,apiCalls,'styling inputs do not trigger a provider call');
 assert.ok(trial.calls.every(call=>call.postData===null));
 await analysisConsent.uncheck();
 assert.equal(await results.isVisible(),false);
 for(const name of ['size','waist','hips'])assert.equal(await preference(name).inputValue(),'');
 await resetEmbeddedPhoto(page,embedded);
 assert.equal(await photo.locator('#ai-clean-canvas').evaluate(canvas=>canvas.width*canvas.height),1);
 assertEmbeddedTransport(trial,initialUrl);
 networkClean(trial);
}
async function verifyOutfitComposition(trial,fixture){
 const {page}=trial,embedded=await startEmbeddedPhoto(trial,{open3D:false}),{studio,initialUrl}=embedded;
 const outfit=studio.locator('[data-wardrobe-outfit="ready"]');
 await outfit.waitFor();
 const items=outfit.locator('[data-outfit-item]');
 const rows=()=>items.evaluateAll(nodes=>nodes.map(node=>node.dataset.outfitItem))
  .then(ids=>ids.map(id=>fixture.snapshot.products.find(product=>product.id===id)));
 async function verifySelected(){
  const selected=await rows();
  assert.ok(selected.every(Boolean));
  assert.deepEqual(selected.map(row=>row.category).sort(),['bottoms','tops']);
  const total=selected.reduce((sum,row)=>sum+row.price,0);
  assert.ok((await outfit.innerText()).includes(total.toLocaleString('ko-KR')),'outfit total is the sum of the selected seller-listed KRW prices');
  for(const row of selected)assert.equal(await outfit.locator('[data-outfit-buy="'+row.id+'"]').getAttribute('href'),row.productUrl);
  return selected;
 }
 const first=await verifySelected();
 await outfit.screenshot({path:path.join(out,'PRIVATE-approved-outfit-before.png')});
 const replace=outfit.locator('[data-outfit-replace="tops"]');
 await replace.waitFor();
 if(await replace.evaluate(node=>node.tagName)==='SELECT'){
  const choice=await replace.locator('option').evaluateAll(options=>options.find(option=>option.value&&!option.disabled&&!option.selected)?.value);
  assert.ok(choice,'the approved alternative is available for selection');
  await replace.press('ArrowDown');
 }else await replace.click();
 const previousTop=first.find(row=>row.category==='tops');
 await page.waitForFunction(previousId=>![...document.querySelectorAll('[data-wardrobe-outfit="ready"] [data-outfit-item]')].some(node=>node.dataset.outfitItem===previousId),previousTop.id);
 const updated=await verifySelected();
 assert.notEqual(updated.find(row=>row.category==='tops').id,previousTop.id);
 assert.equal(updated.find(row=>row.category==='bottoms').id,first.find(row=>row.category==='bottoms').id,'unselected slots stay on their exact listing');
 assert.equal(new Set([...first,...updated].map(row=>row.retailerName)).size,2,'alternatives draw from the approved listing of another market');
 await outfit.screenshot({path:path.join(out,'PRIVATE-approved-outfit-after.png')});
 await resetEmbeddedPhoto(page,embedded);
 assert.equal(await outfit.isVisible(),false);
 assert.equal(await outfit.locator('[data-outfit-item]').count(),0);
 assertEmbeddedTransport(trial,initialUrl);
 networkClean(trial);
}
(async()=>{
 for(const file of sources)assert.ok(fs.existsSync(path.join(root,file)),'final source exists: '+file);
 for(const file of sources.filter(file=>file!==imageManifestPath&&!file.startsWith('functions/')&&!file.startsWith('server/')&&!file.startsWith('scripts/')&&!file.startsWith('catalog/')))assert.equal(sha(fs.readFileSync(path.join(dist,file))),sha(fs.readFileSync(path.join(root,file))),'run build-site before testing: '+file);
 const sourceImages=fs.readFileSync(path.join(root,imageManifestPath)),builtImages=fs.readFileSync(path.join(dist,imageManifestPath));
 const authorization=JSON.parse(sourceImages).authorization,expired=authorization!==null&&authorization.validUntil<=Date.now();
 if(expired)assert.deepEqual(JSON.parse(builtImages),{version:1,authorization:null,products:[]},'run build-site with the current clock to remove expired merchant images');
 else assert.deepEqual(builtImages,sourceImages,'run build-site before testing: '+imageManifestPath);
 const imageFixture=privateGarmentFixture();
 const approvedFixture=privateApprovedFixture();
 const before=Object.fromEntries(tracked.map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]));
 const sourceHashes=Object.fromEntries(sources.map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]));
 const distHashes=Object.fromEntries(['index.html','stylist.html','product-lab.html','assets/local-fashion-core.js','assets/public-beta-bootstrap.js',imageManifestPath,'_headers'].map(file=>[file,sha(fs.readFileSync(path.join(dist,file)))]));
 const handlers={policy:await import(pathToFileURL(path.join(root,'functions/api/policy.js'))),stylist:await import(pathToFileURL(path.join(root,'functions/api/stylist.js'))),membership:await import(pathToFileURL(path.join(root,'functions/api/membership.js'))),global:await import(pathToFileURL(path.join(root,'functions/api/global/_shared.js')))};
 let providerCalls=0;const originalFetch=globalThis.fetch;globalThis.fetch=async()=>{providerCalls++;throw Error('PRIVATE provider/auth/network trap');};
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={actualProductionContact:false,allBrowserRequestsIntercepted:true,realRetailerPixels:false,realRetailerDownloadVerified:false,realCdnCorsVerified:false,merchantAcceptanceVerified:false,nativeIpadSafari:false,analysisModes:['deterministic fixture','bundled local MediaPipe'],merchantImageAuthorizationExpired:expired,privateRasterFixture:'dist/assets/photos/coat.jpg served only to isolated 2D browser contexts from a synthetic same-origin image manifest and synthetic fresh stock for one product ID',actualPolicyHandler:true,actualStylistHandler:true,cases:[]};
 try{
  {const profile={width:744,height:1133,touch:true,dpr:2},fixture=privateApprovedFixture({weighted:true});
   const trial=await prepare(browser,handlers,{...profile,policyMode:'false',approvedFixture:fixture});
   await verifyWeightedRecommendations(trial,fixture);
   report.cases.push({name:'weighted-evidence-reranks-approved-domestic-and-international-listings-with-local-fit-and-preferences',profile,privateFixtureOnly:true,currencies:['KRW','USD'],bodyProfilesReranked:true,sameBodyPreferenceChanged:true,knownIncompatibilitiesExcluded:true,unknownEvidenceLabeled:true,exactSourceAndBuyerLinks:true,privateInputStayedOnDevice:true,passed:true});
   await trial.context.close();}
  {const profile={width:744,height:1133,touch:true,dpr:2},fixture=privateApprovedFixture({outfit:true});
   const trial=await prepare(browser,handlers,{...profile,policyMode:'false',approvedFixture:fixture});
   await verifyOutfitComposition(trial,fixture);
   report.cases.push({name:'approved-outfit-composes-seller-listings-and-recalculates-total-after-replacement',profile,privateFixtureOnly:true,priceBasedOnListedAmounts:true,keepsUnselectedSlots:true,exactBuyerLinks:true,passed:true});
   await trial.context.close();}
  for(const host of [origin,previewOrigin]){
   const profile={width:744,height:1133,touch:true,dpr:2},trial=await prepare(browser,handlers,{...profile,host,policyMode:'false',approvedFixture});
   const product=await verifyApprovedJourney(trial,approvedFixture);
   report.cases.push({name:'approved-feed-photo-dialogue-cross-market-rerank-both-original-fitting-targets-exact-purchase',profile,testOrigin:host,privateFixtureOnly:true,product,currencies:['KRW','USD'],comparisonWithoutCurrencyRanking:true,separateConsent:true,consentClearedFit:true,profileReranking:true,samePhoto:true,fitTargets:['photo','portrait-headless','photo'],modelABFrontPortraits:true,stockFacePixelsPreservedOnFullPortrait:true,no3DDownload:true,merchantNavigationIntercepted:true,passed:true});
   await trial.context.close();}
  {const profile={width:744,height:1133,touch:true,dpr:2},fixture=privateApprovedFixture({fallback:true});
   const trial=await prepare(browser,handlers,{...profile,policyMode:'false',approvedFixture:fixture,holdAvatar:true});
   await verifyRecommendationsWithout3D(trial,fixture);
   report.cases.push({name:'on-device-recommendations-and-chat-survive-pending-and-failed-optional-renderer',profile,approvedFallbackPrivateFixtureOnly:true,historicalFallback:true,insufficientEvidenceLabeled:true,samePage:true,passed:true});
   await trial.context.close();}
  if(expired){
   const trial=await prepare(browser,handlers);
   await verifyExpiredImages(trial);
   report.cases.push({name:'expired-merchant-images-leave-facts-and-block-image-fitting',realBuiltManifest:true,merchantImageRequests:0,passed:true});await trial.context.close();
  }
  for(const profile of[{width:820,lang:'ko'},{width:390,lang:'en'}]){
   const trial=await prepare(browser,handlers,{...profile,imageFixture}),{page}=trial;await ready(page);await search(page);
   assert.match(await card(page).innerText(),/49,900/);assert.equal(await card(page).locator('[data-discovery-buy]').getAttribute('href'),sellerUrl);
   await analyze(page);const body=await page.locator('#ai-clean-canvas').evaluate(c=>c.toDataURL());await select(page);await assertLocalGuards(page);
   const selected=await page.evaluate(()=>A1CatalogFitting.current());assert.equal(selected.id,id);assert.equal(selected.stock,'unknown');assert.equal(selected.sourceKind,'operator-authorized-observation');assert.equal(selected.authorizationBasis,'operator-attestation');assert.equal(await page.evaluate(()=>__betaSelections),1);assert.equal(await page.locator('#ai-clean-canvas').evaluate(c=>c.toDataURL()),body);assert.equal(await page.locator('#lab-local-photo-consent').isChecked(),false);
   await page.locator('#lab-local-photo-fit').click();assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);await page.locator('#lab-local-photo-consent').check();await page.locator('#lab-local-photo-fit').click();await page.waitForSelector('#lab-local-photo-result:visible');
   const changedPixels=await page.evaluate(()=>{const a=document.querySelector('#ai-clean-canvas'),b=document.querySelector('#lab-local-photo-canvas'),x=a.getContext('2d').getImageData(0,0,a.width,a.height-50).data,y=b.getContext('2d').getImageData(0,0,b.width,b.height-50).data;let count=0;for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>40)count++;return count;});assert.ok(changedPixels>1000);
   const fitted=await page.locator('#lab-local-photo-canvas').evaluate(c=>c.toDataURL());await page.locator('#lab-local-photo-before').check();assert.notEqual(await page.locator('#lab-local-photo-canvas').evaluate(c=>c.toDataURL()),fitted);await page.locator('#lab-local-photo-before').uncheck();
   await page.locator('#lab-local-photo-result').screenshot({path:path.join(out,'PRIVATE-production-local-2d-'+profile.lang+'-'+profile.width+'.png')});
   await page.locator('#lab-local-photo-consent').uncheck();assert.equal(await page.locator('#lab-local-photo-result').isVisible(),false);await page.locator('#ai-clear').click();assert.equal(await page.evaluate(()=>A1CatalogFitting.current()),null);for(const selector of['#ai-clean-canvas','#lab-local-photo-canvas','#lab-garment-photo-preview'])assert.equal(await page.locator(selector).evaluate(c=>c.width*c.height),1);assert.equal(await page.evaluate(()=>__betaUrls.size),0);
   for(const resource of['watchlist','account']){const denied=await anonymousPrivateRequest(page,resource);assert.equal(denied.status,401);assert.equal(denied.data.allowed,false);assert.equal(denied.data.watchlist,undefined);assert.equal(denied.data.identity,undefined);assert.equal(denied.data.plan,undefined);}
   const membership=trial.apiResponses.find(row=>row.path==='/api/membership'&&row.status===200);assert.equal(membership.data.plan,'FREE');assert.equal(membership.data.freeBetaMode,true);assert.equal(membership.data.accessUntil,null);
   assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage)),[]);assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),['a1-fashion:language']);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const policyFetch=await page.evaluate(()=>__betaFetches.find(row=>row.path==='/api/policy'&&row.credentials==='omit'));assert.deepEqual(policyFetch,{path:'/api/policy',method:'GET',credentials:'omit',cache:'no-store',redirect:'error',mode:'same-origin'});
   networkClean(trial);report.cases.push({name:'production-policy-search-photo-metadata-select-consent-same-photo-2d-compare-delete',profile,actualFactCandidates:2,changedPixels,separateConsent:true,bodySelections:1,globalMemberGrant:false,privateRasterOnly:true,passed:true});await trial.context.close();
  }
  {const trial=await prepare(browser,handlers,{entry:'/stylist'}),{page}=trial;await ready(page);await sendStylist(page);await page.waitForFunction(()=>document.querySelector('[data-stylist-public-beta] [data-stylist-discovery]')?.dataset.state==='ready');assert.equal(await page.locator('[data-stylist-discovery] [data-discovery-id]').count(),2);const post=trial.apiResponses.find(row=>row.path==='/api/stylist'&&row.method==='POST');assert.equal(post.status,200);assert.equal(post.data.mode,'DEMO');assert.equal(post.data.freeBetaMode,true);assert.deepEqual(post.data.products,[]);assert.equal(post.data.usage,null);assert.equal(post.data.comparison,null);assert.deepEqual(post.data.discounts,[]);assert.equal(await page.locator('.stylist-product').count(),0);await page.locator('#stylist-clear').click();assert.equal(await page.locator('[data-stylist-discovery]').count(),0);networkClean(trial);report.cases.push({name:'production-anonymous-actual-server-DEMO-then-separate-public-facts',frontendDemoFallback:false,passed:true});await trial.context.close();}
  {const profile={width:1366,height:900,touch:false},trial=await prepare(browser,handlers,{...profile,policyMode:'false'});
   await verifyPhotoToAvatar(trial);
   report.cases.push({name:'production-homepage-embedded-desktop-studio-photo-optional-nova-evidence-ranked-outfit-and-dialogue',profile,serverFreeBeta:false,samePage:true,standaloneHtmlRequests:0,realGeometry:true,privatePoseFixture:true,manualProportionsRerank:true,separateExampleWardrobe:true,localFollowUps:true,historicalComparison:true,comparisonClearedWithAnalysis:true,passed:true});
   await trial.context.close();}
  {const profile={width:820,height:1180,touch:true},trial=await prepare(browser,handlers,{...profile,policyMode:'false',realPose:true});
   await verifyRealInference(trial);
   report.cases.push({name:'production-homepage-embedded-tablet-studio-real-mediapipe-recommendations-and-optional-personalized-nova',profile,samePage:true,standaloneHtmlRequests:0,realInference:true,realGeometry:true,passed:true});
   await trial.context.close();}
  {const profile={width:390,height:844,touch:true},trial=await prepare(browser,handlers,{...profile,policyMode:'false'});
   await verifyMobileConsent(trial);
   report.cases.push({name:'production-homepage-embedded-phone-studio-withdraw-and-reapply-consent-with-the-same-photo-then-reset',profile,samePage:true,standaloneHtmlRequests:0,photoSelections:1,passed:true});
   await trial.context.close();}
  {const profile={width:820,height:1180,touch:true},trial=await prepare(browser,handlers,{...profile,policyMode:'false',imageFixture});
   await verifyRecommendedProduct2D(trial,imageFixture);
   report.cases.push({name:'production-homepage-recommended-product-exact-source-on-device-2d-and-failures-with-no-3d-substitute',profile,samePage:true,authorizedPrivateFixture:true,matchingOfficialLinks:true,deliveryFailureBlocked:true,permissionRecheckBlocked:true,passed:true});
   await trial.context.close();}
  {const trial=await prepare(browser,handlers,{entry:'/fitting-studio',policyMode:'false'});
   await verifyOfficialStudio(trial);
   report.cases.push({name:'production-studio-loads-real-default-nova-after-trusted-local-capability',serverFreeBeta:false,passed:true});
   await trial.context.close();}
  {const profile={width:744,height:1133,touch:true,dpr:2};
   const trial=await prepare(browser,handlers,{...profile,host:previewOrigin,entry:'/fitting-studio'}),{page}=trial;
   const study=page.locator('#look-benchmark');
   await study.scrollIntoViewIfNeeded();
   const sizes=await study.locator('img').evaluateAll(images=>Promise.all(images.map(async image=>{
    await image.decode();return [image.naturalWidth,image.naturalHeight];
   })));
   assert.deepEqual(sizes,[[800,1000],[800,1000],[800,1000]]);
   assert.match(await study.innerText(),/실험용 이미지.*데님 질감도 달라져/s);
   assert.equal(await study.locator('[data-discovery-buy],[data-catalog-fit]').count(),0);
   await study.screenshot({path:path.join(out,'studio-jacket-study.png')});
   await study.getByRole('link',{name:'내 체형 분석과 상품 추천 열기'}).click();
   assert.equal(new URL(page.url()).hash,'#studio-photo-flow');
   assert.equal(await page.evaluate(()=>window.A1CatalogFitting?.current()??null),null);
   networkClean(trial);
   report.cases.push({name:'studio-loads-three-etamong-study-images-and-links-to-analysis-without-selecting-a-product',profile,researchImages:sizes.length,precomputed:true,actualRetailProduct:false,passed:true});
   await trial.context.close();}
  for(const policyMode of['failed','mime','timeout']){
   const trial=await prepare(browser,handlers,{policyMode,tamper:true}),{page}=trial;await trial.seen;
   await page.evaluate(()=>{document.dispatchEvent(new CustomEvent('a1:policy-ready',{detail:{freeBetaMode:true,plan:'PREMIUM',allowed:true}}));document.dispatchEvent(new CustomEvent('a1:public-local-ready'));});
   if(policyMode==='timeout'){await page.waitForTimeout(5250);trial.release();await page.waitForLoadState('networkidle');}
   await assertFailClosed(trial);await analyze(page);assert.equal(await page.locator('#ai-result').isVisible(),true);assert.equal(await page.locator('#lab-entry').count(),0);
   networkClean(trial);report.cases.push({name:'production-'+policyMode+'-policy-fails-closed-despite-cookie-storage-flag-event-tampering',photoAnalysisSurvives:true,passed:true});await trial.context.close();
  }
  {const trial=await prepare(browser,handlers,{entry:'/stylist',policyMode:'false',serverFlag:'false',tamper:true}),{page}=trial;await ready(page,{free:false});await sendStylist(page);const post=trial.apiResponses.find(row=>row.path==='/api/stylist'&&row.method==='POST');assert.equal(post.status,401);assert.equal(post.data.error,'authentication_required');assert.equal(await page.locator('.stylist-message').count(),0);assert.equal(await page.locator('[data-stylist-discovery]').count(),0);await assertNoPreview(page);assert.equal(await page.evaluate(()=>typeof A1PublicBeta),'undefined');networkClean(trial);report.cases.push({name:'false-server-flag-keeps-production-stylist-membership-protected',localFashionEnabled:true,clientFlagsCannotGrant:true,passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{entry:'/stylist',policyMode:'mime',serverFlag:'true'}),{page}=trial;await sendStylist(page);const post=trial.apiResponses.find(row=>row.path==='/api/stylist'&&row.method==='POST');assert.equal(post.status,200);assert.equal(post.data.mode,'DEMO');assert.equal(await page.locator('.stylist-answer-mode').count(),1);assert.equal(await page.locator('[data-stylist-discovery]').count(),0);assert.equal(await page.evaluate(()=>typeof A1PublicBeta),'undefined');networkClean(trial);report.cases.push({name:'unverified-browser-policy-keeps-existing-production-server-DEMO-without-local-supplement',passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{late:true,imageFixture}),{page}=trial;await trial.seen;await analyze(page);assert.equal(await page.locator('#lab-entry').count(),0);trial.release();await ready(page);await page.waitForSelector('#lab-entry:not([hidden])');assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),false);assert.equal(await page.evaluate(()=>__betaSelections),1);await search(page);await select(page);assert.equal(await page.locator('#lab-local-photo-consent').isChecked(),false);await page.locator('#ai-clear').click();networkClean(trial);report.cases.push({name:'late-server-policy-replays-current-analysis-without-photo-reselection-or-consent',passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{entry:'/stylist',late:true}),{page}=trial;await trial.seen;await sendStylist(page);assert.equal(trial.apiResponses.find(row=>row.method==='POST')?.status,200);assert.equal(await page.locator('[data-stylist-discovery]').count(),0);trial.release();await ready(page);await page.waitForFunction(()=>document.querySelector('[data-stylist-discovery]')?.dataset.state==='ready');assert.equal(await page.locator('[data-stylist-discovery] [data-discovery-id]').count(),2);assert.equal(trial.calls.filter(row=>row.method==='POST').length,1);networkClean(trial);report.cases.push({name:'late-server-policy-attaches-facts-to-completed-real-server-DEMO-once',passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{entry:'/stylist',late:true}),{page}=trial;await trial.seen;await sendStylist(page);await page.locator('#stylist-clear').click();trial.release();await ready(page);await page.waitForLoadState('networkidle');assert.equal(await page.locator('.stylist-message,[data-stylist-discovery]').count(),0);assert.equal(trial.calls.filter(row=>new URL(row.url).pathname==='/assets/observed-products.json').length,0);networkClean(trial);report.cases.push({name:'late-policy-never-resurrects-cleared-server-DEMO-or-public-facts',passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{late:true}),{page}=trial;await trial.seen;await analyze(page);await page.locator('#ai-clear').click();trial.release();await ready(page);await page.waitForLoadState('networkidle');assert.equal(await page.locator('#lab-entry').isVisible(),false);assert.equal(await page.locator('#shopping-analysis-consent').isDisabled(),true);assert.equal(await page.locator('#ai-result').isVisible(),false);assert.equal(await page.evaluate(()=>__betaUrls.size),0);networkClean(trial);report.cases.push({name:'late-policy-never-replays-cleared-analysis-or-consent',passed:true});await trial.context.close();}
  {const trial=await prepare(browser,handlers,{host:previewOrigin}),{page}=trial;await page.waitForFunction(()=>!!window.A1Preview);assert.equal(await page.evaluate(()=>typeof A1PublicBeta),'undefined');assert.equal(await page.evaluate(()=>typeof A1PublicLocal),'undefined');await search(page);assert.equal(trial.calls.filter(row=>new URL(row.url).pathname.startsWith('/api/')).length,0);networkClean(trial);report.cases.push({name:'preview-local-search-remains-isolated-with-zero-api-requests',passed:true});await trial.context.close();}
  assert.equal(providerCalls,0);for(const[file,hash]of Object.entries(before))assert.equal(sha(fs.readFileSync(path.join(root,file))),hash,'source data unchanged: '+file);
  for(const[file,hash]of Object.entries(sourceHashes))assert.equal(sha(fs.readFileSync(path.join(root,file))),hash,'tested source unchanged: '+file);
  for(const[file,hash]of Object.entries(distHashes))assert.equal(sha(fs.readFileSync(path.join(dist,file))),hash,'tested dist unchanged: '+file);report.passed=true;
 }catch(error){report.failure=error.stack;throw error;}finally{
  report.providerAuthNetworkCalls=providerCalls;report.transportTrials=trials.map(trial=>({requestCount:trial.calls.length,apiRequests:trial.calls.filter(row=>new URL(row.url).pathname.startsWith('/api/')).map(row=>({path:new URL(row.url).pathname,method:row.method})),...trial.stats,routeErrors:trial.routeErrors,pageErrors:trial.errors,cspViolations:trial.violations}));report.sourceHashes=sourceHashes;report.distHashes=distHashes;fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');globalThis.fetch=originalFetch;await browser.close();
 }
 console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,actualProductionContact:false,realRetailerPixels:false,nativeIpadSafari:false}));
})().catch(error=>{console.error(error);process.exitCode=1;});
