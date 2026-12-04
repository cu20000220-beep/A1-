/* Public observations only. This module never authorizes account or paid API access. */
'use strict';
((root,factory)=>{
 const common=typeof module==='object'&&module.exports;
 const api=factory(common?require('./shopping-query.js'):root.A1ShoppingQuery,common?require('./product-discovery.js'):root.A1ProductDiscovery,common?require('./wardrobe-suitability.js'):root.A1WardrobeSuitability);
 if(common)module.exports=api;else root.A1GlobalPublicShopping=api;
})(globalThis,(Q,D,S)=>{
 const fields=['country','destination','currency','gender','brand','category','style','minPrice','maxPrice','size','query'];
 const countries=['ALL','KR','US','JP','GB','EU'];
 const destinations=['KR','US','JP','GB','DE','FR','IT','ES','NL'];
 const currencies=['KRW','USD','EUR','GBP','JPY'];
 const fold=value=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 function object(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!keys.includes(key)))throw TypeError('invalid_filters');}
 function text(value,max){if(value===undefined)return '';if(typeof value!=='string'||value.length>max||/[\u0000-\u001f\u007f<>]/u.test(value))throw TypeError('invalid_filters');return value.trim();}
 function choice(value,values,fallback){if(value===undefined||value==='')return fallback;if(!values.includes(value))throw TypeError('invalid_filters');return value;}
 function amount(value){if(value===undefined||value==='')return null;if(typeof value!=='string'&&typeof value!=='number')throw TypeError('invalid_filters');const result=Number(value);if(!Number.isFinite(result)||result<0||result>1e8)throw TypeError('invalid_filters');return result;}
 const size=value=>S.normalizeSize(value);
 function filters(value={}){
  object(value,fields);
  const out={country:choice(value.country,countries,'KR'),destination:choice(value.destination,destinations,'KR'),currency:choice(value.currency,currencies,'KRW'),
   gender:choice(value.gender,['all','women','men','unisex'],'all'),category:choice(value.category,['all','tops','bottoms','outerwear','dresses','accessories'],'all'),
   style:choice(value.style,['all','minimal','casual','classic','streetwear'],'all'),brand:text(value.brand,80),query:text(value.query,100),size:text(value.size,30),
   minPrice:amount(value.minPrice),maxPrice:amount(value.maxPrice)};
  if(out.minPrice!==null&&out.maxPrice!==null&&out.minPrice>out.maxPrice)throw TypeError('invalid_filters');
  const parsed=Q.parse(out.query||'의류');
  for(const key of ['category','gender','style']){
   const requested=key==='gender'&&out.gender==='unisex'?'all':out[key];
   if(requested!=='all'&&parsed[key]!=='all'&&parsed[key]!==requested)throw TypeError('conflicting_filters');
   if(requested!=='all')parsed[key]=requested;
  }
  if(out.size&&parsed.size&&size(out.size)!==size(parsed.size))throw TypeError('conflicting_filters');
  parsed.size=out.size||parsed.size;
  // A Korean-won amount in the query cannot silently turn into another currency.
  if(parsed.budget!==null&&(out.currency!=='KRW'||out.maxPrice!==null&&out.maxPrice!==parsed.budget))throw TypeError('conflicting_filters');
  if(parsed.budget!==null&&out.minPrice!==null&&out.minPrice>parsed.budget)throw TypeError('conflicting_filters');
  if(parsed.budget!==null)out.maxPrice=parsed.budget;
  return {values:out,conditions:parsed,requested:Boolean(out.brand||parsed.size||parsed.category!=='all'||parsed.type!=='clothing'||parsed.color!=='any'||parsed.purpose!=='any'||parsed.style!=='all'||parsed.season!=='any'||parsed.sleeve!=='any'||parsed.gender!=='all')};
 }
 function retailers(core,value={},language='ko'){
  const {values:f,conditions}=filters(value);
  if(!core||!Array.isArray(core.stores)||typeof core.safeLink!=='function')throw TypeError('public_context_required');
  const rows=core.stores.filter(row=>f.country==='ALL'||row[1]===f.country).map(([name,country,base,key])=>{
   const term=Q.term(conditions,country==='KR'?'ko':'en');
   const url=new URL(base),manualSearch=name==='Uniqlo Korea';
   if(key)url.searchParams.set(key,term);else if(!manualSearch)url.pathname+=encodeURIComponent(term)+'/';
   if(!core.safeLink(url.href))throw TypeError('invalid_retailer_link');
   const homeUrl=({'www.uniqlo.com':'https://www.uniqlo.com/kr/ko/','search.shopping.naver.com':'https://shopping.naver.com/','search.rakuten.co.jp':'https://www.rakuten.co.jp/'})[url.hostname]||url.origin+'/';
   return {name,country,currency:({KR:'KRW',US:'USD',JP:'JPY',GB:'GBP',EU:'EUR'})[country],searchUrl:url.href,homeUrl,searchTerm:term,manualSearch};
  });
  return {mode:'public-search-links',publicLocal:true,retailers:rows,filters:f,rawTextSent:false};
 }
 function sourceCountry(product){
  const host=new URL(product.sourceUrl).hostname;
  if(['musinsa.com','www.musinsa.com','29cm.co.kr','www.29cm.co.kr','product.29cm.co.kr','groovend.com','www.groovend.com','www.uniqlo.com','uniqlo.com'].includes(host))return 'KR';
  // A price currency is not proof of a seller's location or delivery coverage.
  return null;
 }
 function browse(snapshot,value={},options={}){
  const now=options.now??Date.now(),{values:f,conditions,requested}=filters(value);
  D.validateSnapshot(snapshot,{now});
  if(!requested)return {mode:'public-observations',publicLocal:true,status:'query-required',products:[],liveFeedFetchEnabled:false};
  const result=D.search(snapshot,{...conditions,currency:'KRW',budget:null},{now});
  const rows=result.candidates.map(row=>row.product).filter(product=>{
   if(f.country!=='ALL'&&sourceCountry(product)!==f.country)return false;
   if(f.gender==='unisex'&&product.gender!=='unisex')return false;
   if(f.brand&&!fold(product.brand).includes(fold(f.brand)))return false;
   const amount=D.priceAmount(product);
   if(amount!==null&&product.currency===f.currency&&(f.minPrice!==null&&amount<f.minPrice||f.maxPrice!==null&&amount>f.maxPrice))return false;
   return true;
  }).map(product=>({
   ...product,price:D.priceAmount(product),publicObservation:true,sourceCountry:sourceCountry(product),priceCurrent:false,
   budgetConfirmed:(f.minPrice===null&&f.maxPrice===null)||product.price!==null&&product.currency===f.currency,
   priceStale:now-product.checkedAt>86400000,requestedSize:conditions.size,
   sizeConfirmed:!conditions.size||product.sizes.some(label=>size(label)===size(conditions.size)),
   source:'official-product-page-observation',expiresAt:null,shipping:null,tax:null,duties:null
  }));
  return {mode:'public-observations',publicLocal:true,status:rows.length?'ready':'empty',products:rows.slice(0,24),liveFeedFetchEnabled:false,noCurrencyConversion:true,filters:f};
 }
 function comparison(snapshot,value={},options={}){
  object(value,['productId','destination','currency']);
  const id=text(value.productId,160),destination=choice(value.destination,destinations,'KR'),currency=choice(value.currency,currencies,'KRW');
  const rows=D.validateSnapshot(snapshot,{now:options.now??Date.now()}),product=rows.find(row=>row.id===id);
  return {mode:'public-observation-comparison',publicLocal:true,status:product?'insufficient-comparable-offers':'selection-required',
   product:product?{...product,price:D.priceAmount(product)}:null,destination,currency,results:[],similarOffers:[],
   lowestOfferId:null,minimumAmount:null,noCurrencyConversion:true,liveFeedFetchEnabled:false,
   warnings:['lowest-price-unavailable']};
 }
 function supports(resource,method='GET'){return method==='POST'&&['retailers','products','comparison'].includes(resource);}
 return Object.freeze({filters,retailers,browse,comparison,supports});
});
