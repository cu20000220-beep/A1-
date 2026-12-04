'use strict';

// OFFLINE PROOF ONLY. Do not import this from a Pages route or hand it an
// external provider. The published stylist and its live server contract are
// unchanged. Only a validate-then-search boundary is exercised here.
const Q=require('../../assets/shopping-query.js');
const C=require('../../assets/shopping-conversation.js');
const D=require('../../assets/product-discovery.js');

const colors=['black','white','navy','blue','beige','grey'];
const sizePattern=/^(?:XXXS|XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL|FREE|[0-9]{1,3})$/;
const planFields=['action','color','size'];
const it=(state,conditions,products=[])=>({state,conditions,products,searchLinks:[]});

function rank(snapshot,conditions,now){
  const {candidates}=D.search(snapshot,conditions,{now});
  // Size-unknown listings must not be presented as an exact requested option.
  const products=candidates.filter(row=>!conditions.size||row.reasons.includes('size_matches'))
    .slice(0,3).map(({product,reasons})=>({
      id:product.id,name:product.name,color:product.color,offerSize:product.offerSize??null,
      retailerName:product.retailerName,productUrl:product.productUrl,reasons
    }));
  return it(products.length?'matches':'no_matches',conditions,products);
}

function begin(snapshot,text,now){
  const conditions=Q.parse(text);
  if(conditions.type==='clothing')return it('clarify',null);
  return rank(snapshot,conditions,now);
}

function parseFixturePlan(raw){
  if(typeof raw!=='string'||raw.length>200)return null;
  let p;try{p=JSON.parse(raw);}catch{return null;}
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==planFields.length||
     !planFields.every(key=>Object.hasOwn(p,key)))return null;
  if(p.action==='clarify'&&p.color===null&&p.size===null)return p;
  if(p.action!=='refine'||p.color===null&&p.size===null)return null;
  if(p.color!==null&&!colors.includes(p.color))return null;
  if(p.size!==null&&(typeof p.size!=='string'||!sizePattern.test(p.size)))return null;
  return p;
}

async function followUp(snapshot,previous,text,now,fixturePlanner){
  if(!previous||previous.type==='clothing')return it('clarify',null);
  // The current validated chat grammar remains authoritative. In the proof a
  // fixture may confirm only a supported, explicit change, not invent one.
  let parsed;try{
    if(C.requestIntent(text)!=='search')return it('clarify',previous);
    parsed=C.refine(text,previous);
  }catch{return it('clarify',previous);}
  const changed=Object.keys(parsed).filter(key=>parsed[key]!==previous[key]);
  if(!changed.length||changed.some(key=>!['color','size'].includes(key)))return it('clarify',previous);
  const allowed=Object.freeze({color:changed.includes('color')?parsed.color:null,size:changed.includes('size')?parsed.size:null});
  // The fixture sees only bounded clothing choices. Not even the test raw
  // utterance, product data, variants, photos, history or ratios cross this boundary.
  let raw;
  try{raw=await fixturePlanner(Object.freeze({allowed}));}
  catch{return it('clarify',previous);}
  const p=parseFixturePlan(raw);
  if(!p||p.action!=='refine'||p.color!==allowed.color||p.size!==allowed.size)return it('clarify',previous);
  return rank(snapshot,{...previous,...(p.color!==null?{color:p.color}:{}),...(p.size!==null?{size:p.size}:{})},now);
}

module.exports=Object.freeze({begin,followUp});
