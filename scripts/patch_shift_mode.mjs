import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/download/gully-rush-coimbatore';
const GAME = path.join(ROOT, 'kanpur-game-main');
const DIST = path.join(ROOT, 'dist/kanpur-game');

function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  if (idx === -1) {
    throw new Error(`Target not found for [${label}]: ${target.slice(0, 80)}`);
  }
  const second = src.indexOf(target, idx + target.length);
  if (second !== -1) {
    console.warn(`WARN: Multiple matches for [${label}], replacing first at ${idx}`);
  }
  console.log(`  OK: ${label}`);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

// ============================================================================
// 1. Patch geo3-CH69DF-L.js: live Pushpa Raj outfit texture switcher
// ============================================================================
console.log('Patching geo3-CH69DF-L.js...');
const geoPath = path.join(GAME, 'assets/geo3-CH69DF-L.js');
let geo = fs.readFileSync(geoPath, 'utf8');

if (!geo.includes('__PUSHPA_APPLY_OUTFIT__')) {
  const helper = `
var PUSHPA_OUTFITS={emerald:{label:'Green Baroque',sheen:0x0f8545,vedge:{c:0xc88a22,s:0xf5d58a,m:.42,r:.48}},maroon:{label:'Maroon Baroque',sheen:0x8f1828,vedge:{c:0xc88a22,s:0xf5d58a,m:.42,r:.48}},blue:{label:'Blue Baroque',sheen:0x1a78b8,vedge:{c:0x1f8ec2,s:0x5ac4f2,m:.05,r:.62}}};
var PUSHPA_TEX_CACHE=new Map;
async function pushpaLoadBmp(url){if(PUSHPA_TEX_CACHE.has(url))return PUSHPA_TEX_CACHE.get(url);let p=(async()=>{let r=await fetch(url);if(!r.ok)return null;let b=await r.blob();return await createImageBitmap(b,{imageOrientation:'flipY'})})();PUSHPA_TEX_CACHE.set(url,p);return p}
function pushpaCloneTex(oldTex,bmp){if(!oldTex||!bmp)return oldTex;let t=oldTex.clone();t.image=bmp;t.flipY=false;t.needsUpdate=true;return t}
async function pushpaApplyOutfit(actor,id){
  let key=String(id||'emerald').replace(/^pushpa_/,'');
  if(!PUSHPA_OUTFITS[key])key='emerald';
  try{localStorage.setItem('pushpa.outfit',key)}catch{}
  if(actor)window.__PUSHPA_ACTOR__=actor;
  let a=actor||window.__PUSHPA_ACTOR__||window.W?.player?.a;
  if(!a?.o)return key;
  let cfg=PUSHPA_OUTFITS[key];
  let slots=['front','back','sleeve','collar'];
  let loaded=await Promise.all(slots.map(async s=>{
    let [map,normal,mr]=await Promise.all([
      pushpaLoadBmp('./models/people/outfits/'+key+'_'+s+'_map.webp?v=2'),
      pushpaLoadBmp('./models/people/outfits/'+key+'_'+s+'_normal.webp?v=2'),
      pushpaLoadBmp('./models/people/outfits/'+key+'_'+s+'_mr.webp?v=2'),
    ]);
    return {map,normal,mr};
  }));
  let byName={pushpa_shirt_front:loaded[0],pushpa_shirt_back:loaded[1],pushpa_shirt_sleeve:loaded[2],pushpa_shirt_collar:loaded[3]};
  let byMesh={bunty_baroque_shirt_front:loaded[0],bunty_baroque_shirt_back:loaded[1],bunty_baroque_sleeves:loaded[2],bunty_baroque_collar:loaded[3]};
  a.o.traverse(obj=>{
    if(!obj.isMesh&&!obj.isSkinnedMesh)return;
    let mats=Array.isArray(obj.material)?obj.material:[obj.material];
    for(let mat of mats){
      if(!mat)continue;
      let set=byName[mat.name]||byMesh[obj.name];
      if(set&&mat.map){
        mat.map=pushpaCloneTex(mat.map,set.map);
        if(set.normal&&mat.normalMap)mat.normalMap=pushpaCloneTex(mat.normalMap,set.normal);
        if(set.mr&&mat.roughnessMap){
          let mrTex=pushpaCloneTex(mat.roughnessMap,set.mr);
          mat.roughnessMap=mrTex;
          if(mat.metalnessMap)mat.metalnessMap=mrTex;
        }else if(set.mr&&mat.metalnessMap){
          mat.metalnessMap=pushpaCloneTex(mat.metalnessMap,set.mr);
        }
        if(mat.sheenColor)mat.sheenColor.setHex(cfg.sheen);
        mat.needsUpdate=true;
      }
      if(mat.name==='pushpa_shirt_vedge'||obj.name==='bunty_baroque_vneck_trim'){
        mat.color?.setHex(cfg.vedge.c);
        mat.sheenColor?.setHex(cfg.vedge.s);
        mat.metalness=cfg.vedge.m;
        mat.roughness=cfg.vedge.r;
        mat.needsUpdate=true;
      }
    }
  });
  a.pushpaOutfit=key;
  return key;
}
window.__PUSHPA_APPLY_OUTFIT__=id=>pushpaApplyOutfit(null,id);
window.__PUSHPA_OUTFITS__=PUSHPA_OUTFITS;
`;
  geo = replaceExact(
    geo,
    'var Z={hoodie_red:[0,null],',
    helper + 'var Z={pushpa_emerald:[0,null],pushpa_maroon:[0,null],pushpa_blue:[0,null],hoodie_red:[0,null],',
    'Add PUSHPA_OUTFITS + pushpaApplyOutfit + Z entries',
  );
  // Hook dn() so calling player.outfit('pushpa_maroon' | 'maroon' | etc.) uses our live texture switcher!
  geo = replaceExact(
    geo,
    'async function dn(e,t){let n=sn(t);if(!n||!e?.o||e.def?.role!==`player`)return e?.look;',
    'async function dn(e,t){if(/^(pushpa_)?(emerald|maroon|blue)$/.test(String(t||``))){let k=await pushpaApplyOutfit(e,t);return e&&(e.look=e.def.look=`pushpa_`+k),`pushpa_`+k}let n=sn(t);if(!n||!e?.o||e.def?.role!==`player`)return e?.look;',
    'Hook dn() to handle pushpa outfits',
  );
  fs.writeFileSync(geoPath, geo, 'utf8');
} else {
  console.log('  SKIP: geo3-CH69DF-L.js already patched');
}

// ============================================================================
// 2. Patch index-CdHvFLdu.js:
//    - Pink -> Red (#ff2b74 -> #e6242d)
//    - Add Outfit selector in Settings -> Game AND Main Menu ("Outfit" button)
//    - Add pushpa_auto, pushpa_bus, pushpa_pajero (wa, e_, Digit5-7, Controls)
// ============================================================================
console.log('Patching index-CdHvFLdu.js...');
const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

// 2a. Pink -> Red
js = js.replaceAll('#ff2b74', '#e6242d');
console.log('  OK: Replaced all #ff2b74 -> #e6242d in index-CdHvFLdu.js');

// 2b. Default outfit in Z.set + apply after $.load()
if (!js.includes('outfit:localStorage.getItem(`pushpa.outfit`)')) {
  js = replaceExact(
    js,
    'Z=window.W={set:{spice:1,assist:1,vol:.8,hindi:1,quality:`auto`,fog:0,',
    'Z=window.W={set:{outfit:localStorage.getItem(`pushpa.outfit`)||`emerald`,spice:1,assist:1,vol:.8,hindi:1,quality:`auto`,fog:0,',
    'Add default outfit to Z.set',
  );
}
if (!js.includes('window.__PUSHPA_APPLY_OUTFIT__?.(Z.set.outfit')) {
  js = replaceExact(
    js,
    'await iA($.load()),await iA($.bring(',
    'await iA($.load()),window.__PUSHPA_ACTOR__=$.a,await iA(window.__PUSHPA_APPLY_OUTFIT__?.(Z.set.outfit||`emerald`)),await iA($.bring(',
    'Apply saved outfit immediately after $.load()',
  );
}

// 2c. Add Outfit row in Settings -> Game (xC) and hook wC()
if (!js.includes('k:`outfit`,name:`Outfit`')) {
  js = replaceExact(
    js,
    'xC=[{id:`game`,name:`Game`,rows:[',
    'xC=[{id:`game`,name:`Game`,rows:[{k:`outfit`,name:`Outfit`,opts:[[`emerald`,`Green Baroque`],[`maroon`,`Maroon Baroque`],[`blue`,`Blue Baroque`]],info:`Choose Pushpa Raj\\x27s shirt style. Updates live in the city.`},',
    'Add Outfit option in Settings -> Game',
  );
}
if (!js.includes('t===`outfit`&&window.__PUSHPA_APPLY_OUTFIT__?.(n)')) {
  js = replaceExact(
    js,
    't===`quality`&&e.applyQuality(),',
    't===`outfit`&&window.__PUSHPA_APPLY_OUTFIT__?.(n),t===`quality`&&e.applyQuality(),',
    'Hook wC() to apply outfit live',
  );
}

// 2d. Add dedicated Outfit picker panel to ET and Main Menu button!
if (!js.includes('outfit:()=>pOutfit')) {
  js = replaceExact(
    js,
    'var ET=e({bag:()=>dE,',
    `function pOutfit(e,t){
  let list=[
    {id:'emerald',name:'Green Baroque',sub:'Classic emerald silk shirt with gold baroque print',sw:'linear-gradient(135deg,#0d6b3d 0%,#145c34 55%,#d4a238 100%)'},
    {id:'maroon',name:'Maroon Baroque',sub:'Deep crimson maroon shirt with red handprint back',sw:'linear-gradient(135deg,#6f121e 0%,#4e0a14 55%,#d4a238 100%)'},
    {id:'blue',name:'Blue Baroque',sub:'Royal sapphire blue shirt with cyan silk trim',sw:'linear-gradient(135deg,#114a8a 0%,#0b2e59 55%,#3cc0f0 100%)'}
  ];
  let grid=rE(t,'div','p-outfits'),info=rE(t,'p','info','Select an outfit for Pushpa Raj. Changes save automatically and update live in Shift Mode.');
  let btns=[];
  let draw=()=>{
    let cur=e.set.outfit||localStorage.getItem('pushpa.outfit')||'emerald';
    btns.forEach((b,idx)=>{
      let on=list[idx].id===cur;
      b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',on);
      b.querySelector('em').textContent=on?'EQUIPPED':'EQUIP';
    });
  };
  list.forEach(o=>{
    let b=iE(grid,'outfit-card','<span class="sw" style="background:'+o.sw+'"></span><div><b>'+o.name+'</b><small>'+o.sub+'</small></div><em></em>',async()=>{
      wC(e,'outfit',o.id);
      draw();
      info.textContent='Equipped '+o.name+'!';
    });
    btns.push(b);
  });
  draw();
}
var ET=e({outfit:()=>pOutfit,bag:()=>dE,`,
    'Register pOutfit sheet in ET',
  );
}
if (!js.includes('i(`outfit`,`Outfit`)')) {
  js = replaceExact(
    js,
    'i(`places`,`Choose a place`),',
    'i(`outfit`,`Outfit`),i(`places`,`Choose a place`),',
    'Add Outfit button to Shift Mode main menu',
  );
}

// 2e. Add 3 new Pushpa vehicles to wa, e_, Digit5/6/7, Controls, Toast!
if (!js.includes('pushpa_auto:Ta(')) {
  js = replaceExact(
    js,
    'file:`truck`})});',
    `file:'truck'}),pushpa_auto:Ta('erick','Pushpa Auto',{m:460,a:.975,b:.975,r:.215,max:72,pull:1.25,half:[.68,1.35],eng:'bike',file:'pushpa_auto'}),pushpa_bus:Ta('car','DJ Pushpa 2 Bus',{m:8800,a:3.55,b:3.35,r:.52,max:92,pull:.68,h:1.4,half:[1.35,5.75],steer:.82,circ:[[-4.5,1.25],[-2.2,1.32],[0,1.32],[2.2,1.32],[4.5,1.25]],eng:'bus',note:.45,file:'pushpa_bus'}),pushpa_pajero:Ta('car','Pushpa 2 Pajero',{m:2050,a:1.38,b:1.26,r:.41,max:118,pull:1.35,h:.85,half:[1.02,2.28],steer:.76,eng:'car',file:'pushpa_pajero'})});`,
    'Add pushpa_auto, pushpa_bus, pushpa_pajero to wa',
  );
}
if (!js.includes('`pushpa_pajero`,`Pushpa 2 Pajero`')) {
  js = replaceExact(
    js,
    '[`truck`,`Tuta Truck`,7500,`car`]],',
    '[`truck`,`Tuta Truck`,7500,`car`],[`pushpa_auto`,`Pushpa Auto`,0,`erick`],[`pushpa_bus`,`DJ Pushpa 2 Bus`,0,`car`],[`pushpa_pajero`,`Pushpa 2 Pajero`,0,`car`]],',
    'Add 3 new vehicles to garage/shop list e_',
  );
}
if (!js.includes('Digit5:()=>t.call(`pushpa_auto`)')) {
  js = replaceExact(
    js,
    'Digit4:()=>t.call(`erick`),',
    'Digit4:()=>t.call(`erick`),Digit5:()=>t.call(`pushpa_auto`),Digit6:()=>t.call(`pushpa_bus`),Digit7:()=>t.call(`pushpa_pajero`),',
    'Add Digit5/6/7 instant spawn keys',
  );
}
if (!js.includes('[`Pushpa Auto`,`Digit5`]')) {
  js = replaceExact(
    js,
    '[`E-rickshaw`,`Digit4`],',
    '[`E-rickshaw`,`Digit4`],[`Pushpa Auto`,`Digit5`],[`DJ Bus`,`Digit6`],[`Pajero`,`Digit7`],',
    'Add touch/quick menu entries for 3 new vehicles',
  );
}
if (!js.includes('5 Auto, 6 DJ Bus, 7 Pajero')) {
  js = replaceExact(
    js,
    '[`1 2 3 4`,`Call your cycle, bike, car, e-rickshaw`]',
    '[`1-7`,`Call: 1 cycle, 2 bike, 3 car, 4 e-rick, 5 Auto, 6 DJ Bus, 7 Pajero`]',
    'Update Controls screen vehicle key list',
  );
  js = replaceExact(
    js,
    'Call a vehicle: 1 cycle, 2 bike, 3 car, 4 e-rickshaw',
    'Vehicles: 1 cycle, 2 bike, 3 car, 4 e-rick, 5 Pushpa Auto, 6 DJ Bus, 7 Pajero',
    'Update startup toast with new vehicle hotkeys',
  );
}

// 2f. Add Pushpa outfit ids to ug dictionary so wardrobe knows them
if (!js.includes('pushpa_emerald:`Green Baroque`')) {
  js = replaceExact(
    js,
    'ug={hoodie_red:`Red hoodie`,',
    'ug={pushpa_emerald:`Green Baroque`,pushpa_maroon:`Maroon Baroque`,pushpa_blue:`Blue Baroque`,hoodie_red:`Red hoodie`,',
    'Add Pushpa outfits to ug dictionary',
  );
}

fs.writeFileSync(jsPath, js, 'utf8');

// ============================================================================
// 3. Patch index-BQ2_sybp.css: add crisp styles for Outfit picker cards (red accent!)
// ============================================================================
console.log('Patching index-BQ2_sybp.css...');
const cssPath = path.join(GAME, 'assets/index-BQ2_sybp.css');
let css = fs.readFileSync(cssPath, 'utf8');
if (!css.includes('.p-outfits')) {
  css += `
/* PUSHPA_OUTFIT_PICKER */
.p-outfits{display:grid;gap:.8rem;max-width:40rem;margin-bottom:1.1rem}
.outfit-card{display:grid;grid-template-columns:3.8rem 1fr auto;align-items:center;gap:1.1rem;padding:.95rem 1.15rem;background:rgba(20,22,28,.9);border:1px solid rgba(255,255,255,.14);transition:border-color .15s,background .15s}
.outfit-card:hover,.outfit-card:focus{background:rgba(36,18,22,.96);border-color:var(--sig)}
.outfit-card.on{border-color:var(--sig);background:rgba(230,36,45,.16)}
.outfit-card .sw{width:3.8rem;height:3.8rem;border:1px solid rgba(255,255,255,.32);display:block;flex:none}
.outfit-card b{display:block;font-size:1.2rem;font-weight:700;color:#fff;line-height:1.25}
.outfit-card small{display:block;font-size:.92rem;color:var(--mut);margin-top:.15rem}
.outfit-card em{font-size:.82rem;font-weight:700;letter-spacing:.08em;padding:.35rem .65rem;background:rgba(255,255,255,.12);color:#fff}
.outfit-card.on em{background:var(--sig);color:#fff}
`;
  fs.writeFileSync(cssPath, css, 'utf8');
  console.log('  OK: Added .p-outfits styles');
}

// ============================================================================
// 4. Bump cache-busters in play.html
// ============================================================================
console.log('Patching play.html...');
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-BQ2_sybp\.css(\?v=\d+)?/, 'index-BQ2_sybp.css?v=5');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=2');
fs.writeFileSync(htmlPath, html, 'utf8');

// ============================================================================
// 5. Sync patched code files into dist/kanpur-game if present
// ============================================================================
if (fs.existsSync(DIST)) {
  for (const rel of [
    'assets/geo3-CH69DF-L.js',
    'assets/index-CdHvFLdu.js',
    'assets/index-BQ2_sybp.css',
    'play.html',
  ]) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('Synced patched JS/CSS/HTML to dist/kanpur-game!');
}

console.log('ALL SHIFT MODE PATCHES APPLIED!');
