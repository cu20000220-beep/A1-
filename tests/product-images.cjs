'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../assets/product-images.js'),D=require('../assets/product-discovery.js');
const {validateLocalCopies}=require('../scripts/lib/product-image-store.cjs');
const published=()=>structuredClone(require('./fixtures/legacy-product-images.json'));
// Mutation fixtures explicitly model unverified remote references, regardless
// of whether the real catalog has subsequently cached authorized local files.
const raw=()=>{const data=published();data.products=data.products.map(entry=>({...entry,imageUrl:entry.sourceImageUrl,delivery:'remote-reference',sha256:null,bytes:null,width:null,height:null,imageKind:'unverified'}));return data;};
// Historical observation bytes are isolated from subsequently refreshed live
// listings. Their original checkedAt values and legacy grant stay unchanged.
const observations=()=>structuredClone(require('./fixtures/legacy-product-observations.json'));
// Pin the shipped record tests within the audited period so that a later,
// correctly expired grant does not fail these structural assertions.
const auditedManifest=published();
const auditedAt=Math.max(observations().observedAt,auditedManifest.authorization.recordedAt,...auditedManifest.products.map(entry=>entry.checkedAt));
assert.ok(auditedAt<auditedManifest.authorization.validUntil);
const validateManifest=(data,facts,options={now:auditedAt})=>M.validateManifest(data,facts,options);
const displayProduct=(data,facts,id,options={now:auditedAt})=>M.displayProduct(data,facts,id,options);
const fittingProduct=(data,facts,id,options={now:auditedAt})=>M.fittingProduct(data,facts,id,options);
function stockFixture(id,stock='in_stock',checkedAt=auditedAt){
 const facts=observations();facts.observedAt=Math.max(facts.observedAt,checkedAt);
 Object.assign(facts.products.find(row=>row.id===id),{stock,checkedAt});
 return facts;
}
test('published images bind operator authorization to actual product pages and any local copy to its real bytes',()=>{
 const data=published(),facts=observations(),entries=validateManifest(data,facts);assert.ok(entries.length>=9);assert.ok(D.validateSnapshot(facts).length>=9);
 assert.equal(data.authorization.basis,'operator-attestation');assert.equal(data.authorization.externalProcessing,false);
 for(const entry of entries){if(entry.delivery==='remote-reference'){assert.equal(entry.imageUrl,entry.sourceImageUrl);for(const key of ['sha256','bytes','width','height'])assert.equal(entry[key],null);}assert.ok(Object.isFrozen(entry));}
 assert.equal(validateLocalCopies(path.resolve(__dirname,'..'),entries).length,entries.filter(entry=>entry.delivery==='local-copy').length);
 assert.equal(entries.some(e=>e.id.startsWith('uniqlo-')),false,'an ambiguous color must never receive another variant image');
});
test('current original-image approval works with unknown stock and prices',()=>{
 const data=raw(),facts=observations(),id='musinsa-1168906',p=displayProduct(data,facts,id);
 assert.ok(p);assert.equal(p.stock,'unknown');assert.equal(p.authorizationBasis,'operator-attestation');assert.equal(p.sourceKind,'operator-authorized-observation');assert.equal(p.price,49900);assert.equal(Object.hasOwn(p,'fittingImageUrl'),false);assert.equal(Object.hasOwn(p,'sourceVerified'),false);
 const unknown=displayProduct(data,facts,'29cm-3423465');assert.equal(unknown.price,null);assert.equal(unknown.stock,'unknown');
 assert.equal(fittingProduct(data,facts,id).fittingImageUrl,p.imageUrl);
 assert.equal(fittingProduct(data,facts,'29cm-3423465').fittingImageUrl,unknown.imageUrl);
 assert.equal(JSON.parse(fs.readFileSync(require.resolve('../assets/approved-products.json'))).products.length,0);
});
test('local fitting resolves the exact original image throughout its permission window',()=>{
 const data=raw(),id='musinsa-1168906',facts=stockFixture(id),photo=data.products.find(entry=>entry.id===id);
 const p=fittingProduct(data,facts,id);assert.ok(p);assert.equal(p.stock,'in_stock');assert.equal(p.id,id);
 assert.equal(p.productUrl,photo.productUrl);assert.equal(p.fittingImageUrl,photo.imageUrl);
 assert.equal(p.expiresAt,data.authorization.validUntil);
 for(const stock of ['unknown','out_of_stock','in_stock']){
  const oldFacts=stockFixture(id,stock,auditedAt-2*86400000);
  assert.equal(fittingProduct(data,oldFacts,id).fittingImageUrl,photo.imageUrl);
 }
 const until=auditedAt+1000;
 const shortGrant={...data,authorization:{...data.authorization,validUntil:until}};
 assert.equal(fittingProduct(shortGrant,facts,id).expiresAt,until);
 assert.equal(displayProduct(shortGrant,facts,id,{now:until}),null);
 assert.equal(fittingProduct(shortGrant,facts,id,{now:until}),null);
});
test('a reviewed image-use deadline beyond seven days preserves the observation and still expires',()=>{
 const day=86400000,id='musinsa-1168906',data=raw(),facts=observations();
 const now=data.authorization.recordedAt+8*day,validUntil=data.authorization.recordedAt+30*day;
 assert.equal(fittingProduct(data,facts,id,{now}),null,'the original expired deadline still applies');
 const longerGrant={...data,authorization:{...data.authorization,validUntil}};
 const actual=fittingProduct(longerGrant,facts,id,{now});
 const observation=facts.products.find(product=>product.id===id);
 assert.equal(actual.checkedAt,observation.checkedAt);
 assert.equal(actual.productUrl,observation.productUrl);
 assert.equal(actual.expiresAt,validUntil);
 assert.equal(fittingProduct(longerGrant,facts,id,{now:validUntil}),null);
});
test('missing, changed and duplicate product identities cannot acquire a fitting image',()=>{
 const id='musinsa-1168906',facts=stockFixture(id);
 for(const mutate of [d=>d.products[0].id='missing',d=>d.products[0].productUrl='https://www.musinsa.com/products/9999999',d=>d.products.push({...d.products[0]})]){
  const data=raw();mutate(data);assert.throws(()=>validateManifest(data,facts));assert.equal(displayProduct(data,facts,id),null);assert.equal(fittingProduct(data,facts,id),null);
 }
 assert.equal(fittingProduct(raw(),observations(),'missing'),null);
});
test('remote image paths allow only the exact two CDN schemas and bounded non-private transforms',()=>{
 for(const e of raw().products)assert.equal(M.safeRemoteImageUrl(e.sourceImageUrl),true);
 for(const value of ['http://image.msscdn.net/x.jpg','https://image.msscdn.net.evil.test/a.jpg','https://user:pass@image.msscdn.net/a.jpg','https://img.29cm.co.kr/item/202508/file.png?token=private','data:image/png;base64,private','https://127.0.0.1/a.jpg','https://img.29cm.co.kr/item/202508/abcdef0123456789.png?format=webp&width=700&photo=private','https://image.msscdn.net/thumbnails/images/goods_img/20190927/1168906/1.jpg?w=1200&w=700'])assert.equal(M.safeRemoteImageUrl(value),false,value);
});
test('operator attestation cannot silently authorize external photo processing or private fields',()=>{
 for(const mutate of [d=>d.authorization.externalProcessing=true,d=>d.authorization.display=false,d=>d.authorization.local2DFitting=false,d=>d.authorization.basis='merchant-contract-verified',d=>d.authorization.apiKey='PRIVATE',d=>d.products[0].photo='PRIVATE']){const d=raw();mutate(d);assert.throws(()=>validateManifest(d,observations()));}
});
test('unverified remote references cannot claim a byte hash, dimensions or a copied local image',()=>{
 for(const patch of [{sha256:'a'.repeat(64)},{bytes:1000},{width:700},{height:900},{imageUrl:'/assets/catalog-images/musinsa-996498.jpg'}]){const d=raw();Object.assign(d.products[0],patch);assert.throws(()=>validateManifest(d,observations()));}
});
test('local copies require a product-bound safe path and complete bounded byte evidence',()=>{
 const d=raw(),e=d.products[0];Object.assign(e,{delivery:'local-copy',imageUrl:'/assets/catalog-images/'+e.id+'.jpg',sha256:'a'.repeat(64),bytes:1000,width:500,height:1000});assert.equal(validateManifest(d,observations())[0].delivery,'local-copy');
 const fitting=fittingProduct(d,observations(),e.id);
 for(const key of ['sourceImageUrl','sha256','bytes','width','height'])assert.equal(fitting[key],e[key]);
 for(const patch of [{imageUrl:'/assets/catalog-images/other-product.jpg'},{imageUrl:'/assets/catalog-images/../private.jpg'},{bytes:6000001},{width:30000001},{sha256:null}]){const changed=structuredClone(d);Object.assign(changed.products[0],patch);assert.throws(()=>validateManifest(changed,observations()));}
});
test('expired or future authorizations cannot grant original-image fitting',()=>{
 const d=raw(),id=d.products[0].id,facts=stockFixture(id,'in_stock',d.authorization.validUntil-1000);
 assert.equal(fittingProduct(d,facts,id,{now:d.authorization.validUntil}),null);
 const future=structuredClone(d);future.authorization.recordedAt=auditedAt+60000;assert.throws(()=>validateManifest(future,facts));
});
test('an explicitly empty published manifest needs no current authorization and cannot grant image access',()=>{
 const empty={version:1,authorization:null,products:[]},facts=observations(),now=auditedManifest.authorization.validUntil;
 assert.deepEqual(validateManifest(empty,facts,{now}),[]);
 assert.equal(fittingProduct(empty,facts,'musinsa-1168906',{now}),null);
 assert.throws(()=>validateManifest({...empty,products:raw().products},facts,{now}));
 assert.throws(()=>validateManifest(auditedManifest,facts,{now}),{message:'product_image_authorization_expired'});
});
function supplierFixture(){
 const now=Date.now(),day=86400000,privateCopies=raw().products.filter(row=>['musinsa-1168906','29cm-3423465'].includes(row.id));
 const facts=observations();facts.observedAt=now;
 const products=privateCopies.map(row=>{
  facts.products.find(product=>product.id===row.id).checkedAt=now-1000;
  return {...row,productCheckedAt:now-1000,productValidUntil:now+day,cacheValidUntil:null,supplierGrant:{
   basis:'supplier-reviewed',sourceId:row.id.split('-')[0],reference:'private-synthetic-grant',productUrl:row.productUrl,
   sourceImageUrl:row.sourceImageUrl,sourceImageSha256:null,recordedAt:now-30*day,validUntil:null,revokedAt:null,
   display:true,local2DFitting:true,storage:false,externalProcessing:false
  }};
 });
 return {now,day,manifest:{version:2,products},facts};
}
test('per-product reviewed grants outlive a legacy operator deadline but respect their own explicit expiry, revocation and display/fit scopes',()=>{
 const {manifest,facts,now}=supplierFixture(),[first,second]=manifest.products;
 const bothIds=manifest.products.map(row=>row.id);
 assert.deepEqual(M.publicManifest(manifest,facts,{now}).products.map(row=>row.id),bothIds);
 assert.equal(fittingProduct(manifest,facts,first.id,{now}).authorizationBasis,'supplier-reviewed');
 assert.equal(fittingProduct(manifest,facts,first.id,{now}).expiresAt,first.productValidUntil);
 assert.equal(fittingProduct(manifest,facts,first.id,{now}).productUrl,first.productUrl);
 const legacy=published();assert.equal(M.publicManifest(legacy,facts,{now:Math.max(now,legacy.authorization.validUntil)}).products.length,0);
 for(const change of [{validUntil:now},{revokedAt:now-1},{display:false}]){
  const mixed=structuredClone(manifest);Object.assign(mixed.products[0].supplierGrant,change);
  assert.deepEqual(M.publicManifest(mixed,facts,{now}).products.map(row=>row.id),[second.id]);
  assert.equal(fittingProduct(mixed,facts,first.id,{now}),null);
  assert.equal(fittingProduct(mixed,facts,second.id,{now}).imageUrl,second.sourceImageUrl);
 }
 first.supplierGrant.local2DFitting=false;
 assert.equal(displayProduct(manifest,facts,first.id,{now}).imageUrl,first.sourceImageUrl);
 assert.equal(fittingProduct(manifest,facts,first.id,{now}),null);
});
test('supplier evidence does not renew stale product details or an independently expiring cache',()=>{
 const {manifest,facts,now}=supplierFixture(),[first,second]=manifest.products;
 const updated=structuredClone(facts);updated.products.find(row=>row.id===first.id).checkedAt=now;
 assert.deepEqual(M.publicManifest(manifest,updated,{now}).products.map(row=>row.id),[second.id]);
 updated.products=updated.products.filter(row=>row.id!==first.id);
 assert.deepEqual(M.publicManifest(manifest,updated,{now}).products.map(row=>row.id),[second.id]);
 const stale=structuredClone(manifest);stale.products[0].productValidUntil=now;
 assert.deepEqual(M.validateManifest(stale,facts,{now}).map(row=>row.id),[second.id]);
 const copy=structuredClone(manifest),local=copy.products[0],sha='a'.repeat(64);
 Object.assign(local,{delivery:'local-copy',imageUrl:'/assets/catalog-images/'+local.id+'.jpg',sha256:sha,bytes:10000,width:100,height:200,checkedAt:now-1000,cacheValidUntil:now});
 Object.assign(local.supplierGrant,{storage:true,sourceImageSha256:sha});
 assert.deepEqual(M.publicManifest(copy,facts,{now}).products.map(row=>row.id),[second.id]);
 assert.equal(M.intakeProduct(copy,facts,local.id,{now}).sha256,sha,'an active grant may recache an expired local copy');
 local.cacheValidUntil=now+1000;
 assert.equal(fittingProduct(copy,facts,local.id,{now}).expiresAt,now+1000);
 local.supplierGrant.validUntil=now;
 assert.deepEqual(M.publicManifest(copy,facts,{now}).products.map(row=>row.id),[second.id],'shortening the supplier deadline does not invalidate another row');
 local.supplierGrant.validUntil=null;
 local.supplierGrant.storage=false;
 assert.equal(displayProduct(copy,facts,local.id,{now}),null);
 assert.throws(()=>M.intakeProduct(copy,facts,local.id,{now}),/product_image_storage_permission/);
});
test('a reviewed grant can never be assigned to a different original or permit caching unreviewed bytes',()=>{
 const {manifest,facts,now}=supplierFixture(),[first]=manifest.products;
 assert.throws(()=>M.intakeProduct(manifest,facts,first.id,{now}),/product_image_storage_permission/);
 first.supplierGrant.storage=true;
 assert.throws(()=>M.intakeProduct(manifest,facts,first.id,{now}),/product_image_source_bytes_required/);
 for(const change of [{productUrl:'https://www.musinsa.com/products/9999999'},{sourceImageUrl:manifest.products[1].sourceImageUrl},{sourceId:'29cm'},{externalProcessing:true},{basis:'operator-attestation'},{validUntil:undefined}]){
  const bad=structuredClone(manifest);Object.assign(bad.products[0].supplierGrant,change);
  assert.throws(()=>M.publicManifest(bad,facts,{now}));
 }
 const other=structuredClone(manifest);const row=other.products[0];row.productUrl=row.supplierGrant.productUrl='https://www.musinsa.com/products/9999999';
 assert.throws(()=>M.publicManifest(other,facts,{now}),/product_image_identity/);
});

test('Wikimedia public photo review is bound to an exact USD listing and same-site original',()=>{
 const now=Date.now(),pilot=D.wikimediaPilot,photo=M.wikimediaPhoto;
 const row={
  id:pilot.id,name:'Private Wikimedia validation row',brand:'Wikimedia',retailerName:'Wikimedia',
  variantId:pilot.variantId,offerSize:pilot.offerSize,sizes:[pilot.offerSize],
  color:pilot.color,gender:'unisex',type:'tshirt',category:'tops',fit:null,
  currency:'USD',price:2600,priceKind:'page-observation',priceNote:'Test in USD cents',
  productUrl:pilot.url,sourceUrl:pilot.url,checkedAt:now-1000,
  imageUrl:null,imageRights:'unverified',fittingRights:'unverified',
  sourceNote:'Private validation only',observedFeatures:[]
 };
 const facts={version:1,observedAt:now,products:[row]};
 const entry={
  id:row.id,productUrl:row.productUrl,sourceImageUrl:photo.sourceImageUrl,
  imageUrl:'/assets/catalog-images/'+row.id+'.jpg',delivery:'local-copy',
  sha256:photo.sha256,bytes:photo.bytes,width:photo.width,height:photo.height,
  imageKind:'unverified',checkedAt:now-500,productCheckedAt:row.checkedAt,productValidUntil:now+1000,
  publicLicense:{basis:'cc-by-sa-3.0',matchedAt:now-500}
 };
 const manifest={version:2,products:[entry]};
 const fitting=M.fittingProduct(manifest,facts,row.id,{now});
 assert.equal(fitting.fittingImageUrl,entry.imageUrl);
 assert.equal(fitting.credit.licenseUrl,photo.licenseUrl);
 assert.equal(fitting.variantId,'330289193');
 assert.equal(M.fittingProduct(manifest,facts,row.id,{now:now+1000}),null);
 assert.equal(M.fittingProduct({version:2,products:[{...entry,sourceImageUrl:photo.sourcePage}]},facts,row.id,{now}),null);
 assert.equal(M.fittingProduct(manifest,{...facts,products:[{...row,offerSize:'Medium'}]},row.id,{now}),null);
 assert.equal(D.safeProductUrl(pilot.url.replace('330289193','330289194')),false);
 const query=D.search(facts,'검정 티셔츠 5만원 이하',{now});
 assert.equal(query.candidates.length,0);
 assert.ok(query.budgetUnconfirmed[0].warnings.includes('budget_currency_unconfirmed'));
 assert.equal(D.search(facts,'검정 티셔츠',{now}).candidates[0].product.id,row.id);
});

test('published Wikimedia bytes and listed size support USD without reinterpreting approved prices',()=>{
 const facts=require('../assets/observed-products.json'),manifest=require('../assets/product-images.json');
 const entry=manifest.products.find(row=>row.id===D.wikimediaPilot.id);
 const now=Math.max(facts.observedAt,...manifest.products.map(row=>Math.max(row.checkedAt,row.publicLicense?.matchedAt||0)));
 const ready=M.fittingProduct(manifest,facts,entry.id,{now});
 assert.equal(ready.variantId,'330289193');
 assert.equal(D.priceAmount(ready),26);
 assert.equal(D.priceAmount({id:'approved-example',currency:'USD',price:49}),49);
 assert.equal(validateLocalCopies(path.resolve(__dirname,'..'),[entry])[0].inspection.sha256,entry.sha256);
 const base={type:'tshirt',currency:'USD',size:'S',budget:26};
 const preferences={size:'S'};
 const row=facts.products.find(product=>product.id===entry.id);
 const atObservation={...facts,observedAt:row.checkedAt,products:[row]};
 const find=changes=>D.search(atObservation,{...base,...changes},{now:row.checkedAt,preferences});
 assert.equal(find({}).candidates.find(row=>row.product.id===entry.id).product.offerSize,'Small');
 assert.equal(find({size:'Small'}).candidates.find(row=>row.product.id===entry.id).product.currency,'USD');
 assert.ok(find({budget:25.99}).excluded.some(row=>row.product.id===entry.id&&row.reason==='over_observed_budget'));
 const won=find({budget:50000,currency:'KRW'});
 assert.ok(won.budgetUnconfirmed.some(row=>row.product.id===entry.id));
 assert.ok(!won.candidates.some(row=>row.product.id===entry.id));
 const current=D.search(facts,base,{now,preferences});
 assert.ok(current.budgetUnconfirmed.some(candidate=>candidate.product.id===entry.id&&candidate.warnings.includes('budget_price_stale')),'a later XL observation does not refresh the Small price');
});

function currentPhotoRecords(){
 const facts=structuredClone(require('../assets/observed-products.json'));
 const manifest=structuredClone(require('../assets/product-images.json'));
 const now=Math.max(facts.observedAt,...manifest.products.map(row=>Math.max(row.checkedAt,row.publicLicense?.matchedAt||0)));
 return {facts,manifest,now};
}

test('reviewed black T-shirt sizes select the exact priced option before garment-family deduplication',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const black={...facts,products:facts.products.filter(row=>row.id.startsWith('wikimedia-144573623-'))};
 assert.equal(black.products.length,7,'seven observed size options are one garment');
 const base={type:'tshirt',color:'black',currency:'USD'};
 const first=D.search(black,base,{now});
 assert.equal(first.snapshotCount,1);
 assert.equal(first.candidates.length,1,'no repeated garment cards without a size request');
 assert.equal(first.candidates[0].product.variantId,'330289201','the newly observed XL represents an unfiltered family');
 const options=[['S','330289193',26],['M','330289195',26],['L','330289197',26],
  ['XL','330289201',26],['2XL','330289203',28],['3XL','330289205',29],['4XL','40323516563542',30]];
 for(const [size,variantId,price] of options){
  const found=D.search(black,{...base,size},{now});
  assert.equal(found.candidates.length,1,size);
  const row=found.candidates[0];
  assert.equal(row.product.variantId,variantId,size);
  assert.equal(D.priceAmount(row.product),price,size);
  assert.ok(row.reasons.includes('size_matches'));
  assert.equal(found.excluded.length,0,'other sizes are not counted as rejected different garments');
  const fitting=M.fittingProduct(manifest,facts,row.product.id,{now});
  assert.equal(fitting.variantId,variantId);
  assert.equal(fitting.productUrl,row.product.productUrl);
  assert.ok(fitting.productUrl.endsWith('?variant='+variantId));
  assert.equal(fitting.credit.offerSize,row.product.offerSize);
  assert.equal(fitting.sha256,M.wikimediaPhoto.sha256);
 }
 const missing=D.search(black,{...base,size:'XS'},{now});
 assert.equal(missing.candidates.length,0);
 assert.equal(missing.excluded.length,1);
 assert.equal(missing.excluded[0].reason,'size_mismatch');
 const quoted=black.products.find(product=>product.variantId==='330289203');
 const priced={...black,observedAt:quoted.checkedAt,products:black.products.filter(product=>product.checkedAt<=quoted.checkedAt)};
 const overBudget=D.search(priced,{...base,size:'2XL',budget:27},{now:quoted.checkedAt});
 assert.equal(overBudget.candidates.length,0,'a cheaper Small option cannot replace the requested 2XL');
 assert.equal(overBudget.excluded[0].product.variantId,'330289203');
 assert.equal(overBudget.excluded[0].reason,'over_observed_budget');
});

test('public photograph options retain byte identity, per-option expiry and exact color-family binding',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const copies=validateLocalCopies(path.resolve(__dirname,'..'),M.validateManifest(manifest,facts,{now}));
 assert.equal(copies.length,9);
 assert.equal(new Set(copies.map(row=>row.inspection.sha256)).size,2,'nine option copies are still two distinct garment photographs');
 const xl=manifest.products.find(row=>row.id==='wikimedia-144573623-330289201');
 const blue=manifest.products.find(row=>row.id==='wikimedia-93069306-217722762');
 const exact=M.fittingProduct(manifest,facts,xl.id,{now});
 assert.ok(exact);
 for(const patch of [
  {productUrl:xl.productUrl.replace('330289201','330289202')},
  {id:D.wikimediaPilot.id},
  {sourceImageUrl:blue.sourceImageUrl,sha256:blue.sha256,bytes:blue.bytes,width:blue.width,height:blue.height},
  {sha256:'a'.repeat(64)}
 ]){
  const altered=structuredClone(manifest);
  Object.assign(altered.products.find(row=>row.id===xl.id),patch);
  assert.equal(M.fittingProduct(altered,facts,xl.id,{now}),null);
 }
 assert.equal(D.safeProductUrl(xl.productUrl+'&email=private@example.test'),false);
 assert.equal(D.safeProductUrl(blue.productUrl.replace('217722762','217722761')),false,'unreviewed blue options do not inherit a registry entry');
 const expired=structuredClone(manifest);
 expired.products.find(row=>row.id===xl.id).productValidUntil=now+1;
 assert.equal(M.fittingProduct(expired,facts,xl.id,{now:now+1}),null);
 assert.ok(M.fittingProduct(expired,facts,D.wikimediaPilot.id,{now:now+1}),'expiring XL does not extend or revoke other reviewed options');
});

test('the reviewed royal-blue Medium keeps its own original, price and link without serving navy requests',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const data={...facts,products:facts.products.filter(row=>row.id==='wikimedia-93069306-217722762')};
 const found=D.search(data,{type:'tshirt',color:'blue',size:'M',currency:'USD'},{now});
 assert.equal(found.candidates.length,1);
 const product=found.candidates[0].product;
 assert.equal(product.variantId,'217722762');
 assert.equal(product.offerSize,'Medium');
 assert.equal(D.priceAmount(product),26);
 assert.equal(D.search(data,{type:'tshirt',color:'navy'},{now}).candidates.length,0);
 assert.equal(D.search(data,{type:'tshirt',color:'blue',size:'XL'},{now}).candidates.length,0);
 const ready=M.fittingProduct(manifest,facts,product.id,{now});
 assert.equal(ready.credit.year,2012);
 assert.equal(ready.credit.offerColor,'Royal blue');
 assert.equal(ready.sourceImageUrl,'https://upload.wikimedia.org/wikipedia/commons/a/ab/GlobeTeeRoyal.jpg');
 assert.equal(ready.sha256,'95e3e76b512d683d32ac1d00bb291bf157bcca678bfab56048768384c93c0ca7');
 assert.equal(ready.productUrl,product.productUrl);
});

test('photo credits name the selected size and historical photograph without a hardcoded Small claim',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 for(const [id,year,option] of [['wikimedia-144573623-330289201','2013','Black/X-Large'],
  ['wikimedia-93069306-217722762','2012','Royal blue/Medium'],
  ['wikimedia-93069306-217722766','2012','Royal blue/X-Large']]){
  const product=M.fittingProduct(manifest,facts,id,{now});
  const parts=[],translations={};
  const target={ownerDocument:{createElement(){return {}; }},append(...items){parts.push(...items);}};
  const I={register(values){Object.assign(translations,values);},t(copy,params={}){return (translations[copy]||copy).replace(/\{(\w+)\}/g,(_,key)=>String(params[key]));}};
  M.appendCredit(target,product.credit,I,true);
  const text=parts.map(value=>typeof value==='string'?value:value.textContent).join('');
  assert.ok(text.includes(year));assert.ok(text.includes(option));
  assert.ok(text.includes('photographed size is unconfirmed'));
  assert.ok(!text.includes('Black/Small'));
  assert.equal(parts.find(value=>value?.textContent==='CC BY-SA 3.0').href,product.credit.licenseUrl);
 }
});

test('royal sizes stay one family and only individually reviewed Medium and XL options have images',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const blue=facts.products.filter(row=>row.id.startsWith('wikimedia-93069306-'));
 assert.equal(blue.length,7);
 const base={type:'tshirt',color:'blue',currency:'USD'};
 const neutral=D.search(facts,base,{now});
 assert.equal(neutral.candidates.length,1);
 for(const [size,id] of [['S','217722760'],['L','217722764'],['XL','217722766'],
   ['2XL','217722768'],['3XL','17772041733'],['4XL','40323512303702']]){
  const results=D.search(facts,{...base,size},{now});
  assert.equal(results.candidates.length,1,size);
  const product=results.candidates[0].product;
  assert.equal(product.variantId,id);
  assert.equal(new URL(product.productUrl).searchParams.get('variant'),id);
  const fitting=M.fittingProduct(manifest,facts,product.id,{now});
  if(id==='217722766'){
   assert.equal(fitting.variantId,id);
   assert.equal(fitting.fittingImageUrl,'/assets/catalog-images/wikimedia-93069306-217722766.jpg');
   assert.equal(fitting.productUrl,product.productUrl);
   const withoutXL={...manifest,products:manifest.products.filter(row=>row.id!==product.id)};
   assert.equal(M.fittingProduct(withoutXL,facts,product.id,{now}),null,'XL cannot inherit the reviewed Medium row');
  }else assert.equal(fitting,null);
 }
 const medium=D.search(facts,{...base,size:'M'},{now}).candidates[0].product;
 assert.equal(medium.variantId,'217722762');
 assert.ok(M.fittingProduct(manifest,facts,medium.id,{now}));
 assert.equal(D.search(facts,{...base,color:'navy',size:'XL'},{now}).candidates.length,0);
});

test('seller garment length is tied to the exact Globe option without changing fitting authorization',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const products=D.validateSnapshot(facts,{now});
 const sizes=new Map([['Small',70],['Medium',73],['Large',75],['X-Large',77],
  ['2X-Large',81],['3X-Large',84]]);
 for(const scheme of ['wikimedia-144573623-','wikimedia-93069306-']){
  const group=products.filter(p=>p.id.startsWith(scheme));
  assert.equal(group.length,7);
  for(const p of group){
   const length=sizes.get(p.offerSize);
   if(length)assert.deepEqual(p.sizeChart,{unit:'cm',kind:'garment',reference:'anvil-980-2019',rows:[{size:p.offerSize,length}]});
   else assert.equal(p.sizeChart,null,'there is no 4XL row in the linked sizing guide');
  }
 }
 for(const id of ['wikimedia-144573623-330289201','wikimedia-93069306-217722762']){
  const entry=M.fittingProduct(manifest,facts,id,{now});assert.ok(entry);
  assert.match(entry.productUrl,new RegExp(id.match(/(\d+)$/)[1]+'$'));
 }
});

test('reviewed automatic outline is limited to the original black image bytes and exact option',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 const black=manifest.products.filter(p=>p.id.startsWith('wikimedia-144573623-'));
 assert.equal(black.length,7);
 for(const {id} of black){
  const entry=M.fittingProduct(manifest,facts,id,{now});
  assert.equal(M.hasReviewedOutline(entry),true);
  assert.equal(M.requiresManualOutline(entry),false);
  assert.equal(M.hasReviewedOutline({...entry,sha256:'0'.repeat(64)}),false);
  assert.equal(M.hasReviewedOutline({...entry,id:'other-variant'}),false);
 }
 const royal=M.fittingProduct(manifest,facts,'wikimedia-93069306-217722762',{now});
 assert.equal(M.hasReviewedOutline(royal),false);
 assert.equal(M.requiresManualOutline(royal),true);
 assert.equal(M.requiresManualOutline({...royal,imageKind:'isolated-garment'}),false);
 const royalXL=M.fittingProduct(manifest,facts,'wikimedia-93069306-217722766',{now});
 assert.equal(M.hasReviewedOutline(royalXL),false);
 assert.equal(M.requiresManualOutline(royalXL),true);
});

test('only the pinned Royal M and XL originals offer a user-confirmed outline',()=>{
 const {facts,manifest,now}=currentPhotoRecords();
 for(const id of ['wikimedia-93069306-217722762','wikimedia-93069306-217722766']){
  const product=M.fittingProduct(manifest,facts,id,{now});
  assert.equal(M.hasSuggestedOutline(product),true);
  assert.equal(M.requiresManualOutline(product),true,'the visitor must still choose the outline');
  for(const changed of [{id:'other'},{variantId:'217722768'},{offerSize:'Large'},{color:'black'},
   {sourceImageUrl:M.wikimediaPhoto.sourceImageUrl},{authorizationBasis:'operator-attestation'},
   {sha256:M.wikimediaPhoto.sha256},{width:402},{height:388},{bytes:0},{delivery:'remote-reference'},
   {fittingImageUrl:'/assets/catalog-images/other.jpg'}]){
   assert.equal(M.hasSuggestedOutline({...product,...changed}),false,JSON.stringify(changed));
  }
  const atExpiry=M.fittingProduct(manifest,facts,id,{now:product.expiresAt});
  assert.equal(atExpiry,null);
  assert.equal(M.hasSuggestedOutline(atExpiry),false);
 }
 assert.equal(M.hasSuggestedOutline(M.fittingProduct(manifest,facts,'wikimedia-144573623-330289201',{now})),false);
});
