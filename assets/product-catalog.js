/* Trusted build snapshot consumer. Never imports seller permissions from a browser file. */
'use strict';
((root,factory)=>{const common=typeof module==='object'&&module.exports;const api=factory(common?require('./product-matching.js'):root.A1ProductMatching,common?require('./offer-comparison.js'):root.A1OfferComparison,()=>common?require('./wardrobe-suitability.js'):root.A1WardrobeSuitability);if(common)module.exports=api;else root.A1ProductCatalog=api;})(globalThis,(M,O,getSuitability)=>{
 const categories=['tops','bottoms','outerwear','dresses','accessories'],types=['clothing','slacks','jeans','trousers','shirt','tshirt','knit','jacket','coat','dress'];
 const fits=['semiwide','oversized','relaxed','wide','straight','slim','regular'];
 const seasons=['spring','summer','autumn','winter'];
 const comfortValues={stretch:['none','low','moderate','high'],breathability:['low','moderate','high'],mobility:['restricted','regular','free']};
 const circumferenceFields=['chest','waist','hips'];
 const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
 const safeUrl=s=>{try{if(typeof s!=='string'||s.length>2048||/[\u0000-\u0020\u007f]/u.test(s)||/%(?:0a|0d)/i.test(s))return false;const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!/(?:^|\/)(?:apikey|api_key|access_token|token|secret)(?:\/|$)/i.test(decodeURIComponent(u.pathname))&&![...u.searchParams.keys()].some(k=>/redirect|return|url|callback|token|secret|key|email|session|auth|signature/i.test(k));}catch{return false;}};
 const safeBuyerUrl=s=>{if(!safeUrl(s))return false;try{const u=new URL(s),pathname=decodeURIComponent(u.pathname);return !/^\/*$/.test(pathname)&&!/(?:^|\/)(?:search|sch)(?:\/|$)/i.test(pathname)&&![...u.searchParams.keys()].some(k=>/^(?:q|query|keyword|_nkw)$/i.test(k));}catch{return false;}};
 const sourceId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,159}$/.test(value);
 const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
 const dimensions=(width,height)=>Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>0&&height>0&&width*height<=30_000_000;
 function validProductEvidence(product){
  const has=field=>Object.hasOwn(product,field);
  if(has('sourceProductId')&&!sourceId(product.sourceProductId))return false;
  if(has('variantId')){
   if(!sourceId(product.variantId)||!has('sourceProductId')||!safeBuyerUrl(product.productUrl))return false;
   const params=new URL(product.productUrl).searchParams;
   const options=[...params.getAll('variant'),...params.getAll('variation_id')];
   const storefrontOption=product.variantId.match(/^gid:\/\/shopify\/ProductVariant\/(\d+)$/)?.[1];
   if(options.length>1||options.length===1&&options[0]!==product.variantId&&options[0]!==storefrontOption)return false;
  }
  if(['imageSha256','imageWidth','imageHeight'].some(has)&&
   (!digest(product.imageSha256)||!dimensions(product.imageWidth,product.imageHeight)))return false;
  if(['fittingImageSha256','fittingImageWidth','fittingImageHeight'].some(has)&&
   (!digest(product.fittingImageSha256)||product.fittingRightsVerified!==true||!safeUrl(product.fittingImageUrl)))return false;
  if(['fittingImageWidth','fittingImageHeight'].some(has)&&!dimensions(product.fittingImageWidth,product.fittingImageHeight))return false;
  if(has('imageSha256')&&has('fittingImageSha256')&&product.imageUrl===product.fittingImageUrl){
   if(product.imageSha256!==product.fittingImageSha256)return false;
   if(has('fittingImageWidth')&&(product.imageWidth!==product.fittingImageWidth||product.imageHeight!==product.fittingImageHeight))return false;
  }
  return true;
 }
 function unambiguousVariants(products){
  const variantsByUrl=new Map();
  for(const product of products){
   if(!product.variantId)continue;
   const key=JSON.stringify([product.retailerName,product.productUrl]);
   const value=JSON.stringify([product.sourceProductId,product.variantId]);
   if(variantsByUrl.has(key)&&variantsByUrl.get(key)!==value)return false;
   variantsByUrl.set(key,value);
  }
  return true;
 }
 function validateSnapshot(snapshot,now=Date.now()){
  if(!Number.isSafeInteger(now)||now<=0||!snapshot||snapshot.version!==1||!Array.isArray(snapshot.products)||snapshot.products.length>100||snapshot.products.length&&(!Number.isSafeInteger(snapshot.generatedAt)||snapshot.generatedAt<=0||snapshot.generatedAt>now))throw TypeError('catalog_invalid');
  const ids=new Set();for(const p of snapshot.products){
   if(!p||!text(p.id,160)||ids.has(p.id)||!text(p.name,160)||!text(p.brand,80)||!text(p.retailerName,100)||!text(p.approvalId,100)||!categories.includes(p.category)||!types.includes(p.type)||p.color!==null&&!text(p.color,40)
    ||!['KRW','USD','EUR','GBP','JPY'].includes(p.currency)||p.price!==null&&(!Number.isFinite(p.price)||p.price<0||p.price>1e9)||p.sourceVerified!==true||p.fixture||p.demo||!['in_stock','out_of_stock','unknown'].includes(p.stock)
    ||!safeBuyerUrl(p.productUrl)||!safeUrl(p.imageUrl)||!safeUrl(p.sourceUrl)||!Number.isSafeInteger(p.checkedAt)||p.checkedAt<=0||p.checkedAt>now||!Number.isSafeInteger(p.expiresAt)||p.expiresAt<=p.checkedAt
    ||!Array.isArray(p.sizes)||p.sizes.some(s=>!text(s,30))||!Array.isArray(p.tags)||!Array.isArray(p.styles)||!Array.isArray(p.occasions))throw TypeError('catalog_invalid');
   if(p.sizeChart!==null&&(!p.sizeChart||p.sizeChart.unit!=='cm'||!['garment','body','unknown'].includes(p.sizeChart.kind)||!Array.isArray(p.sizeChart.rows)||p.sizeChart.rows.some(r=>!text(r.size,30)||Object.entries(r).some(([k,v])=>k!=='size'&&(!['chest','waist','hips','inseam','shoulders','length'].includes(k)||!Number.isFinite(v)||v<=0||v>300)))))throw TypeError('catalog_invalid');
   if(p.sizeChart&&Object.hasOwn(p.sizeChart,'circumferenceFields')){
    const fields=p.sizeChart.circumferenceFields;
    if(!Array.isArray(fields)||!fields.length||fields.length>circumferenceFields.length||p.sizeChart.kind==='unknown'
     ||fields.some((field,index)=>!circumferenceFields.includes(field)||index>0&&circumferenceFields.indexOf(fields[index-1])>=circumferenceFields.indexOf(field)
      ||!p.sizeChart.rows.some(row=>Object.hasOwn(row,field))))throw TypeError('catalog_size_chart_basis_invalid');
   }
   if(Object.entries(comfortValues).some(([key,values])=>p[key]!=null&&!values.includes(p[key])))throw TypeError('catalog_comfort_invalid');
   if(p.material!=null&&(!text(p.material,120)||/[\u0000-\u001f<>]/u.test(p.material))||p.fit!=null&&!fits.includes(p.fit)
    ||p.seasons!=null&&(!Array.isArray(p.seasons)||!p.seasons.length||p.seasons.length>seasons.length||p.seasons.some((season,index)=>!seasons.includes(season)||index>0&&seasons.indexOf(p.seasons[index-1])>=seasons.indexOf(season))))throw TypeError('catalog_apparel_invalid');
   if(p.gtin!=null&&!O.validGtin(p.gtin)||p.offerSize!=null&&(!text(p.offerSize,30)||!p.sizes.includes(p.offerSize))||p.mpn!=null&&!text(p.mpn,120)||p.sizeSystem!=null&&!text(p.sizeSystem,30)||p.condition!=null&&!['new','used'].includes(p.condition))throw TypeError('catalog_identity_invalid');
   for(const field of ['shipping','tax','duties'])if(p[field]!=null&&(!Number.isFinite(p[field])||p[field]<0||p[field]>1e9))throw TypeError('catalog_cost_invalid');
   if(p.shippingCountries!=null&&(!Array.isArray(p.shippingCountries)||p.shippingCountries.length>30||p.shippingCountries.some(v=>typeof v!=='string'||! /^[A-Z]{2}$/.test(v)))||p.costDestination!=null&&(typeof p.costDestination!=='string'||! /^[A-Z]{2}$/.test(p.costDestination)||!p.shippingCountries?.includes(p.costDestination)))throw TypeError('catalog_destination_invalid');
   if(p.purchaseConditionsVerified!==undefined&&typeof p.purchaseConditionsVerified!=='boolean')throw TypeError('catalog_conditions_invalid');
   if(Object.hasOwn(p,'fittingImageUrl')||Object.hasOwn(p,'fittingRightsVerified')){
    if(!Object.hasOwn(p,'fittingImageUrl')||typeof p.fittingRightsVerified!=='boolean'||(p.fittingImageUrl===null?p.fittingRightsVerified!==false:!safeUrl(p.fittingImageUrl)||p.fittingRightsVerified!==true))throw TypeError('catalog_fitting_invalid');
   }
   if(!validProductEvidence(p))throw TypeError('catalog_product_evidence_invalid');
   if(p.purchaseConditions!=null&&!text(p.purchaseConditions,300))throw TypeError('catalog_conditions_invalid');
   if(p.commercial&&(!p.commercial||typeof p.commercial.sponsored!=='boolean'||typeof p.commercial.affiliate!=='boolean'||(p.commercial.sponsored||p.commercial.affiliate)&&!text(p.commercial.label,160)))throw TypeError('catalog_commercial_invalid');
   ids.add(p.id);
  }
  if(!unambiguousVariants(snapshot.products))throw TypeError('catalog_product_variant_conflict');
  return O.deduplicate(snapshot.products).products.filter(p=>p.expiresAt>now);
 }
 function fittingProduct(snapshot,id,now=Date.now()){
  if(typeof id!=='string')return null;
  try{const product=validateSnapshot(snapshot,now).find(p=>p.id===id);return product?.fittingRightsVerified===true&&safeUrl(product.fittingImageUrl)?product:null;}catch{return null;}
 }
 const colorMap={black:['black','검정','검은','블랙'],white:['white','흰색','화이트'],navy:['navy','남색','네이비'],blue:['blue','royal blue','파랑','파란색','블루','로열 블루'],beige:['beige','베이지'],grey:['grey','gray','회색','그레이','차콜']};
 function matchesGarment(product,type){
  return type==='clothing'||product.type===type||type==='cardigan'&&product.type==='knit'&&/가디건|카디건|\bcardigans?\b/i.test(product.name);
 }
 function search(snapshot,conditions,{now=Date.now(),size='',query='',bodyConsent=false,metrics,profile,destination,preferences}={}){
  const products=validateSnapshot(snapshot,now),fold=s=>typeof s==='string'?s.normalize('NFC').trim().toLowerCase():'';
  const {fit='any',season='any',sleeve='any'}=conditions||{};
  if(!conditions||typeof size!=='string'||size.length>30||!['all',...categories].includes(conditions.category)||!['any',...Object.keys(colorMap)].includes(conditions.color)
   ||!['any',...fits].includes(fit)||!['any',...seasons].includes(season)||!['any','short','long'].includes(sleeve)||destination!==undefined&&(typeof destination!=='string'||! /^[A-Z]{2}$/.test(destination)))throw TypeError('conditions_invalid');
  const brands=[...new Set(products.map(p=>fold(p.brand)))].filter(brand=>brand.length>1&&fold(query).includes(brand));
  const broad=conditions.type==='clothing'&&conditions.category==='all'&&conditions.color==='any'&&conditions.gender==='all'&&conditions.style==='all'&&conditions.occasion==='all'&&conditions.budget===null&&fit==='any'&&season==='any';
  const textFilter=fold(query)&&broad&&!/^(의류|옷|clothing|clothes)$/i.test(query.trim());
  // The approved feed does not yet carry reviewed sleeve-length evidence.
  const candidates=products.filter(p=>sleeve==='any'&&
   (conditions.category==='all'||p.category===conditions.category)&&matchesGarment(p,conditions.type)
   &&(conditions.color==='any'||colorMap[conditions.color].includes(fold(p.color)))
   &&(fit==='any'||p.fit===fit)&&(season==='any'||p.seasons?.includes(season))&&(!destination||p.shippingCountries?.includes(destination))
   &&(!brands.length||brands.includes(fold(p.brand)))&&(!textFilter||fold(p.name+' '+p.brand).includes(fold(query))));
  const selectedSize=size.trim()||(typeof conditions.size==='string'?conditions.size.trim():'')||(typeof preferences?.size==='string'?preferences.size.trim():'');
  if(selectedSize.length>30)throw TypeError('conditions_invalid');
  const requestedSize=fold(selectedSize);
  const matchesSize=p=>!requestedSize||((!p.sizes.length||p.sizes.some(value=>fold(value)===requestedSize))&&(!p.offerSize||fold(p.offerSize)===requestedSize));
  const filtered=candidates.filter(matchesSize);
  const allowUnknownPrice=conditions.budget===null;
  const eligible=allowUnknownPrice?filtered:filtered.filter(p=>p.price!==null);
  const organic=eligible.filter(p=>!p.commercial?.sponsored),sponsored=eligible.filter(p=>p.commercial?.sponsored);
  const options={style:conditions.style,gender:conditions.gender,currency:conditions.currency,budget:conditions.budget===null?1e9:conditions.budget,size:selectedSize.length>20?'':selectedSize,color:conditions.color==='grey'?'any':conditions.color,occasion:conditions.occasion,avoid:[],bodyConsent,...(bodyConsent?{metrics}:{})};
  const suitability={conditions:{...conditions,size:selectedSize},preferences};
  const ranking={now,mode:'approved',profile,suitability,allowUnknownPrice};
  const result=M.rank(organic,options,ranking);
  result.sponsored=M.rank(sponsored,options,ranking).matches;
  for(const match of [...result.matches,...result.sponsored]){
   if(fit!=='any')match.reasons.push('fit_match');
   if(season!=='any')match.reasons.push('season_match');
  }
  const currencyAndGender=p=>p.currency===conditions.currency&&(conditions.gender==='all'||p.gender==='unisex'||p.gender===conditions.gender);
  for(const product of candidates){
   if(!matchesSize(product)&&(product.price===null||product.price<=options.budget)
    &&currencyAndGender(product)&&!product.commercial?.sponsored)result.excluded.push({id:product.id,reason:'size_unavailable'});
  }
  const wardrobe=getSuitability();
  result.priceUnconfirmed=allowUnknownPrice?[]:filtered.filter(product=>{
   if(product.price!==null||product.commercial?.sponsored||!currencyAndGender(product))return false;
   const reviewed=wardrobe?.assess(product,{...suitability,profile});
   if(!reviewed?.excluded)return true;
   result.excluded.push({id:product.id,reason:reviewed.excluded});
   return false;
  });
  return result;
 }
 function chartComparison(product,measurements,size=''){
  if(!product.sizeChart||!product.sizeChart.rows.length||product.sizeChart.kind==='unknown')return {status:'unknown',rows:[]};
  const input={};for(const k of ['chest','waist','hips','inseam'])if(measurements?.[k]!==undefined&&measurements[k]!==null&&measurements[k]!==''){const n=Number(measurements[k]);if(!Number.isFinite(n)||n<=0||n>300)throw TypeError('measurements_invalid');input[k]=n;}
  const fields=Object.keys(input).filter(key=>key==='inseam'||product.sizeChart.circumferenceFields?.includes(key));
  return {status:product.sizeChart.kind,rows:product.sizeChart.rows.filter(r=>!size||r.size.toLowerCase()===size.trim().toLowerCase()).map(r=>({size:r.size,comparisons:fields.filter(k=>Number.isFinite(r[k])).map(k=>({field:k,user:input[k],seller:r[k],difference:r[k]-input[k]}))}))};
 }
 return Object.freeze({validateSnapshot,search,chartComparison,safeUrl,safeBuyerUrl,fittingProduct,validProductEvidence,unambiguousVariants});
});
