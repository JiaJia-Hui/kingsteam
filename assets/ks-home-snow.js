// KingSteam homepage winter scene. The storefront is the source of all landing surfaces.
(() => {
  'use strict';
  if (!document.body.matches('.template-index') || document.getElementById('ks-snow')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) return;
  canvas.id = 'ks-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const layerBox=document.createElement('div');
  layerBox.setAttribute('aria-hidden','true');
  layerBox.style.cssText='position:absolute;left:0;top:0;width:100%;overflow:clip;z-index:12;pointer-events:none;';
  canvas.style.cssText='position:absolute;top:0;left:0;width:100%;max-width:none;pointer-events:none;';
  layerBox.append(canvas);
  const space = document.createElement('style');
  space.textContent = 'body.template-index main .ks-home-refresh .accessory-grid{padding-top:77px;row-gap:134px} @media(max-width:699px){body.template-index main .ks-home-refresh .accessory-grid{padding-top:68px;row-gap:108px}}';
  space.textContent+=' main .accessory-card > a.ks-snow-anchor{position:relative;overflow:visible}';
  // Shadows belong to the frames, not the falling particles. Use the existing
  // image wrappers so the alternate product photo and the title remain intact.
  space.textContent+=`
    .template-index main .ks-home-refresh :is(.accessory-card__media, .goal-grid > a) {
      box-shadow:0 2px 4px rgb(22 45 73 / 5%),0 9px 19px -9px rgb(19 45 76 / 24%);
    }
    .template-index main .ks-home-refresh :is(.hero-media, .routine-intro, .community, .signup, .learn-grid) img {
      box-shadow:0 3px 6px rgb(22 45 73 / 5%),0 14px 30px -13px rgb(13 32 58 / 25%);
    }`;
  const snowBank={seed:907,depth:46};
  const floor = document.createElement('div');
  floor.id='ks-snow-bank';
  floor.setAttribute('aria-hidden','true');
  floor.style.cssText = 'height:58px;position:relative;overflow:hidden;background:var(--ks-concept-gold,#ffde61);pointer-events:none;';
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'ks-snow-toggle';
  button.style.cssText = 'position:fixed;left:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:13;background:#f8fcfff0;color:#184f89;border:1px solid #b3cfe7;border-radius:50%;width:36px;height:36px;padding:0;box-shadow:0 2px 8px #14375a16;cursor:pointer;line-height:1;';
  // Transparent frame atlases from the two supplied green-screen takes.
  // Load only when a product row comes into view, using this theme's own CDN.
  const scriptURL=document.currentScript?.src;
  const depart=new Image(), sweep=new Image();
  let loaded=false, loading=false, retryAt=0;
  function prepare(){
    if(!scriptURL||loading||loaded||t<retryAt)return;
    loading=true;
    const read=async(img,file,h,w=2160)=>{
      img.decoding='async';
      img.src=new URL(file,scriptURL).href;
      await img.decode();
      if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Curla atlas size');
    };
    Promise.all([read(depart,'ks-curla-depart-35a3ea90.webp',2632),read(sweep,'ks-curla-rounds-0e5c9365.webp',2548,2744)])
      .then(()=>{loaded=true}).catch(()=>{retryAt=t+90}).finally(()=>{loading=false});
  }
  function pose(image,index,x,y,size,opacity){
    if(opacity<=0)return;
    const k=size/180;
    g.save();
    g.globalAlpha=opacity;
    g.drawImage(image,index%12*180,Math.floor(index/12)*188,180,188,x,y-180*k,size,188*k);
    g.restore();
  }
  const rand = (a,b) => a + Math.random()*(b-a);
  const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v));
  const smooth = t => (t=clamp(t), t*t*(3-2*t));
  const mix = (a,b,t) => a+(b-a)*t;
  const {PI,sin,cos} = Math;
  const TAU = 2*PI;
  const cards = [], flakes = [], balls = [], dust = [];
  let W,H,dpr,ground,t=0,bank=.13,storm=.36,from=storm,to=1,start=0,end=6;
  let raf=0,last=0,nextVisit=0,nextRoll=0,visit=null,dirty=true,checkAt=0,enabled=true;
  let scrollStamp=0,ready=false,hidden=false;
  try { enabled = sessionStorage.getItem('ks-snow-off')!=='1'; } catch {}
  const observer = new ResizeObserver(()=>{dirty=true});
  // Keep the full-width homepage slideshow behind the snowfall.
  // Only cut out product cards and inline editorial photos.
  const photos='main .ks-home-refresh :is(.hero-media img, .routine-intro img, .goal-grid > a, .community img, .learn-grid img, .signup img, .quick-links img)';
  const foreground=[];
  function measureFrames(sy){
    foreground.length=0;
    for(const photo of document.querySelectorAll(photos)){
      const r=photo.getBoundingClientRect();
      if(r.width&&r.height)foreground.push({x:r.left,y:r.top+sy,w:r.width,h:r.height});
    }
  }
  function revealFrames(){
    // Clear only the intersection with the current band, rounded out to device
    // pixels so oblique crystal branches never leave a seam along a photo.
    g.save();
    g.resetTransform();
    function reveal(frame){
      if(frame.y+frame.h<offsetY||frame.y>offsetY+band)return;
      const x=Math.floor(frame.x*dpr),y=Math.floor((frame.y-offsetY)*dpr);
      g.clearRect(x,y,Math.ceil((frame.x+frame.w)*dpr)-x,Math.ceil((frame.y+frame.h-offsetY)*dpr)-y);
    }
    for(const c of cards)reveal(c);
    for(const frame of foreground)reveal(frame);
    g.restore();
  }
  const measure = () => {
    dirty=false;
    W=document.documentElement.clientWidth;
    H=innerHeight;
    dpr=Math.min(devicePixelRatio||1,W<700?1.75:1.3,4096/Math.max(W,H*1.68));
    const sy=scrollY;
    const prev=new Map(cards.map(c=>[c.node,c]));
    cards.length=0;
    document.querySelectorAll('main .accessory-card__media').forEach((node,i)=>{
      const r=node.getBoundingClientRect();
      if(!r.width||!r.height)return;
      // Persistent exposure, staggered across neighbours, also on two-column layouts.
      const c=prev.get(node)||{node,seed:971+i*133,amount:[.18,.08,.12,.06,.15,.1,.19,.07,.14][i%9],
        rate:[1.22,.84,.44,.99,.62,.73,1.15,.52,.93][i%9]*rand(.975,1.025),
        shown:0,rollAfter:0,until:0};
      const refresh=!c.cap||Math.abs(c.w-r.width)>.2||c.cap.parentNode!==node.parentElement;
      Object.assign(c,{x:r.left,y:r.top+sy,w:r.width,h:r.height,depth:clamp(r.width*.086,13,25)});
      if(refresh)bake(c);
      prev.delete(node);
      cards.push(c);
    });

    for(const c of prev.values())c.cap?.remove();
    if(snowBank.w!==W){snowBank.w=W;bake(snowBank,true)}
    measureFrames(sy);
    const bar=document.querySelector('#PBarNextFrameWrapper')?.getBoundingClientRect();
    const offset=bar&&bar.top<H&&bar.bottom>=H-3?Math.round(H-bar.top):0;
    const gap=Math.max(0,document.documentElement.scrollHeight-Math.round(floor.getBoundingClientRect().bottom+sy));
    const extra=clamp(offset-gap,0,offset);
    if(floor.style.height!==(58+extra)+'px')floor.style.height=(58+extra)+'px';
    ground=floor.getBoundingClientRect().top+sy+58;
    landscape();
    // Clear the storefront bottom navigation as well as Shopify's preview bar.
    const nav=document.querySelector('.m-mobile-sticky-bar')?.getBoundingClientRect();
    const occupied=nav?.width&&nav.height&&nav.bottom>=H-offset-3?clamp(H-nav.top,0,H*.35):0;
    button.style.bottom='calc('+ (14+Math.max(offset,occupied))+'px + env(safe-area-inset-bottom))';
  };
  function dot(ctx,x,y,r,color){
    ctx.beginPath(); ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill();
  }
  // Distinct, sixfold dendrites. Draw at high resolution and downsample once.
  function frost(kind, side) {
    const hi=document.createElement('canvas');
    hi.width=hi.height=180;
    const k=hi.getContext('2d');
    k.translate(90,90);
    k.lineCap='round'; k.lineJoin='round';
    const paths=[new Path2D(),new Path2D(),new Path2D()];
    const branch=(path,x,y,u,v)=>{path.moveTo(x,y);path.lineTo(u,v)};
    for(let arm=0;arm<6;arm++){
      const a=arm*PI/3, length=74-(arm*kind*7)%9;
      const X=(x,y)=>x*cos(a)-y*sin(a),Y=(x,y)=>x*sin(a)+y*cos(a);
      const twig=(n,x,y,u,v)=>branch(paths[n],X(x,y),Y(x,y),X(u,v),Y(u,v));
      twig(0,0,0,length,0);
      for(const sign of [-1,1]){
        const splits=[[24,43,56],[19,34,48],[28,49],[16,30,45,55]][kind];
        splits.forEach((d,i)=>{
          const r=Math.min(74-d,([21,17,23,15][kind]-i*2.1));
          twig(1,d,0,d+r*.78,sign*r);
          if(i<2&&kind!==2)twig(2,d+r*.4,sign*r*.52,d+r*.95,sign*r*.52);
        });
        if(kind===2)twig(1,25,0,14,sign*13);
        if(kind===0||kind===3)twig(2,11,0,9,sign*5.2);
      }
    }
    k.shadowColor='rgba(71,113,152,.64)';k.shadowBlur=7;k.shadowOffsetY=2;
    paths.forEach((p,i)=>{
      k.strokeStyle=['#f8feff','#f6fcff','#e8f6ff'][i]; k.lineWidth=[10,7.4,5][i]; k.stroke(p);
    });
    k.shadowBlur=0;k.shadowOffsetY=0;
    k.lineWidth=3.7;k.strokeStyle='#fff';k.stroke(paths[0]);
    const out=document.createElement('canvas');out.width=out.height=side;
    const ctx=out.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(hi,0,0,side,side);
    return out;
  }
  function blurFlake(){
    const a=document.createElement('canvas');a.width=a.height=40;
    const k=a.getContext('2d'),f=k.createRadialGradient(20,20,0,20,20,20);
    f.addColorStop(0,'#fffffff2');f.addColorStop(.3,'#f7fdff9c');
    f.addColorStop(.68,'#f6fbff31');f.addColorStop(1,'#f4fbff00');
    dot(k,20,20,20,f);return a;
  }
  const dendrites=[0,1,2,3].map(i=>frost(i,52)),powder=blurFlake(),ice=dendrites[0];
  // Persist coordinates through the entire document. Only rasterize a moving band
  // with an overscan margin so compositor scrolling also moves the painted flakes.
  let band=0,world=0,offsetY=0,fieldWidth=0;
  function landscape(){
    const span=Math.max(H,ground);
    const newBand=Math.min(span,H+Math.min(680,Math.ceil(H*.68)));
    const n=Math.round(clamp(span*W/(W<700?7400:9600),48,2500));
    if(fieldWidth!==W||!world){
      fieldWidth=W;
      balls.length=dust.length=flakes.length=0;
    }
    if(world&&world!==span)for(const f of flakes)f.y*=span/world;
    world=span;
    while(flakes.length<n){
      const z=Math.random(),soft=z<.15||z>.945;
      const layer=z<.34 ? .70 : z>.945?1.13:1;
      const size=(soft?(z<.24?rand(15,22):rand(27,40)):rand(14,20)+10*z)*(W<700 ? .85 : 1);
      flakes.push({x:rand(-38,W+38),y:rand(0,world),z,layer,size,
        img:soft?powder:dendrites[Math.floor(rand(0,4))],soft,
        a:rand(0,TAU),phase:rand(0,TAU),tilt:rand(.3,1.4),turn:rand(-.56,.56),
        v:rand(26,49)+z*46,gain:rand(.56,1.12),alpha:soft?rand(.18,.43):rand(.63,.96),
        threshold:rand(-.44,1),fade:1});
    }
    flakes.length=n;
    band=newBand;
    const width=Math.round(W*dpr),h=Math.round(band*dpr);
    if(canvas.width!==width||canvas.height!==h){
      canvas.width=width;canvas.height=h;
      canvas.style.height=band+'px';canvas.style.width='100%';
    }
    // Keep the drawing area inside the document even when its height shrinks.
    layerBox.style.height=world+'px';
  }
  function follow(sy){
    const pad=(band-H)*.5;
    if(sy-offsetY<pad*.38||offsetY+band-sy-H<pad*.38||offsetY>world-band){
      offsetY=clamp(Math.round(sy-pad),0,Math.max(0,world-band));
      canvas.style.top=offsetY+'px';
    }
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,band);
    g.translate(0,sy-offsetY);
  }
  function weather(dt,sy){
    if(t>=end){
      from=storm;to=from>.55?rand(.06,.22):rand(.83,1);
      start=t;end=t+rand(7,11);
    }
    storm=mix(from,to,smooth((t-start)/(end-start)));
    const gust=sin(t*.43)*17+cos(t*.23)*10+sin(t*1.18)*5;
    const span=world+88;
    for(const f of flakes){
      const phase=t*f.tilt+f.phase,old=f.y;
      f.a+=dt*(f.turn+.19*cos(phase));
      f.y+=dt*f.v*(.84+storm*.34+.11*sin(phase));
      f.x+=dt*f.gain*(gust*(.65+storm*.89)+sin(phase)*19+cos(phase*1.73)*8);
      if(f.x>W+38)f.x-=W+76;
      if(f.x< -38)f.x+=W+76;
      if(f.y>world+44){f.y-=span;f.fade=0}
      f.fade=Math.min(1,f.fade+dt*1.3);
      const alpha=f.fade*f.alpha*smooth((storm-f.threshold+.13)/.25);
      if(alpha<.014)continue;
      if(f.layer===1){
        let caught=false;
        for(const c of cards){
          if(f.x<c.x||f.x>c.x+c.w||visit?.card===c||f.y<c.y-45||old>c.y)continue;
          const surface=c.y-surfaceAt(c,f.x);
          if(old<=surface && f.y>=surface){
            if(c.shown>0)c.amount=Math.min(1,c.amount+(f.z>.72 ? .004 : .0016)*c.rate);
            if(f.z>.77 && c.amount>.58 && t>nextRoll && c.shown>.4)roll(c,f.x);
            // A fresh flake forms further down the page after this one lands.
            f.y+=rand(38,120);f.fade=0;caught=true;break;
          }
        }
        if(caught)continue;
      }
      // The middle plane lands on cards. Foreground and background planes
      // pass them with a different apparent speed when scrolling in either direction.
      const y=(f.y+(1-f.layer)*sy+44+span)%span-44;
      if(y<offsetY-30||y>offsetY+band+30||y>ground-9-bank*22)continue;
      const s=f.size;
      g.globalAlpha=alpha*(.92+.08*sin(phase));
      if(f.soft)g.drawImage(f.img,f.x-s*.5,y-sy-s*.5,s,s);
      else{
        g.save();g.translate(f.x,y-sy);g.rotate(f.a);
        g.scale(1,.82+.18*cos(phase*.83));
        g.drawImage(f.img,-s*.5,-s*.5,s,s);g.restore();
      }
    }
    g.globalAlpha=1;
  }
  // Three continuous accumulation levels, independent of the frame rate.
  function height(c){
    const n=c.amount*3,k=Math.min(2,Math.floor(n)),steps=[0,.29,.61,1];
    return c.depth*mix(steps[k],steps[k+1],smooth(n-k));
  }

  // Seeded height maps produce a stable, wind-sculpted surface. Generate only
  // on layout changes. Footprint and shadows live inside each card's own link.
  function noise(i,s){
    let n=Math.imul(i|0,1597334677)^Math.imul(s|0,3812015801);
    n=Math.imul(n^(n>>>15),2246822519);
    return ((n^(n>>>13))>>>0)/4294967296;
  }
  function ridge(x,step,s){
    let p=x/step,i=Math.floor(p);
    return mix(noise(i,s),noise(i+1,s),smooth(p-i));
  }
  function bake(c,base=false){
    const w=c.w,h=c.depth,seed=c.seed;
    const ratio=Math.min(2.5,Math.max(1.6,devicePixelRatio||1));
    const rise=Math.ceil(h*1.46+5), lip=base?0:8;
    const a=c.cap||document.createElement('canvas');
    a.className='ks-powder-cap';a.setAttribute('aria-hidden','true');
    a.width=Math.round(w*ratio);a.height=Math.ceil((rise+lip)*ratio);
    a.style.cssText='display:block;position:absolute;left:0;top:'+((base?59:0)-rise)+'px;width:100%;height:'+(rise+lip)+'px;max-width:none;pointer-events:none;z-index:2;transform-origin:50% '+rise+'px;';
    const ctx=a.getContext('2d'),pic=ctx.createImageData(a.width,a.height),buf=pic.data;
    const profile=new Float32Array(a.width);
    const scale=a.height/(rise+lip);
    for(let i=0;i<a.width;i++){
      const x=i*w/a.width;
      const edge=base?1:Math.pow(clamp(Math.min(x,w-x)/(h*.96)),.42);
      const broad=ridge(x,base?114:51,seed),mound=ridge(x,base?41:22,seed+11);
      const fine=ridge(x,6.4,seed+2)-.5,grain=noise(i,seed+3);
      const thickness=h*(.38+.49*broad+.29*mound+.13*fine)*edge;
      const peak=thickness+1.85*(ridge(x,2.7,seed+9)-.5)+1.55*(grain-.5);
      profile[i]=Math.max(0,peak/h);
      const overhang=base?0:(.4+2.35*ridge(x,9,seed+7)+1.5*grain)*edge;
      const bevel=clamp(.29+.26*ridge(x,30,seed+15)+.11*fine,.23,.65);
      const face=Math.max(2,thickness*bevel);
      const shade=1-broad,flakes=ridge(x,1.15,seed+21);
      for(let j=Math.max(0,Math.floor((rise-peak-4)*scale));j<a.height;j++){
        const v=j/scale-rise,depth=v+peak;
        const n=noise(i+j*1327,seed+18),n2=noise((i>>1)+(j>>1)*991,seed+39);
        const q=(j*a.width+i)*4;
        if(depth<0){
          // Sparse ice grains and soft ambient occlusion beyond the crest.
          if(base)continue;
          buf[q]=127;buf[q+1]=150;buf[q+2]=170;
          buf[q+3]=edge*39*Math.exp(depth*.83)*(n>.94?1.85:1);
          continue;
        }
        if(v>overhang){
          buf[q]=56;buf[q+1]=76;buf[q+2]=99;
          buf[q+3]=edge*87*Math.exp((overhang-v)*.64);
          continue;
        }
        const faceWeight=smooth((v+face+fine*1.8)/face);
        const d=clamp(depth/(peak+overhang+.1));
        const grainShade=(.55-n)*13+(.48-n2)*9+(.5-flakes)*6;
        const crag=smooth((n2-.72)*4.2)*(.22+.78*n);
        const cold=clamp((d-.05)*.6+faceWeight*.48+.34*shade+.09*fine);
        let shadow=(base?20:29)*cold+faceWeight*(15+18*crag)+grainShade*(.72+.58*d);
        shadow+=Math.max(0,2-depth)*5-5;
        if(n>.956&&n2>.45)shadow-=24;
        if(depth<1.6)shadow+=6;
        buf[q]=255-shadow*1.14;
        buf[q+1]=255-shadow*.87;
        buf[q+2]=255-shadow*.59;
        buf[q+3]=255*clamp((depth+.45)*1.35)*clamp(edge*3);
      }
    }
    ctx.putImageData(pic,0,0);
    c.profile=profile;c.cap=a;c.rise=rise;c.lastH=c.lastCut=-1;
    const parent=base?floor:c.node.parentElement;
    if(!base)parent.classList.add('ks-snow-anchor');
    if(a.parentNode!==parent)parent.append(a);
  }
  function surfaceAt(c,x){
    const a=c.profile;
    return height(c)*(a?a[clamp(Math.floor((x-c.x)/c.w*a.length),0,a.length-1)]:.8);
  }
  function deposit(c,h,cut=1){
    if(!c.cap)return;
    const level=Math.round(h*8)/8;
    if(level!==c.lastH){
      c.cap.style.transform='scaleY('+(level/c.depth)+')';
      c.lastH=level;
    }
    if(cut!==c.lastCut){
      c.cap.style.clipPath=cut>=1?'none':'inset(0 '+((1-cut)*100)+'% 0 0)';
      c.lastCut=cut;
    }
  }
  // Snow clods use rough granular edges and soft self-shadow instead of rings.
  function clod(seed){
    const a=document.createElement('canvas');a.width=a.height=64;
    const ctx=a.getContext('2d'),pic=ctx.createImageData(64,64),data=pic.data;
    for(let j=0;j<64;j++)for(let i=0;i<64;i++){
      const x=(i-32)/27,y=(j-32)/26,r=Math.hypot(x,y),n=noise(i+64*j,seed);
      const edge=1+.065*sin(Math.atan2(y,x)*7+seed)+.12*(n-.5);
      const v=(j*64+i)*4;
      const light=clamp(.6*r*r+.31*y+.17*x+(n-.5)*.42);
      data[v]=255-71*light;data[v+1]=255-55*light;data[v+2]=255-34*light;
      data[v+3]=255*clamp((edge-r)*12);
    }
    ctx.putImageData(pic,0,0);return a;
  }
  const lumps=[clod(17),clod(52)];

  function burst(x,y,count,dir=0){
    for(let i=0;i<count&&dust.length<96;i++)
      dust.push({x,y,vx:rand(-44,44)+dir*rand(18,90),vy:rand(-98,-24),r:rand(1.4,4),life:rand(.36,.86)});
  }
  function roll(c,x,forced=false){
    if(balls.length>=14||(!forced&&(c.rollAfter>t||visit?.card===c)))return;
    const dir=forced?-1:x<c.x+c.w/2?-1:1;
    const edge=dir===1?c.x+c.w:c.x;
    balls.push({c,x,y:c.y-height(c),dir,edge,r:forced?8:4,v:rand(38,68),spin:0,fall:false});
    nextRoll=t+rand(1.6,2.8);c.rollAfter=t+rand(5,9);
    if(!forced)c.amount=Math.max(0,c.amount-.024);
  }
  function moveSnow(dt,sy){
    for(let i=balls.length-1;i>=0;i--){
      const b=balls[i];
      if(!b.fall){
        b.v+=dt*120;
        b.x+=b.dir*b.v*dt;
        b.r=Math.min(11,b.r+dt*5);
        b.y=b.c.y-surfaceAt(b.c,b.x)-b.r*.74+sin(b.spin)*.65;
        b.spin+=b.dir*b.v*dt/b.r;
        if((b.x-b.edge)*b.dir>=0){
          b.fall=true;b.v=-26;b.start=b.y;b.x0=b.x;
          const lower=cards.filter(k=>k.y>b.c.y+60);
          const row=lower.filter(k=>k.y<lower[0].y+24);
          b.target=row.sort((a,c)=>Math.abs(a.x+a.w/2-b.x)-Math.abs(c.x+c.w/2-b.x))[0];
          b.end=b.target?clamp(b.x+76*b.dir,b.target.x+14,b.target.x+b.target.w-14):clamp(b.x+100*b.dir,15,W-15);
        }
      }else{
        b.v=Math.min(850,b.v+dt*640);b.y+=b.v*dt;b.spin+=b.dir*dt*9;
        const dest=b.target?b.target.y-surfaceAt(b.target,b.end):ground-12-28*bank;
        const q=clamp((b.y-b.start)/Math.max(1,dest-b.start));
        b.x=clamp(mix(b.x0,b.end,q)+b.dir*34*sin(PI*q),b.r,W-b.r);
        if(b.y+b.r>=dest){
          if(b.target){if(b.target!==visit?.card)b.target.amount=Math.min(1,b.target.amount+.055)}
          else bank=Math.min(1,bank+.065);
          if(dest-sy>0&&dest-sy<H)burst(b.x,dest,12);
          balls.splice(i,1);continue;
        }
      }
      if(b.y-sy< -16||b.y-sy>H+16)continue;
      g.save();g.translate(b.x,b.y-sy);g.rotate(b.spin);
      const r=b.r*1.19;
      g.drawImage(lumps[b.dir>0?1:0],-r,-r,2*r,2*r);g.restore();
    }
    for(let i=dust.length-1;i>=0;i--){
      const d=dust[i];d.life-=dt;d.x+=dt*d.vx;d.vy+=dt*235;d.y+=dt*d.vy;
      if(d.life<=0){dust.splice(i,1);continue}
      g.globalAlpha=clamp(d.life*4);g.drawImage(powder,d.x-d.r,d.y-sy-d.r,2*d.r,2*d.r);
    }
    g.globalAlpha=1;
  }
  function launcher(){
    const root=document.querySelector('shopify-chat')?.shadowRoot;
    return root?.querySelector('.agent-shell__runtime')?.shadowRoot?.querySelector('.curla-inbox-art') ||
      root?.querySelector('.curla-inbox-art');
  }
  function finish(delay){
    if(!visit)return;
    visit.art?.style.removeProperty('opacity');
    if(!visit.cleared&&visit.cut<1)visit.card.amount*=visit.cut;
    visit.card.until=Math.max(visit.card.until,t+delay);
    visit=null;nextVisit=t+delay;
    canvas.dataset.scene='snow';
  }
  // Keep the portal aligned to the right jamb despite the camera pan in take 3.
  function drawTake(i,x,y,w,alpha){
    if(alpha<=0)return;
    g.save();
    g.globalAlpha=alpha;
    g.drawImage(sweep,i%14*196,Math.floor(i/14)*196,196,196,x,y,w,w);
    g.restore();
  }
  const rightJamb=[[0,262,267],[40,269,274],[90,275,275],[99,278,277],[107,291,278],
    [200,313,280],[205,279,266],[210,252,267],[216,238,268],[225,231,270],[240,231,270]];
  function portal(c,y,size,frame,alpha){
    const i=Math.round(frame*.75),f=i*4/3;
    const right=c.x+c.w-2, unit=size/300, base=y+1;
    const split=i>=81&&i<150;
    if(!split){
      let j=1;
      while(j<rightJamb.length-1&&rightJamb[j][0]<f)j++;
      const [a,x,h]=rightJamb[j-1],[b,u,v]=rightJamb[j],k=clamp((f-a)/(b-a));
      drawTake(i,right-unit*mix(x,u,k),base-unit*mix(h,v,k),size,alpha);
      return;
    }
    drawTake(181,right-size*.93,base-size*.90,size,alpha);
    // Advance during each step and retrace the whole distance on the run back.
    const advance=.26*smooth((f-108)/13)+.25*smooth((f-125)/13)+
      .25*smooth((f-145)/15)+.24*smooth((f-165)/16);
    const run=smooth((f-185)/15);
    const start=right-unit*294, end=c.x-unit*35;
    const x=mix(mix(start,end,advance),right-unit*313,run);
    drawTake(i,x,base-unit*(279+9*smooth((f-111)/26)-8*run),size,alpha);
  }
  function cleanup(dt,sy,visible){
    if(!visit){
      if(!visible.length||t<nextVisit)return;
      if(!loaded){prepare();return}
      if(!visible.some(c=>c.amount>=.81)||performance.now()-scrollStamp<450)return;
    }
    const chat=document.querySelector('shopify-chat');
    const blocked=chat?.hasAttribute('open')||document.documentElement.classList.contains('m:overflow-hidden')||
      document.querySelector('dialog[open],.m-drawer--open')||
      document.querySelector('shopify-forms-embed')?.shadowRoot?.querySelector('#app-embed[data-current-step="form"]');
    if(blocked){finish(2);return}
    const sizeFor=k=>Math.min(k.w*.75,W<700?99:132);
    const pick=(threshold,done)=>visible.filter(k=>!done?.has(k)&&k.until<=t&&k.shown>=1.25&&
      k.x>=-1&&k.x+k.w<=W+1&&k.y-sy>sizeFor(k)+76&&k.y-sy<H*.82&&k.amount>=threshold)
      .sort((a,b)=>b.amount-a.amount||b.shown-a.shown)[0];
    if(!visit){
      const c=pick(.81);
      if(!c)return;
      const art=launcher();
      if(!art?.offsetWidth||art.parentElement?.matches(':hover,:focus-visible'))return;
      visit={card:c,art,age:0,cut:1,strokes:0,done:new Set(),first:true};
    }
    const {art,card:c}=visit;
    const y=c.y-sy,size=sizeFor(c);
    if(!visible.includes(c)||y<size+48||y>H-32||!art.isConnected||
       !art.offsetWidth||art.parentElement?.matches(':hover,:focus-visible')){
      finish(2);return;
    }
    const u=visit.age+=dt, sec=u-(visit.first?5.35:.18);
    // Shorten the pause at the broom. Keep all four strokes, turn, run and close.
    const f=clamp(Math.min(sec,2.5)*36+clamp(sec-2.5,0,4)*24+
      clamp(sec-6.5,0,1)*14+Math.max(0,sec-7.5)*27,0,240);
    const phase=sec<0?(visit.first?'depart':'transfer'):f<98?'arrive':f<186?'sweep':'return';
    if(canvas.dataset.scene!==phase)canvas.dataset.scene=phase;
    art.style.opacity=String(visit.first?1-smooth(u/.21):0);
    if(visit.first&&u<5.95){
      const r=art.getBoundingClientRect();
      const w=Math.min(r.width*1.14,145);
      const left=clamp(r.left+r.width*.5-w*.35,2,W-w-2);
      pose(depart,Math.min(162,Math.round(u*29)),left,r.bottom-r.width*.025,w,
        smooth(u/.21)*(1-smooth((u-5.53)/.42)));
    }
    if(sec<=0)return;
    const alpha=smooth(sec/.27)*(1-smooth((sec-8.92)/.36));
    portal(c,y,size,f,alpha);
    if(!visit.cleared){
      const stride=clamp(size/c.w), start=1-.42*stride;
      const progress=.25*smooth((f-98)/16)+.25*smooth((f-123)/13)+
        .25*smooth((f-144)/14)+.25*smooth((f-165)/16);
      const cut=(1-(1-start)*smooth((f-82)/17))*(1-progress);
      if(cut<visit.cut){
        visit.cut=cut;
        const front=c.x+cut*c.w;
        if(f>=98)burst(front,c.y-6,2,-1);
        if(visit.strokes<4&&progress>=(visit.strokes+.91)/4){
          if(visit.strokes%2===1)roll(c,front,true);
          visit.strokes++;
          burst(front,c.y-5,10,-1);
        }
      }
      if(f>=182){
        c.amount=.015;visit.cleared=true;visit.cut=1;c.until=t+22;
        visit.done.add(c);
      }
    }
    if(sec>=9.28){
      const next=visit.done.size<3&&performance.now()-scrollStamp>450&&pick(.63,visit.done);
      if(next){
        Object.assign(visit,{card:next,age:0,first:false,cut:1,cleared:false,strokes:0});
      }else{
        finish(8);
      }
    }
  }
  function tick(now){
    raf=requestAnimationFrame(tick);
    if(now-last<30 && now-scrollStamp>100)return;
    const dt=Math.min((now-last)/1000,.08);last=now;t+=dt;
    if(dirty||t>=checkAt){measure();checkAt=t+1.5}
    if(now-scrollStamp<120){
      const y=scrollY;
      for(const c of cards)c.y=c.node.getBoundingClientRect().top+y;
    }
    const sy=scrollY,visible=[];
    follow(sy);
    for(const c of cards){
      const y=c.y-sy,on=y>0&&y<H;
      c.shown=on?c.shown+dt:0;
      if(c!==visit?.card){
        // Sheltered off-screen rows approach different depths without filling together.
        const exposure=on?1:.22*clamp(1-c.amount/(.26+.32*c.rate));
        c.amount=Math.min(1,c.amount+dt*(.012+.022*storm)*c.rate*exposure);
      }
      deposit(c,height(c),visit?.card===c?visit.cut:1);
      if(!on)continue;
      visible.push(c);
      if(c.amount>.67&&t>=nextRoll&&c.rollAfter<t&&c!==visit?.card)roll(c,c.x+c.w*rand(.31,.69));
    }
    bank=Math.min(1,bank+dt*(.006+storm*.009));
    deposit(snowBank,20+26*bank);
    weather(dt,sy);
    moveSnow(dt,sy);
    revealFrames();
    // Curla and her brush can touch the snow at the very edge of a card.
    cleanup(dt,sy,visible);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;last=0;
    finish(1);
    const allowed=enabled&&!reduced.matches;
    canvas.dataset.scene=allowed?'snow':'off';
    button.title=allowed?'Turn off snow':'Turn on snow';
    button.setAttribute('aria-label',button.title);
    button.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" style="margin:auto">'+
      '<path d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3.34 7l17.32 10M3.6 10.6l4.1-1.1-1.1-4.1M17.4 18.6l-1.1-4.1 4.1-1.1M3.34 17L20.66 7M6.6 18.6l1.1-4.1-4.1-1.1M20.4 10.6l-4.1-1.1 1.1-4.1"/>'+
      (allowed?'':'<path d="M3 3l18 18" stroke-width="2.5"/>')+'</svg>';
    button.hidden=reduced.matches;
    if(allowed&&!space.isConnected)document.head.append(space);
    if(!allowed){
      space.remove();
      layerBox.style.height='0px';
    }
    for(const c of cards)if(c.cap)c.cap.style.display=allowed?'block':'none';
    floor.hidden=layerBox.hidden=canvas.hidden=!allowed;
    if(!allowed||document.hidden||hidden)return;
    dirty=true;raf=requestAnimationFrame(tick);
  }
  function init(){
    if(ready)return;
    ready=true;
    document.body.append(layerBox,button);
    const footer=document.querySelector('.shopify-section-group-footer-group[id$="__footer"]');
    (footer||document.body).append(floor);
    document.querySelector('main')?.addEventListener('load',event=>{
      if(event.target instanceof HTMLImageElement)dirty=true;
    },true);
    observer.observe(document.body);
    observer.observe(document.querySelector('main')||document.body);
    window.addEventListener('resize',()=>{dirty=true;if(document.documentElement.clientWidth!==W)finish(1)});
    window.addEventListener('scroll',()=>{scrollStamp=performance.now()},{passive:true});
    window.addEventListener('pagehide',()=>{hidden=true;sync()});
    window.addEventListener('pageshow',()=>{hidden=false;sync()});
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('shopify:section:load',()=>{dirty=true});
    button.addEventListener('click',()=>{
      enabled=!enabled;
      try{sessionStorage.setItem('ks-snow-off',enabled?'0':'1')}catch{}
      sync();
    });
    reduced.addEventListener('change',sync);
    sync();
  }
  init();
})();
