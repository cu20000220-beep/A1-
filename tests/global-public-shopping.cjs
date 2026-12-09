'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../assets/global-public-shopping.js'),Q=require('../assets/shopping-query.js'),D=require('../assets/product-discovery.js');
const snapshot=JSON.parse(fs.readFileSync(require.resolve('../assets/observed-products.json'),'utf8'));
const now=Math.max(Date.now(),snapshot.observedAt);
function core(){
 const window={A1ShoppingQuery:Q},context={window,URL,document:{},console};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/local-fashion-core.js'),'utf8'),context);
 return window.A1LocalFashionCore.create({scope:'public-beta',I:{language:'ko',register(){},t:s=>s,setText(){}}});
}
test('public browsing requires an explicit clothing request and never creates product data',()=>{
 for(const filters of [{},{country:'ALL'},{country:'KR',minPrice:'10',maxPrice:'10000'},{query:'안녕하세요'},{query:'추천해줘'}]){
  const result=G.browse(snapshot,filters,{now});assert.equal(result.status,'query-required');assert.deepEqual(result.products,[]);
 }
 const result=G.browse(snapshot,{query:'검정 티셔츠',country:'ALL'},{now});assert.ok(result.products.length);
 for(const product of result.products){const original=snapshot.products.find(row=>row.id===product.id);assert.ok(original);assert.equal(product.productUrl,original.productUrl);assert.equal(product.checkedAt,original.checkedAt);assert.equal(product.imageUrl,null);assert.equal(product.sourceUrl,original.sourceUrl);assert.equal(product.priceCurrent,false);}
});
test('public catalog keeps unsupported and conflicting requests from becoming unrelated clothes',()=>{
 for(const query of ['검정 패딩','초록 셔츠','나이키 검정 티셔츠','검정 티셔츠를 추천하지 말아주세요'])assert.throws(()=>G.browse(snapshot,{query},{now}));
 for(const filters of [{query:'검정 티셔츠',category:'bottoms'},{query:'검정 티셔츠 사이즈 XL',size:'S'},{query:'여성 셔츠',gender:'men'},{query:'셔츠 5만원 이하',currency:'USD'},{query:'셔츠 5만원 이하',maxPrice:'30000'}])assert.throws(()=>G.browse(snapshot,filters,{now}),/conflicting_filters/);
 assert.throws(()=>G.browse(snapshot,{query:'검정 티셔츠',photo:'PRIVATE'},{now}),/invalid_filters/);
 assert.throws(()=>G.browse(snapshot,{query:'010-1234-5678 티셔츠'},{now}),/private_query/);
});
test('requested sizes and brand remain meaningful while unknown sizes are explicitly marked',()=>{
 const result=G.browse(snapshot,{query:'검정 티셔츠 사이즈 XL',country:'ALL'},{now});
 assert.ok(result.products.length);
 for(const product of result.products){assert.equal(product.requestedSize,'XL');if(product.sizes.length)assert.ok(product.sizes.some(size=>['XL','X-LARGE','EXTRA LARGE'].includes(size.toUpperCase())));else assert.equal(product.sizeConfirmed,false);}
 const named=G.browse(snapshot,{query:'검정 티셔츠',brand:'무신사',country:'KR'},{now});assert.ok(named.products.length);assert.ok(named.products.every(product=>product.brand.includes('무신사')));
 assert.deepEqual(G.browse(snapshot,{query:'검정 티셔츠',brand:'NO SUCH BRAND',country:'ALL'},{now}).products,[]);
});
test('observed minor units, currency uncertainty and stale dates cannot become live prices or FX',()=>{
 const result=G.browse(snapshot,{query:'검정 티셔츠',country:'ALL',currency:'USD',minPrice:'25',maxPrice:'30'},{now});
 const wiki=result.products.find(product=>product.id.startsWith('wikimedia-'));assert.ok(wiki);assert.equal(wiki.price,26);assert.equal(wiki.currency,'USD');assert.equal(wiki.priceCurrent,false);assert.equal(wiki.budgetConfirmed,true);
 for(const product of result.products.filter(row=>row.price===null||row.currency!=='USD'))assert.equal(product.budgetConfirmed,false);
 const below=G.browse(snapshot,{query:'검정 티셔츠',country:'ALL',currency:'USD',maxPrice:'20'},{now});assert.ok(!below.products.some(product=>product.id.startsWith('wikimedia-')));
 const older=G.browse(snapshot,{query:'검정 티셔츠',country:'ALL'},{now:now+172800000});assert.ok(older.products.every(product=>product.priceStale));
 assert.equal(result.noCurrencyConversion,true);assert.equal(result.liveFeedFetchEnabled,false);
});
test('seller country is never inferred from the currency, and exact links retain their option',()=>{
 const all=G.browse(snapshot,{query:'검정 티셔츠',country:'ALL'},{now}),wiki=all.products.find(product=>product.id.startsWith('wikimedia-'));
 assert.ok(wiki);assert.equal(wiki.sourceCountry,null);assert.equal(wiki.productUrl,snapshot.products.find(product=>product.id===wiki.id).productUrl);
 assert.deepEqual(G.browse(snapshot,{query:'검정 티셔츠',country:'US'},{now}).products,[]);
 assert.ok(G.browse(snapshot,{query:'검정 티셔츠',country:'KR'},{now}).products.every(product=>product.sourceCountry==='KR'));
});
test('public retailer searches use fixed clothing terms, not raw text, brand, size, prices or private data',()=>{
 const directory=G.retailers(core(),{query:'검정 티셔츠',country:'KR',brand:'PRIVATE BRAND',size:'XL',maxPrice:'12345'});
 assert.ok(directory.retailers.length);assert.equal(directory.rawTextSent,false);
 for(const row of directory.retailers){assert.ok(core().safeLink(row.searchUrl));const decoded=decodeURIComponent(row.searchUrl);assert.doesNotMatch(decoded,/PRIVATE|12345|XL/);assert.match(row.searchTerm,/검정.*티셔츠/);}
 const foreign=G.retailers(core(),{query:'검정 티셔츠',country:'US'},'ko');assert.ok(foreign.retailers.length);assert.ok(foreign.retailers.every(row=>row.searchTerm==='black T-shirt'&&row.country==='US'));
});
test('a single observed product never produces a fictional comparable seller, minimum or conversion',()=>{
 const selected=snapshot.products.find(product=>product.id.startsWith('wikimedia-'));
 const result=G.comparison(snapshot,{productId:selected.id,currency:'EUR',destination:'DE'},{now});
 assert.equal(result.status,'insufficient-comparable-offers');assert.equal(result.product.productUrl,selected.productUrl);assert.equal(result.product.price,D.priceAmount(selected));assert.equal(result.product.currency,'USD');assert.equal(result.currency,'EUR');assert.equal(result.minimumAmount,null);assert.equal(result.lowestOfferId,null);assert.deepEqual(result.results,[]);
 const blank=G.comparison(snapshot,{productId:'demo-tee',currency:'KRW',destination:'KR'},{now});assert.equal(blank.status,'selection-required');assert.equal(blank.product,null);assert.deepEqual(blank.results,[]);
 for(const resource of ['account','watchlist','preferences','consents','history','preview','simulate'])for(const method of ['GET','POST','PUT','DELETE'])assert.equal(G.supports(resource,method),false);
 for(const resource of ['retailers','products','comparison']){assert.equal(G.supports(resource,'POST'),true);assert.equal(G.supports(resource,'GET'),false);}
});

test('verified XL and 2XL retail labels share the same size normalization as the catalog',()=>{
 for(const [querySize,listedSize,variant,price] of [['XL','X-Large','330289201',26],['2XL','2X-Large','330289203',28]]){
  const result=G.browse(snapshot,{query:'검정 티셔츠 사이즈 '+querySize,size:listedSize,country:'ALL'},{now});
  const row=result.products.find(product=>product.id==='wikimedia-144573623-'+variant);
  assert.ok(row,'the actual matching option is retained');assert.equal(row.sizeConfirmed,true);assert.equal(row.price,price);assert.equal(row.currency,'USD');
  assert.equal(new URL(row.productUrl).searchParams.get('variant'),variant);
  assert.ok(!result.products.some(product=>product.id==='wikimedia-144573623-330289193'),'Small is not substituted');
 }
});
test('supported blue preserves the requested garment type and never substitutes white shirts',()=>{
 const shirts=G.browse(snapshot,{query:'파란 셔츠',country:'ALL'},{now});assert.equal(shirts.products.length,0);
 const tees=G.browse(snapshot,{query:'파란 티셔츠',country:'ALL'},{now});
 assert.ok(tees.products.some(product=>product.id==='wikimedia-93069306-217722762'));
 assert.ok(tees.products.every(product=>product.color==='blue'&&product.type==='tshirt'));
 const medium=tees.products.find(product=>product.id==='wikimedia-93069306-217722762');
 assert.equal(medium.offerSize,'Medium');assert.equal(medium.price,26);assert.equal(new URL(medium.productUrl).searchParams.get('variant'),'217722762');
});

test('typed and control unisex stay distinct from all in global observations',()=>{
 const ids=filters=>G.browse(snapshot,{country:'ALL',...filters},{now}).products.map(p=>p.variantId);
 assert.deepEqual(ids({query:'공용 검정 반팔 티셔츠 XL'}),['330289201']);
 assert.deepEqual(ids({query:'검정 반팔 티셔츠 XL',gender:'unisex'}),['330289201']);
 assert.equal(G.browse(snapshot,{gender:'unisex'},{now}).status,'query-required');
 assert.throws(()=>G.browse(snapshot,{query:'여성 검정 반팔 티셔츠',gender:'unisex'},{now}),/conflicting_filters/);
});
