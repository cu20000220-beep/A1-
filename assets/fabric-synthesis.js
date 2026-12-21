// Conditional variational autoencoder for *cloth shading*, not face, print,
// garment ID or physical size. No browser persistence or network access.
// The offline encoder and training procedure are in scripts/cloth/.
import weights from './fabric-decoder.js';

function unpack([scale, encoded], size) {
  const bytes=atob(encoded);
  if(bytes.length!==size || !Number.isFinite(scale) || scale<=0) throw Error('fabric_decoder_invalid');
  return Float32Array.from(bytes, b => ((b.charCodeAt(0)<<24)>>24)*scale);
}
const input=unpack(weights[0],14*64), bias=unpack(weights[1],64);
const output=unpack(weights[2],64*256), base=unpack(weights[3],256);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const mix=(a,b,t)=>a+(b-a)*t;
const window1d=Float32Array.from({length:16},(_,i)=>Math.sin((i+.5)*Math.PI/16)**2);

function decode(tile,z,h,angle,random) {
  // Twelve independent Gaussian latent coordinates plus the two components
  // of the local structure tensor. No random value depends on user identity.
  for(let j=0;j<12;j+=2){
    const radius=Math.sqrt(-2*Math.log(Math.max(1e-8,random()))), phase=2*Math.PI*random();
    z[j]=radius*Math.cos(phase); z[j+1]=radius*Math.sin(phase);
  }
  z[12]=.82*Math.cos(2*angle);
  z[13]=.82*Math.sin(2*angle);
  h.set(bias);
  for(let i=0;i<14;i++)for(let j=0;j<64;j++) h[j]+=z[i]*input[i*64+j];
  tile.set(base);
  for(let i=0;i<64;i++){
    const a=Math.tanh(h[i]);
    for(let j=0;j<256;j++)tile[j]+=a*output[i*256+j];
  }
}

// Overlap-add with a separable Hann window. Decode in pattern space so
// both scales deform with the selected avatar rather than the screen.
function field(step,shape,random){
  const width=Math.ceil(320/step)+2, height=Math.ceil(336/step)+2;
  const data=new Float32Array(width*height),tile=new Float32Array(256);
  const z=new Float32Array(14),h=new Float32Array(64);
  for(let y=-8;y<height;y+=8)for(let x=-8;x<width;x+=8){
    const lateral=clamp(((x+8)*step-160)/88,-1,1);
    const depth=clamp(((y+8)*step-78)/190,0,1);
    const angle=lateral*(.28+depth*(.86+.48*shape.taper))+.22*shape.length;
    decode(tile,z,h,angle,random);
    for(let j=Math.max(-y,0);j<16&&j+y<height;j++){
      for(let i=Math.max(-x,0);i<16&&i+x<width;i++)
        data[(j+y)*width+i+x]+=tile[j*16+i]*window1d[i]*window1d[j];
    }
  }
  return (x,y)=>{
    const u=(x-72)/step, v=(y-174)/step, ix=Math.floor(u),iy=Math.floor(v), k=iy*width+ix;
    return mix(mix(data[k],data[k+1],u-ix),mix(data[k+width],data[k+width+1],u-ix),v-iy);
  };
}

// Conservative interior spans, measured on the 464 x 1024 studio frames.
// The interpolation fades to zero before collars, hands, hair and hems.
const spans={
  male:[[198,146,316],[214,125,337],[242,115,346],[303,95,368],[310,126,341],
        [318,149,314],[364,152,311],[417,148,315],[485,138,325],[491,141,323]],
  female:[[205,213,316],[218,212,330],[250,205,336],[278,188,343],[302,189,341],
          [315,187,303],[330,162,300],[378,164,302],[428,152,311],[464,148,318],[473,153,312]]
};
function segment(rows,y){
  let i=1;
  while(i<rows.length-1&&y>rows[i][0])i++;
  const [a,l,r]=rows[i-1], [b,ll,rr]=rows[i], t=(y-a)/(b-a);
  return [mix(l,ll,t),mix(r,rr,t)];
}
function shapeFrom(contour) {
  const width=name=>contour[name][1].x-contour[name][0].x;
  const torso=contour.hem[0].y-contour.shoulders[0].y;
  const chest=width('chest'),waist=width('waist');
  if(![torso,chest,waist].every(n=>Number.isFinite(n)&&n>0))throw Error('fabric_contour_invalid');
  return {taper:clamp((1-waist/chest)*3,-1,1),length:clamp((torso/chest-1.2)*2,-1,1)};
}

function readCloth(garment,blue){
  // An unprinted swatch from the approved original, inside the reviewed cut.
  const {data}=garment.getContext('2d').getImageData(blue?94:131,202,48,56);
  const mean=[0,0,0];
  for(let i=0;i<data.length;i+=4)for(let c=0;c<3;c++) mean[c]+=data[i+c]/(48*56);
  if(mean[2]<8||mean[2]>224||blue!==(mean[2]>mean[0]+55))throw Error('fabric_swatch_invalid');
  return {mean,data};
}

export function createFabric({pixels,garment,model,pattern,contour,print},random=Math.random) {
  const blue=pattern==='royal', rows=spans[model], shape=shapeFrom(contour);
  const {mean,data}=readCloth(garment,blue);
  const [cx,cy,rad]=print, low=rows[0][0], high=rows.at(-1)[0];
  const mask=new Float32Array(464*1024);
  for(let y=low;y<=high;y++){
    const [left,right]=segment(rows,y);
    for(let x=Math.ceil(left);x<=right;x++){
      const p=464*y+x, i=p*4;
      const edge=Math.min(x-left,right-x,y-low,high-y);
      const neck=Math.hypot(x-232,(y-(model==='female'?180:174))*1.5)-66;
      const logo=Math.hypot(x-cx,y-cy)-rad*.68;
      const chroma=blue?pixels[i+2]-pixels[i]-36:64-Math.max(pixels[i],pixels[i+1],pixels[i+2]);
      mask[p]=clamp(Math.min(edge,neck,logo,chroma)/13,0,1);
    }
  }
  const result=pixels.slice();
  // Cache only the active fabric pixels. Adjusting the strength reuses the
  // selected wrinkle field and the same swatch without sampling new noise.
  const active=[];
  for(let y=low;y<=high;y++)for(let x=82;x<=380;x++){
    const p=y*464+x;
    if(mask[p])active.push(p);
  }
  const baseRGB=new Float32Array(active.length*3),deltaRGB=new Float32Array(active.length*3);
  function shade(strength){
    if(!Number.isFinite(strength))throw Error('fabric_strength_invalid');
    strength=clamp(strength,.25,1.5);
    for(let j=0;j<active.length;j++){
      const i=active[j]*4,k=j*3;
      for(let c=0;c<3;c++)result[i+c]=baseRGB[k+c]+strength*deltaRGB[k+c];
    }
    return result;
  }
  function sample(strength=1){
    const broad=field(3,shape,random), fine=field(2,shape,random);
    for(let j=0;j<active.length;j++){
      const p=active[j], w=mask[p], x=p%464, y=Math.floor(p/464);
      const i=p*4;
      const side=Math.min(1,Math.abs(x-232)/92), waist=clamp((y-310)/109,0,1);
      // Coarse shading from the reviewed studio image anchors neckline and
      // seam lighting. The decoder samples new wrinkle fields at two scales.
      // Bias the low-frequency field along the hanging grain. At the waist,
      // shorter cross-grain ripples converge towards the side seams.
      const dx=x-232, sign=Math.sign(dx);
      const warpX=clamp(x+sign*(9+4*shape.taper)*Math.sin((y-321)/55)*side,74,389);
      const warpY=320+(y-320)*(.30+.10*shape.length);
      const crossY=clamp(y+Math.abs(dx)*(.32+.24*shape.taper)+shape.length*6,176,506);
      const vertical=broad(warpX,warpY);
      const cross=fine(232+dx*.34,crossY);
      const amplitude=(.022+.058*side+.036*waist)*(1+.22*shape.taper-.14*shape.length);
      const folds=clamp((vertical+(.1+.89*waist)*cross)*amplitude,-.26,.23);
      const weave=((y%56)*48+(x%48))*4;
      const light=(pixels[i+2]+5)/(mean[2]+5);
      for(let c=0;c<3;c++){
        const albedo=.91*mean[c]+.09*data[weave+c];
        const dyed=mix(pixels[i+c],albedo*light,.48);
        baseRGB[3*j+c]=mix(pixels[i+c],dyed,w);
        deltaRGB[3*j+c]=w*dyed*folds;
      }
    }
    return shade(strength);
  }
  sample.shade=shade;
  return sample;
}
