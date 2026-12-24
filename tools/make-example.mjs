// Counts the invented export in demo.js and stores the answers in example.js, so the front page can play at once.
// Run after changing core.js or demo.js:  node tools/make-example.mjs [year]
import fs from 'node:fs';import {createRequire} from 'node:module';
const rq=createRequire(import.meta.url), C=rq('../core.js')(), demo=rq('./demo.js'), year=+process.argv[2]||new Date().getFullYear();
const r=C.stats(await C.read(demo(year)),year);
const pack=(a,delta)=>{const o=[];let p=0;for(let v of a){const x=delta?v-p:v;p=v;v=x;while(v>127){o.push(v&127|128);v>>>=7}o.push(v)}return Buffer.from(o).toString('base64')};
r.t=pack(r.t,1);for(const p of [...r.phases.list,r.phases.calm].filter(Boolean))p.ix=pack(p.ix,1);r.chat.me=pack(r.chat.me);r.chat.them=pack(r.chat.them);
fs.writeFileSync(new URL('../example.js',import.meta.url),`/* Made by tools/make-example.mjs. This person doesn't exist. */
const EXAMPLE=()=>{const R=${JSON.stringify(r)};
const un=(b,delta)=>{const s=atob(b),o=[];let v=0,h=0,a=0;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);v|=(c&127)<<h;if(c&128)h+=7;else{a=delta?a+v:v;o.push(a);v=0;h=0}}return Int32Array.from(o)};
R.t=un(R.t,1);for(const p of [...R.phases.list,R.phases.calm])if(p)p.ix=un(p.ix,1);R.chat.me=un(R.chat.me);R.chat.them=un(R.chat.them);return R};
`);
console.log('example.js',fs.statSync(new URL('../example.js',import.meta.url)).size,'bytes',r.likes,'likes');
