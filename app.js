/* The page around the story: choosing a file, counting it off to the side, saving pictures. */
(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)], body=document.body, wait=ms=>new Promise(ok=>setTimeout(ok,ms));
const menu=$('#menu'), notes=$('#notes'), msg=$('#msg'), stat=$('#mstat');

/* ---------- counting happens in a worker, so the page stays smooth ---------- */
const LOOP=function(Core){const C=Core();let db;self.onmessage=async({data:m})=>{try{
  if(m.files)db=await C.read(m.files,p=>self.postMessage({p}));
  const ys=C.years(db),y=m.year||ys.pick;if(!y)throw Object.assign(new Error('few'),{code:'few'});
  const r=C.stats(db,y);self.postMessage({r,years:ys.all.map(x=>x.y),pics:await C.pictures(db,r.posted.pics)});
}catch(e){self.postMessage({err:e.code||'crash',why:String(e&&(e.name+' '+e.message)||e)})}}};
let worker=null,run=0;
function start(){stop();const u=URL.createObjectURL(new Blob([`(${LOOP})(${WrappedCore})`],{type:'text/javascript'}));worker=new Worker(u);URL.revokeObjectURL(u)}
function stop(){if(worker)worker.terminate();worker=null}
const ask=(m,progress)=>new Promise((ok,no)=>{worker.onerror=e=>no({err:'crash',why:e.message});worker.onmessage=({data:d})=>d.p?progress&&progress(d.p):d.err?no(d):ok(d);worker.postMessage(m)});
async function here(m,progress){ // the same thing without a worker, for the rare browser that won't let one read local files
  const C=WrappedCore(),db=await C.read(m.files,progress),ys=C.years(db);if(!ys.pick)throw{err:'few'};let r=C.stats(db,ys.pick);const out=async y=>{r=C.stats(db,y);return{r,years:ys.all.map(x=>x.y),pics:await C.pictures(db,r.posted.pics)}};
  worker={terminate(){},local:out};return out(ys.pick)}
async function count(m,progress){
  if(m.year)return worker.local?worker.local(m.year):ask(m);
  try{start();return await ask(m,progress)}catch(e){if(e.err&&!/NotReadable|SecurityError|Worker/i.test(e.why||'')&&e.err!=='crash')throw e;try{stop();return await here(m,progress)}catch(x){throw x.err?x:{err:x.code||'crash',why:String(x)}}}}

/* ---------- opening a file ---------- */
const SAY={
  html:'That’s the HTML version of your export, which can’t be counted. Ask Instagram for a new one and set Format to JSON.',
  other:'That isn’t an Instagram export, or there’s no activity in it. Choose the file exactly as Instagram gave it to you.',
  nothing:'That doesn’t look like an Instagram export. Choose the zip Instagram gave you.',
  facebook:'That’s a Facebook export. On the export page, pick your Instagram account instead.',
  broken:'This zip is damaged or didn’t finish downloading. Download it again, then choose it here.',
  locked:'This zip has a password on it. Choose the original one from Instagram.',
  few:'There isn’t enough activity in this file to wrap. If you asked for a short date range, try a longer one.',
  old:'This browser is too old to open the zip. Update it, or unzip the file and use “I’ve already unzipped it”.',
  crash:'Something went wrong while counting. Try again, or use a different browser.'};
const EX=EXAMPLE(), seat=()=>$('#seat').append($('#stage')), home=()=>$('#slot').append($('#stage'));
let playing=false,years=[],was=0,oops=''; // how far down the page they were, and what to tell them once they're back on it
function fail(code){msg.textContent=SAY[code]||SAY.crash;msg.classList.add('on');msg.focus({preventScroll:true});msg.scrollIntoView({block:'nearest',behavior:'instant'})}
async function open(files){
  if(!files.length)return;const id=++run;msg.classList.remove('on');msg.textContent='';
  const list=files.map(f=>({name:f.path||f.webkitRelativePath||f.name,blob:f.file||f}));
  if(!playing){playing=true;was=scrollY;try{history.scrollRestoration='manual';history.pushState({play:1},'')}catch{}body.classList.add('play');$('#show').hidden=false;seat()}
  Story.mode('play');Story.counting(true);const t=performance.now();
  try{const d=await count({files:list},p=>{if(id===run)Story.counted(p.likes||0,p.msgs||0)});if(id!==run)return;
    await wait(Math.max(0,1300-(performance.now()-t)));if(id!==run)return;years=d.years;chips(d.r.y);await Story.load(d.r,d.pics);$('#stage [data-go=next]')?.focus({preventScroll:true})}
  catch(e){if(id!==run)return;console.warn(e.err||e,e.why||'');oops=e.err||'crash';leave()}
}
function leave(){if(!playing)return;if(history.state&&history.state.play)history.back();else shut()} // the back button does the same thing
function shut(){run++;stop();playing=false;years=[];$$('dialog[open]').forEach(d=>d.close());$('#hide').checked=false;if(Story.hidden)Story.hide(false);body.classList.remove('play');$('#show').hidden=true;home();Story.mode('preview');Story.load(EX);lines();
  scrollTo({top:oops?0:was,behavior:'instant'});if(oops)fail(oops);oops='';setTimeout(()=>{history.scrollRestoration='auto'},300)} // back where they were, or at the top, where the message is
addEventListener('popstate',()=>{if(playing)shut()});

const file=$('#file'), dir=$('#dir');
$$('[data-pick]').forEach(b=>b.onclick=()=>file.click());$('#folder').onclick=()=>dir.click();if(!('webkitdirectory'in dir))$('#folder').remove();
for(const i of [file,dir])i.onchange=()=>{const f=[...i.files];i.value='';open(f)};
async function dropped(dt){ // files, or whole folders
  const roots=[...dt.items].filter(i=>i.kind==='file').map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()), plain=[...dt.files], out=[];
  if(!roots.some(r=>r&&r.isDirectory))return plain;
  const walk=async e=>{if(e.isFile)out.push({path:e.fullPath,file:await new Promise((ok,no)=>e.file(ok,no))});else{const r=e.createReader();for(;;){const l=await new Promise((ok,no)=>r.readEntries(ok,no));if(!l.length)break;for(const x of l)await walk(x)}}};
  for(const r of roots)if(r)await walk(r);return out}
let depth=0;const has=e=>e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
addEventListener('dragenter',e=>{if(!has(e))return;e.preventDefault();depth++;body.classList.add('dragging')});
addEventListener('dragover',e=>{if(has(e))e.preventDefault()});
addEventListener('dragleave',e=>{if(has(e)&&--depth<=0){depth=0;body.classList.remove('dragging')}});
addEventListener('drop',async e=>{if(!has(e))return;e.preventDefault();depth=0;body.classList.remove('dragging');open(await dropped(e.dataTransfer))});

/* ---------- a reminder to come back: a calendar file made here, for 7 pm tomorrow by the device's own clock ---------- */
const HOME=$('link[rel=canonical]').href, SHORT=HOME.replace(/^https:\/\/|\/$/g,'');
function reminder(now=new Date()){
  const two=n=>String(n).padStart(2,'0'), d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1), day=`${d.getFullYear()}${two(d.getMonth()+1)}${two(d.getDate())}`, esc=s=>s.replace(/[\\,;]/g,'\\$&').replace(/\n/g,'\\n');
  return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//lothnic//Instagram Wrapped//EN','METHOD:PUBLISH','BEGIN:VEVENT',`UID:${now.getTime()}-${Math.random().toString(36).slice(2)}@${SHORT}`,`DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART:${day}T190000`,`DTEND:${day}T191500`,
    'SUMMARY:'+esc('Is my Instagram file ready?'),'DESCRIPTION:'+esc(`Instagram emails you when it is, and the download stays up for four days.\nOnce you have the zip, choose it at ${HOME}\nNot ready yet? Move this to another day.`),'URL:'+HOME,
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc('Is my Instagram file ready?'),'TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR',''].map(l=>l.replace(/(.{73})(?=.)/g,'$1\r\n ')).join('\r\n')} // lines may be 75 long at most
$('#remind').onclick=()=>{download(new File([reminder()],'instagram-file-reminder.ics',{type:'text/calendar;charset=utf-8'}));
  $('#rstat').textContent=APP?`This app’s browser may have blocked that. Open ${SHORT} in ${REAL} and try there.`:'Open the file you just got, and your calendar will offer to add it for 7 pm.'+(/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)?' If that doesn’t work, use Safari.':'')};

/* ---------- opened inside another app, whose browser often can't save files ---------- */
const UA=navigator.userAgent, APP=!navigator.standalone&&/Instagram|Barcelona|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|Bytedance|Twitter|LinkedInApp|\bLine\/|MicroMessenger|; ?wv\)|(?:iPhone|iPod|iPad).*AppleWebKit(?!.*Safari)/i.test(UA), REAL=/iPhone|iPod|iPad/.test(UA)?'Safari':'Chrome';
if(APP){const box=$('#inapp'), say=$('span',box);
  $('p',box).textContent=/Instagram/.test(UA)?'You’re in Instagram’s own browser, which often can’t save pictures. Tap the three dots at the top, then Open in external browser.':`You’re in an app’s own browser, which often can’t save pictures. Open this page in ${REAL} instead.`;
  $('button',box).onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText(HOME)}catch{const t=document.createElement('textarea');t.value=HOME;t.style.cssText='position:fixed;opacity:0';box.append(t);t.select();try{ok=document.execCommand('copy')}catch{ok=false}t.remove()}say.textContent=ok?'Copied.':SHORT};
  box.classList.add('on')}
const saved=s=>APP?`This app’s browser may have blocked that. If you can’t find it, open ${SHORT} in ${REAL} and save it there.`:s; // the page can't see whether a download went through

/* ---------- saving ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?3988292384^c>>>1:c>>>1;t[n]=c>>>0}return b=>{let c=-1;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^c>>>8;return(c^-1)>>>0}})();
async function zip(files){const out=[],dirs=[];let at=0;for(const f of files){const b=new Uint8Array(await f.arrayBuffer()),n=new TextEncoder().encode(f.name),c=CRC(b),h=new DataView(new ArrayBuffer(30)),d=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,b.length,true);h.setUint32(22,b.length,true);h.setUint16(26,n.length,true);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,c,true);d.setUint32(20,b.length,true);d.setUint32(24,b.length,true);d.setUint16(28,n.length,true);d.setUint32(42,at,true);out.push(h,n,b);dirs.push(d,n);at+=30+n.length+b.length}
  const len=dirs.reduce((a,x)=>a+x.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,len,true);e.setUint32(16,at,true);return new File([...out,...dirs,e],`instagram-wrapped-${Story.year}.zip`,{type:'application/zip'})}
const phone=matchMedia('(pointer: coarse)').matches, canShare=f=>phone&&navigator.canShare&&navigator.canShare({files:f});
const download=f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)};
async function give(files){if(canShare(files)){try{await navigator.share({files});return'Shared.'}catch(e){if(e.name==='AbortError')return''}}for(const f of files)download(f);return saved(files.length>1?`Saved ${files.length} files.`:'Saved.')}
const shoot=async(k,i)=>new File([await Story.save(k)],`instagram-wrapped-${Story.year}-${String(i+1).padStart(2,'0')}-${k}.png`,{type:'image/png'});
let batch=null;const all=$('[data-do=all]');const fresh=()=>{batch=null;all.textContent='Save every slide'};
async function everything(){
  if(batch){const b=batch;fresh();stat.textContent=await give(b);return}
  const k=Story.keys,out=[];all.disabled=true;for(let i=0;i<k.length;i++){all.textContent=`Drawing ${i+1} of ${k.length}`;await wait(20);out.push(await shoot(k[i],i))}all.disabled=false;
  if(canShare(out)){batch=out;all.textContent=`Ready. Save ${out.length} pictures`}else{download(await zip(out));fresh();stat.textContent=saved('Saved as a zip.')}}
function chips(y){$('#years').replaceChildren(...years.map(v=>{const b=document.createElement('button');b.textContent=v;b.setAttribute('aria-pressed',v===y);b.onclick=async()=>{const d=await count({year:v});chips(v);menu.close();Story.load(d.r,d.pics)};return b}));$('#yearrow').hidden=years.length<2}
const sheet=(s='')=>{fresh();stat.textContent=s;menu.showModal();$('#mh').focus({preventScroll:true})};
Story.menu(async g=>{if(g!=='save'){sheet();return}const s=await give([await shoot(Story.key,Story.at)]);if(APP&&s&&s!=='Shared.')sheet(s)});
$('#nbody').append($('#maths').cloneNode(true));$('#nbody .maths').removeAttribute('id');
for(const d of [menu,notes])d.addEventListener('click',async e=>{if(e.target===d){d.close();return}const x=e.target.closest('[data-do]');if(!x)return;const w=x.dataset.do;
  if(w==='close')d.close();else if(w==='one')stat.textContent=await give([await shoot(Story.key,Story.at)]);else if(w==='all')everything();else if(w==='how'){menu.close();notes.showModal();$('#nh').focus({preventScroll:true});notes.scrollTop=0}else if(w==='exit'){d.close();leave()}});
$('#hide').onchange=e=>{Story.hide(e.target.checked);fresh()};

/* ---------- the lines that stretch across the page ---------- */
function lines(){for(const p of [$('h1'),$('.no')])for(const e of p.children){const w=p.clientWidth;if(!w)continue;const cap=p.tagName==='H1'?Math.min(innerHeight*.24,w*.3):Math.min(w*.26,330);Story.fit(e,w*.995,cap,cap*1.25)}
  $('.by').style.setProperty('--f',$('h1').lastElementChild.style.fontSize);const s=$('.sign');if(s.clientWidth)Story.fit(s.firstElementChild,s.clientWidth*1.018,1,1e4);tint()}
let rs;addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(lines,80)});

/* ---------- the navbar takes the colour of the section it's over ---------- */
const bar=$('.bar'), bands=$$('.band');let bt;
function tint(){const y=bar.offsetHeight-1,b=bands.find(e=>{const r=e.getBoundingClientRect();return r.top<=y&&r.bottom>y}),c=b?b.className.replace('band','bar'):'bar';if(c===bar.className)return;
  bar.className=c;bar.style.transitionDuration='.25s';clearTimeout(bt);bt=setTimeout(()=>{bar.style.transitionDuration=''},300)} // quick between sections, then back to the page's own pace for when the slide changes
addEventListener('scroll',tint,{passive:true});

if(history.state&&history.state.play)history.replaceState(null,'');
Story.ready.then(()=>{lines();Story.mode('preview');Story.load(EX);body.classList.add('ready')});
})();
