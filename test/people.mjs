// Invented people, written in Instagram's own file formats. Nobody in here is real.
export const at=(y,day,h=0,m=0,s=0)=>Math.floor(new Date(y,0,1+day,h,m,s).getTime()/1000);
export const garble=s=>String.fromCharCode(...new TextEncoder().encode(s));          // the way Instagram writes anything that isn't plain ASCII
export const reel=c=>`https://www.instagram.com/reel/${c}/`;
// the same thing, in the three formats Instagram has used
export const like=(t,code,user,name='',tags=[])=>({timestamp:t,media:[],label_values:[{label:'URL',value:reel(code),href:reel(code)},{title:'Hashtags',dict:tags.map(x=>({dict:[{label:'Name',value:x}],title:''}))},{title:'Owner',dict:[{dict:[{label:'URL',value:'https://www.instagram.com/'+user},{label:'Name',value:garble(name)},{label:'Username',value:user}],title:''}]}]});
export const oldLike=(t,code,user)=>({title:user,string_list_data:[{href:reel(code),value:garble('👍'),timestamp:t}]});
export const comment=(t,text,owner,keys=['Comment','Media Owner','Time'])=>({string_map_data:{[keys[0]]:{value:garble(text)},[keys[1]]:{value:owner},[keys[2]]:{timestamp:t}}});
export const msg=(t,who,x)=>({sender_name:garble(who),timestamp_ms:t*1000+7,...(typeof x==='string'?{content:garble(x)}:x)});
export const chat=(names,list)=>({participants:names.map(name=>({name:garble(name)})),messages:[...list].sort((a,b)=>b.timestamp_ms-a.timestamp_ms),title:garble(names[0]),thread_path:'inbox/x',magic_words:[]});

// Asha Fenn, 2025. Every number about this person can be worked out on paper.
export const YEAR=2025, ME='Asha Fenn', BO='Bo Lind', CY='Cyra Fell';
export function asha(){
  const y=YEAR, likes=[], watched=[], bo=[], cy=[], group=[];
  for(let i=0;i<100;i++)[[9,0],[13,0],[23,30]].forEach(([h,m],j)=>likes.push(like(at(y,10+i,h,m),`L${i}_${j}`,j?`user${i}${j}`:'moss.studio',j?'':'Möss Studio')));
  for(let i=0;i<30;i++){const d=20+i;bo.push(msg(at(y,d,20,0),ME,'so anyway zindabad'),msg(at(y,d,20,0,30),BO,'haha ok'),msg(at(y,d,20,5),ME,'good night 😭'),msg(at(y,d,20,6),BO,'good night'))}
  bo.push(msg(at(y,25,20,7),BO,'Reacted 😂 to your message '),msg(at(y,25,20,8),BO,{call_duration:60,content:'Audio call ended'}),msg(at(y,25,20,9),BO,'Liked a message'),
    msg(at(y,21,10,0),BO,'bo.lind set your nickname to Biscuit 🍪.'),msg(at(y,31,10,0),BO,'bo.lind set your nickname to Captain.'),msg(at(y,31,11,0),ME,'You set the nickname for Bo Lind to Chief.'));
  for(let i=0;i<20;i++){cy.push(msg(at(y,30+i,20,2),CY,{share:{link:reel(i<6?`L${i}_1`:`S${i}`)}}))}
  for(let i=0;i<4;i++)cy.push(msg(at(y,60+i,20,3),ME,{share:{link:reel('S19')}}));
  for(let i=0;i<10;i++)group.push(msg(at(y,70,21,i),i%2?BO:CY,'match tonight?'));
  for(let i=0;i<40;i++)watched.push({...like(at(y,109,10,i),i<8?`L${i}_2`:`W${i}`,'someone')});
  for(let i=0;i<9;i++)watched.push({timestamp:at(y,108,10,i),media:[],label_values:[{label:'URL',href:'https://www.instagram.com/stories/someone/123'+i,value:'https://www.instagram.com/stories/someone/123'+i}]});
  const A='your_instagram_activity/';
  return{[A+'likes/liked_posts.json']:likes,[A+'story_interactions/stories_viewed.json']:watched,
    [A+'messages/inbox/bolind_111/message_1.json']:chat([BO,ME],bo),[A+'messages/inbox/cyrafell_222/message_1.json']:chat([CY,ME],cy),[A+'messages/inbox/friday_333/message_1.json']:chat([BO,CY,ME],group),
    [A+'comments/post_comments_1.json']:[comment(at(y,40,20,0),'✨ lovely','a'),comment(at(y,41,20,0),'✨','b'),comment(at(y,42,20,0),'✨✨','c'),comment(at(y,43,20,0),'nice','d')],
    [A+'media/posts_1.json']:[{media:[{uri:'media/posts/a.jpg',creation_timestamp:at(y,50,20,0)}],creation_timestamp:at(y,50,20,0),like_count:5},{media:[{uri:'media/posts/b.jpg',creation_timestamp:at(y,52,20,0)}],creation_timestamp:at(y,52,20,0),like_count:7}],
    'personal_information/personal_information/personal_information.json':{profile_user:[{string_map_data:{Username:{value:'asha.f'},Name:{value:ME}}}]},
    'media/posts/a.jpg':new Uint8Array([255,216,255,1]),'media/posts/b.jpg':new Uint8Array([255,216,255,2])}}
export const files=o=>Object.entries(o).map(([name,d])=>({name,blob:new Blob([d instanceof Uint8Array||typeof d==='string'?d:JSON.stringify(d)])}));
