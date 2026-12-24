/* Everything that is counted, is counted here. Plain arithmetic: no network, no page, no AI.
   The page turns this function into a Web Worker; the tests run it in Node. */
function WrappedCore(){
'use strict';
const DAY=86400, REAL=new Set(['text','share','attach','photo','video','voice']);
const oops=code=>Object.assign(new Error(code),{code,ours:true});
// a stream that breaks halfway means a damaged zip, unless the browser couldn't read the file at all
const hurt=x=>x.ours||/NotReadable|NotFound|Security|NotAllowed/.test(x.name)?x:oops('broken');

/* ---------- text ---------- */
const strict=new TextDecoder('utf-8',{fatal:true}), loose=new TextDecoder('utf-8'), scratch=new Uint8Array(1<<16);
// Instagram writes UTF-8 bytes as if each were a character ("cafÃ©"). Put them back together.
function fix(s){
  if(typeof s!=='string')return '';
  let hi=false;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>255)return s;if(c>127)hi=true}
  if(!hi)return s;
  const b=s.length<=scratch.length?scratch:new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
  try{return strict.decode(b.subarray(0,s.length))}catch{return s}
}
const clean=s=>fix(s).normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,'').replace(/\s+/g,' ').trim();
const EMO=/(?:\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*)*)/gu;
const bare=e=>e.replace(/\uFE0F|\p{EMod}/gu,'');
const emojis=s=>{const o=[];for(const m of s.matchAll(EMO)){const e=bare(m[0]);if(e.length>1||!/[\u00a9\u00ae\u2122\u2139\u2194-\u21aa\u203c\u2049]/.test(e))o.push([e,m.index,m.index+m[0].length])}return o};
const rot=s=>s.replace(/[a-z]/g,c=>String.fromCharCode((c.charCodeAt(0)-84)%26+97));
// Words that should not turn up on a card somebody posts by accident. Stored scrambled so the source stays readable.
const RUDE=new Set(rot('nff nffubyr nffubyrf ovgpu ovgpurf onfgneq phag qvpx qvpxurnq cravf intvan cbea cbeab frk frkl phz gvgf obbo obbof ubeal ahqr ahqrf jnax ergneq ergneqrq encr zs zsf ofqx oup obp op zp gzxp zxp oxp oxy oaqn yhaq yaq ynhqn ynjqn ybqn ybqr ynjqr ynjqn tnaq tnnaq tnaqh tnnaqh enaqv unenzv xhggv xhggn wunag wung punxxn punxxr cuhqqv puhg pubq pubqh puhqnv puhq gunexv ybqh chgn chgb chgnf zvreqn wbqre craqrwb ireta pnoeba puvatn cbyyn znevpn znevpba pnenyub cbeen zreqn sbqn sbqnfr ohprgn ivnqb cdc ifs zreqr chgnva chgr fnybcr pbaaneq rapher apher avdhr agz sqc pnmmb fgebamb fgebamn chggnan gebvn zvapuvn pbtyvbar phyb fpurvffr svpx svpxra nefpuybpu sbgmr uher fpuynzcr jvpufre nzx nd bebfch fvxgve lneenx cvp bebfchpbphth xbf funezhgn nawvat onatfng xbagby zrzrx wnapbx tboybx gnatvan chgnatvan tntb').split(' ')
  .concat(['göt','piç','coño','cabrón','maricón','enculé','scheiße','блять','бля','сука','хуй','пизда','пиздец','ебать','нахуй']));
const RUDER=rot('shpx avtt snttbg juber fyhg chffl zbgureshp oubfq oubfn znqnepu zqepu orurapu ouraxrpu ouapu oupub puhgvl puhgv puhgl fuvg oybjwbo ubeal cbea avccyr bayl_snaf bayls baylsnaf bargvzr').split(' ');
const rude=w=>{const s=w.toLowerCase();return RUDE.has(s)||s.split(/[^\p{L}\p{N}$]+/u).some(x=>RUDE.has(x))||RUDER.some(r=>s.includes(r))};

/* ---------- time: seconds since 1970 on the clock of the person's own device ---------- */
const tz=new Map();
const wall=t=>{const h=Math.floor(t/900);let o=tz.get(h);if(o===undefined){o=-new Date(h*9e5).getTimezoneOffset()*60;tz.set(h,o)}return t+o};
const Y0=y=>Date.UTC(y,0,1)/1000, yearOf=w=>new Date(w*1000).getUTCFullYear();
const median=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(s[(n-1)>>1]+s[n>>1])/2:0};
const lower=(a,x)=>{let l=0,h=a.length;while(l<h){const m=(l+h)>>1;a[m]<x?l=m+1:h=m}return l};

/* ---------- a list of numbers that can grow without boxing each one ---------- */
class Vec{constructor(){this.a=new Float64Array(1024);this.n=0}push(v){if(this.n===this.a.length){const b=new Float64Array(this.n*2);b.set(this.a);this.a=b}this.a[this.n++]=v}get v(){return this.a.subarray(0,this.n)}}
const inc=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
const most=(a,low=-Infinity)=>{for(const v of a)if(v>low)low=v;return low}; // Math.max(...list) breaks on very long lists
const ranked=(m,n)=>{const a=[...m].sort((x,y)=>y[1]-x[1]||(x[0]<y[0]?-1:1));return n?a.slice(0,n):a};
class Names{constructor(){this.m=new Map();this.a=[]}id(s){let i=this.m.get(s);if(i===undefined){i=this.a.length;this.m.set(s,i);this.a.push(s)}return i}}

/* ---------- zip: read the table of contents, then only the files that matter ---------- */
const u64=(d,o)=>d.getUint32(o,true)+d.getUint32(o+4,true)*4294967296;
async function unzip(blob){
  const view=async(a,b)=>new DataView(await blob.slice(a,b).arrayBuffer());
  const from=Math.max(0,blob.size-65557), t=await view(from,blob.size);let e=t.byteLength-22;
  while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw oops('broken');
  let n=t.getUint16(e+10,true), size=t.getUint32(e+12,true), at=t.getUint32(e+16,true);
  if(n===65535||size===4294967295||at===4294967295){
    if(e>=20&&t.getUint32(e-20,true)===0x07064b50){const z=await view(u64(t,e-12),u64(t,e-12)+56);if(z.byteLength<56||z.getUint32(0,true)!==0x06064b50)throw oops('broken');n=u64(z,32);size=u64(z,40);at=u64(z,48)}
  }
  if(at+size>blob.size)throw oops('broken');
  const d=await view(at,at+size), raw=new Uint8Array(d.buffer), out=[];
  for(let p=0;out.length<n&&p+46<=size;){
    if(d.getUint32(p,true)!==0x02014b50)throw oops('broken');
    const flags=d.getUint16(p+8,true), how=d.getUint16(p+10,true), nl=d.getUint16(p+28,true), xl=d.getUint16(p+30,true), cl=d.getUint16(p+32,true);
    let cs=d.getUint32(p+20,true), us=d.getUint32(p+24,true), off=d.getUint32(p+42,true);
    for(let x=p+46+nl,z=x+xl;x+4<=z;){const id=d.getUint16(x,true),l=d.getUint16(x+2,true);if(id===1){let q=x+4;if(us===4294967295){us=u64(d,q);q+=8}if(cs===4294967295){cs=u64(d,q);q+=8}if(off===4294967295)off=u64(d,q)}x+=4+l}
    out.push(entry(blob,loose.decode(raw.subarray(p+46,p+46+nl)).replace(/\\/g,'/'),us,cs,off,how,flags&1));p+=46+nl+xl+cl}
  return out.filter(x=>!x.name.endsWith('/'));
}
const entry=(blob,name,size,cs,off,how,locked)=>({name,size,async stream(){
  if(locked)throw oops('locked');if(how!==0&&how!==8)throw oops('broken');
  const h=new DataView(await blob.slice(off,off+30).arrayBuffer());if(h.byteLength<30||h.getUint32(0,true)!==0x04034b50)throw oops('broken');
  const a=off+30+h.getUint16(26,true)+h.getUint16(28,true), s=blob.slice(a,a+cs).stream();
  if(!how)return s;
  let un;try{un=new DecompressionStream('deflate-raw')}catch{throw oops('old')}
  return s.pipeThrough(un)}});
const loosefile=(name,blob)=>({name,size:blob.size,stream:async()=>blob.stream()});
const bytesOf=async e=>{try{return await new Response(await e.stream()).arrayBuffer()}catch(x){throw hurt(x)}};
const pull=async rd=>{try{return await rd.read()}catch(x){throw hurt(x)}};
const textOf=async e=>loose.decode(await bytesOf(e));

/* ---------- records: one callback per item, without holding a 100 MB file in memory ---------- */
async function records(e,cb){
  if(e.size<6e6){
    const s=await textOf(e);let j;try{j=JSON.parse(s)}catch{return}
    if(Array.isArray(j))j.forEach(o=>o&&cb(o));
    else if(j&&(j.label_values||j.string_map_data||j.string_list_data||j.creation_timestamp))cb(j);
    else for(const k in j)if(Array.isArray(j[k]))j[k].forEach(o=>o&&typeof o==='object'&&cb(o));
    return}
  const rd=(await e.stream()).getReader();let keep=null,d=0,q=false,esc=false,root=0,st=-1;
  for(;;){
    const {done,value}=await pull(rd);if(done)break;
    let b=value,i=0;if(keep){b=new Uint8Array(keep.length+value.length);b.set(keep);b.set(value,keep.length);i=keep.length;st=0}
    for(;i<b.length;i++){const c=b[i];
      if(q){if(esc)esc=false;else if(c===92)esc=true;else if(c===34)q=false}
      else if(c===34)q=true;
      else if(c===123||c===91){if(!root)root=c===91?1:2;if(st<0&&d===root&&c===123)st=i;d++}
      else if(c===125||c===93){d--;if(st>=0&&d===root){let o;try{o=JSON.parse(loose.decode(b.subarray(st,i+1)))}catch{}if(o)cb(o);st=-1}}}
    keep=st>=0?b.slice(st):null}
}
// The first part of a chat file lists who is in it.
async function people(e){
  const rd=(await e.stream()).getReader();let s='';
  while(s.length<3e5&&!s.includes('"messages"')){const {done,value}=await pull(rd);if(done)break;s+=loose.decode(value)}
  rd.cancel().catch(()=>{});
  const i=s.indexOf('"messages"'),o=[];for(const m of s.slice(0,i<0?s.length:i).matchAll(/"name"\s*:\s*("(?:[^"\\]|\\.)*")/g)){try{o.push(clean(JSON.parse(m[1])))}catch{}}
  return o;
}

/* ---------- one shape for three generations of export format ---------- */
const PROFILE=/^https?:\/\/(?:www\.)?instagram\.com\/([\w.]+)\/?(?:\?.*)?$/;
function norm(o){
  const r={t:o.timestamp||0,url:'',user:'',name:'',tags:null,text:null};
  if(o.label_values){
    let own=null;
    for(const l of o.label_values){
      if(l.href&&!r.url)r.url=l.href;else if(l.label==='URL'&&l.value&&!r.url)r.url=l.value;
      if(l.label==='Text'||l.label==='Comment')r.text=fix(l.value);
      if(!Array.isArray(l.dict))continue;
      if(l.title==='Media'&&l.dict[0]&&Array.isArray(l.dict[0].dict)){const n=norm({label_values:l.dict[0].dict});r.url=r.url||n.url;r.user=r.user||n.user;r.name=r.name||n.name;r.tags=r.tags||n.tags;continue}
      for(const g of l.dict){const kv=(g&&g.dict)||[], page=kv.map(x=>PROFILE.exec(x.value||'')).find(Boolean);
        if(page){if(l.title==='Owner'||!own&&l.title!=='Brand partner'){own=1;r.user=page[1];r.name='';
            for(const x of kv)if(x.value&&!PROFILE.test(x.value)){const v=clean(x.value);if(x.label==='Username')r.user=v;else if(x.label==='Name'||v!==r.user)r.name=v}}}
        else if(l.title==='Owner'){for(const x of kv){if(x.label==='Username')r.user=clean(x.value||'');if(x.label==='Name')r.name=clean(x.value||'')}}
        else if(l.title!=='Brand partner')for(const x of kv)if(x.value&&!x.href){const g=clean(x.value).toLowerCase().replace(/[^\p{L}\p{M}\p{N}_]/gu,'');if(g)(r.tags=r.tags||[]).push(g)}}
    }
  }else if(o.string_list_data){const s=o.string_list_data[0]||{};r.t=r.t||s.timestamp||0;r.url=s.href||'';r.user=clean(o.title||'');r.text=fix(s.value||'')
  }else if(o.string_map_data){ // the keys here can be translated, so fall back on their order
    const m=o.string_map_data, vals=[];for(const k in m){const x=m[k]||{};if(x.timestamp&&!r.t)r.t=x.timestamp;if(x.href&&!r.url)r.url=x.href;if(x.value&&!/^https?:/.test(x.value))vals.push([k,x.value])}
    const g=(...ks)=>{const h=vals.find(([k])=>ks.includes(k));return h&&h[1]};
    r.text=g('Comment');r.user=clean(g('Media Owner','Author','Username')||'');
    if(r.text==null&&!g('Media Owner','Author','Username')&&vals.length){if(vals.length>1){r.text=vals[0][1];r.user=clean(vals[1][1])}else r.user=clean(vals[0][1])}
    r.text=r.text==null?null:fix(r.text);r.user=r.user||clean(o.title||'')}
  if(!r.t){const m=Array.isArray(o.media)&&o.media[0];r.t=o.creation_timestamp||o.taken_at||(m&&m.creation_timestamp)||0}
  return r;
}
const CODE=/instagram\.com\/(?:[^/?#]+\/)?(?:reels?|p|tv)\/([\w-]+)/, codeOf=u=>{const m=CODE.exec(u||'');return m&&m[1]}, REEL=/\/reels?\//;

/* ---------- chat messages ---------- */
const CALL=/^(?:Video chat|Audio call) (?:ended|started)|^You (?:missed|started) (?:a|an) (?:video|audio)/, REACT=/^(?:Reacted [\s\S]* to (?:your|a) message ?|Liked a message)$/, ATT=/^[^\n]{1,70} sent an attachment\.$/;
const SYS=/^(?:(?:[\w.]{2,30}|You|A contact|[^\n]{1,64}) (?:named the group [\s\S]*|added [\s\S]{1,60} to the group\.|left the group\.|created the group chat\.|changed the group photo\.|changed the theme (?:to|using AI to) [\s\S]*|set your nickname to [\s\S]*|set the nickname for [\s\S]* to [\s\S]*|set (?:his|her|their|your) own nickname to [\s\S]*|cleared [\s\S]*nickname[\s\S]*)|(?:[\w.]{2,30}|You) (?:missed|started) (?:a|an) (?:video|audio) (?:chat|call)|(?:Video chat|Audio call) (?:ended|started)|Added a sticker to your message\. Update[\s\S]*|You sent a private reply to a comment[\s\S]*|You added to a collection: [\s\S]*)$/i;
function kind(m,s){
  if('call_duration'in m||s&&CALL.test(s))return'call';
  if(s&&REACT.test(s))return'react';
  if(m.share)return'share';if(m.photos)return'photo';if(m.videos)return'video';if(m.audio_files)return'voice';
  if(s===null)return'empty';if(ATT.test(s))return'attach';if(SYS.test(s))return'sys';return'text';
}
const WORD=/[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu, UNSPACED=/[\u0e00-\u0eff\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff]/, LONG=/(.)\1\1/u;
let seg;const words=s=>{s=s.replace(/https?:\/\/\S+/g,' ').toLowerCase();if(!UNSPACED.test(s))return s.match(WORD)||[];
  if(seg===undefined)seg=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'word'}):null;
  return seg?[...seg.segment(s)].filter(x=>x.isWordLike).map(x=>x.segment):[]};

/* ---------- read everything once, whatever the year ---------- */
const WANT=/(?:^|\/)(liked_posts|liked_comments|post_comments|reels_comments|hype|saved_posts|story_likes|polls|quizzes|questions|emoji_sliders|emoji_story_reactions|countdowns|stories_viewed|videos_watched|posts|reels|stories|reposts|igtv_videos|your_instants|instants_interactions|personal_information)(?:_(\d+))?\.json$/i;
const CHAT=/(?:^|\/)messages\/([^/]+)\/([^/]+)\/message_(\d+)\.json$/i;
async function read(sources,say=()=>{}){
  let all=[],zips=0;
  for(const {name,blob} of sources){
    let zip=/\.zip$/i.test(name);
    if(!zip&&sources.length<4&&!/\.(json|html?|jpe?g|png|mp4)$/i.test(name)){const b=new Uint8Array(await blob.slice(0,4).arrayBuffer());zip=b[0]===80&&b[1]===75&&b[2]===3}
    if(zip){let list;try{list=await unzip(blob)}catch(x){throw hurt(x)}all=all.concat(list);zips++}else all.push(loosefile(name,blob))}
  const F={}, chats=new Map();let html=0,fb=0;
  for(const e of all){
    if(/(^|\/)(\._|__MACOSX)/.test(e.name))continue;if(/your_facebook_activity/i.test(e.name)){fb++;continue}
    const c=CHAT.exec(e.name);if(c){const k=c[1]+'/'+c[2];if(!chats.has(k))chats.set(k,{box:c[1],id:c[2],f:[]});const h=chats.get(k);if(!h.f.some(x=>x.n===+c[3]))h.f.push({n:+c[3],e});continue}
    const w=WANT.exec(e.name);if(w){const k=w[1].toLowerCase();if(/^(posts|reels|stories)$/.test(k)&&!/(^|\/)(media|content)\/[^/]+$/.test(e.name)&&e.name.includes('/'))continue;(F[k]=F[k]||[]).push(e);if(w[2])e.part=1;continue}
    if(/(liked_posts|message_1|post_comments_1|start_here|personal_information|liked_comments|following)\.html$/i.test(e.name))html++}
  if(F.posts&&F.posts.some(e=>e.part))F.posts=F.posts.filter(e=>e.part); // posts.json repeats posts_1.json
  if(!Object.keys(F).length&&!chats.size)throw oops(fb?'facebook':html?'html':zips||all.length>3?'other':'nothing');

  const db={own:new Vec,like:{t:new Vec,o:new Vec,c:new Vec,r:new Vec,g:[]},owner:new Names,ownName:[],tag:new Names,code:new Names,view:[],comments:[],posts:[],stories:0,
    who:new Names,chat:[],msg:{t:new Vec,h:new Vec,s:new Vec},share:{t:new Vec,h:new Vec,s:new Vec,c:new Vec},nick:[],yr:new Map,me:-1,user:'',name:'',media:all,chats:chats.size};
  const Y=y=>{let o=db.yr.get(y);if(!o)db.yr.set(y,o={a:new Map,b:new Map,A:0,B:0,n:0,em:new Map,pr:new Map});return o};
  const each=async(k,cb)=>{for(const e of F[k]||[])await records(e,cb)};
  const act=o=>{const r=norm(o);if(r.t)db.own.push(r.t);return r};

  await each('personal_information',o=>{const m=o.string_map_data||{}, v=k=>m[k]&&m[k].value?clean(m[k].value):'';db.user=v('Username')||db.user;db.name=v('Name')||db.name;
    if(!db.user){const u=Object.values(m).map(x=>x&&x.value||'').find(x=>/^[a-z0-9._]{3,30}$/.test(x)&&!/^\d+$/.test(x)&&!/^(true|false|male|female)$/i.test(x));db.user=u||''}});
  // who is this? the one name that is in every chat
  const inAll=new Map();
  for(const c of chats.values()){c.f.sort((a,b)=>a.n-b.n);c.p=[...new Set(await people(c.f[0].e))];c.p.forEach(n=>inc(inAll,n))}
  let me='';if(chats.size){const r=ranked(inAll);const top=r.filter(x=>x[1]===r[0][1]).map(x=>x[0]);me=top.includes(db.name)?db.name:top.length===1?top[0]:([...chats.values()][0].p.slice(-1)[0]||top[0]||'')}
  if(me)db.name=me;db.me=db.who.id(me||' ');

  let liked=0;const tell=n=>say({likes:n});
  await each('liked_posts',o=>{const r=norm(o);if(!r.t)return;const L=db.like,u=r.user?db.owner.id(r.user):-1,c=codeOf(r.url);L.t.push(r.t);L.o.push(u);L.c.push(c?db.code.id(c):-1);L.r.push(REEL.test(r.url)?1:0);
    L.g.push(r.tags&&r.tags.length?[...new Set(r.tags)].slice(0,40).map(x=>db.tag.id(x)):null);if(u>=0&&r.name)db.ownName[u]=r.name;if(++liked%2000===0)tell(liked)});
  tell(liked);
  for(const k of ['liked_comments','saved_posts','story_likes','polls','quizzes','questions','emoji_sliders','emoji_story_reactions','countdowns','reposts','your_instants','instants_interactions'])await each(k,act);
  await each('stories',o=>{if(act(o).t)db.stories++});
  for(const k of ['post_comments','reels_comments','hype'])await each(k,o=>{const r=act(o);if(r.t)db.comments.push({t:r.t,s:r.text})});
  for(const [k,vid] of [['posts',0],['reels',1],['igtv_videos',1]])await each(k,o=>{const m=(Array.isArray(o.media)&&o.media.length?o.media:[o]),r=norm(o),t=o.creation_timestamp||r.t;if(!t)return;
    db.own.push(t);db.posts.push({t,likes:Number.isFinite(o.like_count)?o.like_count:null,uri:m.map(x=>x&&x.uri).find(u=>/\.(jpe?g|png|webp)$/i.test(u||''))||'',vid})});
  await each('stories_viewed',o=>{const r=norm(o),c=REEL.test(r.url)&&codeOf(r.url);if(r.t&&c)db.view.push({t:r.t,c:db.code.id(c),k:'reels'})}); // the list also holds other people's stories: only reels count
  await each('videos_watched',o=>{const r=norm(o),c=codeOf(r.url);if(r.t)db.view.push({t:r.t,c:c?db.code.id(c):-1,k:'videos'})});

  let seen=0;
  for(const c of chats.values()){
    const h=db.chat.length, others=c.p.filter(n=>n!==me);db.chat.push({id:c.id,inbox:/^inbox$|^archived/i.test(c.box),n:c.p.length,with:others.length===1?others[0]:''});
    for(const {e} of c.f){const s=await textOf(e);let j;try{j=JSON.parse(s)}catch{continue}
      const ms=j&&Array.isArray(j.messages)?j.messages.filter(m=>m&&typeof m==='object'):[];
      for(const m of ms){
        const t=Math.floor((m.timestamp_ms||0)/1000);if(!t)continue;
        const s=typeof m.content==='string'?fix(m.content):null, k=kind(m,s), sid=db.who.id(clean(m.sender_name||'')), mine=sid===db.me;
        if(k==='sys'&&s.includes('nickname'))nickname(db,s,t,h,sid,mine);
        if(!REAL.has(k))continue;
        db.msg.t.push(t);db.msg.h.push(h);db.msg.s.push(sid);if(mine)db.own.push(t);
        if(k==='share'){const x=codeOf(m.share.link);if(x){db.share.t.push(t);db.share.h.push(h);db.share.s.push(sid);db.share.c.push(db.code.id(x))}}
        if(k==='text'){const y=Y(yearOf(wall(t))), x=s.replace(/\s*\(edited\)\s*$/,'');
          for(const w of words(x)){inc(mine?y.a:y.b,w);mine?y.A++:y.B++}
          if(mine){for(const w of x.split(/\s+/))if(/[\p{L}\p{N}_]/u.test(w))y.n++;
            const em=emojis(x);for(let i=0;i<em.length;i++){inc(y.em,em[i][0]);if(i+1<em.length&&em[i][2]===em[i+1][1]&&em[i][0]!==em[i+1][0]){inc(y.pr,em[i][0]+' '+em[i+1][0])}}}}}
      seen+=ms.length;say({likes:liked,msgs:seen})}}
  for(const v of db.like.t.v)db.own.push(v);
  return db;
}
function nickname(db,s,t,h,by,mine){
  let m;
  if((m=/^(?:.+?) set your nickname to ([\s\S]+?)\.?$/i.exec(s)))db.nick.push({t,h,by,me:true,name:clean(m[1])});
  else if(mine&&(m=/^You set the nickname for ([\s\S]+?) to ([\s\S]+?)\.?$/i.exec(s)))db.nick.push({t,h,by,me:false,name:clean(m[2]),for:clean(m[1])});
  else if(/nickname/i.test(s)&&/cleared/i.test(s)&&/your/i.test(s))db.nick.push({t,h,by,me:true,name:''});
}

/* ---------- which years are worth wrapping ---------- */
function years(db){
  const m=new Map(), add=t=>{const w=wall(t),y=yearOf(w);let o=m.get(y);if(!o)m.set(y,o={y,n:0,d:new Set});o.n++;o.d.add(Math.floor(w/DAY))};
  for(const t of db.own.v)add(t);
  const all=[...m.values()].filter(o=>o.n>=60&&o.d.size>=7).map(o=>({y:o.y,n:o.n,d:o.d.size})).sort((a,b)=>b.y-a.y);
  let pick=all[0];if(all[1]&&all[0].d<60&&all[1].y===all[0].y-1&&all[1].d>all[0].d)pick=all[1]; // in January, last year is the one you want
  return{all,pick:pick&&pick.y};
}

/* ---------- topics that flared up and died down (Kulldorff's scan statistic) ---------- */
const DULL=/reel|explor|viral|trend|fyp|fypシ|fory|insta|follow|like4|likefor|sharefor|oftheday|creator|capcut|algorit|^ig|igers|parati|ke[sş]fet|pourtoi|perte|^for$|^you$|^page$|^feed|^post|^video|^photo|^content|^edit|^new$|^love$|^like|^share|^comment|^repost|^tb[t]?$|^life|^happy$|^cute$|^goals?$|^mood$|^vibes?$|^relat|^funny|^comedy|^meme|^mems|^humou?r|^lol$|^fun$|^me$|^my|^bts$|^today|^202\d$|^aesthetic|^beautiful|^amazing|^wow|^best|^top$|^live$|^hd$|^4k|sponsor|^ad$|^ads$|collab|giveaway/;
function flare(t,at,N){ // best window of 7 to 80 days; t = sorted day numbers of this topic, at = how many of all likes had happened by each day
  const n=t.length, last=at.length-2;let best={s:0};
  for(let i=0;i<n;i++){for(let j=i+1;j<n;j++){const w=t[j]-t[i]+1;if(w>80)break;const b=w<7?Math.min(last,t[i]+6):t[j], k=j-i+1, p=(at[b+1]-at[t[i]])/N, x=k/n;if(x<=p||p<=0)continue;
    const s=n*(x*Math.log(x/p)+(x<1?(1-x)*Math.log((1-x)/(1-p)):0));if(s>best.s)best={s,a:t[i],b,k}}}
  return best;
}
function phases(db,idx,day,ND){
  const N=idx.length, L=db.like, at=new Float64Array(ND+2);day.forEach(d=>at[d+1]++);for(let i=0;i<=ND;i++)at[i+1]+=at[i];
  const topics=(of,min,ok)=>{const m=new Map();idx.forEach((q,i)=>{for(const g of of(q))if(ok(g)){let a=m.get(g);if(!a)m.set(g,a=[]);if(a[a.length-1]!==i)a.push(i)}});return[...m].filter(x=>x[1].length>=min).sort((a,b)=>b[1].length-a[1].length)};
  const least=Math.max(12,Math.round(N*.0006)), okTag=g=>{const s=db.tag.a[g];return s.length>2&&s.length<25&&!DULL.test(s)&&!rude(s)&&!/^\d+$/.test(s)};
  let kindOf='tag', list=topics(q=>L.g[q]||[],least,okTag).slice(0,700);
  // Spam tags travel alone. A real topic keeps company: some related tag turns up on at least a tenth of its posts.
  const stem=s=>s.replace(/_/g,'').replace(/(?:s?of(?:instagram|insta|ig)?|s|\d{4})$/,'');
  const pals=(t,ix)=>{const m=new Map(),me=stem(db.tag.a[t]);for(const i of ix)for(const g of L.g[idx[i]])if(g!==t&&(okTag(g)||me.length>2&&db.tag.a[g].includes(me)))inc(m,g);return most(m.values(),0)/ix.length};
  list=list.filter(x=>pals(...x)>=.1);
  if(list.length<8){kindOf='creator';list=topics(q=>L.o.a[q]>=0?[L.o.a[q]]:[],Math.max(8,least),()=>true).slice(0,400)}
  const out=[];
  for(const [g,ix] of list){ // tags that travel together, or share a root and often meet, are one topic named after its biggest tag
    const me=stem(db.tag.a[g]||''), home=kindOf==='tag'&&out.find(o=>{let c=0;for(const i of ix)if(o.set.has(i))c++;return c>=ix.length*.5||c>=ix.length*.1&&o.stem.length>2&&me.includes(o.stem)});
    if(home){for(const i of ix)home.set.add(i);continue}
    out.push({g,stem:me,set:new Set(ix)})}
  for(const o of out){o.ix=[...o.set].sort((a,b)=>a-b);const t=o.ix.map(i=>day[i]);o.f=flare(t.length>1500?t.filter((_,i)=>i%Math.ceil(t.length/1500)===0):t,at,N);o.share=o.f.k?t.filter(d=>d>=o.f.a&&d<=o.f.b).length/t.length:0;
    o.lift=o.f.k?o.share/((at[o.f.b+1]-at[o.f.a])/N):0;o.mid=t[t.length>>1];o.months=new Set(t.map(d=>Math.floor(d/30.5))).size;
    o.name=kindOf==='tag'?'#'+db.tag.a[o.g]:db.ownName[o.g]||db.owner.a[o.g]}
  const hot=out.filter(o=>o.share>=.4&&o.lift>=3&&o.f.s>10).sort((a,b)=>b.f.s-a.f.s), pick=[];
  for(const o of hot){if(pick.length>=8)break;if(pick.some(p=>Math.abs(p.mid-o.mid)<9))continue;if(pick.filter(p=>Math.abs(p.mid-o.mid)<32).length>=2)continue;pick.push(o)}
  pick.sort((a,b)=>a.mid-b.mid);
  const seenMonths=new Set(day.map(d=>Math.floor(d/30.5))).size, even=o=>o.ix.length*(1-o.share)**2;
  const calm=out.filter(o=>!pick.includes(o)&&o.months>=seenMonths-1&&o.share<.45).sort((a,b)=>even(b)-even(a))[0];
  if(pick.length<3)return null;
  const fmt=o=>({name:o.name,n:o.ix.length,ix:Int32Array.from(o.ix),peak:[o.f.a,o.f.b]});
  return{kind:kindOf,list:pick.map(fmt),calm:calm&&seenMonths>4?fmt(calm):null};
}

/* ---------- the word that is most yours ----------
   For every word: how many times likelier you are to type it than everyone else in your chats, taking the cautious end
   of the 95% range so that a word seen a handful of times can't win by luck. */
function signature(Y,skip){
  const plain=m=>{const o=new Map(),long=[];for(const [w,n] of m)LONG.test(w)?long.push([w,n]):inc(o,w,n);return[o,long]};
  const [a,la]=plain(Y.a),[b,lb]=plain(Y.b);
  const home=w=>{const one=w.replace(/(.)\1{2,}/gu,'$1'),two=w.replace(/(.)\1{2,}/gu,'$1$1'),n=x=>(a.get(x)||0)+(b.get(x)||0);return n(two)>n(one)?two:one};
  const extra=(m,l)=>{for(const [w,n] of l.map(([w,n])=>[home(w),n]))inc(m,w,n)};extra(a,la);extra(b,lb);
  const min=Math.max(30,Y.A*.0008), out=[];
  for(const [w,x] of a){if(x<min||[...w].length<3||[...w].length>14||skip.has(w)||rude(w))continue;const y=b.get(w)||0;
    const low=Math.log((x+.5)/(Y.A+1))-Math.log((y+.5)/(Y.B+1))-1.96*Math.sqrt(1/(x+.5)+1/(y+.5));
    if(low>.7)out.push({w,n:x,them:y,ratio:y?(x/Y.A)/(y/Y.B):null,low})}
  return out.sort((p,q)=>q.low-p.low).slice(0,8).map(({w,n,them,ratio})=>({w,n,them,ratio}));
}

/* ---------- reels in the whole year: an estimate, because Instagram only lists the last few weeks ----------
   Two ways to scale those weeks up. By likes: reels watched for every reel liked, times all the reels liked this year.
   By days: reels watched per day here, times all the days here. The answer is the middle of the two. */
function allYear(db,own,{inY,D,y0,from,ND,end,order}){
  const v=db.view.filter(x=>x.k==='reels'&&inY(x.t)).map(x=>wall(x.t)), n=v.length, a=-most(v.map(w=>-w)), b=most(v);
  if(n<100||b-a<7*DAY)return null;
  const here=new Uint8Array(ND), inn=new Float64Array(ND), out=new Float64Array(ND), liked=new Float64Array(ND);for(const w of own)here[D(w)]=1;for(const w of v)here[D(w)]=1;
  let dIn=0,dOut=0,lIn=0,lOut=0;
  for(let d=from;d<ND;d++)if(here[d]){const s=y0+d*DAY,e=Math.min(s+DAY,Math.max(end,s));inn[d]=Math.max(0,Math.min(e,b)-Math.max(s,a))/DAY;out[d]=(e-s)/DAY-inn[d];dIn+=inn[d];dOut+=out[d]}
  for(const i of order)if(db.like.r.a[i]){const w=wall(db.like.t.a[i]);if(w>=a&&w<=b)lIn++;else{lOut++;liked[D(w)]++}}
  const perDay=n/dIn, perLike=lIn>=50&&lIn<=n?n/lIn:0, by=new Float64Array(ND);let sum=n;
  for(let d=from;d<ND;d++){by[d]=perLike?(perDay*out[d]+perLike*liked[d])/2:perDay*out[d];sum+=by[d]}
  if(sum<n*1.15)return null;
  return{n:Math.round(sum),byLikes:perLike?Math.round(n+perLike*lOut):null,byDays:Math.round(n+perDay*dOut),liked:lIn+lOut,share:lIn/n,perDay,here:here.reduce((p,q)=>p+q,0),by:Array.from(by,x=>Math.round(x*10)/10)};
}

const first=(n,taken)=>{const s=n.replace(/[^\p{L}\p{M}\p{N}'’.\- ]/gu,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean);const a=s[0]&&[...s[0]].length>1?s[0]:s.slice(0,2).join(' ')||n;const f=a===a.toUpperCase()&&a.length>3?a[0]+a.slice(1).toLowerCase():a;return taken&&taken.has(f)&&s[1]?f+' '+[...s[1]][0]:f};
const gone=n=>!n||/^instagram ?user$/i.test(n);

/* ---------- one year, every number ---------- */
function stats(db,y){
  const y0=Y0(y), y1=Y0(y+1), inY=t=>{const w=wall(t);return w>=y0&&w<y1};
  const own=Float64Array.from(db.own.v.filter(inY),wall).sort(), R={y,actions:own.length,name:db.name,first:db.name?first(db.name):'',user:db.user};
  if(!own.length)throw oops('few');
  const mt=db.msg.t.v, mh=db.msg.h.v, ms=db.msg.s.v, mi=[];for(let i=0;i<mt.length;i++)if(inY(mt[i]))mi.push(i);
  let end=own[own.length-1], start=own[0];for(const i of mi){const w=wall(mt[i]);if(w>end)end=w;if(w<start)start=w}
  for(const x of db.view)if(inY(x.t))end=Math.max(end,wall(x.t));
  const full=(y1-y0)/DAY, D=w=>Math.floor((w-y0)/DAY);let from=D(start), last=D(end);if(last>=full-3)last=full-1;if(from<3)from=0;
  const ND=last+1;R.days=ND;R.from=from;R.full=full;

  /* minutes */
  const mins=new Set();for(const t of own)mins.add(Math.floor(t/60));R.minutes=mins.size;

  /* likes */
  const L=db.like, order=[];for(let i=0;i<L.t.n;i++)if(inY(L.t.a[i]))order.push(i);order.sort((a,b)=>L.t.a[a]-L.t.a[b]);
  const lw=order.map(i=>wall(L.t.a[i]));R.likes=order.length;
  const base=order.length>=150?lw:own;R.base=order.length>=150?'likes':'taps';R.t=Int32Array.from(base,w=>Math.floor((w-y0)/60));
  const by=new Map();for(const i of order)if(L.o.a[i]>=0)inc(by,L.o.a[i]);R.creators=by.size;
  R.top=ranked(by,5).filter(x=>x[1]>=3).map(([o,n])=>({name:db.ownName[o]||db.owner.a[o],user:db.owner.a[o],n}));
  const day=lw.map(D);R.phases=order.length>=400&&ND-from>60?phases(db,order,day,ND):null;

  /* the nightly pause */
  const nights=[];for(let i=from;i<ND-1;i++){const a=y0+i*DAY+72000,w=own.subarray(lower(own,a),lower(own,a+64800+1));if(w.length<5)continue;let g=-1,s=0,e=0;for(let k=1;k<w.length;k++)if(w[k]-w[k-1]>=g){g=w[k]-w[k-1];s=w[k-1];e=w[k]}nights.push([i,s,e])}
  const tod=w=>Math.floor((w%DAY)/60), eve=w=>{const m=tod(w);return m>=900?m:m+1440}, mon=i=>new Date((y0+i*DAY)*1000).getUTCMonth();
  if(nights.length>=20){const lt=n=>median(n.map(x=>eve(x[1])))%1440, months=[...new Set(nights.map(x=>mon(x[0])))].map(m=>[m,nights.filter(x=>mon(x[0])===m)]).filter(x=>x[1].length>=8);
    const late=new Set();for(const w of own){const h=Math.floor(tod(w)/60);if(h===3||h===4)late.add(D(w))}
    R.night={n:nights.length,last:lt(nights),first:median(nights.map(x=>tod(x[2]))),late:late.size,early:months.length>1?[months[0][0],lt(months[0][1])]:null,recent:months.length>1?[months[months.length-1][0],lt(months[months.length-1][1])]:null}}
  const hrs=new Array(24).fill(0);for(const w of own)hrs[Math.floor(tod(w)/60)]++;R.hours=hrs;

  /* reels watched: Instagram only hands over the most recent weeks */
  const lk=new Set(L.c.v.filter(c=>c>=0));
  for(const k of ['reels','videos']){const v=db.view.filter(x=>x.k===k&&inY(x.t));if(v.length<30||R.reels&&R.reels.n>=v.length)continue;const d=v.map(x=>D(wall(x.t))),a=-most(d.map(x=>-x)),b=most(d),bars=Array.from({length:b-a+1},()=>[0,0]);let n=0,known=0;
    v.forEach((x,i)=>{const z=bars[d[i]-a];z[0]++;if(x.c>=0){known++;if(lk.has(x.c)){z[1]++;n++}}});R.reels={what:k,n:v.length,liked:known>v.length*.5&&R.likes?n:null,a,b,bars}}
  if(R.reels&&R.reels.what==='reels')R.reels.year=allYear(db,own,{inY,D,y0,from,ND,end,order});

  /* reels passed around */
  const S=db.share, inn=new Map, inL=new Map, out=new Map;let nin=0,nil=0,nout=0;
  for(let i=0;i<S.t.n;i++){if(!inY(S.t.a[i]))continue;const s=S.s.a[i],c=S.c.a[i],n=db.who.a[s];if(s===db.me){nout++;let q=out.get(c);if(!q)out.set(c,q=new Set);q.add(S.h.a[i])}else{nin++;const l=lk.has(c);if(l)nil++;if(!gone(n)){inc(inn,n);if(l)inc(inL,n)}}}
  const send=ranked(inn,5);R.shared={in:nin,liked:nil,out:nout,fwd:most([...out.values()].map(q=>q.size),0),list:send.map(([n,k])=>({name:n,n:k,liked:inL.get(n)||0}))};

  /* words and emoji */
  const Y=db.yr.get(y), skip=new Set();for(const n of db.who.a)for(const w of words(n))skip.add(w);for(const c of db.chat)for(const w of words(c.with+' '+c.id.replace(/_\d+$/,'')))skip.add(w);for(const k of db.nick)for(const w of words(k.name))skip.add(w);
  R.words=Y?Y.n:0;R.word=Y&&Y.A>=1500&&Y.B>=500?signature(Y,skip):[];
  const cm=db.comments.filter(c=>inY(c.t)&&c.s), ce=new Map;for(const c of cm)for(const e of new Set(emojis(c.s).map(x=>x[0])))inc(ce,e);
  const pr=Y?ranked(Y.pr,1)[0]:null, dm=Y?ranked(Y.em,6).filter(x=>x[1]>=5):[];
  R.emoji={dm,pair:pr&&pr[1]>=10?pr:null,pub:ranked(ce,5).filter(x=>x[1]>=3),comments:cm.length,seen:dm[0]?ce.get(dm[0][0])||0:0};

  /* chats: two chats with exactly the same full name are one person with two accounts */
  const P=new Map, key=h=>{const c=db.chat[h];return c.n===2&&c.inbox&&c.with?(gone(c.with)||!/\s/.test(c.with)?h+'\n'+c.with:c.with):null}, ck=db.chat.map((_,h)=>key(h));let mine=0,grp=0;
  for(const i of mi){const me=ms[i]===db.me;if(me)mine++;const k=ck[mh[i]];if(k===null){if(db.chat[mh[i]].n>2)grp++;continue}let p=P.get(k);if(!p)P.set(k,p={k,name:k.split('\n').pop(),n:0,mine:0});p.n++;if(me)p.mine++}
  const pp=[...P.values()].filter(p=>!gone(p.name)).sort((a,b)=>b.n-a.n), taken=new Set, short=new Map;
  const nm=n=>{if(!short.has(n)){const f=first(n,taken);taken.add(f);short.set(n,f)}return short.get(n)};
  R.inbox={msgs:mi.length,mine,groups:grp,chats:P.size,people:pp.slice(0,5).filter(p=>p.n>=15).map(p=>({name:nm(p.name),n:p.n,mine:p.mine}))};
  R.shared.list=R.shared.list.map(x=>({...x,name:nm(x.name)}));
  const T=pp[0];if(T&&T.n>=100){
    const a=new Int32Array(ND),b=new Int32Array(ND),m=new Set;let lastM=0,firstM=Infinity;for(const i of mi)if(ck[mh[i]]===T.k){const w=wall(mt[i]),d=D(w);(ms[i]===db.me?a:b)[d]++;m.add(Math.floor(w/60));if(w>lastM)lastM=w;if(w<firstM)firstM=w}
    const runs=[];let st=-1,days=0;for(let i=0;i<=ND;i++){const on=i<ND&&a[i]+b[i]>0;if(on)days++;if(on&&st<0)st=i;if(!on&&st>=0){runs.push([i-st,st,i-1]);st=-1}}
    const best=[...runs].sort((p,q)=>q[0]-p[0])[0], now=runs[runs.length-1];
    R.chat={name:nm(T.name),n:T.n,mine:T.mine,share:T.n/Math.max(1,mi.length),me:a,them:b,mins:m.size,oneIn:(lastM-(y0+from*DAY))/60/m.size,days,streak:best,now:now[2]>=ND-2&&now!==best&&now[0]>=5?now:null}}

  /* nicknames */
  // compared by their letters, so adding an emoji to the same name isn't a new name
  const nk=db.nick.filter(n=>inY(n.t)).sort((a,b)=>a.t-b.t), core=n=>n.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'')||n, self=new Set([core(db.name),...words(db.name),core(db.user||'')]), got=[];
  for(const h of new Set(nk.map(n=>n.h))){const l=nk.filter(n=>n.h===h&&n.me).filter((n,i,a)=>!i||core(a[i-1].name)!==core(n.name));
    l.forEach((n,i)=>{const nx=l[i+1], looks=nk.filter(x=>x.h===h&&x.me&&x.t>=n.t&&(!nx||x.t<nx.t));got.push({name:looks[looks.length-1].name,t:wall(n.t)-y0,secs:nx?nx.t-n.t:null,by:gone(db.who.a[n.by])||n.by===db.me?'':nm(db.who.a[n.by])})})}
  const long=n=>n.secs===null?1e12:n.secs, uniq=got.filter(n=>n.name&&!rude(n.name)&&!self.has(core(n.name))&&[...n.name].length<=28).sort((a,b)=>long(b)-long(a)).filter((n,i,a)=>a.findIndex(x=>core(x.name)===core(n.name))===i);
  R.nick=(uniq.length>5?[...uniq.slice(0,4),uniq[uniq.length-1]]:uniq).sort((a,b)=>a.t-b.t); // the four that lasted, and the one that didn't
  const gave=nk.filter(n=>!n.me&&!rude(n.name)&&[...n.name].length<=24);R.gave=gave.length?{to:gave.length,last:gave[gave.length-1].name,who:nm(db.chat[gave[gave.length-1].h].with||gave[gave.length-1].for)}:null;

  /* posts */
  const po=db.posts.filter(p=>inY(p.t)).sort((a,b)=>a.t-b.t), known=po.filter(p=>p.likes!==null);
  R.posted={n:po.length,likes:known.length===po.length&&po.length?known.reduce((a,p)=>a+p.likes,0):null,each:known.map(p=>p.likes),pics:[...po].filter(p=>p.uri).sort((a,b)=>(b.likes||0)-(a.likes||0)).slice(0,2).sort((a,b)=>a.t-b.t).map(p=>p.uri)};

  /* type: an adjective from the clock, a noun from whatever stands out most */
  const peak=hrs.indexOf(Math.max(...hrs)), lt=R.night?R.night.last:null, late=lt!==null&&lt<900?lt:null;
  R.adj=late!==null&&late>=75?'Night-Shift':late!==null&&late<75||peak>=22||peak<1?'Midnight':peak<5?'Night-Shift':peak<11?'Sunrise':peak<16?'Lunch-Break':peak<20?'After-Work':'Prime-Time';
  const dn=Math.max(1,ND-from), top=R.chat&&!gone(R.chat.name)?R.chat:null;
  const c=[['Plus-One',top&&top.n>=1000?top.share/.45:0,'one'],['Courier',nout/(dn*2.5),'sent'],['Applauder',R.likes/(dn*45),'likes'],['Commentator',cm.length/(dn*.8),'comments'],['Ringleader',mi.length>=1000?grp/mi.length/.45:0,'groups'],['Broadcaster',(po.length*3+db.stories)/(dn*.7),'posts'],['Scroller',R.reels?R.reels.n/R.reels.bars.length/220:0,'reels']].sort((a,b)=>b[1]-a[1]);
  R.noun=c[0][1]>=.6?c[0][0]:'Regular';R.why=c[0][1]>=.6?c[0][2]:'none';R.nout=nout;
  return R;
}
const TYPES={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
async function pictures(db,uris){const o=[];for(const u of uris){const e=db.media.find(x=>x.name.endsWith(u));if(!e||e.size>3e7)continue;try{o.push(new Blob([await bytesOf(e)],{type:TYPES[u.split('.').pop().toLowerCase()]}))}catch{}}return o}

return{read,years,stats,pictures,unzip,norm,kind,fix,emojis,words,rude,signature,flare,textOf,wall};
}
if(typeof module!=='undefined')module.exports=WrappedCore;
