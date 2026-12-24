/* The story: one dot per like, rearranged slide by slide. Takes the numbers from core.js and draws them. */
const Story=(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const C={garnet:[165,0,68],royal:[11,63,168],gold:[255,200,0],snow:[234,241,248],night:[11,16,48],blush:[255,179,199],sky:[150,196,255],rose:[255,96,142]};
const TAU=Math.PI*2, GA=2.399963229728653, fr=x=>x-Math.floor(x), ez=x=>x<.5?4*x*x*x:1-Math.pow(2-2*x,3)/2;
const prng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const LIM=170000, MAXN=70000; // most dots on screen, most dots for likes

/* ---------- words for numbers ---------- */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RTL=/^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u, cut=(s,n)=>{const a=[...s];return a.length>n?a.slice(0,n-1).join('').trimEnd()+'…'+(RTL.test(s)?'\u200f':''):s};
const num=x=>Math.round(x).toLocaleString('en'), some=(n,a,b=a+'s')=>`${num(n)} ${n===1?a:b}`;
const MN='January February March April May June July August September October November December'.split(' ');
let R=null,MD,M0;
const day2=d=>{let m=0;while(m<11&&d>=M0[m+1])m++;return[Math.floor(d-M0[m])+1,m]};
const date=d=>{const[a,m]=day2(d);return`${a}\u00a0${MN[m]}`}, span=(a,b)=>{const p=day2(a),q=day2(b);return p[1]===q[1]?`${p[0]} to ${q[0]}\u00a0${MN[p[1]]}`:`${date(a)} to ${date(b)}`};
const clock=m=>{m=Math.floor(m)%1440;const h=Math.floor(m/60);return[`${h%12||12}:${String(m%60).padStart(2,'0')}`,h<12?'am':'pm']}, oclock=m=>clock(m).join(' ');
const lasted=s=>{for(const[n,w]of[[86400,'day'],[3600,'hour'],[60,'minute']])if(s>=n*.97)return some(Math.round(s/n),w);return some(Math.max(1,Math.round(s)),'second')};
const COLOUR=e=>/\p{Emoji_Presentation}/u.test(e)||e.length>2?e:e+'\uFE0F';

/* ---------- particles ---------- */
const VS=`attribute vec2 a0,a1;attribute vec4 c0,c1;attribute vec2 sz;attribute float r;
uniform float t,tm,dr,sg,sw,dp;uniform vec2 rs;varying vec4 c;varying float q;
float e(float x){return x<.5?4.*x*x*x:1.-pow(2.-2.*x,3.)/2.;}
void main(){float k=e(clamp((t-r*sg)/(1.-sg),0.,1.));vec2 d=a1-a0;vec2 p=a0+d*k+vec2(-d.y,d.x)*(fract(r*17.3)-.5)*sw*sin(k*3.14159);
float h=r*44.;p+=dr*vec2(sin(tm*.7+h),cos(tm*.6+h*1.7));gl_Position=vec4(p.x/rs.x*2.-1.,1.-p.y/rs.y*2.,0.,1.);q=max(mix(sz.x,sz.y,k)*dp,1.);gl_PointSize=q;c=mix(c0,c1,k);}`;
const FS=`precision mediump float;varying vec4 c;varying float q;void main(){float a=c.a;if(q>2.6){float d=length(gl_PointCoord-.5)*q;a*=clamp(q*.5-d+.5,0.,1.);}if(a<.004)discard;gl_FragColor=vec4(c.rgb*a,a);}`;
const CAP=LIM+500;
function stamp(ctx,W,H,n,get){ // dots onto a plain canvas: small ones by pixel, big ones as circles
  const im=ctx.getImageData(0,0,W,H),d=im.data,big=[];
  for(let i=0;i<n;i++){const p=get(i);if(!p)continue;const[x,y,z,r,g,b,a]=p;if(z>3.4){big.push(p);continue}
    const e=Math.max(1,Math.round(z)),X=Math.round(x-z/2),Y=Math.round(y-z/2);
    for(let v=Y;v<Y+e;v++)if(v>=0&&v<H)for(let h=X;h<X+e;h++)if(h>=0&&h<W){const o=4*(v*W+h),A=d[o+3]/255,F=a+A*(1-a);d[o]=(r*a+d[o]*A*(1-a))/F;d[o+1]=(g*a+d[o+1]*A*(1-a))/F;d[o+2]=(b*a+d[o+2]*A*(1-a))/F;d[o+3]=F*255}}
  ctx.putImageData(im,0,0);for(const[x,y,z,r,g,b,a]of big){ctx.fillStyle=`rgba(${r|0},${g|0},${b|0},${a})`;ctx.beginPath();ctx.arc(x,y,z/2,0,TAU);ctx.fill()}
}
class Dots{
  constructor(cv){
    this.cv=cv;for(const k of ['p0','p1','s'])this[k]=new Float32Array(CAP*2);for(const k of ['c0','c1'])this[k]=new Uint8Array(CAP*4);this.r=new Float32Array(CAP);
    const g=prng(7);for(let i=0;i<CAP;i++)this.r[i]=g();
    this.n=this.live=0;this.t=1;this.dur=1;this.sg=.4;this.sw=.5;this.dr=0;this.tm=0;this.dirty=true;
    const gl=/[#&]2d/.test(location.hash)?null:cv.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
    if(gl&&this.init(gl))this.gl=gl;else this.g2=cv.getContext('2d',{willReadFrequently:true});
    cv.addEventListener('webglcontextlost',e=>e.preventDefault());
    cv.addEventListener('webglcontextrestored',()=>{this.init(this.gl);this.up();this.dirty=true});
  }
  init(gl){
    const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);return o}, p=gl.createProgram();
    gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
    gl.useProgram(p);this.b={};this.u={};
    for(const [k,sz,ty,nm] of [['a0',2,gl.FLOAT,0],['a1',2,gl.FLOAT,0],['c0',4,gl.UNSIGNED_BYTE,1],['c1',4,gl.UNSIGNED_BYTE,1],['sz',2,gl.FLOAT,0],['r',1,gl.FLOAT,0]]){
      const b=this.b[k]=gl.createBuffer(),l=gl.getAttribLocation(p,k);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,sz,ty,!!nm,0,0)}
    for(const k of ['t','tm','dr','sg','sw','dp','rs'])this.u[k]=gl.getUniformLocation(p,k);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.b.r);gl.bufferData(gl.ARRAY_BUFFER,this.r,gl.STATIC_DRAW);return true}
  size(w,h){this.w=w;this.h=h;this.dp=this.gl?2:Math.min(devicePixelRatio||1,2);this.cv.width=Math.round(w*this.dp);this.cv.height=Math.round(h*this.dp);this.dirty=true;if(this.gl)this.gl.viewport(0,0,this.cv.width,this.cv.height)}
  k(i){return ez(Math.min(1,Math.max(0,(this.t-this.r[i]*this.sg)/(1-this.sg))))}
  snap(){ // freeze wherever every dot is right now, so an interrupted morph continues smoothly
    const {p0,p1,c0,c1,s,r}=this,n=this.n;if(this.t>=1){p0.set(p1.subarray(0,2*n));c0.set(c1.subarray(0,4*n));for(let i=0;i<n;i++)s[2*i]=s[2*i+1];return}
    for(let i=0;i<n;i++){const k=this.k(i),j=2*i,m=4*i,x=p1[j]-p0[j],y=p1[j+1]-p0[j+1],b=(fr(r[i]*17.3)-.5)*this.sw*Math.sin(k*Math.PI);
      p0[j]+=x*k-y*b;p0[j+1]+=y*k+x*b;s[j]+=(s[j+1]-s[j])*k;for(let q=0;q<4;q++)c0[m+q]+=(c1[m+q]-c0[m+q])*k}}
  up(){const gl=this.gl;if(!gl)return;const n=Math.max(1,this.n);for(const [k,a,z] of [['a0',this.p0,2],['a1',this.p1,2],['c0',this.c0,4],['c1',this.c1,4],['sz',this.s,2]]){gl.bindBuffer(gl.ARRAY_BUFFER,this.b[k]);gl.bufferData(gl.ARRAY_BUFFER,a.subarray(0,n*z),gl.DYNAMIC_DRAW)}}
  to(fill,now){
    this.snap();const was=this.live,{p1,c1,s,p0,c0}=this;let hi=0;
    const put=(i,x,y,z,c,a)=>{if(i>=CAP)return;const j=2*i,m=4*i;p1[j]=x;p1[j+1]=y;s[j+1]=z;c1[m]=c[0];c1[m+1]=c[1];c1[m+2]=c[2];c1[m+3]=a*255;if(i>=hi)hi=i+1};
    const o=fill(put)||{};
    for(let i=was;i<hi;i++){ // new dots split off old ones, or rise from below when there are none
      if(was&&!o.rise){const q=i%was;p0[2*i]=p0[2*q];p0[2*i+1]=p0[2*q+1];s[2*i]=s[2*q]}else{p0[2*i]=fr(this.r[i]*97.1)*W;p0[2*i+1]=H*(1.05+fr(this.r[i]*41.7)*.5);s[2*i]=s[2*i+1]}
      for(let z=0;z<3;z++)c0[4*i+z]=c1[4*i+z];c0[4*i+3]=o.rise?c1[4*i+3]:0}
    for(let i=hi;i<was;i++){p1[2*i]=p0[2*i]+(this.r[i]-.5)*30;p1[2*i+1]=p0[2*i+1]+(o.fall||0)*(.4+this.r[i]);s[2*i+1]=s[2*i];for(let z=0;z<3;z++)c1[4*i+z]=c0[4*i+z];c1[4*i+3]=0}
    this.live=hi;this.n=Math.max(hi,was);this.sg=o.sg??.4;this.sw=o.sw??.45;this.dr=RM||now?0:(o.dr??.35);this.dur=o.dur??1500;this.t=now||RM?1:0;this.up();this.dirty=true}
  draw(dt){
    this.tm+=dt/1000;const mv=this.t<1;if(mv)this.t=Math.min(1,this.t+dt/this.dur);if(!mv&&!this.dirty&&!(this.dr&&this.live&&!paused))return;this.dirty=mv;
    if(this.gl){const g=this.gl,u=this.u;g.clear(g.COLOR_BUFFER_BIT);g.uniform1f(u.t,this.t);g.uniform1f(u.tm,this.tm%6283);g.uniform1f(u.dr,this.dr*Math.min(1,this.w/400));g.uniform1f(u.sg,this.sg);g.uniform1f(u.sw,this.sw);g.uniform1f(u.dp,this.dp);g.uniform2f(u.rs,this.w,this.h);g.drawArrays(g.POINTS,0,this.t<1?this.n:this.live);return}
    this.dr=0;const{p0,p1,c0,c1,s,r,dp,cv}=this;this.g2.clearRect(0,0,cv.width,cv.height); // no WebGL: slower, same picture
    stamp(this.g2,cv.width,cv.height,this.t<1?this.n:this.live,i=>{const k=this.t<1?this.k(i):1,j=2*i,m=4*i,a=(c0[m+3]+(c1[m+3]-c0[m+3])*k)/255;if(a<.01)return;
      const dx=p1[j]-p0[j],dy=p1[j+1]-p0[j+1],b=k<1?(fr(r[i]*17.3)-.5)*this.sw*Math.sin(k*Math.PI):0,q=v=>c0[m+v]+(c1[m+v]-c0[m+v])*k;return[(p0[j]+dx*k-dy*b)*dp,(p0[j+1]+dy*k+dx*b)*dp,(s[j]+(s[j+1]-s[j])*k)*dp,q(0),q(1),q(2),a]})}
}

/* ---------- layout helpers. `stage` is the visible one, or the hidden one while an image is being saved ---------- */
let stage=$('#stage'),W=0,H=0,u=0;
let T,N=0,K=1,day,tod; // likes: minutes since 1 January, how many are drawn, likes per dot
const box=el=>{const a=stage.getBoundingClientRect(),b=el.getBoundingClientRect(),z=a.width?W/a.width:1;return{x:(b.left-a.left)*z,y:(b.top-a.top)*z,w:b.width*z,h:b.height*z}};
const sec=k=>$(`.s[data-k=${k}]`,stage), fld=k=>box($('.field',sec(k)));
const lab=(k,x,y,t,c='')=>{const e=document.createElement('span');e.className='ax '+c+(stage.classList.contains('still')?' ns':'');e.textContent=t;e.style.left=x+'px';e.style.top=y+'px';e.style.setProperty('--i',6);$('.field',sec(k)).append(e);return e};
const wipe=k=>$$('.ax',sec(k)).forEach(e=>e.remove());
const dz=(n,z,max)=>Math.min(max,z*Math.sqrt(50000/Math.max(1,n)));       // dot size that keeps the same ink with fewer dots
const every=(n,lim)=>Math.max(1,Math.ceil(n/lim)), tidy=(n,lim)=>{for(let p=1;;p*=10)for(const k of [1,2,5])if(n/(k*p)<=lim)return k*p};                          // 1 dot = this many things
const A0=()=>R.from, AN=()=>R.days-R.from;
const xDay=d=>(d-A0())/AN();
const finger=(put,x,y,w,h,z,c,a)=>{const g=prng(3);for(let i=0;i<N;i++)put(i,x+(day[i]-A0()+1+g())/(AN()+1)*w,y+tod[i]*h,z,c,a)};
const months=(k,x,w,y)=>{for(let m=0;m<12;m++){const a=Math.max(M0[m],A0()),b=Math.min(M0[m]+MD[m],R.days);if(b-a<Math.min(12,AN()*.2))continue;const p=xDay((a+b)/2)*w,wide=(b-a)/AN()*w;lab(k,x+p,y,wide>9*u?MN[m].slice(0,3):MN[m][0],'c')}};
const disc=(put,i0,n,x,y,c,z,col,a)=>{for(let i=0;i<n;i++){const r=c*Math.sqrt(i+.5),t=i*GA;put(i0+i,x+r*Math.cos(t),y+r*Math.sin(t),z,typeof col==='function'?col(r*Math.cos(t),r*Math.sin(t),i):col,a)}};
const STEPS=[50,65,80,100,125,150];
function lettering(t,w,h,weight=900){ // the word, stretched along the font's width axis to fill a box; then which pixels are ink
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});let best=null;
  for(const s of STEPS){x.font=`${weight} 200px ${FONTS.name(s)},Fam,sans-serif`;const m=x.measureText(t),iw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,ih=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,q=Math.abs(Math.log(iw/ih/(w/h)));if(!best||q<best.q)best={q,s,iw,ih,l:m.actualBoundingBoxLeft,a:m.actualBoundingBoxAscent}}
  c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));let sx=c.width/best.iw,sy=c.height/best.ih;const lo=Math.min(sx,sy);if(sx>lo*1.6)sx=lo*1.6;if(sy>lo*1.6)sy=lo*1.6;
  x.font=`${weight} 200px ${FONTS.name(best.s)},Fam,sans-serif`;x.setTransform(sx,0,0,sy,(c.width-best.iw*sx)/2+best.l*sx,(c.height-best.ih*sy)/2+best.a*sy);x.fillText(t,0,0);
  const W=c.width,H=c.height,d=x.getImageData(0,0,W,H).data;return{W,H,in:(x,y)=>{x|=0;y|=0;return x>=0&&y>=0&&x<W&&y<H&&d[4*(y*W+x)+3]>127},px:()=>{const o=[];for(let i=0;i<W*H;i++)if(d[4*i+3]>127)o.push(i);return o}}}
const aspect=t=>{const x=document.createElement('canvas').getContext('2d');x.font=`900 200px ${FONTS.name(65)},Fam,sans-serif`;const m=x.measureText(t);return(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)};
const honeycomb=(M,n,exact=true)=>{const at=s=>{const o=[];for(let q=0,y=s/2;y<M.H;y+=s*.866,q++)for(let x=(q%2?s:s/2);x<M.W;x+=s)if(M.in(x,y))o.push([x,y]);return o};let lo=.8,hi=60;for(let q=0;q<22;q++){const m=(lo+hi)/2;at(m).length>n?lo=m:hi=m}const p=at(lo),rn=prng(4);while(exact&&p.length>n)p.splice(rn()*p.length|0,1);return{p,s:lo}};
const pack=(w,h,mx,cw)=>{let sp=0,m=1;for(let q=1;q<60;q++){const s=Math.min(w/q,h/Math.ceil(mx/q));if(s>sp){sp=s;m=q}}return[sp,m]}; // columns that make the dots as big as possible

const LAY={
count(put){const n=Math.min(LIM,Math.ceil(tally/Math.max(1,Math.ceil(tally/60000))));const c=Math.min(1.5*u,W*.56/Math.sqrt(Math.max(900,n)));disc(put,0,n,W/2,H*.56,c,c*1.25,i=>C.gold,.95);return{dr:.4,dur:600,sg:.3,rise:true}},

cover(put){const r=fld('cover'),gap=2.4*u,h=(r.h-gap)/2,g=prng(1),y=String(R.y),A=lettering(y.slice(0,2),r.w,h),B=lettering(y.slice(2),r.w,h);
  if(N<3600){const m=Math.max(N,1500)>>1,a=honeycomb(A,m,false),b=honeycomb(B,m,false);a.p.forEach((p,i)=>put(i,r.x+p[0],r.y+p[1],a.s*.86,C.blush,.95));b.p.forEach((p,i)=>put(a.p.length+i,r.x+p[0],r.y+h+gap+p[1],b.s*.86,C.gold,.95));return{dr:.6,dur:1900,sg:.5}}
  const pa=A.px(),pb=B.px(),z=dz(N,.3*u,1.3*u);for(let i=0;i<N;i++){const b=i%2,m=b?B:A,p=b?pb:pa,q=p[g()*p.length|0];put(i,r.x+q%m.W+g(),r.y+(b?h+gap:0)+(q/m.W|0)+g(),z,b?C.gold:C.blush,.92)}
  return{dr:1.3,dur:1900,sg:.5}},

minutes(put){const k='minutes',r=fld(k),g=prng(2),cell=[];wipe(k);let c,F,tot;
  if(R.minutes>=1440){ // whole days on a calendar
    let best={c:0};for(const cols of [3,4,6]){const rows=12/cols,lh=5.4*u,gx=4*u,gy=3*u,c=Math.min((r.w-gx*(cols-1))/(cols*7),(r.h-gy*(rows-1)-lh*rows)/(rows*6));if(c>best.c)best={c,cols,rows,lh}}
    ({c}=best);const{cols,rows,lh}=best,gy=Math.min(8*u,(r.h-rows*(lh+6*c))/(rows-1)),mw=7*c,sx=(r.w-mw*cols)/(cols-1),th=rows*(lh+6*c)+gy*(rows-1),y0=(r.h-th)/2,dow=(new Date(Date.UTC(R.y,0,1)).getUTCDay()+6)%7;
    for(let m=0;m<12;m++){const x=(m%cols)*(mw+sx),y=y0+(m/cols|0)*(lh+6*c+gy),f=(dow+M0[m])%7;lab(k,x,y,MN[m].slice(0,3));for(let d=0;d<MD[m];d++)cell.push([r.x+x+(d+f)%7*c,r.y+y+lh+((d+f)/7|0)*c])}
    F=Math.floor(R.minutes/1440);tot=R.full}
  else{const hrs=R.minutes>=60,cols=hrs?6:10;tot=hrs?24:60;F=hrs?Math.floor(R.minutes/60):R.minutes;const rows=tot/cols;c=Math.min(r.w/cols,(r.h-6*u)/rows);const x0=(r.w-c*cols)/2,y0=(r.h-c*rows)/2;for(let i=0;i<tot;i++)cell.push([r.x+x0+(i%cols)*c,r.y+y0+(i/cols|0)*c]);lab(k,x0,y0-5*u,hrs?'24 hours':'60 minutes')}
  F=Math.max(1,Math.min(F,tot));const p=c*.08,m=Math.ceil(N/F),q=Math.ceil(Math.sqrt(m)),st=(c-2*p)/q;
  for(let i=0;i<N;i++){const f=Math.min(F-1,i*F/N|0),j=i-Math.ceil(f*N/F),e=cell[f];put(i,e[0]+p+(j%q+.5+(g()-.5)*.7)*st,e[1]+p+((j/q|0)+.5+(g()-.5)*.7)*st,Math.min(st*1.12,c*.5),C.garnet,.92)}
  for(let j=F,i=N;j<tot;j++,i++)put(i,cell[j][0]+c/2,cell[j][1]+c/2,c*(tot>99?.34:.2),C.night,tot>99&&j>=R.days?.2:.5);
  return{dr:0,dur:1500}},

likes(put){const k='likes',r=fld(k),L=14*u,B=5*u,x=r.x+L,w=r.w-L,h=r.h-B;wipe(k);finger(put,x,r.y,w,h,dz(N,.31*u,1.5*u),C.rose,.8);
  ['6 am','noon','6 pm','midnight','6 am'].forEach((t,i)=>lab(k,0,i/4*h,t,'m'));months(k,L,w,h+1.8*u);
  return{dr:.25}},

clock(put){const k='clock',r=fld(k),g=prng(5),cx=r.x+r.w/2,cy=r.y+r.h/2,B=N>8000?144:72,ct=new Uint16Array(B);wipe(k);
  const bn=i=>Math.min(B-1,((tod[i]+.25)%1)*B|0);let mx=0;for(let i=0;i<N;i++)mx=Math.max(mx,++ct[bn(i)]);
  const near=c=>{let m=0;for(let j=-4;j<5;j++)m=Math.max(m,ct[(Math.round(c*B)+j+B)%B]/mx);return m}, r0=21.8*u, side=Math.max(near(.25),near(.75),.01); // leave room beside the ring for “6 am” and “6 pm”
  const Z=Math.min(r.w/2+5*u,r.h/2-4*u,r0+(37*u-r0)/side), out=b=>r0+(Z-r0)*ct[b]/mx, z=dz(N,.3*u,1.3*u);
  for(let i=0;i<N;i++){const b=bn(i),q=out(b),rr=Math.sqrt(r0*r0+g()*(q*q-r0*r0)),t=(b+g())/B*TAU-Math.PI/2,n=b>=B*.9166||b<B/6;put(i,cx+rr*Math.cos(t),cy+rr*Math.sin(t),z,n?C.gold:C.sky,.85)}
  const av=c=>r0+(Z-r0)*near(c)+3*u;
  lab(k,r.w/2,r.h/2-av(0),'midnight','c m');lab(k,Math.min(r.w/2+av(.25)-1*u,r.w-5*u),r.h/2,'6 am','m');lab(k,r.w/2,r.h/2+av(.5),'noon','c m');lab(k,Math.max(r.w/2-av(.75)+1*u,5*u),r.h/2,'6 pm','r m');
  return{dr:.3}},

reels(put){const k='reels',r=fld(k),Q=R.reels,q=every(Q.n,24000),B=Q.bars.map(b=>[Math.round(b[0]/q),Math.round(b[1]/q)]),cw=r.w/B.length,mx=Math.max(1,...B.map(b=>b[0]));wipe(k);r.h-=5*u;
  lab(k,0,r.h+1.8*u,date(Q.a));if(B.length>2)lab(k,r.w,r.h+1.8*u,date(Q.b),'r');const[sp,m]=pack(cw*.86,r.h,mx);let i=0;
  B.forEach(([n,l],d)=>{for(let j=0;j<n;j++,i++){const lk=Q.liked!==null&&j<l;put(i,r.x+d*cw+(cw-m*sp)/2+(j%m+.5)*sp,r.y+r.h-((j/m|0)+.5)*sp,sp*.9,lk?C.gold:C.blush,lk?1:.76)}});return{dr:0,fall:.5*H,sg:.55}},

total(put){const k='total',r=fld(k),Q=R.reels,Y=Q.year,A=A0(),n=AN(),g=prng(14),q=every(Y.n,LIM-400),h=r.h-5*u,cw=r.w/n;wipe(k);months(k,0,r.w,h+1.8*u);
  // a dot for every reel, piled up on its day: gold ones are in the file, the rest is the estimate
  const cnt=d=>{const b=Q.bars[d-Q.a];return b?b[0]:0}, all=[],sm=[];for(let d=A;d<R.days;d++)all.push(Y.by[d]+cnt(d));
  for(let i=0;i<n;i++){let s=0,c=0;for(let j=Math.max(0,i-10);j<=Math.min(n-1,i+10);j++){const w=11-Math.abs(i-j);s+=all[j]*w;c+=w}sm.push(s/c)}
  const mx=Math.max(...sm),area=sm.reduce((a,x)=>a+x/mx*h*cw,0),z=Math.max(.2*u,Math.min(2.4*u,Math.sqrt(area*.7/(Y.n/q))));let i=0,owe=0;
  const drop=(d,m,c,a)=>{const top=Math.max(z,sm[d]/mx*h);for(let j=0;j<m;j++)put(i++,r.x+(d+g())*cw,r.y+h-z/2-g()*(top-z),z,c,a)};
  for(let d=0;d<n;d++){owe+=cnt(A+d)/q;const m=Math.round(owe);owe-=m;drop(d,m,C.gold,.95)}
  const est=sm.map((x,d)=>Math.max(0,x-cnt(A+d))*(Y.by[A+d]>0?1:0)), f=est.reduce((a,x)=>a+x,0), want=(Y.n-Q.n)/q;owe=0;
  for(let d=0;d<n;d++){owe+=est[d]/f*want;const m=Math.round(owe);owe-=m;drop(d,m,C.blush,.72)}
  return{dr:.15,sg:.6,dur:2100}},

phases(put){const k='phases',r=fld(k),g=prng(9),P=R.phases,L=[...P.list,...(P.calm?[P.calm]:[])],n=L.length,ax=5.4*u,last=P.calm?24*u:0,rh=(r.h-ax-last)/P.list.length,used=new Uint8Array(N);wipe(k);let ex=N;
  const X=t=>r.x+xDay(t/1440)*r.w;months(k,0,r.w,0);
  L.forEach((p,q)=>{const calm=P.calm&&q===n-1,y=r.y+(calm?r.h-last:ax+q*rh),md=X(T[p.ix[p.ix.length>>1]])-r.x,big=Math.min(1.5*u,.8*u*Math.sqrt(Math.max(1,160/p.ix.length))),sh=calm?4.2*u:Math.min(3.4*u,rh*.24),sy=calm?y+last-2.4*u:y+Math.min(rh*.72,rh-2.6*u);
    p.ix.forEach(i=>{let j=Math.floor(i/K);if(used[j])j=ex++;else used[j]=1;put(j,X(T[i]),sy+(g()-.5)*sh,calm?.66*u:big,calm?C.royal:C.garnet,.72)});
    const e=lab(k,0,y-r.y+(calm?0:rh*.02),cut(p.name,24),'ph');e.style.setProperty('--i',q+1);
    if(calm){e.classList.add('wide');fit(e,r.w,13*u,15*u)}else{e.style.fontSize=Math.min(6.8*u,rh*.46)+'px';let w=e.offsetWidth;if(w>r.w){e.style.fontSize=parseFloat(e.style.fontSize)*r.w/w+'px';w=r.w}e.style.left=Math.max(0,Math.min(r.w-w,md-w/2))+'px'}});
  for(let i=0;i<N;i++)if(!used[i])put(i,X(T[i*K]),r.y+g()*r.h,.3*u,C.garnet,0);return{dr:.2}},

creators(put){const mx=R.top[0].n,q=every(R.top.reduce((a,t)=>a+t.n,0),9000);let i=0;$$('.clus',sec('creators')).forEach((e,j)=>{const b=box(e),n=Math.max(1,Math.round(R.top[j].n/q)),c=b.h/2/Math.sqrt(n);disc(put,i,n,b.x+b.w/2,b.y+b.h/2,c,c*1.62,j?C.night:C.garnet,1);i+=n});return{dr:.35,sg:.3,dur:1300}},

dealers(put){const L=R.shared.list,mx=L[0].n,q=every(mx,6000),li=$$('.bars i',sec('dealers')),b0=box(li[0]);let sp=0,m=1;for(let v=2;v<44;v++){const s=Math.min(b0.h/v,b0.w/Math.ceil(mx/q/v),1.9*u);if(s>sp*1.001){sp=s;m=v}}
  let i=0;li.forEach((e,j)=>{const b=box(e),n=Math.max(1,Math.round(L[j].n/q)),l=Math.round(L[j].liked/q);for(let v=0;v<n;v++,i++)put(i,b.x+((v/m|0)+.5)*sp,b.y+(v%m+.5)*sp,sp*.9,v<l?C.gold:C.sky,v<l?1:.85)});return{dr:0,fall:.5*H,sg:.55}},

word(put){const r=fld('word'),v=R.word[pickW],as=aspect(v.w),w=r.w,h=Math.min(r.h,w/as*1.5,r.w*.9),q=every(v.n,9000),wt=v.w.length>7?640:v.w.length>4?560:800,M=lettering(v.w,w,h,wt),o=honeycomb(M,Math.round(v.n/q)),y0=r.y+(r.h-h)/2;
  o.p.forEach((p,i)=>put(i,r.x+p[0],y0+p[1],o.s*.84,C.gold,1));return{dr:.4,sg:.6,dur:1700}},

emoji(){return{dr:0}},

inbox(put){const k='inbox',r=fld(k),P=R.inbox.people,n=P.length,q=P.map(p=>Math.sqrt(p.n/P[0].n)),lb=10.6*u,gp=4*u,top=r.y,av=r.h+3*u,rn=prng(6);wipe(k);
  const it=P.map((p,i)=>{const e=lab(k,0,0,who(p.name),'nmx c'),f=lab(k,0,0,num(p.n),'c');return{e,f,n:p.n,q:q[i],lw:Math.max(e.offsetWidth,f.offsetWidth),name:e}});
  const fits=(o,Z)=>2*Z*o.q>Math.max(26*u,o.lw*1.4), tot=P.reduce((a,p)=>a+p.n,0),per=every(tot,LIM), inside=(o,Z)=>Z<.36*u*Math.sqrt(P[0].n/per)&&o.row.every(p=>fits(p,Z)); // names go inside a row of circles when there is room in all of them and the dots are dense enough to read on
  let best=null; // try every way to split five people into rows, keep the one with the biggest circles
  for(let mask=0;mask<1<<(n-1);mask++){const rows=[[it[0]]];for(let i=1;i<n;i++){if(mask>>(i-1)&1)rows.push([]);rows[rows.length-1].push(it[i])}
    rows.forEach(w=>w.forEach(o=>o.row=w));
    const need=Z=>{let h=gp*(rows.length-1);for(const w of rows){if(w.reduce((a,o)=>a+Math.max(2*Z*o.q,inside(o,Z)?0:o.lw),0)+gp*(w.length-1)>r.w+1.2*u)return 1e9;h+=Math.max(...w.map(o=>2*Z*o.q+(inside(o,Z)?0:lb)))}return h};
    let lo=0,hi=W/2;for(let i=0;i<18;i++){const m=(lo+hi)/2;need(m)<=av?lo=m:hi=m}if(!best||lo>best.Z*1.02)best={Z:lo,rows,h:need(lo)}}
  best.rows.forEach(w=>w.forEach(o=>o.row=w));const{Z,rows}=best,spare=Math.max(0,av-best.h);let y=top+spare*.55,i=0;
  for(const w of [...rows].reverse()){const big=Math.max(...w.map(o=>2*Z*o.q)),hh=Math.max(...w.map(o=>2*Z*o.q+(inside(o,Z)?0:lb))),ws=w.map(o=>Math.max(2*Z*o.q,inside(o,Z)?0:o.lw)),free=r.w-ws.reduce((a,b)=>a+b,0),sp=w.length>1?Math.min(free/(w.length-1),w.length>2?9*u:7*u):0;let x=r.x+(free-sp*(w.length-1))/2;
    w.forEach((o,j)=>{const Q=Z*o.q,cx=x+ws[j]/2,cy=y+big-Q,m=Math.round(o.n/per),c=Q/Math.sqrt(Math.max(1,m)),col=o===it[0]?C.garnet:C.royal,z=Math.min(1.7*u,Math.max(.26*u,c*1.55)),a=c*1.55<.26*u?.88:.95;
      for(let v=0;v<m;v++,i++){const d=Q*Math.sqrt((v+.5)/m),t=v*GA;put(i,cx+d*Math.cos(t)+(rn()-.5)*c*.7,cy+d*Math.sin(t)+(rn()-.5)*c*.7,z,col,a)}
      const s=o.e.style,f=o.f.style;s.left=f.left=cx-r.x+'px';if(inside(o,Z)){const big1=Math.min(19*u,2*Q*.8/o.lw*4.6*u);o.e.className='ax c xl'+(o.e.classList.contains('ns')?' ns':'');o.f.className='ax c xls'+(o.f.classList.contains('ns')?' ns':'');s.fontSize=big1+'px';const e=o.e.offsetWidth;if(e>2*Q*.82)s.fontSize=big1*2*Q*.82/e+'px';const fs=parseFloat(s.fontSize);f.fontSize=Math.max(3.2*u,Math.min(5*u,fs*.34))+'px';s.top=cy-r.y-fs*.2+'px';f.top=cy-r.y+fs*.62+'px';if(2*Q>62*u)o.f.textContent=some(o.n,'message')}
      else{s.top=y+big-r.y+1.6*u+'px';f.top=y+big-r.y+6.9*u+'px'}x+=ws[j]+sp});
    y+=hh+gp+spare*.2/rows.length}
  return{dr:.15,dur:1800}},

chat(put){const k='chat',r=fld(k),A=R.chat.me,B=R.chat.them,L=9*u,m0=day2(A0())[1],m1=day2(R.days-1)[1],rows=m1-m0+1,cw=(r.w-L)/31,rh=Math.min(r.h/rows,22*u),y0=r.y+(r.h-rh*rows)/2,g=prng(8),q=every(R.chat.n,LIM-400);wipe(k);let mx=1;for(let d=0;d<R.days;d++)mx=Math.max(mx,A[d]+B[d]);
  const z=Math.min(cw*.5,dz(R.chat.n/q,.4*u,1.4*u));let i=0;
  for(let m=m0;m<=m1;m++){lab(k,0,y0-r.y+(m-m0+1)*rh-3*u,MN[m].slice(0,3));for(let j=0;j<MD[m];j++){const d=M0[m]+j;if(d>=R.days||d<A0())continue;const a=A[d],n=a+B[d],x=r.x+L+j*cw,y=y0+(m-m0+1)*rh,ph=rh*.94/mx;
    for(let v=0,c=Math.ceil(n/q);v<c;v++,i++){const me=v<a/q,y1=me?0:a*ph,hh=(me?a:B[d])*ph;put(i,x+cw*.1+g()*cw*.8,y-y1-g()*Math.max(hh,z)-z/2,z,me?C.gold:C.blush,.85)}
    if(!n)put(i++,x+cw/2,y-.4*u,.5*u,C.blush,.5)}}
  return{dr:0,dur:1700}},

nick(){return{dr:0,fall:.4*H}},

posted(put){const s=sec('posted'),P=R.posted,e=$('.one',s);if(!e)return{dr:0,fall:.4*H};const r=box($('.field',s)),o=box(e);
  // the same dot, the same spacing: what came in against what went out. Without like counts, your posts against the ones you liked
  const known=P.likes!==null,inn=known?P.likes:P.n,out=R.likes,q=tidy(Math.max(known?inn:0,out),6500),qi=known?q:1,g=prng(11),st=Math.min(Math.sqrt(r.w*r.h/(out/q)),Math.sqrt(o.w*o.h/Math.max(1,inn/qi)),2.6*u)*.985;
  const lay=(n,b,col,i0)=>{const c=Math.floor(b.w/st);for(let i=0;i<n;i++)put(i0+i,b.x+(i%c+.5+(g()-.5)*.24)*st,b.y+((i/c|0)+.5+(g()-.5)*.24)*st,st*.84,col,.95);return n};
  const a=lay(Math.max(1,Math.round(out/q)),r,C.garnet,0);lay(Math.max(inn?1:0,Math.round(inn/qi)),o,C.royal,a);return{dr:0}},

type(put){const r=fld('type'),g=prng(12),N_=Math.min(30000,Math.max(N,3000)),Z=Math.min(r.w/2,r.h/2)*.97,cx=r.x+r.w/2,cy=r.y+r.h/2,sun=R.adj==='Sunrise'||R.adj==='Lunch-Break',dusk=R.adj==='After-Work'||R.adj==='Prime-Time',z=dz(N_,.28*u,1.1*u);let i=0;
  if(sun||dusk){const cyy=dusk?cy+Z*.42:cy,S=Z*(dusk?.62:.55);
    while(i<N_){if(g()<.62){const t=g()*TAU,q=Math.sqrt(g())*S,y=q*Math.sin(t);if(dusk&&y>0)continue;put(i++,cx+q*Math.cos(t),cyy+y,z,C.gold,.95)}
      else if(dusk&&g()<.5){const y=Math.pow(g(),1.4)*Z*.55,w=S*(1-y/Z)*(.45+.55*Math.abs(Math.sin(y/Z*26)));put(i++,cx+(g()*2-1)*w,cyy+2*u+y,z,C.rose,.85*(1-y/Z))}
      else{const n=20,t=(Math.floor(g()*n)+.5+(g()-.5)*.24)/n*TAU,q=S*1.14+g()*(Math.floor(t/TAU*n)%2?.62:.38)*(Z-S*1.0),y=q*Math.sin(t);if(dusk&&y>0)continue;put(i++,cx+q*Math.cos(t),cyy+y,z,C.gold,.85)}}
    return{dr:.3,dur:1800}}
  const cr=[[-.3,-.35,.2],[.28,-.12,.15],[-.12,.28,.24],[.4,.42,.12],[-.58,.12,.11],[.1,-.62,.1],[.62,-.3,.08]];
  while(i<N_){const x=g()*2-1,y=g()*2-1,q=x*x+y*y;if(q>1)continue;const h=Math.sqrt(1-q);let p=.05+Math.pow(Math.max(0,-.72*x-.42*y+.55*h),1.15)*1.05;for(const[a,b,s]of cr){const d=Math.hypot(x-a,y-b)/s;if(d<1)p*=.42;else if(d<1.14)p*=1.3}if(g()>p)continue;put(i++,cx+x*Z,cy+y*Z,z,C.gold,.85)}
  return{dr:.3,dur:1800}},

sum(put){const r=fld('sum');finger(put,r.x,r.y+2*u,r.w,r.h-5*u,dz(N,.27*u,1.2*u),C.blush,.85);return{dr:.25}}
};

/* ---------- what each slide says. A slide that returns nothing is left out ---------- */
let hide=false,pickW=0;const alias=new Map();
const who=n=>{if(!hide)return cut(n,16);if(!alias.has(n))alias.set(n,'Friend '+(alias.size+1));return alias.get(n)}, WHO=n=>esc(who(n));
const hero=(t,h=27,m='')=>`<p class="fit hero" data-h="${h}"${m}>${t}</p>`, t=s=>`<p class="t">${s}</p>`, h2=s=>`<h2 class="t">${s}</h2>`, b=(s,c='')=>`<p class="b ${c}">${s}</p>`, n_=s=>`<p class="n">${s}</p>`, F='<div class="field gap3"></div>', gold='<span class="key gold"></span>';
const about=x=>{const p=10**Math.max(0,Math.floor(Math.log10(Math.max(1,x)))-1);return num(Math.round(x/p)*p)}; // two figures: an estimate shouldn't look exact
const dotIs=(q,one,many)=>q>1?` Each dot is ${num(q)} ${many}.`:'';
const outOf=(a,n)=>{const r=a/n;return r>=.95?'nearly all of them':r>.55?'more than half of them':r>.45?'about half of them':r>=.04?`about one in every ${Math.round(1/r)}`:''};
const SITE='insta.lothnic.dev', SIG=`<p class="sig"><a class="lot" href="https://lothnic.dev" target="_blank" rel="noopener" aria-label="lothnic">LOTH<span class="flip">N</span>IC</a><span>${SITE}</span></p>`; // signs the last slide and every saved picture
const SLIDES=[
['cover','garnet',0,()=>`<h1 class="fit" data-h="11.5">Instagram Wrapped</h1><div class="field"></div><div class="foot">${b((R.name||R.user?esc(cut(R.name||'@'+R.user,26))+'<br>':'')+span(R.from,R.days-1))}<button class="pill" data-go="next">Start</button></div>`],
['minutes','gold',9,()=>{const m=R.minutes,d=m/1440,e=new Date(Date.UTC(R.y,0,1)+m*6e4),end=`${e.getUTCDate()}\u00a0${MN[e.getUTCMonth()]}`;
  return h2('You spent at least')+hero(num(m))+t('minutes on Instagram')+F+b(m>=1440?`That’s ${some(Math.floor(d),'day')}. Start at midnight on 1\u00a0January, never stop, and you’d look up on ${end}.`:m>=60?`That’s ${some(Math.floor(m/60),'hour')}. Start at midnight and you’d look up at ${oclock(m)}.`:'Less than an hour, all year.')+n_('Only counts minutes when you tapped or typed something. Silent scrolling leaves no trace.')}],
['likes','night',9,()=>{const n=R.t.length,every=AN()*1440/n,per=n/AN(),when=AN()>=360?', all year':'';
  const pace=every<1.5?`That’s about ${num(1/every)} a minute, day and night${when}.`:every<=90?`That’s one every ${num(every)} minutes, day and night${when}.`:per>=1.5?`That’s ${num(per)} a day${when}.`:`That’s one every ${num(Math.max(1,1/per))==='1'?'day':num(1/per)+' days'}.`;
  return R.base==='likes'?h2('You liked')+hero(num(n))+t('posts')+F+b((K>1?`Every dot is ${K} of them. `:'Every dot is one of them. ')+pace):h2('You tapped, typed or posted')+hero(num(n))+t('times')+F+b((K>1?`Every dot is ${K} of them. `:'Every dot is one of them. ')+pace)}],
['clock','royal',9,()=>{const q=R.night,D='Dots are your '+(R.base==='likes'?'likes':'taps')+', by time of day.';
  if(!q){const h=R.hours.indexOf(Math.max(...R.hours)),c=clock(h*60),s=R.hours.reduce((a,x)=>a+x,0);return h2('Your busiest hour')+`<div class="field"><p class="mid"><span class="fit hero" data-h="19" data-w="30">${h%12||12}</span><span class="t">${c[1]}</span></p></div>`+b(`${num(R.hours[h]/s*100)}% of everything you did here happened between ${oclock(h*60).replace(':00','')} and ${oclock(h*60+60).replace(':00','')}.`)+n_(D)}
  const c=clock(q.last),mv=q.early&&q.recent&&((q.recent[1]-q.early[1]+2160)%1440)-720,line=q.late>=10?`On ${num(q.late)} nights you were still going between 3 and 5 am.`:Math.abs(mv)>=30?`In ${MN[q.early[0]]} it was ${oclock(q.early[1])}, in ${MN[q.recent[0]]} ${oclock(q.recent[1])}.`:'';
  return h2('Your usual last tap of the night')+`<div class="field"><p class="mid"><span class="fit hero" data-h="17" data-w="${c[0].length>4?33:36}">${c[0]}</span><span class="t">${c[1]}</span></p></div>`+b(`First tap of the day: ${oclock(q.first)}. ${line}`)+n_(D)}],
['reels','garnet',9,()=>{const q=R.reels;if(!q)return;const w=q.what,l=q.liked;const d=q.bars.length,o=l?outOf(l,q.n):'';
  return h2(`From ${span(q.a,q.b)} you watched`)+hero(num(q.n))+t(w)+F+b(`That’s ${num(q.n/d)} a day.${l?` You liked ${gold}${num(l)}${o?', '+o:''}.`:''}${dotIs(every(q.n,24000),0,w)}`)+(d<46&&AN()>d+20?n_('Instagram only hands over the last few weeks of this.'):'')}],
['total','garnet',11,()=>{const q=R.reels,y=q&&q.year;if(!y)return;const yr=AN()>=300;
  return h2(yr?'That makes your year about':`Since ${date(R.from)}, that makes about`)+hero(about(y.n))+t('reels')+F+b(`Only the ${gold}gold part is in your file. The rest is an estimate: ${y.byLikes?`you like ${num(y.share*100)}% of the reels you watch, and you liked ${num(y.liked)} ${yr?'this year':'in that time'}.`:`${some(y.here,'day')} here, at ${num(y.perDay)} reels a day.`}${dotIs(every(y.n,LIM-400),0,'reels')}`)
    +(y.byLikes?n_(`Going by the days you were here gives ${about(y.byDays)===about(y.byLikes)?'the same':about(y.byDays)+'. This is the middle of the two'}.`):'')}],
['phases','snow',12,()=>{const p=R.phases;if(!p)return;return h2(p.kind==='tag'?'Your year came in phases':'You went through phases')+'<div class="field gap2"></div>'+b(p.calm?(p.kind==='tag'?`${esc(cut(p.calm.name,24))} was not a phase.`:`${esc(cut(p.calm.name,24))} was there all along.`):'Each dot is a like, on the day you gave it.')}],
['creators','gold',10,()=>{const p=R.top;if(p.length<3)return;const mx=p[0].n,sum=p.reduce((a,x)=>a+Math.sqrt(x.n/mx),0),big=Math.min(30,112/sum);
  return h2(`You liked posts from ${some(R.creators,'creator')}. These ${['three','four','five'][p.length-3]} got the most.`)+`<ol class="top5">${p.map((x,i)=>`<li><i class="clus" style="height:${(big*Math.sqrt(x.n/mx)).toFixed(2)}cqw"></i><div>${i?`<b class="nm">${esc(cut(x.name,26))}</b>`:`<b class="fit" data-h="11" data-w="50">${esc(cut(x.name,22))}</b>`}<span class="b">${some(x.n,'like')}</span></div></li>`).join('')}</ol>`}],
['dealers','royal',11,()=>{const s=R.shared,p=s.list.filter(x=>x.n>=5);if(p.length<2)return;s.list=p;
  return h2(`People sent you ${some(s.in,'reel')}. You liked ${gold}${num(s.liked)}.`)+`<ol class="bars" style="--bh:${p.length>3?11:15}cqw">${p.map(x=>`<li><p><span>${WHO(x.name)}</span><span>${num(x.n)}</span></p><i></i></li>`).join('')}</ol>`+b(s.out>=5?`You sent ${num(s.out)}.${s.fwd>=3?` The one you passed on most went to ${s.fwd} chats.`:''}`:'You sent back almost none.')}],
['word','garnet',10,()=>{const v=R.word[pickW];if(!v)return;return h2(`You typed ${some(R.words,'word')} in DMs. ${v.them?'One of them is more yours than anyone’s.':'One of them belongs only to you.'}`)+'<div class="field gap3"></div>'+b(`Every dot is a time you typed it: ${num(v.n)}. ${v.them?`You’re ${num(v.ratio)} times likelier to say it than the people you text.`:'Nobody else in your chats used it once.'}`)+(R.word.length>1?'<button class="other" data-go="word">Not that one? Show another</button>':'')}],
['emoji','night',9,()=>{const e=R.emoji,d=e.dm;if(!d.length)return;const sp=x=>`<span class="em">${COLOUR(x)}</span>`,pr=e.pair&&e.pair[0].split(' '),pub=e.pub[0];
  const a=`<div class="half a">${h2('You in DMs')}<p class="big">${COLOUR(d[0][0])}</p>${b(`<b class="num">${num(d[0][1])}</b> ${d[0][1]===1?'time':'times'}${pr?`<br>Plus ${some(e.pair[1],'round')} of ${sp(pr[0])}${sp(pr[1])}`:''}`)}</div>`;
  if(pub)return a+`<div class="half z">${h2('You in public')}<p class="big">${COLOUR(pub[0])}</p>${b(`On <b class="num">${num(pub[1])}</b> of your ${some(e.comments,'comment')}${pub[0]!==d[0][0]&&!e.seen&&e.comments>=30?`<br>${sp(d[0][0])} in public: never`:''}`)}</div>`;
  if(d.length>2)return a+`<div class="half z">${h2('Next in line')}<div class="more">${d.slice(1,5).map(x=>`<p><span class="em">${COLOUR(x[0])}</span><b class="num">${num(x[1])}</b></p>`).join('')}</div></div>`}],
['inbox','snow',10,()=>{const p=R.inbox;if(p.people.length<2)return;const q=every(p.people.reduce((a,x)=>a+x.n,0),LIM);return h2(`${some(p.msgs,'message')} went through your DMs`)+b(`Your top ${['two','three','four','five'][p.people.length-2]} people, to scale.${dotIs(q,0,'messages')}`,'sub')+'<div class="field gap2"></div>'}],
['chat','garnet',11,()=>{const c=R.chat;if(!c||c.days<12)return;const o=Math.round(c.oneIn),near=o<=60,st=c.streak;
  return(near?`<h2 class="fit hero" data-h="20">1 in every ${o}</h2>`+t(`minutes ${AN()>=300?'this year':'since '+date(R.from)}, you or ${WHO(c.name)} texted the other.`):h2(`You and ${WHO(c.name)} talked on`)+hero(num(c.days),24)+t(`of ${num(AN())} days`))+`<p class="b leg"><span class="key gold"></span>You<span class="key blush"></span>${WHO(c.name)}<span class="lu">messages per day</span></p><div class="field gap3"></div>`+b(`Longest streak: ${some(st[0],'day')}.${st[2]>=R.days-2?' It’s still going.':c.now?` You’re on ${c.now[0]} now.`:''}`)}],
['nick','blush',11,()=>{const p=R.nick;if(p.length<2)return;const many=new Set(p.map(x=>x.by).filter(Boolean)).size>1;
  return h2('Names you answered to')+`<ol class="nicks">${p.map(x=>{const L=x.secs===null?`Since ${date(x.t/86400)}`:`${date(x.t/86400)}, for ${lasted(x.secs)}`;return`<li><span class="b">${L}${many&&x.by?', from '+WHO(x.by):''}</span><p><b class="fit" data-h="15" data-max="16">${esc(cut(x.name,28))}</b></p></li>`}).join('')}</ol>`+(R.gave?b(`The last one you gave out: ${esc(R.gave.last)}, to ${WHO(R.gave.who)}.`):'')}],
['posted','snow',11,()=>{const p=R.posted;if(!p.n)return;const known=p.likes!==null,same=p.n===2&&known&&p.each[0]===p.each[1],times=p.n===1?'once':p.n===2?'twice':num(p.n)+' times';
  const pics=pictures.length?`<div class="prints">${pictures.map((q,i)=>`<img src="${q.src}" alt="A photo you posted" data-turn="${i?2.5:-3}">`).join('')}</div>`:'';
  const head=h2(`You posted ${times}.${same?` Both got exactly ${some(p.each[0],'like')}.`:p.n>1&&known?` Your best got ${some(Math.max(...p.each),'like')}.`:''}`)+pics;if(!R.likes)return pics?head+F:undefined;
  const r=R.likes/Math.max(1,known?p.likes:p.n),q=tidy(Math.max(known?p.likes:0,R.likes),6500);
  const two=(a,h,c,end)=>head+`<div class="give${pics?'':' tall'}">${b(`<b>${a}</b>`)}<div class="one" style="height:${h.toFixed(1)}cqw"></div>${b(`<b>${c}</b>`)}<div class="field"></div></div>`+b(end,'sub2');
  if(!known)return two(p.n===1?'Your post':'Your posts',Math.min(4+p.n*.05,24),`You liked ${num(R.likes)}`,`That’s ${num(r)} for every one of your own.${q>1?` Each red dot is ${num(q)} posts.`:''}`);
  return two(`You got ${some(p.likes,'like')}`,Math.min(r>=1?6+30/r:46,46),`You gave ${num(R.likes)}`,(!p.likes?'':r>=1.5?`${num(r)} for every one you got back.`:r>.67?'About as many as you got back.':`You got ${num(1/r)} for every one you gave.`)+dotIs(q,0,'likes'))}],
['type','night',10,()=>{const q=R.night,late=/Night|Midnight/.test(R.adj)&&q,peak=R.hours.indexOf(Math.max(...R.hours)),d=Math.max(1,AN());
  const why={one:()=>`Sends ${num(R.chat.mine/Math.max(1,R.inbox.mine)*100)}% of all messages to one person.`,sent:()=>`Passed on ${some(R.nout,'reel')}.`,likes:()=>`Hands out ${num(R.likes/d)} likes a day.`,comments:()=>`Left ${some(R.emoji.comments,'comment')}.`,groups:()=>`Spends ${num(R.inbox.groups/R.inbox.msgs*100)}% of all messages in group chats.`,posts:()=>`Never far from the share button.`,reels:()=>`Gets through ${num(R.reels.n/R.reels.bars.length)} reels a day.`,none:()=>'Nothing to excess.'}[R.why]();
  return'<div class="field"></div>'+h2('Your type this year')+hero(R.adj,19)+hero(R.noun,19)+b(`${late?`Clocks out at ${oclock(q.last)}.`:`Busiest at ${oclock(peak*60).replace(':00','')}.`} ${why}`)}],
['sum','garnet',0,()=>{const L=[];if(R.top.length>=3)L.push(['Top creators',R.top.map(x=>x.name)]);if(R.phases)L.push([R.phases.kind==='tag'?'Phases':'Also seen a lot',[...(R.phases.calm?[R.phases.calm]:[]),...[...R.phases.list].sort((a,b)=>b.n-a.n)].slice(0,5).map(x=>x.name)]);if(L.length<2&&R.inbox.people.length>1)L.push(['Top chats',R.inbox.people.map(x=>who(x.name))]);
  const est=R.reels&&R.reels.year, big=[[num(R.minutes),'minutes'],R.base==='likes'?[num(R.likes),'likes given']:[num(R.actions),'taps'],...(est?[[about(est.n),'reels or so']]:[])];
  return`<h2 class="fit" data-h="11.5">Instagram Wrapped</h2>`+t(R.first?`${esc(cut(R.first,18))}’s ${R.y}`:R.y)+`<div class="field"></div><div class="duo" style="--n:${big.length}">${big.map(([n,w])=>`<p><b class="fit" data-h="${big.length>2?10.5:12}">${n}</b><span class="b">${w}</span></p>`).join('')}</div>`+(L.length?`<div class="duo lists">${L.map(([h,l])=>`<div><h3 class="b">${h}</h3><ol>${l.map(x=>`<li>${esc(cut(x,18))}</li>`).join('')}</ol></div>`).join('')}</div>`:'')+`<p class="type">${R.adj} ${R.noun}</p><div class="acts"><button class="pill" data-go="save">Save image</button><button class="ic" data-go="first" aria-label="Start again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 14.5a7.2 7.2 0 1 0 .9-6.6L4 10.2M4 5v5.2h5.2"/></svg></button><button class="ghost" data-go="menu">More</button></div>`+SIG}],
];

/* ---------- type that stretches to the measure ---------- */
const ruler=document.createElement('span');ruler.className='ruler';ruler.setAttribute('aria-hidden','true');document.body.append(ruler);
const meas=(t,w)=>{ruler.textContent=t;ruler.style.fontStretch=w+'%';return ruler.getBoundingClientRect().width/100};
function fit(e,w,size,max=size*1.7){const x=e.textContent,a=meas(x,50),z=meas(x,150);let q;if(z*size<w){size=Math.min(w/z,max);q=150}else if(a*size>w){size=w/a;q=50}else{let lo=50,hi=150;for(let i=0;i<9;i++){q=(lo+hi)/2;meas(x,q)*size<w?lo=q:hi=q}q=lo}e.style.fontSize=size+'px';e.style.setProperty('--w',q.toFixed(1)+'%')}
function fitAll(root=stage){$$('.s .fit',root).forEach(e=>{const p=e.closest('.duo p')||e.parentElement,cs=getComputedStyle(p),full=box(p).w-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),w=e.dataset.w&&!e.closest('.duo')?e.dataset.w*u:full;fit(e,w*.995,e.dataset.h*u,e.dataset.max?e.dataset.max*u:undefined)})}

/* ---------- player ---------- */
let S=[],cur=-1,paused=false,held=false,el=0,mode='preview',tally=0,pictures=[],busy=false,visible=true,onmenu=()=>{};
const dots=new Dots($('#dots')), segs=$('#segs'), live=$('#live'), ui=$('#ui');
const secsOf=i=>{const d=+S[i].dataset.d;return mode==='preview'?(d?Math.min(d,7.5):i?9:4.2):i===S.length-1||i===0?0:d};
const dur=()=>RM||busy||!S[cur]?0:secsOf(cur)*1000;
const seg=()=>[...segs.children].forEach((e,i)=>e.style.setProperty('--p',i<cur?1:i>cur?0:dur()?Math.min(1,el/dur()):1));
const order=s=>{let i=0;$$('.t,.fit,.b,.n,.prints img,.big,.nicks li,.top5 li>div,.bars p,.type,.pill,.ic,.ghost,.other,.more p,.sig',s).forEach(e=>{const c=e.closest('.nicks li')||e.closest('.top5 li>div')||e.closest('.more p');if(c&&c!==e){e.classList.add('sub-');return}e.style.setProperty('--i',i++)})};
const make=(k,bg,d,html)=>{const s=document.createElement('section');s.className='s'+(k==='emoji'?' split':'');s.dataset.k=k;s.dataset.bg=bg;s.dataset.d=d;s.innerHTML=html;$$('.prints img',s).forEach(i=>i.style.rotate=i.dataset.turn+'deg');order(s);return s};
function build(){ // (re)write every slide from R
  const k=S[cur]&&S[cur].dataset.k;$$('.s',stage).forEach(s=>s.remove());S=[];
  for(const [key,bg,d,f] of SLIDES){let h='';try{h=f()}catch(e){console.error(key,e)}if(!h)continue;const s=make(key,bg,d,h);S.push(s);stage.insertBefore(s,ui)}
  segs.replaceChildren(...S.map(()=>document.createElement('i')));const at=S.findIndex(s=>s.dataset.k===k);cur=-1;return Math.max(0,at)}
function measure(){const b=stage.getBoundingClientRect();W=stage.clientWidth;H=stage.clientHeight;u=W/100;return b.width>0}
function paintUI(bg){document.body.dataset.bg=bg;ui.style.color=/gold|snow|blush/.test(bg)?'#0B1030':'#fff'}
function show(n,now){if(!S.length)return;n=Math.max(0,Math.min(S.length-1,n));if(n===cur&&!now)return;const same=n===cur;cur=n;el=0;const s=S[n];
  if(!same)S.forEach((x,i)=>{x.classList.toggle('on',i===n);x.inert=i!==n});
  paintUI(s.dataset.bg);dots.to(LAY[s.dataset.k],now);$('#prev').disabled=!n;$('#next').disabled=n===S.length-1;seg();
  if(!same&&mode==='play')live.textContent=`Slide ${n+1} of ${S.length}. `+$$('.t,.fit,.b,.big',s).filter(e=>!e.closest('.ax')&&!e.parentElement.closest('.b')).map(e=>e.textContent.trim()).join(' ')}
const pause=v=>{paused=v;stage.classList.toggle('paused',v);$('#pp').setAttribute('aria-label',v?'Play':'Pause')};
const go=d=>{if(busy)return;if(paused)pause(false);if(mode==='preview'&&cur+d>=S.length)show(0);else show(cur+d)};
let hT,downAt=0;const skip='button,a,dialog,input,label';
stage.addEventListener('pointerdown',e=>{if(e.target.closest(skip)||e.button)return;downAt=1;hT=setTimeout(()=>{held=true},220)});
stage.addEventListener('pointerup',e=>{clearTimeout(hT);if(!downAt)return;downAt=0;if(held){held=false;return}if(e.target.closest(skip))return;const r=stage.getBoundingClientRect();go((e.clientX-r.left)/r.width<.32?-1:1)});
for(const x of ['pointercancel','pointerleave'])stage.addEventListener(x,()=>{clearTimeout(hT);held=false;downAt=0});
stage.addEventListener('contextmenu',e=>{if(mode==='play'&&!e.target.closest('dialog'))e.preventDefault()});
stage.addEventListener('click',e=>{const x=e.target.closest('[data-go]');if(!x)return;const g=x.dataset.go;if(g==='next')go(1);else if(g==='first')show(0);else if(g==='word'){pickW=(pickW+1)%R.word.length;redo('word')}else onmenu(g)});
addEventListener('keydown',e=>{if(mode!=='play'&&!stage.contains(document.activeElement)||busy||document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return;const x=e.target.closest?.('button,a,input');
  if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1);else if(e.key===' '&&!x){e.preventDefault();cur?pause(!paused):go(1)}else if(e.key==='Home')show(0);else if(e.key==='End')show(S.length-1);else if(e.key==='Escape'&&mode==='play')onmenu('menu');else return;if(e.key!==' ')e.preventDefault()});
$('#prev').onclick=()=>go(-1);$('#next').onclick=()=>go(1);$('#pp').onclick=()=>pause(!paused);$('#mn').onclick=()=>onmenu('menu');
function redo(k){const i=S.findIndex(s=>s.dataset.k===k),d=SLIDES.find(x=>x[0]===k);if(i<0)return;const s=make(k,d[1],d[2],d[3]());s.classList.add('on','still');S[i].replaceWith(s);S[i]=s;fitAll();void s.offsetWidth;s.classList.remove('still');el=0;dots.to(LAY[k])}

let last=0;function tick(now){const dt=Math.min(64,now-last||16);last=now;const open=document.querySelector('dialog[open]'),run=!paused&&!held&&!open&&!document.hidden&&(visible||mode==='play');
  if(run||dots.t<1&&visible)dots.draw(dt);else if(dots.dirty)dots.draw(0);const d=dur();
  if(run&&d){el+=dt;if(el>=d){if(cur<S.length-1)show(cur+1);else if(mode==='preview')show(0)}else segs.children[cur].style.setProperty('--p',Math.min(1,el/d))}requestAnimationFrame(tick)}
let rz;function relay(){if(!measure())return;stage.classList.add('still');fitAll();dots.size(W,H);if(busy)dots.to(LAY.count,true);else show(cur<0?0:cur,true);void stage.offsetWidth;stage.classList.remove('still')}

/* ---------- loading somebody's year ---------- */
function data(r){R=r;const l=new Date(Date.UTC(r.y,1,29)).getUTCMonth()===1;MD=[31,l?29:28,31,30,31,30,31,31,30,31,30,31];M0=MD.map((_,i)=>MD.slice(0,i).reduce((a,x)=>a+x,0));
  T=r.t;K=every(T.length,MAXN);N=Math.floor(T.length/K);day=new Int16Array(N);tod=new Float32Array(N);for(let i=0;i<N;i++){const m=T[i*K]-360;day[i]=Math.floor(m/1440);tod[i]=(m-day[i]*1440)/1440;if(day[i]<r.from)day[i]=r.from}pickW=0;alias.clear()} // days run 6 am to 6 am
const loadPics=async blobs=>(await Promise.all((blobs||[]).map(b=>new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=URL.createObjectURL(b)})))).filter(Boolean);
async function load(r,pics){await ready;pictures.forEach(p=>URL.revokeObjectURL(p.src));pictures=await loadPics(pics);busy=false;stage.classList.remove('counting');$$('.s',stage).forEach(s=>s.remove());cur=-1;data(r);build();stage.classList.add('still');measure();fitAll();dots.size(W,H);void stage.offsetWidth;stage.classList.remove('still');pause(false);show(0)}
function counting(on){busy=on;tally=0;if(!on)return;$$('.s',stage).forEach(s=>s.remove());S=[];cur=-1;segs.replaceChildren();stage.classList.add('counting');const s=make('count','night',0,`<h2 class="t" id="cw">Opening your file</h2><p class="fit hero" data-h="27" id="cn">0</p><p class="t" id="cl">likes</p>`);s.classList.add('on');stage.insertBefore(s,ui);paintUI('night');measure();fitAll();dots.size(W,H);dots.live=0;dots.n=0;dots.t=1;dots.dirty=true}
let lastTo=0;function counted(likes,msgs){if(!busy)return;const a=$('#cn'),n=msgs||likes;$('#cw').textContent='Counting';$('#cl').textContent=msgs?'messages read':'likes found';a.textContent=num(n);fit(a,(W-14*u)*.995,27*u);const now=performance.now();if(!msgs&&now-lastTo>240){lastTo=now;tally=likes;dots.to(LAY.count)}else if(msgs&&tally!==likes){tally=likes;dots.to(LAY.count)}}

/* ---------- saving a slide as a 1080 × 1920 picture: lay it out again off screen, then draw what the browser laid out ---------- */
async function picture(k){
  const back={stage,W,H,u},sh=document.createElement('div');sh.className='stage still shot';sh.setAttribute('aria-hidden','true');document.body.append(sh);
  const d=SLIDES.find(x=>x[0]===k),s=make(k,d[1],d[2],d[3]());if(!$('.sig',s))s.insertAdjacentHTML('beforeend',SIG);s.classList.add('on');sh.append(s);sh.dataset.bg=d[1];
  const list=[];
  try{stage=sh;W=540;H=960;u=5.4;fitAll();const put=(i,x,y,z,c,a)=>{list[i]=[x*2,y*2,z*2,c[0],c[1],c[2],a]};LAY[k](put)}finally{({stage,W,H,u}=back)}
  try{const c=document.createElement('canvas');c.width=1080;c.height=1920;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle=getComputedStyle(sh).backgroundColor;g.fillRect(0,0,1080,1920);
    stamp(g,1080,1920,list.length,i=>list[i]);await draw(g,s,sh.getBoundingClientRect());return c}finally{sh.remove()}
}
async function draw(g,root,o){
  g.save();g.scale(2,2);g.textBaseline='alphabetic';g.fontKerning='normal';const walk=async(e,alpha)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return;const a=alpha*(+cs.opacity);if(a<.01)return;const r=e.getBoundingClientRect(),x=r.left-o.left,y=r.top-o.top;g.globalAlpha=a;
    if(e.tagName==='IMG'){const w=e.offsetWidth,h=e.offsetHeight,bw=parseFloat(cs.borderTopWidth),iw=w-2*bw,ih=h-2*bw,z=Math.max(iw/e.naturalWidth,ih/e.naturalHeight),sw=iw/z,shh=ih/z;g.save();g.translate(x+r.width/2,y+r.height/2);g.rotate((+e.dataset.turn||0)*Math.PI/180);g.fillStyle='#fff';g.fillRect(-w/2,-h/2,w,h);g.drawImage(e,(e.naturalWidth-sw)/2,(e.naturalHeight-shh)/2,sw,shh,-iw/2,-ih/2,iw,ih);g.restore();return}
    const bg=cs.backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent'){g.fillStyle=bg;const q=Math.min(parseFloat(cs.borderTopLeftRadius)||0,r.width/2);g.beginPath();if(/%/.test(cs.borderTopLeftRadius))g.ellipse(x+r.width/2,y+r.height/2,r.width/2,r.height/2,0,0,TAU);else g.roundRect(x,y,r.width,r.height,q);g.fill()}
    for(const n of e.childNodes){if(n.nodeType===1){await walk(n,a);continue}if(n.nodeType!==3||!n.data.trim())continue;
      const any=cs.fontFamily.replace(/["']/g,'').startsWith('Any'),st=parseFloat(cs.fontStretch)||100,fam=any?await FONTS.at(st):'Fam';g.font=`${cs.fontWeight} ${cs.fontSize} ${fam}, Fam, sans-serif`;g.fillStyle=cs.color;g.globalAlpha=a;
      const m=g.measureText('x'),asc=m.fontBoundingBoxAscent,tall=asc+m.fontBoundingBoxDescent,rg=document.createRange();
      for(const w of n.data.matchAll(/\S+/g)){rg.setStart(n,w.index);rg.setEnd(n,w.index+w[0].length);const q=[...rg.getClientRects()].filter(z=>z.width>0);if(!q.length)continue;
        if(q.length===1||!any&&q.every(z=>Math.abs(z.top-q[0].top)<2)){const l=Math.min(...q.map(z=>z.left))-o.left,b=q[0].top-o.top+(q[0].height-tall)/2+asc,turn=e.classList.contains('flip');if(turn){g.save();g.translate(2*l+q[0].width,0);g.scale(-1,1)}g.fillText(w[0],l,b);if(turn)g.restore();continue}
        let i=w.index;for(const ch of w[0]){rg.setStart(n,i);rg.setEnd(n,i+ch.length);i+=ch.length;const z=rg.getBoundingClientRect();if(z.width)g.fillText(ch,z.left-o.left,z.top-o.top+(z.height-tall)/2+asc)}}}
  };await walk(root,1);g.restore();
}
const blobOf=c=>new Promise(ok=>c.toBlob(ok,'image/png'));

const ready=Promise.all([FONTS.ready,...STEPS.map(FONTS.at)]).then(()=>{measure();dots.size(W,H);new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(()=>{if(stage.clientWidth!==W||stage.clientHeight!==H)relay()},90)}).observe(stage);new IntersectionObserver(x=>{visible=x[x.length-1].isIntersecting}).observe(stage);requestAnimationFrame(tick)});
return{ready,load,counting,counted,show,pause,relay,fit,meas,
  mode(m){mode=m;pause(false);seg()},menu(f){onmenu=f},
  hide(v){hide=v;alias.clear();const at=build();stage.classList.add('still');measure();fitAll();show(at,true);void stage.offsetWidth;stage.classList.remove('still')},
  get hidden(){return hide},get keys(){return S.map(s=>s.dataset.k)},get at(){return cur},get key(){return S[cur]&&S[cur].dataset.k},get year(){return R&&R.y},
  save:async k=>blobOf(await picture(k))};
})();
