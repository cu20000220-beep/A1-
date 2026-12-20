'use strict';
(function (root) {
  const midpoint = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
  const difference = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const length = v => Math.hypot(v.x, v.y);
  const normal = v => ({x: -v.y, y: v.x});
  const unit = (v, size) => ({x: v.x / size, y: v.y / size});
  const mix = (a, b, amount) => ({x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount});
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  function smoothstep(low, high, value) {
    const t = clamp((value - low) / (high - low), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function visible(point) {
    return point?.visibility >= .55 && Number.isFinite(point.x) && Number.isFinite(point.y);
  }

  function frame(points) {
    if (![11, 12, 13, 14, 15, 16, 23, 24].every(id => visible(points?.[id]))) return null;
    const left = points[11].x < points[12].x ? 11 : 12;
    const right = left === 11 ? 12 : 11;
    const shoulder = midpoint(points[left], points[right]), hip = midpoint(points[23], points[24]);
    const across = difference(points[right], points[left]), width = length(across);
    if (width < 12) return null;
    const acrossUnit = unit(across, width), downUnit = normal(acrossUnit);
    const spine = difference(hip, shoulder), height = dot(spine, downUnit);
    const hipWidth = Math.abs(dot(difference(points[23], points[24]), acrossUnit));
    if (acrossUnit.x < .72 || height < width * .55 || height > width * 3 || hipWidth < width * .25) return null;
    const arms = [left, right].map(id => {
      const start = points[id], joint = points[id + 2], end = points[id + 4];
      const upper = difference(joint, start), lower = difference(end, joint);
      const upperLength = length(upper), lowerLength = length(lower);
      return {start, joint, end, upper: unit(upper, upperLength), lower: unit(lower, lowerLength), upperLength, lowerLength};
    });
    if (arms.some(a => [a.upperLength, a.lowerLength].some(n => n < width * .14 || n > width * 1.4))) return null;
    return {shoulder, acrossUnit, downUnit, spine, width, height, hipWidth, arms};
  }

  function makeMesh(width, height, source, target) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 12 || height < 12) return null;
    const original = frame(source), pose = frame(target);
    if (!original || !pose) return null;
    const bodyScale = pose.width / original.width;
    const verticalScale = pose.height / original.height / bodyScale;
    if (verticalScale < .52 || verticalScale > 1.85) return null;
    // The interpolation at each elbow assumes the garment photo is in a
    // relatively neutral pose. Strong bends in the source are ambiguous.
    if (original.arms.some((arm, i) => dot(arm.upper, arm.lower) < .65 ||
      [pose.arms[i].upperLength / arm.upperLength, pose.arms[i].lowerLength / arm.lowerLength]
        .some(ratio => ratio / bodyScale < .32 || ratio / bodyScale > 2.1))) return null;

    const columns = 24, rows = 24, vertices = [];
    const originalHip = original.hipWidth / original.width, targetHip = pose.hipWidth / pose.width;
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const point = {x: column * width / columns, y: row * height / rows};
        const fromShoulder = difference(point, original.shoulder);
        const alongBody = dot(fromShoulder, original.downUnit) / original.height;
        const acrossBody = dot({
          x: fromShoulder.x - alongBody * original.spine.x,
          y: fromShoulder.y - alongBody * original.spine.y
        }, original.acrossUnit) / original.width;
        const taper = 1 + (clamp(targetHip / originalHip, .75, 1.3) - 1) * smoothstep(.12, 1, alongBody);
        const lateral = acrossBody * pose.width * taper;
        const torso = {
          x: pose.shoulder.x + alongBody * pose.spine.x + lateral * pose.acrossUnit.x,
          y: pose.shoulder.y + alongBody * pose.spine.y + lateral * pose.acrossUnit.y
        };
        const side = acrossBody < 0 ? 0 : 1, direction = side === 0 ? -1 : 1;
        const arm = original.arms[side], bent = pose.arms[side];
        const upper = mapSegment(point, arm.start, arm.upper, arm.upperLength, bent.start, bent.upper, bent.upperLength, bodyScale);
        const lower = mapSegment(point, arm.joint, arm.lower, arm.lowerLength, bent.joint, bent.lower, bent.lowerLength, bodyScale);
        const elbowOffset = dot(difference(point, arm.joint), arm.upper) / arm.upperLength;
        const sleeve = mix(upper, lower, smoothstep(-.24, .22, elbowOffset));
        // Fade across the sleeve seam. Near the shoulder the fabric remains
        // attached to the torso, while the outer fabric follows the arm.
        const armSide = dot(difference(point, arm.start), original.acrossUnit) * direction / original.width;
        const seam = -.20 + .07 * smoothstep(.25, .95, alongBody);
        const sleeveWeight = smoothstep(seam, seam + .24, armSide) * smoothstep(-.19, .22, alongBody);
        vertices.push(mix(torso, sleeve, sleeveWeight));
      }
    }
    return {columns, rows, vertices};
  }

  function mapSegment(point, from, fromAxis, fromLength, to, toAxis, toLength, widthScale) {
    const offset = difference(point, from);
    const along = dot(offset, fromAxis) * toLength / fromLength;
    const across = dot(offset, normal(fromAxis)) * widthScale;
    return {x: to.x + along * toAxis.x - across * toAxis.y, y: to.y + along * toAxis.y + across * toAxis.x};
  }

  function paintMesh(ctx, garment, mesh, scale) {
    const {columns, rows, vertices} = mesh;
    const points = vertices.map(p => ({x: p.x * scale, y: p.y * scale}));
    const tileWidth = garment.width / columns, tileHeight = garment.height / rows;
    ctx.imageSmoothingQuality = 'high';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = row * (columns + 1) + column, x = tileWidth * column, y = tileHeight * row;
        const a = points[i], b = points[i + 1], c = points[i + columns + 1], d = points[i + columns + 2];
        paintTriangle(ctx, garment, [a, b, c], a, b, c, x, y, tileWidth, tileHeight);
        const virtualOrigin = {x: b.x + c.x - d.x, y: b.y + c.y - d.y};
        paintTriangle(ctx, garment, [b, d, c], virtualOrigin, b, c, x, y, tileWidth, tileHeight);
      }
    }
  }

  function paintTriangle(ctx, garment, points, a, b, c, x, y, width, height) {
    const across = unit(difference(b, a), width), down = unit(difference(c, a), height);
    if (across.x * down.y - across.y * down.x <= .025) return; // Folded cells are back-facing.
    const center = {x: (points[0].x + points[1].x + points[2].x) / 3, y: (points[0].y + points[1].y + points[2].y) / 3};
    ctx.save();
    ctx.beginPath();
    points.forEach((point, index) => {
      const outward = difference(point, center), radius = Math.max(1, length(outward));
      const px = point.x + .65 * outward.x / radius, py = point.y + .65 * outward.y / radius;
      if (index) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.closePath();
    ctx.clip();
    ctx.transform(across.x, across.y, down.x, down.y, a.x - across.x * x - down.x * y, a.y - across.y * x - down.y * y);
    const left = Math.max(0, x - 2), top = Math.max(0, y - 2);
    const sampleWidth = Math.min(garment.width - left, x + width + 2 - left);
    const sampleHeight = Math.min(garment.height - top, y + height + 2 - top);
    ctx.drawImage(garment, left, top, sampleWidth, sampleHeight, left, top, sampleWidth, sampleHeight);
    ctx.restore();
  }

  // Calibrated on the two reviewed, hash-checked flat lays in original pixel
  // coordinates. Follow the front neckline and front hem, not the back of
  // the neck opening or the fabric folded behind the bottom edge.
  const shirtPanels = {
    black: {
      collar: [[103,39],[124,29],[145,19],[152,34],[166,43],[191,47],[214,40],[229,28],[235,11],[262,20],[286,27]],
      logo: [202,124,46],
      sides: [[[94,95],[294,79]],[[83,150],[305,140]],[[104,242],[284,234]]],
      hem: [[121,372],[141,367],[156,363],[169,361],[181,357],[194,349],[208,343],[227,349],[244,354],[259,356],[271,358]],
      sleeves: [[[88,54],[64,79],[34,104],[11,122],[56,177]],[[306,43],[328,56],[361,75],[388,91],[354,154]]]
    },
    royal: {
      collar: [[101,25],[128,16],[157,10],[161,32],[174,49],[194,57],[212,54],[223,42],[228,26],[250,40],[272,51]],
      logo: [179,145,46],
      sides: [[[97,76],[270,105]],[[92,122],[268,151]],[[78,235],[254,248]]],
      hem: [[72,352],[86,352],[103,352],[119,353],[137,354],[156,354],[176,355],[196,355],[211,355],[229,354],[239,352]],
      sleeves: [[[84,34],[62,51],[36,72],[24,82],[66,128]],[[291,65],[307,76],[332,89],[354,101],[318,160]]]
    }
  };

  function studioShirt(pattern, contour, origin) {
    const panel = Object.hasOwn(shirtPanels, pattern) && shirtPanels[pattern];
    const keys = ['neck','shoulders','chest','armpits','sleeveEnds','waist','hem','hips'];
    if (!panel || !Number.isFinite(origin?.left) || !Number.isFinite(origin?.top)) return null;
    for (const key of keys) {
      const pair = contour?.[key];
      if (pair?.length !== 2 || pair.some(p => !Number.isFinite(p?.x) || !Number.isFinite(p?.y)) ||
        pair[1].x - pair[0].x < 10) return null;
    }
    const {neck, shoulders, chest, armpits, sleeveEnds, waist, hem, hips} = contour;
    const span = pair => pair[1].x - pair[0].x;
    const out = (pair, dx, dy) => pair.map((p, i) => ({x:p.x + (i ? dx : -dx), y:p.y + dy}));
    const center = pair => midpoint(...pair);
    const opening = out(neck, -1, -1), seams = out(shoulders, -4, -4);
    const joins = out(armpits, 3, 3), mid = center(chest);
    const length = center(hem).y - center(neck).y;
    if (length < 65 || length > 200 || center(waist).y <= center(armpits).y) return null;
    const triangles = [];
    const vertex = ([u,v], {x,y}, light=1) => ({u:u-origin.left,v:v-origin.top,x,y,light});
    function strip(a,b) {
      for(let i=1;i<a.length;i++) triangles.push([a[i-1],a[i],b[i]], [a[i-1],b[i],b[i-1]]);
    }
    const top = [seams[0],mix(seams[0],opening[0],.5),
      ...[0,.07,.24,.5,.76,.93,1].map((t,i) => {
        const p = mix(opening[0],opening[1],t);
        return {x:p.x,y:p.y+[0,4,8,10,8,4,0][i]};
      }),mix(opening[1],seams[1],.5),seams[1]];
    const collar = panel.collar.map((uv,i) => vertex(uv,top[i],i===0||i===10 ? .94:1));
    // The entire printed globe shares one isotropic transform. Absorb
    // differences in body width and torso length in the unprinted panels.
    const [cx,cy,r] = panel.logo;
    const radius = Math.min(span(chest)*.223, length*.15, 24);
    const centerY = center(neck).y + 11 + radius + length*.071;
    function printRow(row, sign, edge) {
      const [left,right] = panel.sides[row];
      const y = centerY + sign*radius;
      const band = [-1,-.80,-.45,0,.45,.80,1].map(t =>
        vertex([cx+t*r,cy+sign*r],{x:mid.x+t*radius,y}));
      const ends = [left,right].map((p,i) => vertex(p,edge[i],sign===1 ? .72:.94));
      return [ends[0],between(ends[0],band[0],.5),...band,between(band[6],ends[1],.5),ends[1]];
    }
    const high = printRow(0,-1,shoulders.map((s,i) => mix(s,chest[i],.62)));
    const low = printRow(1,1,joins);
    const ease = out(waist,4,0);
    const bottom = hem.map((p,i) => {
      const h = mix(p,hips[i],.33);
      return {x:i ? Math.max(h.x,p.x)+2 : Math.min(h.x,p.x)-2, y:h.y};
    });
    const side = panel.sides[2];
    function torsoRow(pair,edge) {
      return panel.hem.map((point,i) => {
        const t=i/10, p=mix(...pair,t);
        const uv=edge ? point : [side[0][0]+(side[1][0]-side[0][0])*t,side[0][1]+(side[1][1]-side[0][1])*t];
        p.y += edge ? Math.sin(t*Math.PI)*3 : -1;
        return vertex(uv,p,1-.19*Math.pow(Math.abs(2*t-1),3));
      });
    }
    const middle=torsoRow(ease,false), bottomRow=torsoRow(bottom,true);
    function between(a,b,t){
      const v=mix(a,b,t);
      for(const key of ['u','v','light'])v[key]=a[key]+(b[key]-a[key])*t;
      return v;
    }
    const tuck=middle.map((p,i)=>between(p,bottomRow[i],.87));
    for(const i of [0,10]){
      const dir=i===0?-1:1;
      tuck[i].x+=dir*1.7;
      bottomRow[i].x-=dir*1.2;
      bottomRow[i].y-=.5;
    }
    strip(collar,high);strip(high,low);strip(low,middle);strip(middle,tuck);strip(tuck,bottomRow);
    // The cuff pivots around the underarm. A separate curved outer edge
    // follows each upper arm instead of stretching the sleeve out sideways.
    const cuffs = out(sleeveEnds,2,3);
    for(const i of [0,1]) {
      const k=i*10, a=collar[k], b=high[k], c=low[k], cuff=cuffs[i];
      const [p,q,r,end,fold]=panel.sleeves[i], d=i?1:-1;
      // Round the shoulder cap into the upper arm even on very broad
      // profiles, where the sleeve's outside edge slopes back inwards.
      const control={x:shoulders[i].x+d*5,y:a.y+3};
      const outer={x:control.x+d*2,y:a.y+(cuff.y-a.y)*.31};
      const curve=t=>mix(mix(a,control,t),mix(control,outer,t),t);
      const turn=vertex(p,curve(.52)), side=vertex(q,outer);
      const edge=[a,{...between(a,turn,.5),...curve(.26)},turn,
        {...between(turn,side,.5),...curve(.76)},side,
        vertex(r,mix(outer,cuff,.52),.93),vertex(end,cuff,.8),vertex(fold,mix(cuff,c,.66),.91),c];
      for(let j=1;j<edge.length;j++) triangles.push([b,edge[j-1],edge[j]]);
    }
    return {triangles, print:{x:mid.x, y:centerY, radius}};
  }

  // Only transfer shading inside the studio top, never its color or texture
  // into the print. Ignore the trousers, skin and backdrop outside the range
  // of each stock shirt. Apply once, before caching the movable layer.
  function shadeFabric(ctx, source, bounds, print) {
    const {left,top,w,h}=bounds;
    const patch=ctx.getImageData(left,top,w,h), pixels=patch.data;
    const lighting=source.getContext('2d').getImageData(left,top,w,h).data;
    const lightBase=Boolean(source.fittingContour.hair);
    const belt=midpoint(...source.fittingContour.hem).y;
    const {x:chestX,y:chest}=midpoint(...source.fittingContour.chest);
    const halfChest=chestX-source.fittingContour.chest[0].x;
    for(let i=0;i<pixels.length;i+=4) {
      if(!pixels[i+3])continue;
      const x=left+(i/4)%w, y=top+Math.floor(i/4/w), g=lighting[i+1];
      const shade=lightBase
        ? clamp((g-211)/149,-.24,.12)*smoothstep(131,169,g)
        : clamp((g-33)/72,-.25,.15)*(1-smoothstep(53,81,g));
      const clearOfLogo=smoothstep(print.radius,print.radius+5,Math.hypot(x-print.x,y-print.y));
      const torso=(1-smoothstep(belt-12,belt-3,y))*(lightBase?smoothstep(chest-7,chest+5,y):1);
      // On B the short-sleeved base exposes skin above the product cuff.
      // Keep the resulting skin/cloth transition out of the sleeve shading.
      const across=lightBase?1-smoothstep(halfChest-7,halfChest+1,Math.abs(x-chestX)):1;
      const strength=clearOfLogo*torso*across;
      const scale=1+shade*strength;
      for(let c=0;c<3;c++)pixels[i+c]*=scale;
    }
    ctx.putImageData(patch,left,top);
  }

  // Rasterize at triple resolution, sampling inside the reviewed cutout.
  // Shared edges use identical coordinates. Never expand a triangle outside
  // the sleeve, which can leave fringes of the original white backdrop.
  function paintStudioShirt(ctx, garment, shirt, source) {
    const {width,height}=garment;
    const input=garment.getContext('2d').getImageData(0,0,width,height).data;
    const vertices=shirt.triangles.flat();
    const left=Math.floor(Math.min(...vertices.map(v=>v.x))), top=Math.floor(Math.min(...vertices.map(v=>v.y)));
    const w=Math.ceil(Math.max(...vertices.map(v=>v.x)))-left, h=Math.ceil(Math.max(...vertices.map(v=>v.y)))-top;
    if(w<1||h<1||w>ctx.canvas.width||h>ctx.canvas.height)throw Error('Invalid shirt bounds');
    const factor=3, scratch=document.createElement('canvas');
    scratch.width=w*factor;scratch.height=h*factor;
    const raster=scratch.getContext('2d'), output=raster.createImageData(scratch.width,scratch.height);
    for(const [a,b,c] of shirt.triangles){
      const ab=difference(b,a),ac=difference(c,a);
      const area=ab.x*ac.y-ab.y*ac.x;
      if(Math.abs(area)<.001)continue;
      const x0=Math.floor((Math.min(a.x,b.x,c.x)-left)*factor),x1=Math.ceil((Math.max(a.x,b.x,c.x)-left)*factor);
      const y0=Math.floor((Math.min(a.y,b.y,c.y)-top)*factor),y1=Math.ceil((Math.max(a.y,b.y,c.y)-top)*factor);
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const dx=left+(x+.5)/factor-a.x,dy=top+(y+.5)/factor-a.y;
        const t=(dx*ac.y-dy*ac.x)/area,s=(ab.x*dy-ab.y*dx)/area,f=1-t-s;
        if(Math.min(f,t,s)<-1e-7)continue;
        const u=a.u*f+b.u*t+c.u*s-.5,v=a.v*f+b.v*t+c.v*s-.5;
        const ix=Math.floor(u), iy=Math.floor(v);
        if(ix<0||iy<0||ix+1>=width||iy+1>=height)continue;
        const tx=u-ix,ty=v-iy,k=(iy*width+ix)*4,j=k+4*width;
        const offset=(y*scratch.width+x)*4;
        const light=a.light*f+b.light*t+c.light*s;
        for(let ch=0;ch<4;ch++){
          const upper=input[k+ch]*(1-tx)+input[k+4+ch]*tx;
          const lower=input[j+ch]*(1-tx)+input[j+4+ch]*tx;
          output.data[offset+ch]=(upper*(1-ty)+lower*ty)*(ch===3 ? 1 : light);
        }
      }
    }
    raster.putImageData(output,0,0);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(scratch,left,top,w,h);
    scratch.width=scratch.height=1;
    shadeFabric(ctx,source,{left,top,w,h},shirt.print);
  }

  // Restore the studio portrait's own foreground strands, independently of
  // the movable shirt. Only the owned front frame has this calibrated region.
  function studioHair(source) {
    const points=source.fittingContour?.hair;
    if(!points?.length)return null;
    const left=Math.floor(Math.min(...points.map(p=>p.x))),top=Math.floor(Math.min(...points.map(p=>p.y)));
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(Math.max(...points.map(p=>p.x)))-left;
    canvas.height=Math.ceil(Math.max(...points.map(p=>p.y)))-top;
    const ctx=canvas.getContext('2d');
    ctx.beginPath();points.forEach(p=>ctx.lineTo(p.x-left,p.y-top));ctx.closePath();ctx.clip();
    ctx.drawImage(source,-left,-top);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      const y=Math.floor(i/4/canvas.width)/canvas.height;
      data[i+3]*=(1-smoothstep(66,151,data[i+1]))*(1-smoothstep(.83,1,y));
    }
    ctx.putImageData(pixels,0,0);
    return {canvas,left,top};
  }

  function foregroundHands(source, points) {
    const reliableDepth = point => visible(point) && Number.isFinite(point.z);
    if (![points?.[11], points?.[12]].every(reliableDepth)) return [];
    const ctx = source.getContext('2d'), patches = [];
    const shoulderDepth = (points[11].z + points[12].z) / 2;
    const shoulderWidth = length(difference(points[11], points[12]));
    for (const id of [15, 16]) {
      const wrist = points[id], tips = [points[id + 2], points[id + 4], points[id + 6]];
      if (!reliableDepth(wrist) || !(wrist.z < shoulderDepth - .05) || !tips.every(visible)) continue;
      const hand = mix(midpoint(tips[0], tips[1]), tips[2], 1 / 3);
      const forward = difference(hand, wrist), size = length(forward);
      if (size < 6 || size > shoulderWidth * .33) continue;
      const axis = unit(forward, size), sideways = normal(axis);
      const span = Math.max(...tips.map(p => Math.abs(dot(difference(p, wrist), sideways))));
      const halfWidth = Math.max(size * .34, span + size * .19);
      const middle = mix(wrist, hand, .76), radius = Math.max(size, halfWidth) * 1.35;
      const left = Math.max(0, Math.floor(middle.x - radius)), top = Math.max(0, Math.floor(middle.y - radius));
      const width = Math.min(source.width, Math.ceil(middle.x + radius)) - left;
      const height = Math.min(source.height, Math.ceil(middle.y + radius)) - top;
      if (width < 2 || height < 2) continue;
      const pixels = ctx.getImageData(left, top, width, height);
      const patch = maskHand(pixels, left, top, {wrist, hand, tips, axis, sideways, size, halfWidth});
      if (patch) patches.push({canvas: patch, left, top});
    }
    return patches;
  }

  function outfitSilhouette(pixels, crop, category, centerOpening) {
    const {left, top, width, height} = crop;
    const lower = category === 'bottoms';
    if (width < 24 || height < 24 || !['tops', 'bottoms', 'outerwear'].includes(category)) return null;
    const solid = (x, y) => {
      const gap = centerOpening?.(y);
      return (gap && x >= gap.left && x <= gap.right) || pixels.data[((y + top) * pixels.width + x + left) * 4 + 3] >= 160;
    };
    const middle = Math.floor(width / 2), rows = [];
    // A center-connected span omits sleeves with a gap between them and the
    // body, and keeps a wide trouser leg from being mistaken for the waistband.
    for (let sample = 0; sample < 7; sample++) {
      const y = Math.round(height * (lower ? .08 + sample * .02 : .50 + sample * .03));
      if (!solid(middle, y)) continue;
      let start = middle, end = middle;
      while (start > 0 && solid(start - 1, y)) start--;
      while (end + 1 < width && solid(end + 1, y)) end++;
      rows.push({x: (start + end + 1) / 2, span: end - start + 1});
    }
    if (rows.length < 5) return null;
    const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const x = median(rows.map(row => row.x)), span = median(rows.map(row => row.span));
    if (span < width * .34 || rows.filter(row => Math.abs(row.x - x) < width * .06 &&
      Math.abs(row.span - span) < span * .19).length < 5) return null;

    // Find the first stable pair of shoulders or waistband edges. The center
    // of the row may be transparent at a neckline, even with intact shoulders.
    const bands = [-1, 1].map(side => [.30, .38, .46].map(fraction => Math.floor(x + side * span * fraction)));
    const stabilizer = Math.max(2, Math.round(height * .035));
    let consecutive = 0;
    for (let y = 0; y <= Math.round(height * (lower ? .13 : .25)); y++) {
      consecutive = bands.every(band => band.filter(column => solid(column, y)).length >= 2) ? consecutive + 1 : 0;
      if (consecutive === stabilizer) return {x, y: y - stabilizer + 1, span};
    }
    return null;
  }

  function stableCenterOpening(width, height, alpha) {
    const middle = Math.floor(width/2), rows = new Map();
    function opening(y) {
      if (rows.has(y)) return rows.get(y);
      let left = middle, right = middle, gap = null;
      if (!alpha(middle,y)) {
        while (left > 0 && !alpha(left-1,y) && middle-left <= width*.08) left--;
        while (right+1 < width && !alpha(right+1,y) && right-middle <= width*.08) right++;
        const size = right-left+1, panel = Math.max(5,Math.floor(width*.10));
        if (size >= 3 && size <= width*.13 && Math.abs(left+right-2*middle) <= width*.045 &&
            left >= panel && right+panel < width) {
          let bounded = true;
          for(let i=1;i<=panel && bounded;i++) bounded=alpha(left-i,y)&&alpha(right+i,y);
          if (bounded) gap={left,right};
        }
      }
      rows.set(y,gap);
      return gap;
    }
    // Only a narrow opening consistently bounded by both front panels is
    // treated as a single torso for landmark estimation. Raster alpha is
    // never changed, including in the actual rendering path.
    const row = opening(Math.round(height*.65));
    if (!row) return null;
    for (let i=0;i<13;i++) {
      const gap=opening(Math.round(height*(.44+i*.035)));
      if (!gap || Math.abs(gap.left-row.left)>width*.035 || Math.abs(gap.right-row.right)>width*.035) return null;
    }
    return opening;
  }

  // Source landmarks for a front-facing transparent garment with two
  // visibly separate sleeves. No person, generated pixels, or remote analysis.
  function isolatedGarmentPose(pixels, category) {
    const {width, height, data} = pixels || {};
    if (!data || !Number.isInteger(width) || !Number.isInteger(height) ||
        width < 48 || height < 48 || width > 1600 || height > 1600 ||
        data.length !== width * height * 4 || !['tops', 'outerwear'].includes(category)) return null;
    const alpha = (x,y) => data[(y*width+x)*4+3] >= 160;
    const opening=category==='outerwear'?stableCenterOpening(width,height,alpha):null;
    const body = outfitSilhouette(pixels, {left: 0, top: 0, width, height}, category, opening);
    if (!body) return null;
    const sections = [];
    for (let i = 0; i < 29; i++) {
      const y = Math.round(height * (.40 + i * .019)), runs = [];
      const gap = opening?.(y);
      let start = -1;
      for (let x = 0; x <= width; x++) {
        const solid = x < width && (alpha(x,y) || gap && x>=gap.left && x<=gap.right);
        if (solid && start < 0) start = x;
        if (!solid && start >= 0) {
          if (x - start >= Math.max(3, width * .023)) runs.push({start, end:x, x:(start + x) / 2, span:x-start});
          start = -1;
        }
      }
      if (runs.length !== 3) continue;
      const [left, torso, right] = runs;
      if (Math.abs(torso.x - body.x) > body.span * .12 || torso.span < body.span * .67 || torso.span > body.span * 1.22 ||
          [left, right].some(run => run.span < body.span * .12 || run.span > body.span * .54) ||
          Math.min(torso.start-left.end, right.start-torso.end) < width*.016 ||
          Math.abs((torso.x-left.x)-(right.x-torso.x)) > body.span*.20) continue;
      sections.push({y,left,right,i});
    }
    const last = sections.at(-1);
    if (!last || last.y < height*.66 || last.i >= 27) return null;
    // A final continuous segment is required; visible gaps or one sleeve
    // folded over the torso must not produce fabricated cuff positions.
    const tail = [last];
    for (let i = sections.length-2; i >= 0 && sections[i].i === tail[0].i-1; i--) tail.unshift(sections[i]);
    if (tail.length < 5) return null;
    if (['left','right'].some(side => Math.abs(last[side].x - tail.at(-3)[side].x) > body.span*.10)) return null;
    const below = [last.y + Math.ceil(height*.024), last.y + Math.ceil(height*.04)];
    // A real cuff must end against transparency while the bodice continues.
    // Otherwise this could be the hem ending before a long or occluded sleeve.
    if (!below.every(y => y < height && (alpha(Math.floor(body.x),y) || opening?.(y)) &&
        ['left','right'].every(side => {
          const run = last[side];
          return [run.x-run.span*.18,run.x,run.x+run.span*.18].every(x => !alpha(Math.floor(x),y));
        }))) return null;
    const points = [], add = (id,x,y) => { points[id] = {x,y,visibility:1}; };
    const shoulderY = body.y + height*.075;
    const hipY = Math.max(shoulderY + height*.55, Math.min(height*.86,last.y-height*.025));
    for (const [side, id, direction] of [['left',11,-1],['right',12,1]]) {
      const shoulder = {x:body.x + direction*body.span*.43,y:shoulderY};
      const cuff = {x:(last[side].x + tail.at(-2)[side].x)/2,y:last.y};
      const elbow = mix(shoulder,cuff,.53);
      add(id, shoulder.x, shoulder.y);
      add(id+2, elbow.x, elbow.y);
      add(id+4, cuff.x, cuff.y);
      add(id+12, body.x + direction*body.span*.41, hipY);
    }
    return frame(points) ? points : null;
  }

  function outfitPlacement(garment, source, category, {silhouette, fit, cropTop = 0} = {}) {
    const aspect = garment.width / garment.height;
    if (!['tops', 'bottoms', 'outerwear'].includes(category) || !Number.isFinite(aspect) || aspect <= 0) return null;
    const [leftShoulder, rightShoulder, leftHip, rightHip, , , leftAnkle, rightAnkle] = source.fittingLandmarks || [];
    if (![leftShoulder, rightShoulder, leftHip, rightHip].every(visible)) return null;
    const shoulders = midpoint(leftShoulder, rightShoulder), hips = midpoint(leftHip, rightHip);
    const lower = category === 'bottoms', outer = category === 'outerwear';
    if (lower && ![leftAnkle, rightAnkle].every(visible)) return null;
    const start = lower ? mix(hips, shoulders, .16) : shoulders;
    const end = lower ? midpoint(leftAnkle, rightAnkle) : outer ? mix(shoulders, hips, 1.15) : hips;
    const axis = difference(end, start), maxHeight = length(axis);
    const span = lower ? length(difference(leftHip, rightHip)) : length(difference(leftShoulder, rightShoulder));
    if (axis.y < 8 || span < 8) return null;
    const width = Math.min(span * (lower ? 1.28 : outer ? 1.55 : 1.36), maxHeight * aspect);
    const angle = Math.atan2(-axis.x, axis.y);
    if (!silhouette) {
      const height = width / aspect, center = mix(start, end, height / maxHeight / 2);
      return {x: center.x, y: center.y, angle, width, height};
    }

    const ease = ['wide', 'oversized', 'relaxed'].includes(fit) ? 1.10 : fit === 'slim' ? .95 : 1;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const scale = Math.min(span * (lower ? 1.10 : outer ? 1.15 : 1.05) * ease / silhouette.span,
      maxHeight / (garment.height - silhouette.y), (end.y - cropTop) / (garment.height * cos),
      width * 1.4 / garment.width);
    if (scale <= 0) return null;
    const across = (garment.width / 2 - silhouette.x) * scale;
    const down = (garment.height / 2 - silhouette.y) * scale;
    // Face-cropped photos start at the shoulder line. Keep the collar in the
    // visible frame using only space below the crop, without restoring any face pixels.
    const adjustment = Math.max(0, cropTop - (start.y - silhouette.y * scale * cos));
    return {x: start.x + cos * across - sin * down,
      y: start.y + sin * across + cos * down + adjustment,
      angle, width: garment.width * scale, height: garment.height * scale};
  }

  function maskHand(pixels, left, top, shape) {
    const {width, height, data} = pixels;
    const {wrist, hand, tips, axis, sideways, size, halfWidth} = shape;
    const color = index => {
      const sum = Math.max(24, data[index] + data[index + 1] + data[index + 2]);
      return {x: data[index] / sum, y: data[index + 1] / sum};
    };
    // Use nearby pixels from this hand as the color reference. When it is
    // ambiguous, keep the result without a hand mask.
    const samples = [hand, ...tips.map(p => mix(p, hand, .22))].flatMap(point => {
      const x = Math.round(point.x - left), y = Math.round(point.y - top);
      const offsets = [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]];
      return offsets.filter(([dx, dy]) => x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height)
        .map(([dx, dy]) => color(((y + dy) * width + x + dx) * 4));
    });
    if (samples.length < 8) return null;
    const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const tint = {x: median(samples.map(p => p.x)), y: median(samples.map(p => p.y))};
    const spread = median(samples.map(p => length(difference(p, tint))));
    if (spread > .055) return null;
    for (let y = 0, index = 0; y < height; y++) {
      for (let x = 0; x < width; x++, index += 4) {
        const offset = {x: x + left - wrist.x, y: y + top - wrist.y};
        const along = dot(offset, axis) / size, across = dot(offset, sideways) / halfWidth;
        const edge = Math.hypot((along - .76) / .93, across);
        const spatial = smoothstep(-.1, .16, along) * (1 - smoothstep(.77, 1, edge));
        const distance = length(difference(color(index), tint));
        data[index + 3] *= spatial * (1 - smoothstep(.022 + spread, .068 + spread, distance));
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    canvas.getContext('2d').putImageData(pixels, 0, 0);
    return canvas;
  }

  const api = {usablePose: points => Boolean(frame(points)), makeMesh, paintMesh, studioShirt, paintStudioShirt, studioHair, foregroundHands, outfitSilhouette, outfitPlacement, isolatedGarmentPose};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.A1GarmentMesh = Object.freeze(api);
})(globalThis);
