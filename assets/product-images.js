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
  return Object.freeze(inspected.entries.filter(entry=>(!isGroovendProduct(entry.productUrl)||entry.delivery==='local-copy')&&entry.supplierGrant.display&&grantActive(entry.supplierGrant,now)&&listingActive(entry,inspected.products.get(entry.id),now)&&cacheActive(entry,now)));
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
   const expiresAt=image.supplierGrant?Math.min(image.productValidUntil,image.supplierGrant.validUntil??Infinity,image.cacheValidUntil??Infinity):inspected.validUntil;
   return Object.freeze({...inspected.products.get(id),sourceImageUrl:image.sourceImageUrl,imageUrl:image.imageUrl,imageKind:image.imageKind,delivery:image.delivery,
    sha256:image.sha256,bytes:image.bytes,width:image.width,height:image.height,expiresAt,sourceKind:'operator-authorized-observation',authorizationBasis:image.supplierGrant?.basis??'operator-attestation',...(fitting?{fittingImageUrl:image.imageUrl}:{})});
  }catch{return null;}
 }
 const displayProduct=(manifest,observations,id,{now=Date.now()}={})=>productWithImage(manifest,observations,id,now,false);
 const fittingProduct=(manifest,observations,id,{now=Date.now()}={})=>productWithImage(manifest,observations,id,now,true);
 // Structural inspection is available to the Node packager. The browser
 // receives only image validators that also enforce current authorization.
 return Object.freeze({validateManifest,displayProduct,fittingProduct,safeRemoteImageUrl,...(server?{inspectManifest,publicManifest,intakeProduct}:{})});
});
