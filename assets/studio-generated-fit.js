/* The four front views were generated offline using only the public studio
   portraits and the reviewed merchandise. At runtime, reuse the exact active
   portrait projection and the actual verified product print on this device.
   This module accepts no visitor photos or arbitrary image URLs. */
import {studioMappingFor} from './studio-personal-model.js';

const panels = {
  male: {
    center:172, chestY:150,
    // Map the original 341 x 512 studio frame to the generated front view.
    rows:[[0,0],[20,28],[94,170],[116,214],[150,282],[193,366],[245,475],[260,500],[462,916],[490,966],[512,1023]],
    print:[232,282,60]
  },
  female: {
    center:184, chestY:149,
    rows:[[0,0],[18,34],[94,182],[111,215],[149,291],[192,367],[239,474],[260,501],[465,942],[492,991],[512,1023]],
    print:[240,291,51]
  }
};
const originals = {
  black:{width:402,height:388,x:202,y:123,r:43},
  royal:{width:366,height:402,x:178,y:143.5,r:46}
};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const mix=(a,b,t)=>a+(b-a)*t;
function fade(t){
  t=clamp(t,0,1);
  return t*t*(3-2*t);
}
function imageY(rows,y) {
  let i=1;
  while(i<rows.length-1&&y>rows[i][0])i++;
  const [lo,a]=rows[i-1], [hi,b]=rows[i];
  return mix(a,b,(y-lo)/(hi-lo));
}

// AI can change the small letters of the globe. Replace that part of the
// generated image with cloth interpolated from the design boundary, then restore
// the print from the approved photograph AFTER warping the fabric.
function clothPixels(image,panel) {
  const buffer=document.createElement('canvas');
  buffer.width=image.naturalWidth;
  buffer.height=image.naturalHeight;
  try{
    const ctx=buffer.getContext('2d');
    ctx.drawImage(image,0,0);
    const {data}=ctx.getImageData(0,0,buffer.width,buffer.height);
    const [cx,cy,r]=panel.print, stride=buffer.width*4;
    // Circular boundary interpolation avoids carrying the horizontal and
    // vertical edges of a rectangular patch across the photographed folds.
    const ring=Array.from({length:64},(_,i)=>{
      const a=i*Math.PI/32, x=Math.round((r+1)*Math.cos(a)),y=Math.round((r+1)*Math.sin(a));
      return {x,y,index:(cy+y)*stride+4*(cx+x)};
    });
    for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
      if(x*x+y*y>=r*r)continue;
      let red=0,green=0,blue=0,sum=0;
      for(const s of ring){
        const w=1/((x-s.x)**2+(y-s.y)**2);
        red+=data[s.index]*w;green+=data[s.index+1]*w;blue+=data[s.index+2]*w;sum+=w;
      }
      const index=(cy+y)*stride+4*(cx+x);
      data[index]=red/sum;data[index+1]=green/sum;data[index+2]=blue/sum;
    }
    return data;
  }finally{
    buffer.width=buffer.height=1;
  }
}

function restorePrint(ctx,garment,original,center,radius) {
  const patch=document.createElement('canvas'), size=Math.ceil(radius*2.7);
  patch.width=patch.height=size;
  try{
    const p=patch.getContext('2d'), m=size/2;
    const span=m*original.r/radius;
    p.imageSmoothingQuality='high';
    p.drawImage(garment,original.x-span,original.y-span,span*2,span*2,0,0,size,size);
    // Keep the light ink and the dark letterforms inside it. Fade just the
    // surrounding unprinted cloth into the new lighting at the outer edge.
    const crop=p.getImageData(0,0,size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4, d=Math.hypot(x+.5-m,y+.5-m)/radius;
      const ink=fade((crop.data[i]-38)/82);
      crop.data[i+3]*=Math.max(ink,1-fade((d-.59)/.31))*(1-fade((d-1)/.10));
    }
    p.putImageData(crop,0,0);
    ctx.drawImage(patch,Math.round(center.x-m),Math.round(center.y-m));
  }finally{
    patch.width=patch.height=1;
  }
}

export function renderGeneratedFit(canvas,portrait,garment,product,image,model,cropTop,createFabric=null) {
  const active=studioMappingFor(portrait);
  const example=globalThis.A1ProductImages.studioExample(product,model);
  const panel=panels[model], original=originals[example?.pattern];
  if(!active||active.model!==model||!panel||!original||portrait.width!==341||portrait.height!==512||
     ![0,Math.ceil(portrait.height*.19)].includes(cropTop)||
     image.naturalWidth!==example.width||image.naturalHeight!==example.height||
     garment.width!==original.width||garment.height!==original.height)throw Error('studio_frame_mismatch');
  const {mapping}=active;
  const pixels=clothPixels(image,panel);
  const {width,height}=example;
  const generate=createFabric&&active.personalized&&cropTop===0
    ?createFabric({pixels,garment,model,pattern:example.pattern,contour:portrait.fittingContour,print:panel.print}):null;
  const source=generate?generate():pixels;
  // Save only the lookup for pixels of cloth that can change. This lets
  // another sample reuse the projection without a download or a full render.
  const changed=generate?new Float32Array(4*portrait.width*portrait.height):null;
  let used=0;
  canvas.width=portrait.width*2;
  canvas.height=(portrait.height-cropTop)*2;
  const ctx=canvas.getContext('2d');
  const frame=ctx.createImageData(canvas.width,canvas.height);
  const result=frame.data, point=[0,0];
  // Preserve the front frame's recorded scale at the torso, extending only
  // the empty studio backdrop at either side to fill the wider canvas.
  let offset=0;
  for(let y=0;y<canvas.height;y++){
    const py=cropTop+y/2, row=Math.floor(py);
    const sourceY=mix(mapping.sourceRow(row),mapping.sourceRow(Math.min(row+1,511)),py-row);
    for(let x=0;x<canvas.width;x++){
      mapping.inverse(x/2,py,sourceY,point);
      const dx=point[0]-panel.center, d=Math.abs(dx);
      const span=dx<0?panel.center:portrait.width-panel.center;
      const scale=d<=90?2*d:mix(180,width/2-1,(d-90)/(span-90));
      const u=clamp(width/2+Math.sign(dx)*scale,0,width-1.001);
      const v=clamp(imageY(panel.rows,point[1]),0,height-1.001);
      const l=Math.floor(u),t=Math.floor(v);
      const a=(width*t+l)*4,b=a+width*4;
      const tx=Math.fround(u-l),ty=Math.fround(v-t);
      if(changed&&v>=196&&v<=493&&u>=80&&u<=382){
        if(used+4>changed.length)throw Error('studio_projection_bounds');
        changed[used++]=offset; changed[used++]=a;
        changed[used++]=tx; changed[used++]=ty;
      }
      for(let c=0;c<3;c++){
        result[offset++]=mix(mix(source[a+c],source[a+c+4],tx),mix(source[b+c],source[b+c+4],tx),ty);
      }
      result[offset++]=255;
    }
  }
  ctx.putImageData(frame,0,0);
  const chest=mapping.project([panel.center,panel.chestY]);
  const [left,right]=portrait.fittingContour.chest;
  const radius=clamp((right.x-left.x)*.39,26,45);
  const printCenter={x:2*chest.x,y:2*(chest.y-cropTop)};
  restorePrint(ctx,garment,original,printCenter,radius);
  if(!generate)return active.personalized;
  function redraw(sample,strength){
    if(studioMappingFor(portrait)!==active||canvas.width!==frame.width||canvas.height!==frame.height||
       globalThis.A1ProductImages.studioExample(product,model)?.sha256!==example.sha256)throw Error('expired_studio_frame');
    const next=sample(strength);
    for(let i=0;i<used;i+=4){
      const pos=changed[i],a=changed[i+1],b=a+width*4,tx=changed[i+2],ty=changed[i+3];
      for(let c=0;c<3;c++)result[pos+c]=mix(mix(next[a+c],next[a+c+4],tx),mix(next[b+c],next[b+c+4],tx),ty);
    }
    ctx.putImageData(frame,0,0);
    restorePrint(ctx,garment,original,printCenter,radius);
  }
  const regenerate=(strength=1)=>redraw(generate,strength);
  if(generate.shade)regenerate.shade=strength=>redraw(generate.shade,strength);
  return regenerate;
}
