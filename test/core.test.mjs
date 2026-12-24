// node --test        Everything here uses invented people. Expected numbers were worked out by hand from test/people.mjs.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {zip} from './zip.mjs';import {asha,files,at,like,oldLike,comment,msg,chat,garble,reel,YEAR,ME,BO} from './people.mjs';
const rq=createRequire(import.meta.url), C=rq('../core.js')(), demo=rq('../tools/demo.js');
const wrap=async(o,y=YEAR)=>C.stats(await C.read(files(o)),y), code=c=>e=>e.code===c;
const near=(a,b,d=1e-9)=>assert.ok(Math.abs(a-b)<=d,`${a} is not ${b}`);

/* ---------- text ---------- */
test('puts garbled text back together and leaves good text alone',()=>{
  for(const s of ['café','😭👉👈','नमस्ते','日本語','plain'])assert.equal(C.fix(garble(s)),s);
  for(const s of ['naïve','日本','Ünïcödé','',"it's"])assert.equal(C.fix(s),s);
  assert.equal(C.fix(undefined),'')});
test('sees one emoji where a person sees one',()=>{
  assert.deepEqual(C.emojis('a 👩‍👩‍👧 🏳️‍🌈 👍🏽 🇮🇳 ❤️ 1 © ok').map(x=>x[0]),['👩‍👩‍👧','🏳‍🌈','👍','🇮🇳','❤']);
  assert.deepEqual(C.emojis('😭😭').map(x=>x.slice(1)),[[0,2],[2,4]])});
test('splits words in scripts with and without spaces',()=>{
  assert.deepEqual(C.words("Don't STOP नमस्ते दुनिया https://a.b/c?d=e école 123"),["don't",'stop','नमस्ते','दुनिया','école']);
  assert.ok(C.words('今日は寒いですね').length>1)});
test('knows which words not to put on a card',()=>{for(const w of ['class','assistant','scunthorpe-free','hello','cocktail','grape','therapist'])assert.equal(C.rude(w),false,w);assert.equal(C.rude(['f','u','c','k','i','n','g'].join('')),true)});
test('tells messages from everything else in a chat',()=>{
  const k=s=>C.kind({content:s},s);
  for(const s of ['hello','I missed a call from mum','left the group. sad','You are the best','reacted badly to that'])assert.equal(k(s),'text',s);
  for(const s of ['Reacted 😂 to your message ','Liked a message'])assert.equal(k(s),'react',s);
  for(const s of ['bo.lind named the group Friday.','You created the group chat.','bo.lind changed the theme to Love.','ana set your nickname to X.','bo.lind left the group.'])assert.equal(k(s),'sys',s);
  assert.equal(C.kind({call_duration:0,content:'Audio call ended'},'Audio call ended'),'call');assert.equal(C.kind({photos:[1]},null),'photo');assert.equal(C.kind({share:{link:'x'},content:'You sent an attachment.'},'You sent an attachment.'),'share')});

/* ---------- three generations of file format ---------- */
test('reads the same like out of every format',()=>{
  const n=C.norm(like(9,'AB','mo.ss','Möss',['#Cats ','cats!']));assert.deepEqual({t:n.t,url:n.url,user:n.user,name:n.name,tags:n.tags},{t:9,url:reel('AB'),user:'mo.ss',name:'Möss',tags:['cats','cats']});
  const o=C.norm(oldLike(9,'AB','mo.ss'));assert.deepEqual({t:o.t,url:o.url,user:o.user},{t:9,url:reel('AB'),user:'mo.ss'})});
test('reads comments whose labels were translated',()=>{
  for(const keys of [undefined,['Commentaire','Propriétaire du média','Heure'],['Kommentar','Medieninhaber','Zeit']]){const n=C.norm(comment(5,'très bon ✨','leo',keys));assert.deepEqual([n.t,n.text,n.user],[5,'très bon ✨','leo'])}});
test('finds the date of a post in either place',()=>{assert.equal(C.norm({creation_timestamp:7,media:[]}).t,7);assert.equal(C.norm({media:[{uri:'a.jpg',creation_timestamp:8}]}).t,8)});

/* ---------- one person, worked out by hand ---------- */
test('counts Asha’s year exactly',async()=>{
  const db=await C.read(files(asha())), R=C.stats(db,YEAR);
  assert.deepEqual(C.years(db),{all:[{y:YEAR,n:370,d:100}],pick:YEAR});
  assert.equal(R.name,ME);assert.equal(R.first,'Asha');assert.equal(R.user,'asha.f');
  assert.equal(R.actions,370);                    // 300 likes, 60 texts, 4 shares, 4 comments, 2 posts
  assert.equal(R.minutes,366);                    // the 4 comments fall in the same minute as a text
  assert.deepEqual([R.from,R.days,R.full],[10,110,365]);
  assert.equal(R.likes,300);assert.equal(R.base,'likes');assert.equal(R.t.length,300);assert.equal(R.t[0],10*1440+540);assert.equal(R.creators,201);
  assert.deepEqual(R.top,[{name:'Möss Studio',user:'moss.studio',n:100}]);
  assert.deepEqual(R.night,{n:30,last:1410,first:540,late:0,early:[0,1410],recent:[1,1410]});
  assert.deepEqual([R.hours[9],R.hours[13],R.hours[20],R.hours[23],R.hours.reduce((a,b)=>a+b)],[100,100,70,100,370]);
  assert.deepEqual(R.reels,{what:'reels',n:40,liked:8,a:109,b:109,bars:[[40,8]],year:null});   // the 9 stories in the same list don't count
  assert.deepEqual(R.shared,{in:20,liked:6,out:4,fwd:1,list:[{name:'Cyra',n:20,liked:6}]});
  assert.equal(R.words,150);assert.deepEqual(R.word,[]);                             // too few words to pick one from
  assert.deepEqual(R.emoji,{dm:[['😭',30]],pair:null,pub:[['✨',3]],comments:4,seen:0});
  assert.deepEqual(R.inbox,{msgs:154,mine:64,groups:10,chats:2,people:[{name:'Bo',n:120,mine:60},{name:'Cyra',n:24,mine:4}]});
  assert.equal(R.chat.name,'Bo');assert.equal(R.chat.mins,90);assert.equal(R.chat.days,30);assert.deepEqual(R.chat.streak,[30,20,49]);assert.equal(R.chat.now,null);near(R.chat.oneIn,((49-10)*1440+20*60+6)/90,.01);
  assert.deepEqual(R.nick,[{name:'Biscuit 🍪',t:21*86400+36000,secs:864000,by:'Bo'},{name:'Captain',t:31*86400+36000,secs:null,by:'Bo'}]);assert.deepEqual(R.gave,{to:1,last:'Chief',who:'Bo'});
  assert.deepEqual(R.posted,{n:2,likes:12,each:[5,7],pics:['media/posts/a.jpg','media/posts/b.jpg']});
  assert.deepEqual([R.adj,R.noun,R.phases],['Sunrise','Regular',null]);assert.equal('gap'in R,false);
  const p=await C.pictures(db,R.posted.pics);assert.deepEqual(await Promise.all(p.map(async b=>[b.type,new Uint8Array(await b.arrayBuffer())[3]])),[['image/jpeg',1],['image/jpeg',2]])});
test('gives the same answers every time',async()=>assert.deepEqual(await wrap(asha()),await wrap(asha())));

/* ---------- every way the file can arrive ---------- */
const open=async(buf,name='export.zip')=>C.stats(await C.read([].concat(buf).map((b,i)=>({name:Array.isArray(buf)?`part${i}.zip`:name,blob:new Blob([b])}))),YEAR);
test('any kind of zip gives the same numbers as the bare files',async()=>{const want=await wrap(asha());
  for(const o of [{},{store:true},{late:true},{zip64:true},{comment:'made by somebody'},{late:true,zip64:true}])assert.deepEqual(await open(zip(asha(),o)),want,JSON.stringify(o));
  assert.deepEqual(await open(zip(Object.fromEntries(Object.entries(asha()).map(([k,v])=>['instagram-asha-2026-01-02/'+k,v])))),want,'inside a folder');
  assert.deepEqual(await open(zip(asha()),'download'),want,'without a .zip ending')});
test('a split export is put back together, and choosing a part twice changes nothing',async()=>{const e=Object.entries(asha()),want=await wrap(asha()),a=zip(Object.fromEntries(e.slice(0,3))),b=zip(Object.fromEntries(e.slice(3)));
  assert.deepEqual(await open([a,b]),want);assert.deepEqual(await open([b,a]),want);
  const same=await open([a,b,b]);assert.equal(same.inbox.msgs,want.inbox.msgs)});
test('says what is wrong instead of guessing',async()=>{
  const z=zip(asha()), rd=(b,n)=>C.read([{name:n||'x.zip',blob:new Blob([b])}]);
  await assert.rejects(rd(z.subarray(0,z.length*.7)),code('broken'));await assert.rejects(rd(new Uint8Array(5000)),code('broken'));await assert.rejects(rd(zip(asha(),{locked:true})),code('locked'));
  const bad=Buffer.from(z);bad.fill(255,60,400);await assert.rejects(rd(bad),code('broken'));
  await assert.rejects(rd(zip({'your_instagram_activity/likes/liked_posts.html':'<p>','start_here.html':'<p>'})),code('html'));
  await assert.rejects(rd(zip({'your_facebook_activity/messages/inbox/bo_1/message_1.json':chat([BO,ME],[])})),code('facebook'));
  await assert.rejects(rd(zip({'data/records.json':[1,2]})),code('other'));await assert.rejects(rd(zip({})),code('other'));await assert.rejects(rd('hello','cat.jpg'),code('nothing'));
  const few=await C.read(files({'your_instagram_activity/likes/liked_posts.json':[like(at(YEAR,3,9),'A','b')]}));assert.equal(C.years(few).pick,undefined)});
test('survives files that are empty, cut short or the wrong shape',async()=>{const L=asha()['your_instagram_activity/likes/liked_posts.json'], base='your_instagram_activity/';
  for(const junk of ['','{','null','[]','{}','[null,1,"x",{}]','{"a":[null,3,{"label_values":[{}]}]}','{"messages":null}'])for(const f of ['saved/saved_posts.json','comments/post_comments_1.json','story_interactions/polls.json','media/posts_1.json','messages/inbox/a_1/message_1.json','likes/liked_comments.json'])
    assert.equal((await wrap({[base+'likes/liked_posts.json']:L,[base+f]:junk})).likes,300,f+' '+junk)});
test('old-format likes count the same',async()=>{const l=[];for(let i=0;i<100;i++)for(const h of [9,13,23])l.push(oldLike(at(YEAR,10+i,h),`L${i}_${h}`,h===9?'moss.studio':'u'+i+h));
  const R=await wrap({'likes/liked_posts.json':{likes_media_likes:l}});assert.deepEqual([R.likes,R.minutes,R.creators,R.top[0].n,R.top[0].name],[300,300,201,100,'moss.studio'])});
test('a file too big to hold in memory is read record by record, with the same result',async()=>{
  const l=[];for(let i=0;i<16000;i++)l.push(like(at(YEAR,i%360,i%24,i%60),'c'+i,'u'+i%997,'Na"me } ] \\ '+i%997,['a','b{']));const s=JSON.stringify(l,null,1);assert.ok(s.length>6e6);
  const a=await wrap({'likes/liked_posts.json':s}), b=await wrap(Object.fromEntries([0,1,2,3,4,5,6,7].map(k=>[`likes/liked_posts_${k}.json`,l.slice(k*2000,k*2000+2000)])));assert.equal(a.likes,16000);assert.deepEqual(a,b);
  const c=await wrap({'likes/liked_posts.json':`{"likes_media_likes": ${s}}`});assert.deepEqual(c,a)});

/* ---------- people unlike Asha ---------- */
test('somebody who only likes things',async()=>{const R=await wrap({'likes/liked_posts.json':asha()['your_instagram_activity/likes/liked_posts.json']});assert.deepEqual([R.likes,R.inbox.people.length,R.chat,R.words,R.nick.length,R.posted.n,R.reels],[300,0,undefined,0,0,0,undefined])});
test('somebody who only chats',async()=>{const a=asha(), R=await wrap(Object.fromEntries(Object.entries(a).filter(([k])=>k.includes('message'))));assert.deepEqual([R.likes,R.base,R.t.length,R.inbox.msgs,R.name],[0,'taps',64,154,ME])});
test('who the file belongs to: the one name in every chat, or the last one listed',async()=>{const m=(a,b,d)=>chat([a,b],Array.from({length:40},(_,i)=>msg(at(YEAR,d+i%20,12,i),i%2?a:b,'hi')));
  const f=o=>C.read(files(o)).then(d=>d.name);assert.equal(await f({'messages/inbox/a_1/message_1.json':m('Bo','Zed 🦊',1),'messages/inbox/b_2/message_1.json':m('Cy','Zed 🦊',1)}),'Zed 🦊');assert.equal(await f({'messages/inbox/a_1/message_1.json':m('Bo','Zed',1)}),'Zed')});
test('two accounts with the same full name are one person, two with the same first name are not',async()=>{const m=(a,n,d)=>chat([a,ME],Array.from({length:n},(_,i)=>msg(at(YEAR,d+i%20,12,i%60),i%2?a:ME,'hi')));
  const R=await wrap({'messages/inbox/a_1/message_1.json':m('Bo Lind',60,1),'messages/inbox/a_2/message_1.json':m('Bo Lind',50,1),'messages/inbox/b_1/message_1.json':m('Bo Ray',40,1),'messages/inbox/c_1/message_1.json':m('Kim',30,1),'messages/inbox/c_2/message_1.json':m('Kim',20,1),'messages/inbox/d_1/message_1.json':m('Instagram User',90,1)});
  assert.deepEqual(R.inbox.people.map(p=>p.name+' '+p.n),['Bo 110','Bo R 40','Kim 30','Kim 20'])});
test('January wraps the year before',async()=>{const l=[];for(let d=0;d<300;d++)l.push(like(at(2025,d,12),'a'+d,'u'));for(let d=0;d<10;d++)for(let k=0;k<9;k++)l.push(like(at(2026,d,12,k),`b${d}_${k}`,'u'));
  const y=C.years(await C.read(files({'likes/liked_posts.json':l})));assert.deepEqual([y.pick,y.all.map(x=>x.y)],[2025,[2026,2025]])});

/* ---------- reels in the whole year ---------- */
// 200 days here, 20 reels liked on each. The watched list only covers the last 20 of them, noon to noon, 100 reels a day.
const watcher=(likesPerDay=()=>20,skip=()=>false)=>{const l=[],v=[];let n=0;for(let d=0;d<200;d++){if(skip(d))continue;for(let i=0;i<likesPerDay(d);i++)l.push(like(at(YEAR,d,12,i%60,i),'k'+n++,'u'))}
  for(let i=0;i<=2000;i++)v.push(like(Math.round(at(YEAR,179,12)+i*864),'v'+i,'u'));return{'likes/liked_posts.json':l,'story_interactions/stories_viewed.json':v}};
test('estimates the year from the weeks Instagram lists, by likes and by days',async()=>{const y=(await wrap(watcher())).reels.year;
  assert.equal(y.liked,4000);assert.equal(y.here,200);near(y.perDay,100,.1);           // 2,001 reels in 20 days
  near(y.byDays,2001+179.5*100,20);near(y.byLikes,2001*4000/(20*20+1),20);near(y.n,(y.byDays+y.byLikes)/2,1);near(y.by.reduce((a,b)=>a+b)+2001,y.n,12)});
test('the estimate leaves out days away, and follows the likes when the year was uneven',async()=>{
  const away=(await wrap(watcher(undefined,d=>d>=50&&d<100))).reels.year;assert.equal(away.here,150);near(away.byDays,2001+129.5*100,20);assert.equal(away.by.slice(50,100).reduce((a,b)=>a+b),0);
  const busy=(await wrap(watcher(d=>d<100?40:20))).reels.year;near(busy.byLikes/busy.byDays,1.5,.03);near(busy.n,(busy.byLikes+busy.byDays)/2,1);assert.ok(busy.by[50]>busy.by[150]*1.4)});
test('no estimate from too little: a few days, a few reels, or a list that already covers the year',async()=>{const w=watcher(), V='story_interactions/stories_viewed.json';
  assert.equal((await wrap({...w,[V]:w[V].slice(-500)})).reels.year,null);assert.equal((await wrap({...w,[V]:w[V].filter((_,i)=>i%25===0)})).reels.year,null);
  assert.equal((await wrap({...w,[V]:Array.from({length:2000},(_,i)=>like(at(YEAR,i/10|0,12,i%10),'z'+i,'u'))})).reels.year,null);
  const few=(await wrap(watcher(()=>1))).reels.year;assert.equal(few.byLikes,null);assert.equal(few.n,few.byDays)}); // 20 likes are too few to go by
test('a very long list is no problem',async()=>{const v=Array.from({length:200000},(_,i)=>({timestamp:at(YEAR,300)+i*12,label_values:[{label:'URL',href:reel('w'+i)}]}));
  const R=(await wrap({'story_interactions/stories_viewed.json':v,'likes/liked_posts.json':v.filter((_,i)=>i%10===0)})).reels;assert.deepEqual([R.n,R.liked],[200000,20000])});

/* ---------- the statistics ---------- */
test('the scan finds a burst where it was put, and none where there is none',()=>{const N=20000,ND=360,at=new Float64Array(ND+2);for(let d=0;d<ND;d++)at[d+1]=at[d]+N/ND;at[ND+1]=at[ND];
  const burst=[];for(let i=0;i<90;i++)burst.push(100+i%20);for(let i=0;i<30;i++)burst.push(i*12);burst.sort((a,b)=>a-b);const f=C.flare(burst,at,N);assert.ok(f.a>=96&&f.b<=122&&f.s>100,JSON.stringify(f));
  const even=[];for(let i=0;i<120;i++)even.push(i*3);assert.ok(C.flare(even,at,N).s<4)});
test('phases: real topics in order, related tags merged, spam left out, the constant one kept apart',async()=>{
  let s=5;const g=()=>(s=s*48271%2147483647)/2147483647, l=[];let n=0;const add=(d,tags)=>l.push(like(at(YEAR,Math.floor(d),8+Math.floor(g()*14),Math.floor(g()*60)),'p'+n++,'u'+n,'',tags));
  for(let i=0;i<6000;i++)add(g()*360,g()<.4?['reels','fyp']:[]);
  for(const [t,u,a,b] of [['chess','chessmoves',20,45],['monsoon','rain',150,185],['diwali','lights',285,305]])for(let i=0;i<160;i++)add(a+g()*(b-a),i%2?[t,u]:[t]);
  for(let i=0;i<150;i++)add(200+g()*12,['zzqspam']);                                     // always alone: no company, not a topic
  for(let i=0;i<500;i++)add(g()*360,i%3?['plants']:['plants','garden']);
  const p=(await wrap({'likes/liked_posts.json':l})).phases;assert.deepEqual(p.list.map(x=>x.name),['#chess','#monsoon','#diwali']);assert.equal(p.calm.name,'#plants');assert.ok(p.list[0].n>=160&&p.list[0].peak[0]>=18&&p.list[0].peak[1]<=47)});
test('the word that is most yours: not a common one, not a name, not a rude one, not a lucky one',async()=>{const list=[];let k=0;const say=(w,s,n)=>{for(let i=0;i<n;i++)list.push(msg(at(YEAR,1+k++%300,12,k%60),w,s))};
  say(ME,'zindabad',80);say(ME,'the weather today is lovely',500);say(BO,'the weather today is fine',400);say(ME,['s','h','i','t'].join(''),200);say(ME,'lind',150);say(ME,'serendipity',8);say(BO,'zindabad',1);say(ME,'yesssss',60);say(ME,'yes',60);say(BO,'yes',90);
  const R=await wrap({'messages/inbox/bolind_1/message_1.json':chat([BO,ME],list)}), w=R.word.map(x=>x.w);assert.equal(w[0],'lovely');assert.ok(w.includes('zindabad'));for(const no of ['weather','the','lind','serendipity','yes','yesssss'])assert.ok(!w.includes(no),no);assert.equal(w.length,2);assert.equal(R.word[1].them,1);near(R.word[1].ratio,(80/R.words)/(1/(400*5+90+1)),2)});
test('the person on the front page has something for every slide',async()=>{const R=C.stats(await C.read(demo(2026)),2026);
  assert.ok(R.minutes>1440&&R.likes>20000&&R.night&&R.reels.liked&&R.phases.list.length>5&&R.phases.calm&&R.top.length===5&&R.shared.list.length===5&&R.word[0].w==='righto'&&R.emoji.pub.length&&R.inbox.people.length===5&&R.chat.now&&R.nick.length>2&&R.posted.likes&&R.noun==='Courier')});
