'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const proof=require('../scripts/lib/stylist-intent-proof.cjs');
const catalog=require('../assets/observed-products.json');
const now=catalog.observedAt+1000;
const start=()=>proof.begin(catalog,'검정 티셔츠 XL',now);
const fixture=expected=>async input=>{
  assert.deepEqual(input,{allowed:expected});
  return JSON.stringify({action:'refine',...expected});
};

test('offline text refinement selects exact reviewed XL and M retail options without generated product data',async()=>{
  const first=start();
  assert.equal(first.state,'matches');
  assert.equal(first.products[0].id,'wikimedia-144573623-330289201');
  assert.equal(new URL(first.products[0].productUrl).searchParams.get('variant'),'330289201');
  const next=await proof.followUp(catalog,first.conditions,'사이즈 M으로 바꿔줘',now,fixture({color:null,size:'M'}));
  assert.equal(next.state,'matches');
  assert.equal(next.conditions.type,'tshirt');assert.equal(next.conditions.color,'black');assert.equal(next.conditions.size,'M');
  assert.equal(next.products[0].id,'wikimedia-144573623-330289195');
  assert.equal(new URL(next.products[0].productUrl).searchParams.get('variant'),'330289195');
  assert.equal(first.conditions.size,'XL','the previous exact selection is untouched');
  assert.deepEqual(next.searchLinks,[]);
});

test('a verified no-match stays in A1 with the explicit color and size',async()=>{
  const first=start();
  const next=await proof.followUp(catalog,first.conditions,'검정 말고 네이비',now,fixture({color:'navy',size:null}));
  assert.equal(next.state,'no_matches');assert.equal(next.conditions.color,'navy');assert.equal(next.conditions.size,'XL');
  assert.deepEqual(next.products,[]);assert.deepEqual(next.searchLinks,[]);
});

test('invalid fixture replies, unexpected fields, guessed choices and errors cannot change conditions or supply cards',async()=>{
  const state=start().conditions;
  for(const fixtureReply of [
    ()=>'not JSON',
    ()=>JSON.stringify({action:'refine',color:null,size:'M',products:[{productUrl:'https://example.test/'}]}),
    ()=>JSON.stringify({action:'refine',color:'blue',size:'M'}),
    ()=>JSON.stringify({action:'refine',color:null,size:'L'}),
    ()=>JSON.stringify({action:'clarify',color:null,size:null}),
    ()=>{throw Error('disabled');}
  ]){
    const result=await proof.followUp(catalog,state,'사이즈 M으로',now,fixtureReply);
    assert.deepEqual(result,{state:'clarify',conditions:state,products:[],searchLinks:[]});
  }
});

test('a missing garment and unsupported or private input are not submitted to any fixture planner',async()=>{
  assert.equal(proof.begin(catalog,'옷 추천',now).state,'clarify');
  let calls=0;const planner=()=>{calls++;};
  const state=start().conditions;
  for(const text of ['다른 거','빨간색으로','검정 대신 파란 재킷','사이즈 M https://example.test/', '사이즈 M jane@example.test']){
    const result=await proof.followUp(catalog,state,text,now,planner);
    assert.equal(result.state,'clarify',text);
  }
  assert.equal(calls,0);
});
