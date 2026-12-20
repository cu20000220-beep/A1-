'use strict';
// All writes/builds are in a disposable worktree. No test image is registered
// or published in the actual application's product catalog.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {intake}=require('../scripts/cache-product-image.cjs'),repo=path.resolve(__dirname,'..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),id='musinsa-1168906';
function packagingRepo(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'a1-PRIVATE-packaging-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 for(const name of ['assets','templates','catalog','scripts'])fs.cpSync(path.join(repo,name),path.join(root,name),{recursive:true});
 const evidenceFiles=new Set(require('../catalog/source-review.json').sources.flatMap(source=>source.evidence));
 for(const file of evidenceFiles){
  fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});
  fs.copyFileSync(path.join(repo,file),path.join(root,file));
 }
 for(const name of fs.readdirSync(repo).filter(name=>name.endsWith('.html')||name==='_headers'))fs.copyFileSync(path.join(repo,name),path.join(root,name));
 const clockPath=path.join(root,'packaging-test-clock.cjs');
 fs.writeFileSync(clockPath,'Date.now = () => Number(process.env.A1_PACKAGING_TEST_NOW);\n');
 const build=now=>spawnSync(process.execPath,['--require',clockPath,path.join(root,'scripts/build-site.cjs')],{
  cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,A1_PACKAGING_TEST_NOW:String(now)}
 });
 return {root,build};
}

test('studio frames require a current licensed fitting option, exact source and complete attribution',()=>{
 const P=require('../assets/product-images.js'),facts=require('../assets/observed-products.json');
 const images=require('../assets/product-images.json');
 const now=Math.max(facts.observedAt,...images.products.map(row=>Math.max(row.checkedAt,row.publicLicense?.matchedAt||0)));
 const licensed=images.products.filter(row=>row.publicLicense);
 assert.equal(licensed.length,9);
 for(const row of licensed){
  const product=P.fittingProduct(images,facts,row.id,{now});
  const example=(p,model='female')=>P.studioExample(p,model,{now});
  assert.equal(example(P.displayProduct(images,facts,row.id,{now})),null);
  for(const model of ['male','female']){
   const pattern=row.id.startsWith('wikimedia-144573623-')?'black':'royal';
   const url='/assets/tryon-examples/'+model+'-'+pattern+'.webp';
   const sha256=sha(fs.readFileSync(path.join(repo,url)));
   assert.deepEqual(example(product,model),{url,sha256,width:464,height:1024,pattern});
  }
  assert.equal(P.studioExample(product,'male',{now:row.productValidUntil}),null);
  for(const model of ['other','../male','constructor','__proto__'])assert.equal(example(product,model),null);
  for(const patch of [
   {expiresAt:now},{expiresAt:Infinity},{checkedAt:now+1},{id:'unknown'},{variantId:'fake'},{offerSize:'fake'},
   {color:'green'},{sourceKind:'unapproved'},{authorizationBasis:'operator-attestation'},{delivery:'remote-reference'},
   {sha256:'0'.repeat(64)},{sourceUrl:row.sourceImageUrl},{sourceImageUrl:row.productUrl},{fittingImageUrl:'/other.jpg'},
   {width:1},{bytes:1},{credit:null},{credit:{...product.credit,author:''}},
   {credit:{...product.credit,licenseUrl:'https://example.test'}},{credit:{...product.credit,offerColor:'Green'}}
  ])assert.equal(example({...product,...patch}),null,JSON.stringify(patch));
 }
 assert.equal(P.studioExample(null,'male',{now}),null);
});

test('packaging pins all four studio frames and drops just the expired design',t=>{
 const {root,build}=packagingRepo(t);
 const facts=require('../assets/observed-products.json'),images=require('../assets/product-images.json');
 const now=Math.max(facts.observedAt,...images.products.map(row=>Math.max(row.checkedAt,row.publicLicense?.matchedAt||0)));
 const dir=path.join(root,'assets/tryon-examples'),out=path.join(root,'dist/assets/tryon-examples');
 fs.writeFileSync(path.join(dir,'private.webp'),'DO NOT PUBLISH');
 const assertBuild=clock=>{const r=build(clock);assert.equal(r.status,0,r.stdout+r.stderr);};
 assertBuild(now);
 const expected=['female-black.webp','female-royal.webp','male-black.webp','male-royal.webp'];
 assert.deepEqual(fs.readdirSync(out).sort(),expected);
 for(const name of expected)assert.deepEqual(fs.readFileSync(path.join(out,name)),fs.readFileSync(path.join(dir,name)));
 const royal='female-royal.webp',before=fs.readFileSync(path.join(out,royal));
 // Substitute a different valid WebP of identical dimensions. The prior
 // deployment must survive a failed build without any replacement bytes.
 fs.copyFileSync(path.join(dir,'female-black.webp'),path.join(dir,royal));
 const changed=build(now);
 assert.notEqual(changed.status,0);
 assert.match(changed.stderr,/Studio example does not match its reviewed image/);
 assert.deepEqual(fs.readFileSync(path.join(out,royal)),before);
 // Once both Royal options expire the substituted bytes must not be read.
 const expiry=family=>Math.max(...images.products.filter(row=>row.id.startsWith(family)).map(row=>row.productValidUntil));
 assertBuild(expiry('wikimedia-93069306-'));
 assert.deepEqual(fs.readdirSync(out).sort(),['female-black.webp','male-black.webp']);
 assertBuild(expiry('wikimedia-144573623-'));
 assert.equal(fs.existsSync(out),false);
});

test('public packaging includes only verified local product copies and fails closed on substitutions',async t=>{
 const {root,build:buildAt}=packagingRepo(t);
 const dir=path.join(root,'assets/catalog-images');fs.mkdirSync(dir,{recursive:true});const marker='PRIVATE-UNREGISTERED-PERSONAL-FILE-DO-NOT-PUBLISH';fs.writeFileSync(path.join(dir,'unregistered-personal.jpg'),marker);
 const dest=path.join(root,'dist/assets/catalog-images',id+'.jpg'),manifestPath=path.join(root,'assets/product-images.json');
 const factsPath=path.join(root,'assets/observed-products.json');
 const manifest=structuredClone(require('./fixtures/legacy-product-images.json'));
 fs.writeFileSync(manifestPath,JSON.stringify(manifest));
 const facts=structuredClone(require('./fixtures/legacy-product-observations.json'));
 fs.writeFileSync(factsPath,JSON.stringify(facts));
 const activeAt=Math.max(facts.observedAt,manifest.authorization.recordedAt,...manifest.products.map(image=>image.checkedAt));
 assert.ok(activeAt<manifest.authorization.validUntil,'the fixture has a historical authorized build instant');
 const build=(now=activeAt)=>buildAt(now);
 await t.test('unregistered personal files are ignored without reading or copying their bytes',()=>{
  const result=build();assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(fs.existsSync(path.join(root,'dist/assets/catalog-images')),false);assert.equal(fs.readFileSync(path.join(dir,'unregistered-personal.jpg'),'utf8'),marker);
 });
 await t.test('an operator-selected private test image is bound to the manifest and is the only copied file',()=>{
  intake({root,id,file:path.join(repo,'assets/photos/coat.jpg'),write:true,now:activeAt});const result=build();assert.equal(result.status,0,result.stdout+result.stderr);
  assert.deepEqual(fs.readdirSync(path.dirname(dest)),[id+'.jpg']);assert.deepEqual(fs.readFileSync(dest),fs.readFileSync(path.join(repo,'assets/photos/coat.jpg')));
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist/assets/product-images.json'))),entry=manifest.products.find(p=>p.id===id);assert.equal(entry.delivery,'local-copy');assert.equal(entry.sha256,sha(fs.readFileSync(dest)));assert.equal(fs.existsSync(path.join(root,'dist/scripts/cache-product-image.cjs')),false);
 });
 await t.test('expiration ships factual recommendations without stale photos or CDN permissions',t=>{
  const expiry=manifest.authorization.validUntil;
  const originalFacts=fs.readFileSync(factsPath),originalManifest=fs.readFileSync(manifestPath);
  t.after(()=>{
   fs.writeFileSync(factsPath,originalFacts);
   fs.writeFileSync(manifestPath,originalManifest);
   const result=build();assert.equal(result.status,0,result.stdout+result.stderr);
  });
  assert.match(fs.readFileSync(path.join(root,'dist/_headers'),'utf8'),/https:\/\/image\.msscdn\.net/);
  const freshFacts=structuredClone(facts);
  freshFacts.observedAt=expiry;freshFacts.products[0].checkedAt=expiry;
  fs.writeFileSync(factsPath,JSON.stringify(freshFacts));
  const result=build(expiry);assert.equal(result.status,0,result.stdout+result.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'dist/assets/observed-products.json'))),freshFacts);
  const outputManifest=path.join(root,'dist/assets/product-images.json');
  const sanitized=fs.readFileSync(outputManifest);
  const empty=JSON.parse(sanitized);
  assert.deepEqual(empty,{version:1,authorization:null,products:[]});
  const runtime=require('../assets/product-images.js');
  assert.deepEqual(runtime.validateManifest(empty,freshFacts,{now:expiry}),[]);
  assert.equal(runtime.fittingProduct(empty,freshFacts,id,{now:expiry}),null);
  assert.equal(fs.existsSync(path.join(root,'dist/assets/catalog-images')),false);
 assert.equal(fs.readFileSync(path.join(root,'dist/_headers'),'utf8'),fs.readFileSync(path.join(root,'_headers'),'utf8').replace(/\r\n/g,'\n'));
  assert.deepEqual(fs.readFileSync(manifestPath),originalManifest);
  const malformed=JSON.parse(originalManifest);
  malformed.products.find(image=>image.id===id).sha256='0'.repeat(64);
  fs.writeFileSync(manifestPath,JSON.stringify(malformed));
  assert.notEqual(build(expiry).status,0,'expiry still rejects a corrupted approval record');
  assert.deepEqual(fs.readFileSync(outputManifest),sanitized,'the previous published build is preserved');
 });
 await t.test('wrong dimensions, hash-consistent non-images and symlink substitutions preserve the previous valid build',async t=>{
  const before=fs.readFileSync(dest),manifestBytes=fs.readFileSync(manifestPath),source=path.join(dir,id+'.jpg');
  let changed=JSON.parse(manifestBytes);changed.products.find(p=>p.id===id).width++;fs.writeFileSync(manifestPath,JSON.stringify(changed));assert.notEqual(build().status,0);assert.deepEqual(fs.readFileSync(dest),before);
  const invalid=Buffer.from('<html>PRIVATE CONTENT THAT IS NOT A PRODUCT IMAGE</html>');fs.writeFileSync(source,invalid);changed=JSON.parse(manifestBytes);Object.assign(changed.products.find(p=>p.id===id),{sha256:sha(invalid),bytes:invalid.length,width:1,height:1});fs.writeFileSync(manifestPath,JSON.stringify(changed));assert.notEqual(build().status,0);assert.deepEqual(fs.readFileSync(dest),before);
  assert.equal(fs.readFileSync(path.join(dir,'unregistered-personal.jpg'),'utf8'),marker);
  await t.test('file symlink substitution is rejected',t=>{
   fs.writeFileSync(manifestPath,manifestBytes);fs.unlinkSync(source);
   try{fs.symlinkSync(path.join(repo,'assets/photos/coat.jpg'),source);}catch(error){if(process.platform!=='win32'||error.code!=='EPERM')throw error;t.skip('Windows account lacks file symlink permission');return;}
   assert.notEqual(build().status,0);assert.deepEqual(fs.readFileSync(dest),before);
  });
 });
 await t.test('current CLI and build keep standing operator consent, supplier permission, listing freshness and cache lifetime independent',()=>{
  const now=Date.now(),day=86400000,iso=timestamp=>new Date(timestamp).toISOString();
  const input=path.join(repo,'assets/photos/coat.jpg'),inputBytes=fs.readFileSync(input);
  const observed=structuredClone(facts);
  const first=manifest.products.find(entry=>entry.id===id);
  const sibling=manifest.products.find(entry=>entry.id.startsWith('29cm-'));
  assert.ok(first&&sibling);
  observed.observedAt=now;
  for(const row of observed.products)if([first.id,sibling.id].includes(row.id))row.checkedAt=now-1000;
  fs.writeFileSync(factsPath,JSON.stringify(observed));
  const reviewed=(entry,revokedAt)=>({...entry,imageUrl:entry.sourceImageUrl,delivery:'remote-reference',sha256:null,bytes:null,width:null,height:null,
   checkedAt:now-1000,productCheckedAt:now-1000,productValidUntil:now+3*day,cacheValidUntil:null,
   supplierGrant:{basis:'supplier-reviewed',sourceId:entry.id.startsWith('29cm-')?'29cm':'musinsa',reference:'private-packaging-fixture',recordedAt:now-14*day,validUntil:null,revokedAt,display:true,local2DFitting:true,storage:true,externalProcessing:false,productUrl:entry.productUrl,sourceImageUrl:entry.sourceImageUrl,sourceImageSha256:sha(inputBytes)}});
  const privateManifest={version:2,products:[reviewed(first,null),reviewed(sibling,now-1)]};
  fs.writeFileSync(manifestPath,JSON.stringify(privateManifest));
  fs.rmSync(path.join(dir,id+'.jpg'),{force:true});
  const policyPath=path.join(root,'catalog/operator-collection-policy.json');
  const policy=JSON.parse(fs.readFileSync(policyPath));
  policy.recordedAt=iso(now-14*day);
  fs.writeFileSync(policyPath,JSON.stringify(policy));
  const cli=(file,cacheDeadline=now+day)=>spawnSync(process.execPath,[path.join(root,'scripts/cache-product-image.cjs'),'--id',id,'--file',file,'--cache-valid-until',iso(cacheDeadline),'--write'],{cwd:root,encoding:'utf8',timeout:10000});
  const privateBefore=fs.readFileSync(manifestPath);
  const wrongMedia=cli(path.join(repo,'assets/photos/man.jpg'));
  assert.equal(wrongMedia.status,1);
  assert.equal(JSON.parse(wrongMedia.stdout).error,'product_image_source_hash_mismatch');
  assert.deepEqual(fs.readFileSync(manifestPath),privateBefore);
  const tooLong=cli(input,now+4*day);
  assert.equal(tooLong.status,1);
  assert.deepEqual(fs.readFileSync(manifestPath),privateBefore);
  const cached=cli(input);
  assert.equal(cached.status,0,cached.stdout+cached.stderr);
  const receipt=JSON.parse(cached.stdout);
  assert.equal(receipt.authorizationBasis,'supplier-reviewed');
  assert.equal(receipt.cacheValidUntil,now+day);
  assert.equal(receipt.networkRequests,0);
  const result=spawnSync(process.execPath,[path.join(root,'scripts/build-site.cjs')],{cwd:root,encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.stdout+result.stderr);
  const shipped=JSON.parse(fs.readFileSync(path.join(root,'dist/assets/product-images.json')));
  assert.deepEqual(shipped.products.map(entry=>entry.id),[id]);
  assert.deepEqual(fs.readFileSync(dest),inputBytes);
  assert.equal(fs.existsSync(path.join(root,'dist/catalog/operator-collection-policy.json')),false);
  assert.equal(require('../assets/product-images.js').fittingProduct(shipped,observed,id).expiresAt,now+day);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'dist/_headers'),'utf8'),/https:\/\/img\.29cm\.co\.kr/);
  const stored=fs.readFileSync(manifestPath);
  fs.writeFileSync(policyPath,JSON.stringify({...policy,revokedAt:iso(now-1)}));
  const revokedOperator=cli(input,now+2*day);
  assert.equal(revokedOperator.status,1);
  assert.equal(JSON.parse(revokedOperator.stdout).error,'operator_collection_not_allowed');
  assert.deepEqual(fs.readFileSync(manifestPath),stored);
  fs.unlinkSync(path.join(dir,id+'.jpg'));
  const expiredCache=build(now+day);
  assert.equal(expiredCache.status,0,expiredCache.stdout+expiredCache.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'dist/assets/product-images.json'))),{version:2,products:[]});
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'dist/assets/observed-products.json'))),observed);
  assert.equal(fs.existsSync(dest),false);
  assert.deepEqual(fs.readFileSync(manifestPath),stored);
 });
});
