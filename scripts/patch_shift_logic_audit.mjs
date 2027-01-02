import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/download/gully-rush-coimbatore';
const GAME = path.join(ROOT, 'kanpur-game-main');
const DIST = path.join(ROOT, 'dist/kanpur-game');

function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  if (idx === -1) {
    throw new Error(`Target not found for [${label}]: ${target.slice(0, 120)}`);
  }
  console.log(`  OK: ${label}`);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

if (js.includes('__PUSHPA_SHIFT_AUDIT_FIX__')) {
  console.log('SKIP: __PUSHPA_SHIFT_AUDIT_FIX__ already applied');
} else {
  // 1. Fix startJobWithVehicle: await n.call(t), bind ride.veh cleanly, give 90s grace on foot
  js = replaceExact(
    js,
    'startJobWithVehicle(e,t){let n=this.W;if(this.m)return n.hud.toast(`Finish the mission first`,`info`);if(n.player.v&&this.jobKind()===e)return this.toggleRide(e);if(n.player.v)return this.toggleRide(e);n.call?.(t),setTimeout(()=>{this.ride||this.toggleRide(e)},350)}',
    '/*__PUSHPA_SHIFT_AUDIT_FIX__*/startJobWithVehicle(e,t){let n=this.W;if(this.m)return n.hud.toast(`Finish the mission first`,`info`);if(n.player.v)return this.toggleRide(e);Promise.resolve(n.call?.(t)).finally(()=>{this.ride||this.toggleRide(e);if(this.ride){this.ride.veh=n.player.veh?.[t]||this.ride.veh;this.ride.grace=90;this.ride.off=0}})}',
    'Fix startJobWithVehicle async spawn race & bind ride.veh',
  );

  // 2. Fix newRide() async race condition with monotonic _seq counter so skipping (J) never gets overwritten
  js = replaceExact(
    js,
    'Object.assign(n,{st:\'find\',who:null,folks:[],from:null,to:null,t:0,mood:5,paxCount:1,paxIds:[]})',
    'let _seq=(n._seq=(n._seq||0)+1);Object.assign(n,{st:\'find\',who:null,folks:[],from:null,to:null,t:0,mood:5,paxCount:1,paxIds:[]})',
    'Add monotonic _seq guard at start of newRide()',
  );
  js = replaceExact(
    js,
    'let a=-Math.sin(t.yaw),o=-Math.cos(t.yaw),s=await this.pickMapSpot(t.x,t.z,first?(i?90:70):(i?260:200),first?(i?520:420):(i?2400:2100),n.recent,a,o,!first);if(this.ride!==n)return;',
    'let a=-Math.sin(t.yaw),o=-Math.cos(t.yaw),s=await this.pickMapSpot(t.x,t.z,first?(i?90:70):(i?260:200),first?(i?520:420):(i?2400:2100),n.recent,a,o,!first);if(this.ride!==n||n._seq!==_seq)return;',
    'Check _seq after pickup pickMapSpot await',
  );
  js = replaceExact(
    js,
    'let c=await this.pickMapSpot(s.x,s.z,i?750:600,i?3600:3000,[...n.recent,{x:s.x,z:s.z}],0,0,!0);if(this.ride!==n)return;',
    'let c=await this.pickMapSpot(s.x,s.z,i?750:600,i?3600:3000,[...n.recent,{x:s.x,z:s.z}],0,0,!0);if(this.ride!==n||n._seq!==_seq)return;',
    'Check _seq after drop-off pickMapSpot await',
  );

  // 3. Fix pickup softlock in rideTick when pedestrian pool is full (n.who === null)
  js = replaceExact(
    js,
    'if(n.st===`go`){let e=n.who;if(!e)return;let s=o?14:a?8.5:7.5,c=o?9:7;if(xf(e.x-i.x,e.z-i.z)<s&&t<c){n.st=`board`,e.face=0,e.v=2.4;let t=Math.sign((e.x-i.x)*Math.cos(i.yaw)-(e.z-i.z)*Math.sin(i.yaw))||-1;for(let r of n.folks||[e])r.face=0,r.v=2.4,r.to=[i.x+Math.cos(i.yaw)*t*(o?1.8:1.05),i.z-Math.sin(i.yaw)*t*(o?1.8:1.05)];n.bt=0}}',
    'if(n.st===`go`){let e=n.who,ex=e?.x??n.from?.rx??n.from?.x,ez=e?.z??n.from?.rz??n.from?.z;if(ex==null||ez==null)return;let s=o?14:a?8.5:7.5,c=o?9:7;if(xf(ex-i.x,ez-i.z)<s&&t<c){n.st=`board`;if(e){e.face=0,e.v=2.4;let t=Math.sign((e.x-i.x)*Math.cos(i.yaw)-(e.z-i.z)*Math.sin(i.yaw))||-1;for(let r of n.folks||[e])r.face=0,r.v=2.4,r.to=[i.x+Math.cos(i.yaw)*t*(o?1.8:1.05),i.z-Math.sin(i.yaw)*t*(o?1.8:1.05)]}n.bt=0}}',
    'Prevent pickup softlock when n.who is null in busy crowds',
  );

  // 4. Show passenger count (bus) and fare right in HUD objExtra while en route to drop-off
  js = replaceExact(
    js,
    'r.hud.objExtra(c?c+` · ${n.trips||0} done`:`${n.trips||0} done`)',
    'r.hud.objExtra([c,o?`${n.paxCount} pax`:``,`${n.trips||0} done`,`₹${n.fare}`].filter(Boolean).join(` · `))',
    'Show pax count and fare in HUD during active drop-off',
  );

  // 5. Improve KeyG (Z.flip) recovery to prefer real drivable road (cls 2..6) over tight alleys/footpaths
  js = replaceExact(
    js,
    'let t=Q.nearest(e.x,e.z,90,e=>Q.cls[e]<8)||Q.nearest($.x,$.z,120,e=>Q.cls[e]<8);',
    'let t=Q.nearest(e.x,e.z,90,e=>Q.cls[e]>1&&Q.cls[e]<7)||Q.nearest(e.x,e.z,110,e=>Q.cls[e]<8)||Q.nearest($.x,$.z,130,e=>Q.cls[e]>1&&Q.cls[e]<7)||Q.nearest($.x,$.z,150,e=>Q.cls[e]<8);',
    'Prefer wide drivable road lane on KeyG crash recovery',
  );

  // 6. Show active Pickup -> Drop route & fare inside Phone -> Work panel when on duty
  js = replaceExact(
    js,
    '`<p>On duty: <b>${o}</b> · ${r.trips||0} trips · Streak ${r.streak||0}<br><b>${cD(r.earned||0)}</b>earned this shift (unlimited)</p>`',
    '`<p>On duty: <b>${o}</b> · ${r.trips||0} trips · Streak ${r.streak||0}${r.from?.n&&r.to?.n?`<br>${r.from.n} → ${r.to.n} (₹${r.fare||0})`:``}<br><b>${cD(r.earned||0)}</b>earned this shift (unlimited)</p>`',
    'Show live route and fare in Phone Work panel',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Saved', jsPath);
}

// Bump cache buster in play.html -> ?v=11
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=11');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=11');

// Sync to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
