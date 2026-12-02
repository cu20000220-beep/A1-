'use strict';
// Offline seller-file validation only. This module never fetches URLs or reads a DB.
const crypto=require('node:crypto');
const {validProductEvidence,unambiguousVariants}=require('../../assets/product-catalog.js');
const CURRENCIES=['KRW','JPY','USD','EUR','GBP'];
const CATEGORIES=['tops','bottoms','outerwear','dresses','accessories'];
const TYPES=['clothing','slacks','jeans','trousers','shirt','tshirt','knit','jacket','coat','dress'];
const STYLES=['minimal','casual','classic','streetwear'];
const OCCASIONS=['work','casual','event'];
const TAGS=['straight','relaxed','layered','balanced','tight','cropped','low-rise','logos'];
const FITS=['semiwide','oversized','relaxed','wide','straight','slim','regular'];
const SEASONS=['spring','summer','autumn','winter'];
const COMFORT_VALUES={stretch:['none','low','moderate','high'],breathability:['low','moderate','high'],mobility:['restricted','regular','free']};
const CIRCUMFERENCES=['chest','waist','hips'];
const APPAREL_FIELDS=['material','fit','seasons',...Object.keys(COMFORT_VALUES)];
const EVIDENCE_FIELDS=['sourceProductId','variantId','imageSha256','imageWidth','imageHeight','fittingImageSha256','fittingImageWidth','fittingImageHeight'];
const EVIDENCE_DIMENSIONS=['imageWidth','imageHeight','fittingImageWidth','fittingImageHeight'];
const OFFER_FIELDS=['gtin','mpn','offerSize','sizeSystem','condition','shipping','tax','duties','costDestination','shippingCountries','sourceKind','externalId','commercial','purchaseConditions','purchaseConditionsVerified'];
const SOURCE_KINDS=['seller-file','official-api','affiliate-feed','brand-file'];
const OPTIONAL_FIELDS=[...OFFER_FIELDS,'fittingImageUrl',...APPAREL_FIELDS,...EVIDENCE_FIELDS];
const INPUT_FIELDS=['id','approvalId','name','brand','category','type','color','styles','occasions','gender','price','currency','sizes','sizeChart','imageUrl','retailer','purchaseUrl','sourceUrl','permissionChecked','lastChecked','stock','tags','designTagsComplete',...OPTIONAL_FIELDS];
const PUBLIC_FIELDS=['id','approvalId','name','brand','category','type','color','styles','occasions','gender','price','currency','sizes','sizeChart','imageUrl','retailerName','productUrl','source','sourceUrl','sourceVerified','checkedAt','expiresAt','stock','tags','designTagsComplete',...OPTIONAL_FIELDS,'fittingRightsVerified'];
const APPROVAL_FIELDS=['id','seller','domains','imageDomains','rightsConfirmed','displayApproved','validUntil','evidenceRef','sourceUrl','retentionHours','inputSha256','productsSha256','kind','retailers','commercialApproved','fittingUseApproved','storageApproved','storageEvidenceRef','trainingApproved','trainingEvidenceRef'];
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const fail=code=>{throw new TypeError(code);};
const keys=(v,allowed)=>{if(!object(v)||Object.keys(v).some(k=>!allowed.includes(k)))fail('unrecognized_fields');};
const text=(v,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f<>]/u.test(v))fail('invalid_text');return v.trim().normalize('NFC');};
const id=v=>{if(typeof v!=='string'||!/^[A-Za-z0-9_.:-]{1,120}$/.test(v))fail('invalid_id');return v;};
const timestamp=v=>{const n=typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)?Date.parse(v):NaN;if(!Number.isSafeInteger(n)||n<=0||new Date(n).toISOString()!==v.replace(/Z$/,'.000Z').replace(/(\.\d{3})\.000Z$/,'$1Z'))fail('invalid_timestamp');return n;};
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const hash=v=>{if(typeof v!=='string'||!/^\w{64}$/.test(v)||!/^[a-f0-9]+$/.test(v))fail('invalid_approval_hash');return v;};
function domain(value){if(typeof value!=='string'||value!==value.toLowerCase()||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value)||value==='localhost'||/^(?:127|10|192\.168)\./.test(value))fail('invalid_domain');return value;}
function url(value,domains){if(typeof value!=='string'||value.length>2048||/[\u0000-\u0020\u007f]/u.test(value))fail('invalid_url');let u;try{u=new URL(value);}catch{fail('invalid_url');}
 let pathname;try{pathname=decodeURIComponent(u.pathname);}catch{fail('invalid_url');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!domains.includes(u.hostname)||/%(?:0a|0d)/i.test(value)||/(?:^|\/)(?:apikey|api_key|access_token|token|secret)(?:\/|$)/i.test(pathname)||[...u.searchParams.keys()].some(k=>/redirect|return|url|callback|token|secret|key|email|session|auth|signature/i.test(k)))fail('unapproved_url');
 return u.href;
}
function purchaseUrl(value,domains){const valueUrl=url(value,domains),u=new URL(valueUrl);let pathname;try{pathname=decodeURIComponent(u.pathname);}catch{fail('invalid_purchase_url');}
 if(/^\/*$/.test(pathname)||/(?:^|\/)(?:search|sch)(?:\/|$)/i.test(pathname)||[...u.searchParams.keys()].some(k=>/^(?:q|query|keyword|_nkw)$/i.test(k)))fail('product_purchase_url_required');
 return valueUrl;
}
function fittingFields(raw,approval){if(!Object.hasOwn(raw,'fittingImageUrl'))return {};if(raw.fittingImageUrl===null)return {fittingImageUrl:null,fittingRightsVerified:false};if(approval.fittingUseApproved!==true)fail('fitting_permission_required');return {fittingImageUrl:url(raw.fittingImageUrl,approval.imageDomains),fittingRightsVerified:true};}
function evidenceFields(raw,product){
 const fields=Object.fromEntries(EVIDENCE_FIELDS.filter(key=>Object.hasOwn(raw,key)).map(key=>[key,raw[key]]));
 if(!validProductEvidence({...product,...fields}))fail('catalog_product_evidence_invalid');
 return fields;
}
function list(value,allowed,max=20){if(!Array.isArray(value)||value.length>max||value.some(v=>typeof v!=='string'||!allowed.includes(v)))fail('invalid_list');return [...new Set(value)];}
function sizes(value){if(!Array.isArray(value)||value.length>30)fail('invalid_sizes');return [...new Set(value.map(v=>text(v,30)))];}
function sizeChart(value,labels,scopedStorage){if(value==null)return {unit:'cm',kind:'unknown',rows:[]};keys(value,['unit','kind','rows','circumferenceFields']);if(value.unit!=='cm'||!['garment','body','unknown'].includes(value.kind)||!Array.isArray(value.rows)||value.rows.length>30||value.kind==='unknown'&&value.rows.length)fail('invalid_size_chart');
 const used=new Set();const rows=value.rows.map(row=>{keys(row,['size','chest','waist','hips','inseam','shoulders','length']);const label=text(row.size,30);if(!labels.includes(label)||used.has(label))fail('invalid_size_chart_size');used.add(label);const out={size:label};for(const key of ['chest','waist','hips','inseam','shoulders','length'])if(Object.hasOwn(row,key)){if(!Number.isFinite(row[key])||row[key]<=0||row[key]>300)fail('invalid_size_chart_measurement');out[key]=row[key];}if(Object.keys(out).length===1)fail('empty_size_chart_row');return out;});
 const chart={unit:'cm',kind:value.kind,rows};
 if(Object.hasOwn(value,'circumferenceFields')){
  if(!scopedStorage)fail('storage_permission_required');
  const fields=value.circumferenceFields;
  if(!Array.isArray(fields)||!fields.length||fields.length>CIRCUMFERENCES.length||new Set(fields).size!==fields.length
   ||fields.some(field=>!CIRCUMFERENCES.includes(field)||!rows.some(row=>Object.hasOwn(row,field))))fail('invalid_size_chart_basis');
  chart.circumferenceFields=CIRCUMFERENCES.filter(field=>fields.includes(field));
 }
 return chart;
}
function nullableText(value,max){return value==null||value===''?null:text(value,max);}
function apparelFields(raw,approval){
 // Older reviewed seller snapshots predate these columns and keep their hash.
 if((approval.kind||'seller-file')==='seller-file'&&!APPAREL_FIELDS.some(key=>Object.hasOwn(raw,key)))return {};
 if(approval.storageApproved!==true)fail('storage_permission_required');
 const material=nullableText(raw.material,120);
 const fit=raw.fit==null?null:typeof raw.fit==='string'?raw.fit.trim().toLowerCase():raw.fit;
 if(fit!==null&&!FITS.includes(fit))fail('invalid_apparel_fit');
 let seasons=null;
 if(raw.seasons!=null){
  if(!Array.isArray(raw.seasons)||raw.seasons.length>12)fail('invalid_apparel_seasons');
  const values=raw.seasons.map(value=>{
   if(typeof value!=='string')fail('invalid_apparel_seasons');
   const season=value.trim().toLowerCase();
   return season==='fall'?'autumn':season;
  });
  if(values.some(season=>!SEASONS.includes(season)))fail('invalid_apparel_seasons');
  if(values.length)seasons=SEASONS.filter(season=>values.includes(season));
 }
 const fields={material,fit,seasons};
 for(const [key,values] of Object.entries(COMFORT_VALUES)){
  if(!Object.hasOwn(raw,key))continue;
  const value=raw[key]==null?null:typeof raw[key]==='string'?raw[key].trim().toLowerCase():raw[key];
  if(value!==null&&!values.includes(value))fail('invalid_apparel_'+key);
  fields[key]=value;
 }
 return fields;
}
function sourceScopes(approval){
 for(const [scope,decision,evidence] of [
  ['storage',approval.storageApproved,approval.storageEvidenceRef],
  ['training',approval.trainingApproved,approval.trainingEvidenceRef]
 ]){
  if(decision!==undefined&&typeof decision!=='boolean')fail('invalid_'+scope+'_approval');
  if(evidence!==undefined&&evidence!==null)text(evidence,300);
  if(decision===true&&typeof evidence!=='string')fail(scope+'_evidence_required');
 }
 // The original seller-file contract already binds a reviewed retention limit.
 // Imports from other sources need a separate recorded storage grant.
 if(approval.storageApproved===false||((approval.kind||'seller-file')!=='seller-file'&&approval.storageApproved!==true))fail('storage_permission_required');
 if(approval.trainingApproved===true&&approval.storageApproved!==true)fail('training_storage_permission_required');
}
function gtin(value){if(value==null||value==='')return null;if(typeof value!=='string'||!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)||/^0+$/.test(value))fail('invalid_gtin');let sum=0;for(let i=value.length-2,weight=3;i>=0;i--,weight=weight===3?1:3)sum+=Number(value[i])*weight;if((10-sum%10)%10!==Number(value.at(-1)))fail('invalid_gtin_checksum');return value;}
function fee(value,currency,error='invalid_destination_fee'){if(value==null||value==='')return null;const scale=['KRW','JPY'].includes(currency)?1:100,minor=Math.round(value*scale);if(!Number.isFinite(value)||value<0||value>1e9||!Number.isSafeInteger(minor)||Math.abs(value*scale-minor)>.000001)fail(error);return minor/scale;}
function offerFields(raw,approval,labels){if(!OFFER_FIELDS.some(key=>Object.hasOwn(raw,key))){if(approval.kind&&approval.kind!=='seller-file')fail('source_kind_required');return {};}
 const kind=raw.sourceKind==null?'seller-file':raw.sourceKind;if(!SOURCE_KINDS.includes(kind)||kind!==(approval.kind||'seller-file'))fail('source_kind_mismatch');
 const countryList=raw.shippingCountries==null?[]:raw.shippingCountries;if(!Array.isArray(countryList)||countryList.length>30||countryList.some(c=>typeof c!=='string'||!(/^[A-Z]{2}$/).test(c)))fail('invalid_shipping_countries');const shippingCountries=[...new Set(countryList)];
 const shipping=fee(raw.shipping,raw.currency),tax=fee(raw.tax,raw.currency),duties=fee(raw.duties,raw.currency);const costDestination=raw.costDestination==null||raw.costDestination===''?null:raw.costDestination;
 if(costDestination!==null&&(typeof costDestination!=='string'||!(/^[A-Z]{2}$/).test(costDestination)||!shippingCountries.includes(costDestination)))fail('invalid_cost_destination');
 if([shipping,tax,duties].some(v=>v!==null)&&costDestination===null)fail('fee_destination_required');
 const offerSize=nullableText(raw.offerSize,30);if(offerSize!==null&&!labels.includes(offerSize))fail('offer_size_unavailable');
 const condition=raw.condition==null||raw.condition===''?null:raw.condition;if(condition!==null&&!['new','used'].includes(condition))fail('invalid_condition');
 let commercial=null;if(raw.commercial!=null){keys(raw.commercial,['sponsored','affiliate','label']);if(typeof raw.commercial.sponsored!=='boolean'||typeof raw.commercial.affiliate!=='boolean')fail('invalid_commercial');const label=nullableText(raw.commercial.label,160);if((raw.commercial.sponsored||raw.commercial.affiliate)&&!label)fail('commercial_label_required');if((raw.commercial.sponsored||raw.commercial.affiliate)&&approval.commercialApproved!==true)fail('commercial_permission_required');commercial={sponsored:raw.commercial.sponsored,affiliate:raw.commercial.affiliate,label};}
 if(raw.purchaseConditionsVerified!==undefined&&typeof raw.purchaseConditionsVerified!=='boolean')fail('invalid_purchase_conditions_verification');
 if(kind==='affiliate-feed'&&commercial?.affiliate!==true)fail('affiliate_disclosure_required');
 return {gtin:gtin(raw.gtin),mpn:nullableText(raw.mpn,100),offerSize,sizeSystem:nullableText(raw.sizeSystem,30),condition,shipping,tax,duties,costDestination,shippingCountries,sourceKind:kind,externalId:nullableText(raw.externalId,160),commercial,purchaseConditions:nullableText(raw.purchaseConditions,300),purchaseConditionsVerified:raw.purchaseConditionsVerified===true};
}
function approvalsMap(manifest,{inspect=false}={}){keys(manifest,['version','sources']);if(manifest.version!==1||!Array.isArray(manifest.sources)||manifest.sources.length>100)fail('invalid_approvals');const map=new Map();for(const a of manifest.sources){keys(a,APPROVAL_FIELDS);const key=id(a.id);if(map.has(key))fail('duplicate_approval');if(a.rightsConfirmed!==true||a.displayApproved!==true||typeof a.retentionHours!=='number'||!Number.isInteger(a.retentionHours)||a.retentionHours<1||a.retentionHours>168)fail('approval_not_granted');if(a.commercialApproved!==undefined&&typeof a.commercialApproved!=='boolean')fail('invalid_commercial_approval');if(a.fittingUseApproved!==undefined&&typeof a.fittingUseApproved!=='boolean')fail('invalid_fitting_approval');if(a.kind!==undefined&&!SOURCE_KINDS.includes(a.kind))fail('invalid_source_kind');sourceScopes(a);if(a.retailers!==undefined&&(!['official-api','affiliate-feed'].includes(a.kind)||!Array.isArray(a.retailers)||!a.retailers.length||a.retailers.length>50))fail('invalid_approved_retailers');const retailers=a.retailers?.map(v=>text(v,100));if(retailers&&new Set(retailers).size!==retailers.length)fail('duplicate_approved_retailer');const seller=text(a.seller,100);text(a.evidenceRef,300);const domains=listDomains(a.domains),imageDomains=listDomains(a.imageDomains);const sourceUrl=url(a.sourceUrl,domains);if(!inspect){hash(a.inputSha256);hash(a.productsSha256);}map.set(key,{...a,seller,...(retailers?{retailers}:{}),domains,imageDomains,sourceUrl,validUntilMs:timestamp(a.validUntil)});}return map;}
function listDomains(v){if(!Array.isArray(v)||!v.length||v.length>20)fail('invalid_domains');return [...new Set(v.map(domain))];}
function normalizeProduct(raw,approval,now){keys(raw,INPUT_FIELDS);if(raw.permissionChecked!==true||!approval||approval.validUntilMs<=now)fail('permission_missing_or_expired');
 const productId=id(raw.id),approvalId=id(raw.approvalId);if(approvalId!==approval.id)fail('approval_mismatch');const checkedAt=timestamp(raw.lastChecked);const expiresAt=Math.min(checkedAt+approval.retentionHours*3600000,approval.validUntilMs);if(checkedAt>now||expiresAt<=now)fail('stale_product');
 const stock=raw.stock??'unknown';
 if(!CATEGORIES.includes(raw.category)||!TYPES.includes(raw.type||'clothing')||!CURRENCIES.includes(raw.currency)||!['women','men','unisex'].includes(raw.gender)||!['in_stock','out_of_stock','unknown'].includes(stock))fail('invalid_product_attributes');
 const scopedStorage=approval.storageApproved===true;
 const priceUnknown=scopedStorage&&raw.price==null;
 if(!priceUnknown&&(!Number.isFinite(raw.price)||raw.price<=0))fail('invalid_price');
 const price=priceUnknown?null:fee(raw.price,raw.currency,'invalid_price');
 if(Object.hasOwn(raw,'designTagsComplete')&&typeof raw.designTagsComplete!=='boolean')fail('invalid_design_completeness');
 const retailer=text(raw.retailer,100);if(approval.retailers?!approval.retailers.includes(retailer):retailer!==approval.seller)fail('seller_mismatch');const sourceUrl=url(raw.sourceUrl,approval.domains);if(sourceUrl!==approval.sourceUrl)fail('source_mismatch');const labels=sizes(raw.sizes),offer=offerFields(raw,approval,labels),buyerUrl=purchaseUrl(raw.purchaseUrl,approval.domains);
 if([...new URL(buyerUrl).searchParams.keys()].some(k=>/^(?:aff(?:iliate)?[_-]?id|affid|affiliate|campid|customid|mkcid|mkevt|tag|ascsubtag|trackingid)$/i.test(k))&&offer.commercial?.affiliate!==true)fail('affiliate_disclosure_required');
 const color=scopedStorage&&raw.color==null?null:text(raw.color,40);
 const measurements=scopedStorage&&raw.sizeChart==null?null:sizeChart(raw.sizeChart,labels,scopedStorage);
 const imageUrl=url(raw.imageUrl,approval.imageDomains),fitting=fittingFields(raw,approval);
 const evidence=evidenceFields(raw,{productUrl:buyerUrl,imageUrl,...fitting});
 return {id:productId,approvalId,name:text(raw.name),brand:text(raw.brand,80),category:raw.category,type:raw.type||'clothing',color,styles:list(raw.styles||[],STYLES,4),occasions:list(raw.occasions||[],OCCASIONS,3),gender:raw.gender,price,currency:raw.currency,sizes:labels,sizeChart:measurements,imageUrl,retailerName:retailer,productUrl:buyerUrl,source:retailer+' · '+(offer.sourceKind&&offer.sourceKind!=='seller-file'?'approved '+offer.sourceKind+' material':'approved seller file'),sourceUrl,sourceVerified:true,checkedAt,expiresAt,stock,tags:list(raw.tags||[],TAGS,12),designTagsComplete:raw.designTagsComplete===true,...offer,...fitting,...apparelFields(raw,approval),...evidence};
}
function groupsDigest(products){const groups=new Map();for(const p of products){if(!groups.has(p.approvalId))groups.set(p.approvalId,[]);groups.get(p.approvalId).push(p);}return Object.fromEntries([...groups].map(([key,value])=>[key,sha(JSON.stringify(value.sort((a,b)=>a.id.localeCompare(b.id))))]));}
function compileCatalog(input,manifest,{now=Date.now(),inputSha256,inspect=false}={}){if(!Number.isSafeInteger(now)||now<=0)fail('invalid_now');keys(input,['version','products']);if(input.version!==1||!Array.isArray(input.products)||input.products.length>100)fail('invalid_product_file');const approvals=approvalsMap(manifest,{inspect}),seen=new Set();const products=input.products.map(raw=>{const p=normalizeProduct(raw,approvals.get(raw.approvalId),now);if(seen.has(p.id))fail('duplicate_product');seen.add(p.id);return p;});
 if(!unambiguousVariants(products))fail('catalog_product_variant_conflict');
 const digests=groupsDigest(products);
 if(!inspect)for(const [key,digest]of Object.entries(digests)){const a=approvals.get(key);if(hash(inputSha256)!==a.inputSha256||digest!==a.productsSha256)fail('reviewed_file_hash_mismatch');}
 return {snapshot:{version:1,generatedAt:now,products},inputSha256,digests};
}
function validateSnapshot(snapshot,manifest,now=Date.now()){if(!Number.isSafeInteger(now)||now<=0)fail('invalid_now');keys(snapshot,['version','generatedAt','products']);if(snapshot.version!==1||!Array.isArray(snapshot.products)||snapshot.products.length>100||(!snapshot.products.length?snapshot.generatedAt!==null&&(!Number.isSafeInteger(snapshot.generatedAt)||snapshot.generatedAt<=0||snapshot.generatedAt>now):!Number.isSafeInteger(snapshot.generatedAt)||snapshot.generatedAt<=0||snapshot.generatedAt>now))fail('invalid_snapshot');
 const approvals=approvalsMap(manifest),seen=new Set(),products=snapshot.products.map(p=>{keys(p,PUBLIC_FIELDS);const a=approvals.get(p.approvalId);const raw={id:p.id,approvalId:p.approvalId,name:p.name,brand:p.brand,category:p.category,type:p.type,color:p.color,styles:p.styles,occasions:p.occasions,gender:p.gender,price:p.price,currency:p.currency,sizes:p.sizes,sizeChart:p.sizeChart,imageUrl:p.imageUrl,retailer:p.retailerName,purchaseUrl:p.productUrl,sourceUrl:p.sourceUrl,permissionChecked:true,lastChecked:new Date(p.checkedAt).toISOString(),stock:p.stock,tags:p.tags,designTagsComplete:p.designTagsComplete,...Object.fromEntries(OPTIONAL_FIELDS.filter(key=>Object.hasOwn(p,key)).map(key=>[key,p[key]]))};const out=normalizeProduct(raw,a,now);if(p.sourceVerified!==true||JSON.stringify(out)!==JSON.stringify(p)||seen.has(p.id))fail('snapshot_record_mismatch');seen.add(p.id);return out;});
 if(!unambiguousVariants(products))fail('catalog_product_variant_conflict');
 for(const [key,digest]of Object.entries(groupsDigest(products)))if(approvals.get(key).productsSha256!==digest)fail('snapshot_hash_mismatch');return snapshot;
}
function parseCsv(source){if(typeof source!=='string'||source.length>4*1024*1024)fail('invalid_csv');const rows=[];let row=[],field='',quoted=false;for(let i=0;i<source.length;i++){const c=source[i];if(c==='"'){if(quoted&&source[i+1]==='"'){field+='"';i++;}else if(quoted)quoted=false;else if(!field)quoted=true;else fail('invalid_csv_quote');}else if(c===','&&!quoted){row.push(field);field='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&source[i+1]==='\n')i++;row.push(field);if(row.some(v=>v!==''))rows.push(row);row=[];field='';}else field+=c;}if(quoted)fail('invalid_csv_quote');if(field||row.length){row.push(field);if(row.some(v=>v!==''))rows.push(row);}if(!rows.length)fail('missing_csv_header');const header=rows.shift().map((v,i)=>i===0?v.replace(/^\uFEFF/,''):v);if(new Set(header).size!==header.length||header.some(v=>!INPUT_FIELDS.includes(v)))fail('invalid_csv_header');
 return {version:1,products:rows.map(values=>{
  if(values.length!==header.length)fail('invalid_csv_columns');
  const p={};
  header.forEach((k,i)=>{
   const v=values[i];
   if((OPTIONAL_FIELDS.includes(k)||k==='stock')&&!v.trim())return;
   if((APPAREL_FIELDS.includes(k)||k==='color'||k==='price')&&v.trim()==='null'||(k==='color'||k==='price')&&!v.trim())p[k]=null;
   else if(['styles','occasions','sizes','tags','shippingCountries','seasons'].includes(k))p[k]=v?v.split('|').map(x=>x.trim()):[];
   else if(k==='sizeChart'||k==='commercial')try{p[k]=v?JSON.parse(v):null;}catch{fail(k==='sizeChart'?'invalid_csv_size_chart':'invalid_csv_commercial');}
   else if(['permissionChecked','designTagsComplete','purchaseConditionsVerified'].includes(k)){if(v!==''&&v!=='true'&&v!=='false')fail('invalid_csv_boolean');p[k]=v==='true';}
   else if(k==='price')p[k]=Number(v);
   else if(EVIDENCE_DIMENSIONS.includes(k)){if(!/^[1-9]\d*$/.test(v.trim()))fail('invalid_csv_image_dimension');p[k]=Number(v);}
   else if(['shipping','tax','duties'].includes(k))p[k]=v.trim()?Number(v):null;
   else if(v!==''||['type','gender'].includes(k)===false)p[k]=v;
  });
  return p;
 })};
}
module.exports={compileCatalog,validateSnapshot,parseCsv,sha,groupsDigest,INPUT_FIELDS};
