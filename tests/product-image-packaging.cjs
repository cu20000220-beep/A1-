'use strict';
// All writes/builds are in a disposable worktree. No test image is registered
// or published in the actual application's product catalog.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {intake}=require('../scripts/cache-product-image.cjs'),repo=path.resolve(__dirname,'..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),id='musinsa-1168906';
test('public packaging includes only verified local product copies and fails closed on substitutions',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'a1-PRIVATE-packaging-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 for(const name of ['assets','templates','catalog','scripts'])fs.cpSync(path.join(repo,name),path.join(root,name),{recursive:true});
 const evidenceFiles=new Set(require('../catalog/source-review.json').sources.flatMap(source=>source.evidence));
 for(const file of evidenceFiles){
  fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});
  fs.copyFileSync(path.join(repo,file),path.join(root,file));
 }
 for(const name of fs.readdirSync(repo).filter(name=>name.endsWith('.html')||name==='_headers'))fs.copyFileSync(path.join(repo,name),path.join(root,name));
 const dir=path.join(root,'assets/catalog-images');fs.mkdirSync(dir,{recursive:true});const marker='PRIVATE-UNREGISTERED-PERSONAL-FILE-DO-NOT-PUBLISH';fs.writeFileSync(path.join(dir,'unregistered-personal.jpg'),marker);
 const dest=path.join(root,'dist/assets/catalog-images',id+'.jpg'),manifestPath=path.join(root,'assets/product-images.json');
 const factsPath=path.join(root,'assets/observed-products.json'),clockPath=path.join(root,'packaging-test-clock.cjs');
 const manifest=structuredClone(require('./fixtures/legacy-product-images.json'));
 fs.writeFileSync(manifestPath,JSON.stringify(manifest));
 const facts=require('./helpers/observations-at.cjs')(JSON.parse(fs.readFileSync(factsPath)),manifest.authorization.validUntil-1);
 fs.writeFileSync(factsPath,JSON.stringify(facts));
 const activeAt=Math.max(facts.observedAt,manifest.authorization.recordedAt,...manifest.products.map(image=>image.checkedAt));
 assert.ok(activeAt<manifest.authorization.validUntil,'the fixture has a historical authorized build instant');
 fs.writeFileSync(clockPath,'Date.now = () => Number(process.env.A1_PACKAGING_TEST_NOW);\n');
 const build=(now=activeAt)=>spawnSync(process.execPath,['--require',clockPath,path.join(root,'scripts/build-site.cjs')],{
  cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,A1_PACKAGING_TEST_NOW:String(now)}
 });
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
