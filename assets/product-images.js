/* Reviewed product images; no consumer photos or external AI calls. */
'use strict';
((root,factory)=>{
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./product-discovery.js'),true);
 else root.A1ProductImages=factory(root.A1ProductDiscovery);
})(globalThis,(D,server=false)=>{
 const fail=code=>{throw TypeError(code);};
 const fields=(v,allowed)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!allowed.includes(k)))fail('product_image_fields');};
 const time=(v,now)=>{if(!Number.isSafeInteger(v)||v<=0||v>now)fail('product_image_time');return v;};
 const imageFields=['id','productUrl','sourceImageUrl','imageUrl','delivery','sha256','bytes','width','height','imageKind','checkedAt'];
 const supplierFields=['supplierGrant','productCheckedAt','productValidUntil','cacheValidUntil'];
 const wikimediaPhoto=Object.freeze({
  sourceImageUrl:'https://upload.wikimedia.org/wikipedia/commons/e/e0/GlobeTeeBlack.jpg',
  sourcePage:'https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg',
  author:'Daniel Furon under contract for the Wikimedia Foundation',
  licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',
  year:2013,familyId:'wikimedia-144573623',
  sha256:'fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6',
  sha1:'d13ad7c07d8297cf4d871032b76cdaa40daf78d6',
  bytes:29239,width:402,height:388
 });
 const wikimediaPhotos=Object.freeze([wikimediaPhoto,Object.freeze({
  sourceImageUrl:'https://upload.wikimedia.org/wikipedia/commons/a/ab/GlobeTeeRoyal.jpg',
  sourcePage:'https://commons.wikimedia.org/wiki/File:GlobeTeeRoyal.jpg',
  author:'Daniel Furon under contract for the Wikimedia Foundation',
  licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',
  year:2012,familyId:'wikimedia-93069306',
  sha256:'95e3e76b512d683d32ac1d00bb291bf157bcca678bfab56048768384c93c0ca7',
  sha1:'af6d9405ec95c8490f1f97c1a4399451608e8b36',
  bytes:40359,width:366,height:402
 })]);
 const reviewedPublicPhoto=(entry,variant=D.wikimediaVariant(entry.productUrl))=>wikimediaPhotos.find(photo=>
  photo.familyId===variant?.familyId&&photo.sourceImageUrl===entry.sourceImageUrl)||null;
 const evidenceId=v=>typeof v==='string'&&/^[a-z0-9-]{1,100}$/.test(v);
 const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const after=(timestamp,earliest)=>Number.isSafeInteger(timestamp)&&timestamp>earliest;
 function safeRemoteImageUrl(value){try{
  if(typeof value!=='string'||value.length>2048||/[\u0000-\u0020\u007f]/u.test(value))return false;
  const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.href!==value)return false;
  if(u.hostname==='image.msscdn.net'){
   if(!/^\/thumbnails\/images\/(?:goods_img|prd_img)\/\d{8}\/\d+\/[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp)$/.test(u.pathname))return false;
   return [...u.searchParams].length===1&&u.searchParams.has('w')&&/^(?:[1-9]\d{1,2}|1\d{3}|2000)$/.test(u.searchParams.get('w'));
  }
  if(u.hostname!=='img.29cm.co.kr'||!/^\/(?:item\/\d{6}\/|next-product\/\d{4}\/\d{2}\/\d{2}\/)[a-f0-9_]+\.(?:jpg|jpeg|png|webp)$/.test(u.pathname))return false;
  const pairs=[...u.searchParams];return pairs.length===2&&u.searchParams.get('format')==='webp'&&/^(?:[1-9]\d{1,2}|1\d{3}|2000)$/.test(u.searchParams.get('width'))&&new Set(pairs.map(([k])=>k)).size===2;
 }catch{return false;}}
 const groovendPilotId='groovend-456-P00000RO000F';
 const sharedGroovendImage='/web/product/big/202611/f1df68c162337fc03136b764bef51cbc.jpg';
 const isGroovendProduct=url=>new URL(url).hostname==='groovend.com';
 // GROOVEND source URLs are review evidence only. Never serve them as remote images.
 function reviewedGroovendSource(value){try{
  const u=new URL(value);
  return u.href===value&&u.origin==='https://groovend.com'&&!u.username&&!u.password&&!u.search&&!u.hash
   &&/^\/web\/product\/big\/\d{6}\/[a-f0-9]{32}\.(?:jpg|jpeg|png|webp)$/.test(u.pathname)&&u.pathname!==sharedGroovendImage;
 }catch{return false;}}
 function legacyExpiry(authorization,entries,now){
  if(authorization===null&&entries.length===0)return null;
  fields(authorization,['basis','reference','recordedAt','validUntil','display','local2DFitting','externalProcessing']);
  if(authorization.basis!=='operator-attestation'||!evidenceId(authorization.reference)||authorization.display!==true||authorization.local2DFitting!==true||authorization.externalProcessing!==false)fail('product_image_authorization');
  time(authorization.recordedAt,now);
  if(!after(authorization.validUntil,authorization.recordedAt))fail('product_image_authorization_expired');
  return authorization.validUntil;
 }
 function checkGarmentFile(entry,now){
  if(!['unverified','isolated-garment','model-worn'].includes(entry.imageKind))fail('product_image_composition');
  time(entry.checkedAt,now);
  if(entry.delivery==='remote-reference'){
   if(entry.imageUrl!==entry.sourceImageUrl||[entry.sha256,entry.bytes,entry.width,entry.height].some(v=>v!==null))fail('product_image_unverified_bytes');
  }else if(entry.delivery==='local-copy'){
   if(typeof entry.imageUrl!=='string'||!/^\/assets\/catalog-images\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/.test(entry.imageUrl)||!entry.imageUrl.split('/').at(-1).startsWith(entry.id+'.')||!digest(entry.sha256)||!Number.isInteger(entry.bytes)||entry.bytes<=0||entry.bytes>6000000||!Number.isInteger(entry.width)||!Number.isInteger(entry.height)||entry.width<=0||entry.height<=0||entry.width*entry.height>30000000)fail('product_image_copy_invalid');
  }else fail('product_image_delivery');
 }
 function checkSupplierGrant(entry,now){
  const grant=entry.supplierGrant;
  fields(grant,['basis','sourceId','reference','productUrl','sourceImageUrl','sourceImageSha256','recordedAt','validUntil','revokedAt','display','local2DFitting','storage','externalProcessing']);
  if(grant.basis!=='supplier-reviewed'||!evidenceId(grant.sourceId)||!evidenceId(grant.reference)||grant.productUrl!==entry.productUrl||grant.sourceImageUrl!==entry.sourceImageUrl||grant.sourceImageSha256!==null&&!digest(grant.sourceImageSha256)||!['display','local2DFitting','storage'].every(scope=>typeof grant[scope]==='boolean')||grant.externalProcessing!==false)fail('product_image_supplier_grant');
  const product=new URL(entry.productUrl),image=new URL(entry.sourceImageUrl);
  const source=product.hostname.replace(/^www\./,'');
  if(source==='musinsa.com'){
   if(grant.sourceId!=='musinsa'||image.hostname!=='image.msscdn.net'||image.pathname.split('/')[5]!==product.pathname.split('/')[2])fail('product_image_identity');
  }else if(source==='groovend.com'){
   if(entry.id!==groovendPilotId||product.search!=='?item_code=P00000RO000F'||grant.sourceId!=='groovend'||!reviewedGroovendSource(entry.sourceImageUrl)||!digest(grant.sourceImageSha256)||entry.imageKind!=='isolated-garment')fail('product_image_identity');
  }else if(source!=='29cm.co.kr'||grant.sourceId!=='29cm'||image.hostname!=='img.29cm.co.kr')fail('product_image_identity');
  time(grant.recordedAt,now);
  if(grant.validUntil!==null&&!after(grant.validUntil,grant.recordedAt))fail('product_image_supplier_expiry');
  if(grant.revokedAt!==null&&time(grant.revokedAt,now)<grant.recordedAt)fail('product_image_supplier_revocation');
  time(entry.productCheckedAt,now);
  if(!after(entry.productValidUntil,entry.productCheckedAt))fail('product_image_product_validity');
  if(entry.delivery==='remote-reference'){
   if(entry.cacheValidUntil!==null)fail('product_image_cache_validity');
  }else{
   if(grant.sourceImageSha256!==entry.sha256)fail('product_image_source_bytes_required');
   if(!after(entry.cacheValidUntil,entry.checkedAt))fail('product_image_cache_validity');
  }
  return Object.freeze({...grant});
 }
 function checkPublicLicense(entry,product,now){
  const review=entry.publicLicense;
  const variant=D.wikimediaVariant(entry.productUrl),photo=reviewedPublicPhoto(entry,variant);
  fields(review,['basis','matchedAt']);
  if(review.basis!=='cc-by-sa-3.0'||!variant||entry.id!==variant.id||!photo
   ||product?.productUrl!==entry.productUrl||entry.sha256!==photo.sha256
   ||entry.delivery!=='local-copy'||entry.imageKind!=='unverified'
   ||!['bytes','width','height'].every(key=>entry[key]===photo[key]))fail('product_image_identity');
  time(review.matchedAt,now);
  time(entry.productCheckedAt,now);
  if(review.matchedAt<entry.productCheckedAt||!after(entry.productValidUntil,review.matchedAt))fail('product_image_product_validity');
  return Object.freeze({...review});
 }
 const grantActive=(grant,now)=>grant.revokedAt===null&&(grant.validUntil===null||grant.validUntil>now);
 const listingActive=(entry,product,now)=>product?.productUrl===entry.productUrl&&product.checkedAt===entry.productCheckedAt&&entry.productValidUntil>now;
 const cacheActive=(entry,now)=>entry.delivery==='remote-reference'||entry.supplierGrant.storage&&entry.cacheValidUntil>now;
 function inspectManifest(manifest,observations,{now=Date.now()}={}){
  time(now,now);fields(manifest,['version','authorization','products']);
  const v2=manifest.version===2;
  if(![1,2].includes(manifest.version)||!Array.isArray(manifest.products)||manifest.products.length>100||v2&&Object.hasOwn(manifest,'authorization'))fail('product_images_invalid');
  const products=new Map(D.validateSnapshot(observations,{now}).map(product=>[product.id,product]));
  const validUntil=v2?null:legacyExpiry(manifest.authorization,manifest.products,now),ids=new Set();
  const entries=Object.freeze(manifest.products.map(entry=>{
   if(v2&&Object.hasOwn(entry,'publicLicense')){
    fields(entry,[...imageFields,'publicLicense','productCheckedAt','productValidUntil']);
    if(ids.has(entry.id))fail('product_image_identity');
    checkGarmentFile(entry,now);
    const publicLicense=checkPublicLicense(entry,products.get(entry.id),now);
    ids.add(entry.id);
    return Object.freeze({...entry,publicLicense});
   }
   if(D.wikimediaVariant(entry.productUrl))fail('product_image_identity');
   fields(entry,v2?[...imageFields,...supplierFields]:imageFields);
   if(typeof entry.id!=='string'||!/^[A-Za-z0-9_.:-]{1,160}$/.test(entry.id)||ids.has(entry.id)||!D.safeProductUrl(entry.productUrl)||!(isGroovendProduct(entry.productUrl)?v2&&reviewedGroovendSource(entry.sourceImageUrl):safeRemoteImageUrl(entry.sourceImageUrl))||(!v2||isGroovendProduct(entry.productUrl))&&products.get(entry.id)?.productUrl!==entry.productUrl)fail('product_image_identity');
   checkGarmentFile(entry,now);ids.add(entry.id);
   return Object.freeze(v2?{...entry,supplierGrant:checkSupplierGrant(entry,now)}:{...entry});
  }));
  return {entries,validUntil,products};
 }
 function activeEntries(manifest,inspected,now){
  if(manifest.version===1){
   if(inspected.validUntil!==null&&inspected.validUntil<=now)fail('product_image_authorization_expired');
   return inspected.entries;
  }
  return Object.freeze(inspected.entries.filter(entry=>entry.publicLicense?listingActive(entry,inspected.products.get(entry.id),now):(!isGroovendProduct(entry.productUrl)||entry.delivery==='local-copy')&&entry.supplierGrant.display&&grantActive(entry.supplierGrant,now)&&listingActive(entry,inspected.products.get(entry.id),now)&&cacheActive(entry,now)));
 }
 function validateManifest(manifest,observations,{now=Date.now()}={}){
  return activeEntries(manifest,inspectManifest(manifest,observations,{now}),now);
 }
 function publicManifest(manifest,observations,{now=Date.now()}={}){
  const inspected=inspectManifest(manifest,observations,{now});
  if(manifest.version===1)return inspected.validUntil!==null&&inspected.validUntil<=now?{version:1,authorization:null,products:[]}:manifest;
  return {version:2,products:activeEntries(manifest,inspected,now)};
 }
 function intakeProduct(manifest,observations,id,{now=Date.now()}={}){
  const inspected=inspectManifest(manifest,observations,{now});
  const entries=manifest.version===1?activeEntries(manifest,inspected,now):inspected.entries;
  const entry=entries.find(row=>row.id===id);if(!entry)fail('product_image_id_missing');
  if(manifest.version===2){
   if(entry.publicLicense)fail('product_image_public_license_use_reviewed_local_file');
   const grant=entry.supplierGrant;
   if(!grantActive(grant,now))fail('product_image_authorization_expired');
   if(!listingActive(entry,inspected.products.get(id),now))fail('product_image_product_validity');
   if(!grant.storage)fail('product_image_storage_permission');
   if(!grant.sourceImageSha256)fail('product_image_source_bytes_required');
  }
  return entry;
 }
 function productWithImage(manifest,observations,id,now,fitting){
  try{
   const inspected=inspectManifest(manifest,observations,{now}),image=activeEntries(manifest,inspected,now).find(entry=>entry.id===id);
   if(!image||fitting&&image.supplierGrant?.local2DFitting===false)return null;
   const expiresAt=image.publicLicense?image.productValidUntil:image.supplierGrant?Math.min(image.productValidUntil,image.supplierGrant.validUntil??Infinity,image.cacheValidUntil??Infinity):inspected.validUntil;
   const variant=image.publicLicense?D.wikimediaVariant(image.productUrl):null;
   const credit=image.publicLicense?Object.freeze({...reviewedPublicPhoto(image,variant),offerSize:variant.offerSize,offerColor:variant.offerColor}):null;
   return Object.freeze({...inspected.products.get(id),sourceImageUrl:image.sourceImageUrl,imageUrl:image.imageUrl,imageKind:image.imageKind,delivery:image.delivery,
    sha256:image.sha256,bytes:image.bytes,width:image.width,height:image.height,expiresAt,sourceKind:'operator-authorized-observation',authorizationBasis:image.publicLicense?.basis??image.supplierGrant?.basis??'operator-attestation',...(credit?{credit}:{}),...(fitting?{fittingImageUrl:image.imageUrl}:{})});
  }catch{return null;}
 }
 const displayProduct=(manifest,observations,id,{now=Date.now()}={})=>productWithImage(manifest,observations,id,now,false);
 const fittingProduct=(manifest,observations,id,{now=Date.now()}={})=>productWithImage(manifest,observations,id,now,true);
 // The studio and product card must agree about the exact reviewed contour.
 function hasReviewedOutline(product){
  const variant=D.wikimediaVariant(product?.productUrl);
  return variant?.familyId==='wikimedia-144573623'&&variant.id===product?.id&&product.authorizationBasis==='cc-by-sa-3.0'&&
   product.sha256==='fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6';
 }
 function exactFittingPhoto(product,variant){
  if(!variant)return null;
  const photo=reviewedPublicPhoto(product,variant);
  return photo&&product.authorizationBasis==='cc-by-sa-3.0'&&product.delivery==='local-copy'&&
   product.imageUrl==='/assets/catalog-images/'+variant.id+'.jpg'&&product.fittingImageUrl===product.imageUrl&&
   ['id','variantId','color','offerSize'].every(key=>product[key]===variant[key])&&
   ['sha256','width','height','bytes'].every(key=>product[key]===photo[key])?photo:null;
 }
 // Royal has a separate hand-traced suggestion. It must be confirmed by
 // the visitor, and is available only on the two reviewed local originals.
 function hasSuggestedOutline(product){
  const variant=D.wikimediaVariant(product?.productUrl);
  return variant?.familyId==='wikimedia-93069306'&&['217722762','217722766'].includes(variant.variantId)&&
   Boolean(exactFittingPhoto(product,variant));
 }
 // A frame illustrates a design, not a measured retail size. Resolve it
 // only through a still-current fitting option, never a color or SKU alone.
 const studioHashes={
  black:{
   female:'6e8bb3cadff3f25089a939cdb6f7b56a312e4a44bde1de70a79254231da5b56d',
   male:'3cb65b036b0b4d6a12860630cd0ae4539736b4ce74f70a6a2301967ccdfaa2e2'
  },
  royal:{
   female:'05aeefab816711ea4ccb7c841f7abddff905312292d95ef9745fb027c93dfd0a',
   male:'129200420e8e6c548b631c935be64695b9f3b267ae8176433f15e83242ec2af6'
  }
 };
 function studioExample(product,model,{now=Date.now()}={}){
  if(!['male','female'].includes(model)||product?.sourceKind!=='operator-authorized-observation'||
   !Number.isSafeInteger(now)||!Number.isSafeInteger(product.checkedAt)||product.checkedAt<=0||
   product.checkedAt>now||!after(product.expiresAt,now)||product.imageKind!=='unverified')return null;
  const variant=D.wikimediaVariant(product.productUrl),photo=exactFittingPhoto(product,variant);
  if(!photo||product.sourceUrl!==variant.url||!product.credit||
   !Object.keys(photo).every(key=>product.credit[key]===photo[key])||
   product.credit.offerColor!==variant.offerColor||product.credit.offerSize!==variant.offerSize)return null;
  const pattern=hasReviewedOutline(product)?'black':hasSuggestedOutline(product)?'royal':null;
  if(!pattern)return null;
  return Object.freeze({url:'/assets/tryon-examples/'+model+'-'+pattern+'.webp',
   sha256:studioHashes[pattern][model],width:464,height:1024,pattern});
 }
 function requiresManualOutline(product){
  return product?.sourceKind==='operator-authorized-observation'&&product.imageKind!=='isolated-garment'&&!hasReviewedOutline(product);
 }
 function appendCredit(target,credit,I,modified=false){
  const note='{year}년 사진으로 디자인을 참고합니다. 구매 링크는 {color}/{size} 옵션입니다. 사진의 촬영 사이즈는 미확인으로, 실제 치수와 핏은 판매처에서 확인하세요.';
  I.register?.({[note]:'Design reference using a photograph dated {year}. The purchase link selects the {color}/{size} option. The photographed size is unconfirmed; check actual dimensions and fit with the seller.'});
  const link=(href,label)=>{
   const anchor=target.ownerDocument.createElement('a');
   anchor.href=href;
   anchor.rel='noopener noreferrer';
   anchor.referrerPolicy='no-referrer';
   anchor.textContent=label;
   return anchor;
  };
  target.append(credit.author,' · ',link(credit.sourcePage,'Wikimedia Commons'),' · ',
   link(credit.licenseUrl,'CC BY-SA 3.0'),' · ',
   I.t(modified?'의류 사진을 잘라 크기와 위치를 조정한 기기 내 2D 합성입니다. 아바타 맞춤 시 형태와 음영도 조정됩니다.':'원본 사진 · 변형 없음'),' · ',
   I.t(note,{year:credit.year,color:credit.offerColor,size:credit.offerSize}));
 }
 // Structural inspection is available to the Node packager. The browser
 // receives only image validators that also enforce current authorization.
 return Object.freeze({validateManifest,displayProduct,fittingProduct,safeRemoteImageUrl,appendCredit,hasReviewedOutline,hasSuggestedOutline,studioExample,requiresManualOutline,...(server?{wikimediaPhoto,wikimediaPhotos}:{}),...(server?{inspectManifest,publicManifest,intakeProduct}:{})});
});
