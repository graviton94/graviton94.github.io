// Run from the repository: node docs/playable-attribution.test.cjs
// Executes the page's actual JS in a lightweight DOM stub; does not perform network requests.
// Embedded image bytes are irrelevant to link attribution and replaced in the test VM.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const scripts=html=>[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1].replace(/data:image\/[a-z0-9+.-]+;base64,[A-Za-z0-9+/=]+/gi,'data:image/webp;base64,AAA='));
const patched=scripts(read('mintandfriends/play/index.html'));
const attrib=read('mintandfriends/attribution-v1.js');
const shares=Object.fromEntries(['ko','en','ja','es','vi','id','de','tr'].map(l=>[l,scripts(read('mintandfriends/play/share/'+l+'/index.html'))]));
const langs=['ko','en','ja','es','vi','id','de','tr'];
const site='https://graviton94.github.io/mintandfriends/play/';
const keys=['utm_source','utm_medium','utm_campaign'];
const marketing={utm_source:'threads',utm_medium:'organic_social',utm_campaign:'mint_id_test_web_puzzle'};
const tag=new URLSearchParams(marketing).toString();
let count=0;
class E {
 constructor(){this.children=[];this.dataset={};this.attributes={};this.style={};this.classList={toggle(){},add(){},remove(){}};this.hidden=false}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 get firstElementChild(){return this.children[0]||null}
 setAttribute(k,v){this.attributes[k]=String(v)}
 getAttribute(k){return this.attributes[k]??null}
 focus(){}
 querySelector(){return this.children[0]}
}
function runPlay(scripts,qs,ref=''){
 const els=new Map();
 const doc={referrer:ref,getElementById(id){if(!els.has(id))els.set(id,new E());return els.get(id)},createElement(){return new E()},documentElement:{}};
 const loc={href:site+'?'+qs};
 let share;
 const ctx=vm.createContext({document:doc,location:loc,navigator:{language:'en',share:async ({url})=>{share=url}},URL,URLSearchParams,Image:E,setTimeout});
 scripts.forEach(x=>vm.runInContext(x,ctx));
 return {doc,els,share:()=>share};
}
function expectedFallback(source,lang){return [{utm_source:source,utm_medium:'playable_demo',utm_campaign:'mints_snow_day'+(['de','tr'].includes(lang)?'_'+lang:'')},{utm_source:source,utm_medium:'playable_demo',utm_campaign:'mints_snow_day_entry'+(['de','tr'].includes(lang)?'_'+lang:'')}]}
function checkPlay(obj,lang,expect,name){
 for (let [i,id] of ['play','play-entry'].entries()){
  let u=new URL(obj.els.get(id).href);
  assert.equal(u.origin,'https://play.google.com',name+' origin');
  assert.equal(u.pathname,'/store/apps/details',name+' path');
  assert.equal(u.searchParams.get('id'),'io.github.graviton94.mintandfriends',name+' id');
  assert.equal(u.searchParams.get('hl'),lang,name+' language');
  assert.equal(u.searchParams.get('gl'),({de:'DE',tr:'TR'})[lang]??null,name+' country');
  for(let k of keys){assert.equal(u.searchParams.getAll(k).length,1,name+' top unique '+k);assert.equal(u.searchParams.get(k),expect[i][k],name+' top '+k);}
  let nested=new URLSearchParams(u.searchParams.get('referrer'));
  assert.deepEqual(Object.fromEntries(nested),expect[i],name+' nested');
  count++;
 }
}
(async()=>{
 for(let l of langs){
  let n=runPlay(patched,'lang='+l);
  checkPlay(n,l,expectedFallback('studio_site',l),'untagged '+l);
  let tagged=runPlay(patched,'lang='+l+'&'+tag,'https://www.threads.com/post/test');
  checkPlay(tagged,l,[marketing,marketing],'direct '+l);
  const b=tagged.els.get('board').children;
  for(let i of [0,3,5,7,3,7])b[i].onclick();
  assert.equal(tagged.els.get('result').hidden,false,'solved '+l);
  tagged.els.get('choices').children[0].onclick();
  assert.equal(tagged.els.get('prize-actions').hidden,false,'decorated '+l);
  checkPlay(tagged,l,[marketing,marketing],'after puzzle '+l);
  await tagged.els.get('share').onclick();
  const s=new URL(tagged.share());
  assert.equal(s.pathname,'/mintandfriends/play/share/'+l+'/');
  assert.deepEqual(Object.fromEntries(s.searchParams),{p:'first-sprout'},'shared URL clean '+l);
  checkPlay(tagged,l,[marketing,marketing],'after share '+l);
  // Run the actual locale share redirect and ensure original marketing isn't inherited.
  for(let p of ['first-sprout','invalid']){
   let to;
   const e=new E();
   for(const redirect of shares[l])vm.runInNewContext(redirect,{URL,URLSearchParams,location:{search:'?p='+p,replace(x){to=x}},document:{getElementById(){return e}}});
   const shared=new URL(to);assert.equal(shared.searchParams.get('p'),'first-sprout');
   assert.equal(shared.searchParams.get('lang'),l);
   assert.equal(shared.searchParams.get('src'),'shared');
   assert.equal(shared.href,e.href);
   checkPlay(runPlay(patched,shared.search.slice(1),s.href),l,expectedFallback('shared',l),'share redirect '+l+' '+p);
  }
  const switchTo=l==='de'?'id':'de';
  tagged.els.get('language').onchange({target:{value:switchTo}});
  checkPlay(tagged,switchTo,[marketing,marketing],'switch '+l+' '+switchTo);
 }
 const broken=[
  'utm_source=threads&utm_medium=organic_social',
  tag+'&utm_source=duplicate',
  tag+'&utm_medium=organic_social',
  tag+'&utm_campaign=mint_id_duplicate',
  'utm_source=%3Cscript%3E&utm_medium=organic_social&utm_campaign=mint_id_valid',
  'utm_source=threads&utm_medium=organic%20social&utm_campaign=mint_id_valid',
  'utm_source=threads&utm_medium=organic_social&utm_campaign=invalid',
  'utm_source='+('a'.repeat(81))+'&utm_medium=organic_social&utm_campaign=mint_id_long',
  'utm_source=&utm_medium=organic_social&utm_campaign=mint_id_valid',
 ];
 for(let bad of broken){
  let qs='lang=id&src=pixelpicked&'+bad;
  const n=runPlay(patched,qs);
  checkPlay(n,'id',expectedFallback('pixelpicked','id'),'bad '+bad);
 }
 const legacy=[
 ['src=shared','', 'shared'],['src=press','https://pemo.jp/news','pemo'],['src=press','https://example.org/news','press'],
 ['','https://www.game-loop.com/play','gameloop'],['','https://pixelpicked.com/demo','pixelpicked'],['utm_source=just1more.games','','just1more'],
 ['','https://youtu.be/demo','youtube'],['','https://www.pinterest.com/','pinterest'],['','https://unknown.example/','other'],
 ['src=shared','https://www.threads.com/','shared'],
 ['src=studio_site','https://www.threads.com/','studio_site']
 ];
 for(let [params,ref,source] of legacy){
  const qs='lang=de&'+params;
  const n=runPlay(patched,qs,ref);
  checkPlay(n,'de',expectedFallback(source,'de'),'legacy '+source);
 }
 // Incoming complete tags beat legacy studio_site when navigating from a tagged intro.
 let t=runPlay(patched,'lang=tr&src=studio_site&'+tag,'https://graviton94.github.io/mintandfriends/tr/');
 checkPlay(t,'tr',[marketing,marketing],'intro -> demo');
 function runAttr(src,hrefs,search){
  const links=hrefs.map(x=>{const e=new E();e.setAttribute('href',x);return e});
  const context={URL,URLSearchParams,window:{location:{href:'https://graviton94.github.io/mintandfriends/de/?'+search}},document:{querySelectorAll(){return links}}};
  vm.runInNewContext(src,context);return links.map(x=>x.getAttribute('href'));
 }
 const hrefs=['/mintandfriends/play/?lang=de&p=first-sprout&src=studio_site#demo','/mintandfriends/play/index.html?lang=tr','/mintandfriends/play/share/id/?p=first-sprout','https://elsewhere.example/mintandfriends/play/','/mintandfriends/ja/devlog/?x=1#section','https://play.google.com/store/apps/details?id=io.github.graviton94.mintandfriends&hl=de&gl=DE','https://play.google.com/store/apps/details?id=other'];
 let newAttr=runAttr(attrib,hrefs,tag);
 for(let i of [0,1]){
  let u=new URL(newAttr[i],site);for(let k of keys)assert.equal(u.searchParams.get(k),marketing[k]);count++;
  assert.equal(u.searchParams.get('lang'),i===0?'de':'tr');
 }
 assert.equal(new URL(newAttr[0],site).searchParams.get('p'),'first-sprout');
 assert.equal(new URL(newAttr[0],site).searchParams.get('src'),'studio_site');
 assert.equal(new URL(newAttr[0],site).hash,'#demo');
 for(let i of [2,3,6])assert.equal(newAttr[i],hrefs[i],'unrelated links unchanged '+i);
 const intro=new URL(newAttr[4],site);for(let k of keys)assert.equal(intro.searchParams.get(k),marketing[k]);assert.equal(intro.searchParams.get('x'),'1');assert.equal(intro.hash,'#section');
 for(let bad of broken)assert.deepEqual(runAttr(attrib,hrefs,bad),hrefs,'invalid intro unchanged '+bad);
 const side=new URL(newAttr[5]);
 assert.equal(side.searchParams.get('gl'),'DE');
 assert.deepEqual(Object.fromEntries(new URLSearchParams(side.searchParams.get('referrer'))),marketing);
 console.log('PASS '+count+' CTA/routing link validations, 8 locales initial/solved/shared/switched and share redirects, 9 bad tags, 11 legacy cases, same-origin/external guard and intro links.');
})().catch(e=>{console.error(e);process.exitCode=1});
