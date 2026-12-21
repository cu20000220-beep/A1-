'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const discovery = require('../assets/product-discovery.js');
const images = require('../assets/product-images.js');
const catalog = require('../assets/product-catalog.js');
const assets = path.join(__dirname, '../assets');
const read = name => fs.readFileSync(path.join(assets, name), 'utf8');

test('studio fits authorized observed items regardless of stock and clears selections when verification fails', async () => {
 const manifest = structuredClone(require('./fixtures/legacy-product-images.json'));
 const now = manifest.authorization.validUntil - 1000;
 const observations = structuredClone(require('./fixtures/legacy-product-observations.json'));
 const image = manifest.products.find(item => item.id === 'musinsa-1168906');
 const listing = observations.products.find(item => item.id === image.id);
 // Make only this private fixture eligible; the public snapshot stays unchanged.
 observations.observedAt = now;
 listing.checkedAt = now - 1000;
 listing.stock = 'in_stock';
 const snapshots = {
  '/assets/observed-products.json': observations,
  '/assets/product-images.json': manifest,
  '/assets/approved-products.json': { version: 1, products: [] }
 };
 const document = new EventTarget(), window = new EventTarget();
 const status = {}, sections = { '#studio-photo-status': { after() {} } };
 Object.assign(document, {
  readyState: 'complete',
  createElement: () => Object.assign(status, { setAttribute() {} }),
  querySelector: selector => selector === '#catalog-fitting-status' && status.id ? status : sections[selector]
 });
 let opened = false;
 Object.assign(window, {
  A1Preview: {}, A1ProductCatalog: catalog, A1LabTemplates: { initialize() {} },
  A1I18n: { register() {}, setText: (target, message) => { target.textContent = message; } },
  A1StudioPhotoFitting: {
   snapshot: () => ({ state: opened ? 'ready' : 'idle' }),
   async open() {
    Object.assign(sections, { '#ai-form': {}, '#ai-result': { hidden: true }, '#lab-root': {} });
    opened = true;
    return true;
   }
  },
  A1ProductDiscovery: { validateSnapshot: snapshot => discovery.validateSnapshot(snapshot, { now }) },
  A1ProductImages: {
   validateManifest: (snapshot, facts) => images.validateManifest(snapshot, facts, { now }),
   fittingProduct: (snapshot, facts, id) => images.fittingProduct(snapshot, facts, id, { now })
  }
 });
 const origin = 'https://example.test';
 vm.runInNewContext(read('catalog-fitting.js'), {
  window, document, location: { origin, hash: '', assign() { assert.fail('studio must stay on the same page'); } },
  URL, URLSearchParams, AbortController, CustomEvent, Date: { now: () => now },
  setTimeout, clearTimeout, fetch: async (url, options) => {
   assert.ok(Object.hasOwn(snapshots, url));
   assert.equal(options.credentials, 'omit');
   if (snapshots[url] === null) return new Response('', { status: 503 });
   return new Response(JSON.stringify(snapshots[url]), { headers: { 'content-type': 'application/json' } });
  }
 });
 const fitting = window.A1CatalogFitting;
 try {
  await fitting.openObserved(image.id);
  assert.equal(opened, true);
  assert.equal(fitting.current().id, image.id);
  assert.equal(fitting.current().productUrl, image.productUrl);
  assert.equal(fitting.current().fittingImageUrl, image.imageUrl);
  document.dispatchEvent(new CustomEvent('a1:analysis-cleared', { detail: { reason: 'photo-replacement' } }));
  assert.equal(fitting.current().id, image.id);

  await fitting.open('missing-item');
  assert.equal(fitting.current(), null);
  assert.match(status.textContent, /상품 자료/);

  for (const stock of ['unknown', 'out_of_stock']) {
   listing.stock = stock;
   await fitting.openObserved(image.id);
   assert.equal(fitting.current().id, image.id);
   assert.equal(fitting.current().productUrl, image.productUrl);
  }

  listing.stock = 'in_stock';
  listing.checkedAt = now - 24 * 60 * 60 * 1000;
  await fitting.openObserved(image.id);
  assert.equal(fitting.current().id, image.id);
  assert.equal(fitting.current().expiresAt, manifest.authorization.validUntil);

  listing.checkedAt = now - 1000;
  const expected = fitting.current();
  const mismatch = await fitting.openObserved(image.id, { ...expected, productUrl: 'https://different.example.test/p/1' });
  assert.equal(mismatch.retryable, false);
  assert.match(mismatch.message, /옵션 또는 원본/);
  assert.equal(fitting.current(), null);
  snapshots['/assets/product-images.json'] = null;
  const retry = await fitting.openObserved(image.id, expected);
  assert.equal(retry.retryable, true);
  assert.equal(retry.message, status.textContent);
  assert.equal(fitting.current(), null);
  snapshots['/assets/product-images.json'] = manifest;
  await fitting.openObserved(image.id, expected);
  assert.equal(fitting.current().id, image.id);
  assert.equal(status.textContent, '');
  snapshots['/assets/product-images.json'] = { ...manifest, authorization: { ...manifest.authorization, local2DFitting: false } };
  const revoked = await fitting.openObserved(image.id, expected);
  assert.equal(revoked.retryable, false);
  assert.match(revoked.message, /권한/);
  assert.equal(fitting.current(), null);
  snapshots['/assets/product-images.json'] = { version: 1, authorization: null, products: [] };
  const denied = await fitting.openObserved(image.id, expected);
  assert.equal(denied.retryable, false);
  assert.equal(denied.message, status.textContent);
  assert.equal(fitting.current(), null);
  assert.match(status.textContent, /권한/);
 } finally {
  fitting.clear();
 }
});

const listingFields=['id','approvalId','sourceProductId','variantId','color','offerSize','sizeSystem','productUrl','imageUrl','fittingImageUrl','sourceImageUrl','imageSha256','imageWidth','imageHeight','fittingImageSha256','fittingImageWidth','fittingImageHeight','sha256','width','height'];

function handoffFixture({ studio=false, mismatch=false, missing=false, blockRetry=false }={}) {
 const origin='https://example.test', pathname=studio?'/fitting-studio.html':'/';
 const observations=JSON.parse(read('observed-products.json')), manifest=JSON.parse(read('product-images.json'));
 let now=Math.max(observations.observedAt,...manifest.products.map(row=>row.checkedAt))+1000;
 const variant='330289201';
 const id=observations.products.find(row=>row.variantId===variant).id;
 const alternate=observations.products.find(row=>row.variantId==='330289195').id;
 const exact=images.fittingProduct(manifest,observations,id,{now});
 const key=require('node:crypto').createHash('sha256').update(JSON.stringify(listingFields.map(k=>exact[k]??null))).digest('hex');
 const hash='#'+new URLSearchParams({'fit-observed-product':id,'fit-key':mismatch?'0'.repeat(64):key});
 const sections=new Map(), document=new EventTarget(), window=new EventTarget();
 function element(){const el=new EventTarget();el.setAttribute=()=>{};el.after=child=>sections.set('#'+child.id,child);return el;}
 for(const key of ['#lab-root','#main-fitting-lab','#ai-form',studio?'#studio-photo-status':'#shopping-query-status']){
  sections.set(key,element());
 }
 Object.assign(document,{readyState:'complete',createElement:element,querySelector:selector=>sections.get(selector)||null});
 Object.assign(window,{
  A1Preview:{},A1ProductCatalog:catalog,A1LabTemplates:{initialize(){}},
  A1I18n:{register(){},setText:(target,message)=>{target.textContent=message;}},
  ...(studio?{A1StudioPhotoFitting:{snapshot:()=>({state:'ready'})}}:{}),
  A1ProductDiscovery:{validateSnapshot:snapshot=>discovery.validateSnapshot(snapshot,{now})},
  A1ProductImages:{
   validateManifest:(snapshot,facts)=>images.validateManifest(snapshot,facts,{now}),
   fittingProduct:(snapshot,facts,id)=>images.fittingProduct(snapshot,facts,id,{now})
  }
 });
 const location={origin,pathname,hash,search:'',assign(){assert.fail('in-place retry must not navigate');}};
 let calls=0, release;
 const selected=[];
 document.addEventListener('a1:catalog-fitting-selected',event=>selected.push(event.detail.id));
 vm.runInNewContext(read('catalog-fitting.js'),{
  window,document,location,history:{replaceState(state,title,url){assert.equal(url,pathname);location.hash='';}},
  URL,URLSearchParams,AbortController,CustomEvent,Date:{now:()=>now},TextEncoder,crypto:require('node:crypto').webcrypto,
  setTimeout,clearTimeout,fetch:async(url,options)=>{
   assert.equal(options.credentials,'omit');
   if(url==='/assets/observed-products.json'){
    if(++calls===1)throw new TypeError('transient network error');
    if(calls===2&&blockRetry)await new Promise(resolve=>{release=resolve;});
   }
   assert.ok(['/assets/observed-products.json','/assets/product-images.json'].includes(url));
   const body=url.endsWith('images.json')?manifest:missing?{...observations,products:observations.products.filter(row=>row.id!==id)}:observations;
   return new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});
  }
 });
 const controller=window.A1CatalogFitting;
 if(studio)controller.resumeHandoff(); // Studio adapter delegates to this after mounting the shared UI.
 return {controller,document,window,location,query:selector=>sections.get(selector),calls:()=>calls,release:()=>release?.(),selected,id,alternate,exact,setNow:value=>{now=value;}};
}

async function waitUntil(wanted){
 const end=Date.now()+2000;
 while(!wanted()&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,5));
 assert.ok(wanted(),'expected selection state');
}

for(const studio of [false,true]){
 test(`same-item ${studio?'studio':'home'} handoff retains exact option and digest through catalog transport failure`,async()=>{
  const f=handoffFixture({studio});const initial=f.location.hash;
  await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
  assert.equal(f.location.hash,initial);
  assert.equal(f.controller.current(),null);
  assert.equal(f.controller.resumeHandoff(),null,'opening the ready shell does not trigger an unrequested second attempt');
  assert.equal(f.calls(),1);
  f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
  await waitUntil(()=>f.controller.current()?.id===f.id);
  assert.equal(f.controller.current().variantId,'330289201');
  assert.equal(f.controller.current().productUrl,f.exact.productUrl);
  assert.equal(f.location.hash,'');
  assert.equal(f.query('#catalog-fitting-retry').hidden,true);
  assert.deepEqual(f.selected,[f.id]);assert.equal(f.calls(),2);
  f.controller.clear();
 });
}

test('retry still rejects changed digests and missing products',async()=>{
 for(const [opts,message] of [[{mismatch:true},/옵션 또는 원본 이미지/],[{missing:true},/상품 자료/]]){
  const f=handoffFixture({studio:true,...opts});
  await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
  f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
  await waitUntil(()=>message.test(f.query('#catalog-fitting-status')?.textContent));
  assert.equal(f.controller.current(),null);assert.equal(f.location.hash,'');
  assert.equal(f.query('#catalog-fitting-retry').hidden,true);assert.deepEqual(f.selected,[]);
  f.controller.clear();
 }
});

test('a newer explicit choice wins when the old handoff retry has not finished',async()=>{
 const f=handoffFixture({studio:true,blockRetry:true});
 await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
 f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
 await waitUntil(()=>f.calls()===2);
 await f.controller.openObserved(f.alternate);
 f.release();
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(f.controller.current().variantId,'330289195');
 assert.equal(f.location.hash,'');
 assert.equal(f.query('#catalog-fitting-retry').hidden,true);
 assert.deepEqual(f.selected,[f.alternate]);
 f.controller.clear();
});

test('a stale discovery card cannot publish errors after newer selections or replacement results',async(t)=>{
 for(const selectAnother of [false,true]){
  const f=handoffFixture({studio:true,blockRetry:true});t.after(()=>f.controller.clear());
  await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
  let attached=true;
  const old=f.controller.openObserved(f.id,{...f.exact,color:'changed'},undefined,{isCurrent:()=>attached});
  await waitUntil(()=>f.calls()===2);
  if(selectAnother)await f.controller.openObserved(f.alternate);
  else attached=false;
  f.release();
  assert.equal(await old,undefined);
  assert.equal(f.query('#catalog-fitting-status').textContent,'');
  assert.equal(f.controller.current()?.id,selectAnother?f.alternate:undefined);
  assert.deepEqual(f.selected,selectAnother?[f.alternate]:[]);
 }
});

test('replacing search results while opening the studio cancels the pending card selection',async(t)=>{
 const f=handoffFixture({studio:true});t.after(()=>f.controller.clear());
 await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
 let attached=true;
 f.window.A1StudioPhotoFitting={snapshot:()=>({state:'idle'}),async open(){attached=false;return true;}};
 await f.controller.openObserved(f.id,f.exact,undefined,{isCurrent:()=>attached});
 assert.equal(attached,false);
 assert.equal(f.controller.current(),null);
 assert.deepEqual(f.selected,[]);
 assert.equal(f.query('#catalog-fitting-status').textContent,'');
});

for(const studio of [false,true]){
 test(`same-item ${studio?'studio':'home'} selection survives personal and public-example photo replacement without swallowing the privacy reset`,async(t)=>{
  const f=handoffFixture({studio});t.after(()=>f.controller.clear());
  await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
  f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
  await waitUntil(()=>f.controller.current()?.id===f.id);
  const expected=listingFields.map(key=>f.exact[key]??null);
  let productClears=0;
  const delivered=[];
  f.document.addEventListener('a1:catalog-fitting-clear',()=>{productClears++;});
  // Photo and consent owners consume this same event independently. The public
  // selection exception must not suppress their existing reset notification.
  f.document.addEventListener('a1:analysis-cleared',event=>delivered.push(event.detail.reason));
  for(const reason of ['photo-replacement','sample-photo','photo-replacement']){
   f.document.dispatchEvent(new CustomEvent('a1:analysis-cleared',{detail:{reason}}));
   const product=f.controller.current();
   assert.ok(product,`${reason} must retain the explicitly chosen public product`);
   assert.deepEqual(listingFields.map(key=>product[key]??null),expected,'variant, source and approved fitting image stay linked');
   assert.equal(product.variantId,'330289201');
   assert.equal(product.offerSize,'X-Large');
   assert.equal(productClears,0,'photo replacement does not emit a public-product reset');
  }
  assert.deepEqual(delivered,['photo-replacement','sample-photo','photo-replacement']);
  assert.equal(f.calls(),2,'changing photos does not replace or fetch a different product');
 });
}

test('ordinary analysis clears and page exit still discard the public product selection',async(t)=>{
 const f=handoffFixture({studio:true});t.after(()=>f.controller.clear());
 await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
 f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
 await waitUntil(()=>f.controller.current()?.id===f.id);
 for(const reason of ['user','pagehide','unknown',undefined]){
  const detail=reason===undefined?undefined:{reason};
  f.document.dispatchEvent(new CustomEvent('a1:analysis-cleared',{detail}));
  assert.equal(f.controller.current(),null,`${String(reason)} must clear the product`);
  await f.controller.openObserved(f.id);
  assert.equal(f.controller.current()?.id,f.id);
 }
 f.window.dispatchEvent(new Event('pagehide'));
 assert.equal(f.controller.current(),null,'page exit clears the selection even without an analysis event');
});

test('neither photo replacement mode makes an expired selected product usable',async(t)=>{
 const f=handoffFixture({studio:true});t.after(()=>f.controller.clear());
 await waitUntil(()=>f.query('#catalog-fitting-retry')?.hidden===false);
 f.query('#catalog-fitting-retry').dispatchEvent(new Event('click'));
 await waitUntil(()=>f.controller.current()?.id===f.id);
 const expiresAt=f.controller.current().expiresAt;
 assert.ok(Number.isFinite(expiresAt));
 f.setNow(expiresAt);
 for(const reason of ['sample-photo','photo-replacement']){
  f.document.dispatchEvent(new CustomEvent('a1:analysis-cleared',{detail:{reason}}));
  assert.equal(f.controller.current(),null,`${reason} must not bypass the product expiry guard`);
 }
});
