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
  const second = src.indexOf(target, idx + target.length);
  if (second !== -1) {
    console.warn(`WARN: Multiple matches for [${label}], replacing first at ${idx}`);
  }
  console.log(`  OK: ${label}`);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

console.log('Applying Shift Mode bugfixes & missing features...');
const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

if (js.includes('__PUSHPA_SHIFT_BUGFIXES__')) {
  console.log('  SKIP: __PUSHPA_SHIFT_BUGFIXES__ already applied');
} else {
  // 1. Track active shift vehicle (n.veh), add gentle crash handler onRideCrash(), add skipRide()
  js = replaceExact(
    js,
    'this.ride={kind:n,streak:0,earned:0,trips:0,recent:[],paxCount:1,paxIds:[],folks:[],st:`find`,off:0,grace:45}',
    '/*__PUSHPA_SHIFT_BUGFIXES__*/this.ride={kind:n,streak:0,earned:0,trips:0,recent:[],veh:t.player.v||null,paxCount:1,paxIds:[],folks:[],st:`find`,off:0,grace:45,warnedOff:0}',
    'Store active vehicle ref on shift ride state',
  );

  // Add onRideCrash() and skipRide() right after endRide()
  js = replaceExact(
    js,
    'endRide(){let e=this.ride;if(e){this.ride=null,this.carry?.clear();for(let e of[...this.folk||[]])e.job&&this.gone(e);this.W.hud.obj(null),this.W.hud.objExtra?.(``),this.W.hud.timer(null),e.earned&&this.W.hud.big(`Off duty`,`Earned ₹${e.earned} · ${e.trips||0} trips`,4,`good`)}},',
    'endRide(){let e=this.ride;if(e){this.ride=null,this.carry?.clear();for(let e of[...this.folk||[]])e.job&&this.gone(e);this.W.hud.obj(null),this.W.hud.objExtra?.(``),this.W.hud.timer(null),e.earned&&this.W.hud.big(`Off duty`,`Earned ₹${e.earned} · ${e.trips||0} trips`,4,`good`)}},onRideCrash(){let e=this.ride;if(!e)return;e.grace=45,e.off=0,e.warnedOff=1,e.st===`on`&&(e.mood=Math.max(1,(e.mood??5)-.6));this.W.hud.toast(`Accident! Press G to recover on the road (or E to remount).`,`info`)},skipRide(){let e=this.ride;if(!e)return;this.carry?.leave?.(`fare`);for(let t of[...this.folk||[]])t.job&&this.gone(t);e.folks=[],e.dst=e.cust=null,this.W.hud.toast(`Finding a new location across the map...`,`info`),this.newRide()},',
    'Add onRideCrash() and skipRide() helpers to Ef',
  );

  // 2. Fix passenger mood drain (was draining Happy -> Furious in 2s on normal riding!) + pause timer while crashed/off + keep n.veh fresh
  js = replaceExact(
    js,
    'if(i.v)n.off=0,n.grace=25;else if(n.off=(n.off||0)+e,n.st===`on`&&n.kind===`food`&&(n.off=0),n.off>(n.grace||25)&&(this.endRide(),r.hud.toast(`You left the vehicle. Off duty.`,`info`)),a)return;',
    'if(i.v)n.off=0,n.grace=25,n.warnedOff=0,n.veh=i.v;else{n.off=(n.off||0)+e,n.st===`on`&&n.kind===`food`&&(n.off=0);if(n.off>2&&!n.warnedOff&&a){n.warnedOff=1,r.hud.toast(`Press E to get back on or G to recover your vehicle.`,`info`)}if(n.off>(n.grace||45)){this.endRide(),r.hud.toast(`You left the vehicle. Off duty.`,`info`);return}if(a)return}',
    'Keep shift alive safely during crash/off-vehicle recovery',
  );

  js = replaceExact(
    js,
    'n.sa>6&&(n.mood=Math.max(0,n.mood-(n.sa-6)*e*.5))}n.lx=s.vx,n.lz=s.vz}',
    'n.sa>18?n.mood=Math.max(0,n.mood-(n.sa-18)*e*.06):n.sa<12&&(n.mood=Math.min(5,n.mood+e*.12))}n.lx=s.vx,n.lz=s.vz}',
    'Fix passenger mood drain and add smooth-driving mood recovery',
  );

  // 3. Fix ic.tick so boarded fare passengers stay safely hidden instead of running in traffic when you crash off a bike
  js = replaceExact(
    js,
    'else{if(r&&i.name===`fare`){c.o.visible=!1;return}c.o.visible=!0;c.o.parent!==t.scene&&(t.scene.add(c.o),i.s=null,c.play(`idle`,0),i.x=void 0);',
    'else{if(i.name===`fare`){c.o.visible=!1;return}c.o.visible=!0;c.o.parent!==t.scene&&(t.scene.add(c.o),i.s=null,c.play(`idle`,0),i.x=void 0);',
    'Keep fare passengers safely attached when knocked off vehicle',
  );

  // 4. Cleanly cancel active shift ride if player is knocked out and respawns at hospital (fe())
  js = replaceExact(
    js,
    'await C7(2600),ge(),a&&await t.fail(i)!==`exit`',
    'await C7(2600),ge(),t.ride&&t.endRide(),a&&await t.fail(i)!==`exit`',
    'Cleanly end active ride on hospital knockout respawn',
  );

  // 5. Make Z.flip (KeyG) ALWAYS work to unstick & recover player + vehicle even AFTER a crash or when stuck on a wall/stall!
  js = replaceExact(
    js,
    'Z.flip=()=>{let e=$.v;if(!e)return;let t=Q.nearest(e.x,e.z,60,e=>Q.cls[e]<8);t&&(e.place(t.x,t.z,$.yaw,t.y+1),wO.toast(`The crowd set it upright.`,`info`))}',
    'Z.flip=()=>{let e=$.v||Z.game?.ride?.veh||$.veh[Z.last]||Object.values($.veh)[0];if(!e){$.down=0,$.m=null;let r=Q.nearest($.x,$.z,90,e=>Q.cls[e]<8);r&&$.teleport(r.x,r.z,$.yaw,r.y+1);wO.toast(`Unstuck back to the road.`,`info`);return}let t=Q.nearest(e.x,e.z,90,e=>Q.cls[e]<8)||Q.nearest($.x,$.z,120,e=>Q.cls[e]<8);$.down=0,$.m=null,$.vx=$.vz=$.vh=0,e.fallen=0,t?e.place(t.x,t.z,$.yaw,t.y+1):e.place($.x,$.z,$.yaw,$.y+.8),!$.v&&$.enter(e),$.a?.play(`idle`),wO.toast(`Vehicle recovered on the road! Drive on.`,`info`)}',
    'Make KeyG recover both player and vehicle even after crashing',
  );

  // 6. Wire ev('fall') -> Z.game.onRideCrash?.()
  js = replaceExact(
    js,
    'e===`fall`&&(Z.crime?.hurt(',
    'e===`fall`&&(Z.game?.onRideCrash?.(),Z.crime?.hurt(',
    'Trigger onRideCrash() when player crashes off a bike',
  );

  // 7. Wire KeyJ during active shift ride to skip to a fresh full-map pickup/drop location!
  js = replaceExact(
    js,
    'KeyJ:()=>t.skip?.go()',
    'KeyJ:()=>t.game?.ride?t.game.skipRide?.():t.skip?.go()',
    'Bind KeyJ to skip to a fresh pickup/drop during Shift Mode',
  );

  // 8. Fix HUD separator ("0 done 1.0 km" -> "0 done · 1.0 km")
  js = replaceExact(
    js,
    '].filter(Boolean).join(`   `);f!==this.ld&&(n.dist.textContent=this.ld=f)',
    '].filter(Boolean).join(` · `);f!==this.ld&&(n.dist.textContent=this.ld=f)',
    'Fix HUD status dot separator between trip info and distance',
  );

  // 9. Upgrade Phone Work menu with live route info, Recover Vehicle (G), and Skip Trip (J)
  js = replaceExact(
    js,
    'L:r?[{a:`Stop work`,b:`End ${o} shift and keep earnings`,use:()=>{t.toggleRide(),I()}}]:',
    'L:r?[{a:`Recover vehicle (G)`,b:`Unstuck back to the nearest open road`,use:()=>{I(),e.flip()}},{a:`Skip to next trip (J)`,b:`Pick a brand-new location across the map`,use:()=>{I(),t.skipRide?.()}},{a:`Stop work`,b:`End ${o} shift and keep earnings`,use:()=>{t.toggleRide(),I()}}]:',
    'Add Recover Vehicle and Skip Trip buttons to Phone Work menu',
  );

  // 10. Update Controls hints for G and J
  js = replaceExact(
    js,
    '[`G`,`Set the vehicle upright`]',
    '[`G`,`Recover vehicle / Unstuck (even after a crash)`]',
    'Update KeyG description in Controls menu',
  );
  js = replaceExact(
    js,
    '[`J`,`Skip a long ride with nothing to do on it`]',
    '[`J`,`Skip to next shift location / long ride`]',
    'Update KeyJ description in Controls menu',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('  OK: Saved', jsPath);
}

// 11. Bump cache buster in play.html -> ?v=7
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=7');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('  OK: Bumped play.html index-CdHvFLdu.js -> ?v=7');

// 12. Sync patched files to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('  OK: Synced patched JS & HTML to dist/kanpur-game');
}

console.log('DONE: Shift Mode crash recovery, mood fix, and missing features applied!');
