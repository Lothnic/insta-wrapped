/* The example on the front page. Invents a person, writes their "export" in Instagram's own file format, and hands it to
   the same reader everybody else's file goes through. Nobody in here is real. */
function WrappedDemo(year,lastDay){
'use strict';
let s=20261;const g=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=a=>a[g()*a.length|0], weigh=(a,w)=>{let r=g()*w.reduce((x,y)=>x+y,0);for(let i=0;i<a.length;i++)if((r-=w[i])<0)return a[i];return a[a.length-1]};
const DAYS=lastDay||354, at=(d,m)=>Math.floor(new Date(year,0,1+d,0,0,g()*60).getTime()/1000+m*60);
const QUIET=new Set([98,99,244]); // days without a word to their best friend, so there's a streak to break
const HOURS=[2.6,.25,.02,0,0,0,.3,3.4,6.4,4.6,3,3.6,6,5,3.4,3.2,3.8,5,6.2,7.4,9.2,11.8,12.8,9.4];
const minute=()=>weigh([...HOURS.keys()],HOURS)*60+g()*60, when=()=>{for(;;){const d=g()*DAYS|0;if(g()<.7+.3*Math.sin(d/29))return at(d,minute())}};
const box=(name,data)=>({name:'example/'+name,blob:new Blob([JSON.stringify(data)])}), ascii=x=>{const b=new TextEncoder().encode(x);let o='';for(const c of b)o+=String.fromCharCode(c);return o};
const code=n=>'X'+(n*7919+1e6).toString(36);

/* who they follow around */
const STARS=[['Slow Trains','slow.trains',214],['Harbour FC','harbourfc',171],['The Loaf Club','loaf.club',146],['Desk Cat Daily','deskcat.daily',133],['Tiny Kilns','tinykilns',92]];
const CREW='Moss,Fern,Pixel,Copper,Maple,Orbit,Velvet,Pebble,Juniper,Static,Marble,Cobalt,Willow,Amber,Echo'.split(','), THING='Studio,Kitchen,Radio,Garage,Notes,Press,Films,Cycles,Garden,Supply,Diaries,Theatre'.split(',');
const TOPICS=[['sourdough','baking',18,44,240],['halfmarathon','running',62,107,330],['eurovision','music',118,136,170],['worldcup','football',160,201,520],['nightmarket','streetfood',232,252,190],['pottery','ceramics',262,305,300],['fairisle','knitting',318,351,260]];
const link=n=>`https://www.instagram.com/${n%7||n>=9e5?'reel':'p'}/${code(n)}/`; // one like in seven is a photo
const like=(t,n,owner,tags)=>({timestamp:t,media:[],label_values:[{label:'URL',value:link(n),href:link(n)},{title:'Hashtags',dict:tags.map(x=>({dict:[{label:'Name',value:x}]}))},{title:'Owner',dict:[{dict:[{label:'URL',value:`https://www.instagram.com/${owner[1]}`},{label:'Name',value:owner[0]},{label:'Username',value:owner[1]}]}]}]});
const anyone=()=>{const a=pick(CREW),b=pick(THING),n=g()*900|0;return[`${a} ${b}`,`${a}.${b}${n}`.toLowerCase()]}, likes=[];let id=0;
for(const o of STARS)for(let i=0;i<o[2];i++)likes.push(like(when(),id++,o,o[1]==='deskcat.daily'?['cats']:[]));
for(const [a,b,x,y,n] of TOPICS){for(let i=0;i<n;i++){const d=x+(g()+g())/2*(y-x)|0;likes.push(like(at(d,minute()),id++,anyone(),g()<.5?[a,b]:[a]))}for(let i=0;i<n*.12;i++)likes.push(like(when(),id++,anyone(),[a]))}
for(let i=0;i<560;i++)likes.push(like(when(),id++,anyone(),g()<.4?['cats','kitten']:['cats']));
for(let i=0;i<20600;i++)likes.push(like(when(),id++,anyone(),g()<.3?['reels','explore']:[]));

/* reels watched, only the last month of them, as in a real export: the ones they liked in that month, and the ones they didn't */
const liked=()=>{const u=g()*id|0;return u%7?u:u+1}, month=at(DAYS-31,0), seen=[];
for(const l of likes)if(l.timestamp>month&&l.label_values[0].value.includes('/reel/')&&g()<.97)seen.push({...l,timestamp:l.timestamp-2-(g()*40|0)});
while(seen.length<5230)seen.push(like(at(DAYS-31+(g()*31|0),minute()),9e5+seen.length,anyone(),[]));

/* chats */
const ME='Robin Vale', files=[];
const SAY=['are you home yet','that is so good','wait what','ok I am on my way','look at this one','no way','I had the best sandwich today','did you see the match','we should go there','call me when you can','I cannot stop laughing','remind me tomorrow','this song though','the train is late again','happy for you','come over on sunday','I will bring snacks','sleep well','good morning','what a goal'];
const MINE=['righto see you then','righto','righto, on it','ok righto that works'], EM=['😭','😭','😭','😂','🫶','✨','😭😭'], THEIRS=['haha','love it','yes please','on my way','so true','❤️','send me that','see you then','works for me'];
const chat=(who,n,share,reels,streak,extra=[],more=null)=>{const ms=[...extra], all=more||[who];
  for(let i=0;i<n;i++){let d=g()*DAYS|0;if(!streak&&g()<.35&&d%3){i--;continue}if(streak&&g()<.12)d=Math.min(DAYS-1,150+g()*58|0);if(streak&&QUIET.has(d)){i--;continue}
    const me=g()<share, t=at(d,minute())*1000, m={sender_name:me?ME:pick(all),timestamp_ms:t};
    if(g()<reels){const u=g()<(me?.4:.17)?liked():8e5+(g()*(me?900:4e4)|0);m.share={link:`https://www.instagram.com/reel/${code(u)}/`}}
    else m.content=ascii(me?(g()<.075?pick(MINE):pick(SAY))+(g()<.11?' '+pick(EM):'')+(g()<.013?' 🫠🫶':''):g()<.55?pick(THEIRS):pick(SAY));
    ms.push(m)}
  ms.sort((a,b)=>b.timestamp_ms-a.timestamp_ms);const dir=who.toLowerCase().replace(/\W/g,'')+'_'+(n*37);
  files.push(box(`your_instagram_activity/messages/inbox/${dir}/message_1.json`,{participants:[...all,ME].map(name=>({name})),messages:ms,title:who}))};
const nick=(d,by,text)=>({sender_name:by,timestamp_ms:at(d,1100)*1000,content:ascii(text)});
chat('Ida Moss',21400,.47,.1,true,[nick(33,'Ida Moss','ida.moss set your nickname to Captain Crumb.'),nick(121,'Ida Moss','ida.moss set your nickname to Snooze Button 😴.'),nick(203,'Ida Moss','ida.moss set your nickname to Goal Machine.'),nick(204,'Ida Moss','ida.moss set your nickname to Clay Baby 🏺.'),nick(260,ME,'You set the nickname for Ida Moss to Head Chef 🍞.')]);
chat('Teo Park',7900,.42,.24,false);chat('June Adler',4600,.5,.1,false);chat('Kit Ferro',2700,.38,.32,false);chat('Noor Haddad',1500,.55,.06,false);chat('Sunday Football',3100,.2,.12,false,[],['Teo Park','Kit Ferro','Amir Lund']);

/* the rest */
const PUB=['✨','✨','✨ so good','love this ✨','🔥','😂','what a place','congrats!','🫶','need the recipe','beautiful','ok wow 🔥'];
files.push(box('your_instagram_activity/likes/liked_posts.json',likes),box('your_instagram_activity/story_interactions/stories_viewed.json',seen),
  box('your_instagram_activity/comments/post_comments_1.json',Array.from({length:164},()=>({string_map_data:{Comment:{value:ascii(pick(PUB))},'Media Owner':{value:anyone()[1]},Time:{timestamp:when()}}}))),
  box('your_instagram_activity/likes/liked_comments.json',{likes_comment_likes:Array.from({length:6200},()=>({title:anyone()[1],string_list_data:[{timestamp:when()}]}))}),
  box('your_instagram_activity/media/posts_1.json',[[41,188],[96,243],[205,301],[241,176],[299,259],[340,214]].map(([d,n])=>({media:[],creation_timestamp:at(d,1090),like_count:n}))),
  box('your_instagram_activity/media/stories.json',{ig_stories:Array.from({length:74},()=>({uri:'',creation_timestamp:when()}))}),
  box('personal_information/personal_information/personal_information.json',{profile_user:[{string_map_data:{Username:{value:'robin.vale'},Name:{value:ME}}}]}));
return files;
}
if(typeof module!=='undefined')module.exports=WrappedDemo;
