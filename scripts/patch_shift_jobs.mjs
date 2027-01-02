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

console.log('Patching kanpur-game-main/assets/index-CdHvFLdu.js for Shift Mode jobs...');
const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

if (js.includes('__PUSHPA_SHIFT_JOBS__')) {
  console.log('  SKIP: __PUSHPA_SHIFT_JOBS__ already applied');
} else {
  // 1. Add visibility safeguard for boarded passengers when a vehicle has fewer seat_pax slots (e.g. Bus)
  js = replaceExact(
    js,
    `let a=r?.n.pax||[];this.pax.forEach((i,o)=>{let s=a[o],c=i.a;if(s){if(c.o.parent!==r.tilt||i.s!==s){r.root.updateMatrixWorld(!0),i.s=s,r.tilt.add(c.o);`,
    `let a=r?.n.pax||[];this.pax.forEach((i,o)=>{let s=a[o],c=i.a;if(s){c.o.visible=!0;if(c.o.parent!==r.tilt||i.s!==s){r.root.updateMatrixWorld(!0),i.s=s,r.tilt.add(c.o);`,
    'Show passenger when seated in seat_pax',
  );
  js = replaceExact(
    js,
    `else{c.o.parent!==t.scene&&(t.scene.add(c.o),i.s=null,c.play(\`idle\`,0),i.x=void 0);`,
    `else{if(r&&i.name===\`fare\`){c.o.visible=!1;return}c.o.visible=!0;c.o.parent!==t.scene&&(t.scene.add(c.o),i.s=null,c.play(\`idle\`,0),i.x=void 0);`,
    'Hide extra fare passengers cleanly inside vehicle when no seat_pax slot',
  );

  // 2. Replace Ef job system with Auto Driver, Bike Taxi, Bus Driver + Food Delivery (unlimited continuous loop)
  const efStart = 'Ef={jobKind(){';
  const efEnd = ',ep=/^(ped_hit|vehicle_hit|carjack';
  const sIdx = js.indexOf(efStart);
  const eIdx = js.indexOf(efEnd);
  if (sIdx === -1 || eIdx === -1 || eIdx <= sIdx) {
    throw new Error(`Could not locate Ef block (${sIdx}..${eIdx})`);
  }

  const newEf = `/*__PUSHPA_SHIFT_JOBS__*/Ef={jobLabel(e){return{auto:\`Auto Driver\`,bike_taxi:\`Bike Taxi\`,bus:\`Bus Driver\`,taxi:\`Auto Driver\`,food:\`Food Delivery\`}[e]||\`Work\`},isPax(e){return e===\`auto\`||e===\`bike_taxi\`||e===\`bus\`||e===\`taxi\`},jobKind(){let e=this.W.player.v;if(!e)return null;let t=e.id||e.k;return t===\`pushpa_bus\`||t===\`bus\`?\`bus\`:t===\`pushpa_auto\`||t===\`auto\`||t===\`tempo\`||e.k===\`erick\`?\`auto\`:e.k===\`bike\`||t===\`scooter\`||t===\`bike2\`?\`bike_taxi\`:\`food\`},toggleRide(e){let t=this.W;if(this.m)return t.hud.toast(\`Finish the mission first\`,\`info\`);if(this.ride&&!e){this.endRide(),t.hud.toast(\`Off duty\`,\`info\`);return}if(this.ride&&e&&this.ride.kind===e){this.endRide(),t.hud.toast(\`Off duty\`,\`info\`);return}if(this.ride)this.endRide();let n=e||this.jobKind();if(!n)return t.hud.toast(\`Get on a vehicle first: Auto for Auto Driver, Bike for Bike Taxi, Bus for Bus Driver.\`,\`info\`);let r=this.jobLabel(n);this.ride={kind:n,streak:0,earned:0,trips:0,paxCount:1,paxIds:[],folks:[],st:\`find\`,off:0,grace:45},t.hud.toast(n===\`bus\`?\`On duty: Bus Driver · Unlimited group pickups & drops!\`:n===\`auto\`?\`On duty: Auto Driver · Unlimited pickups & drops!\`:n===\`bike_taxi\`?\`On duty: Bike Taxi · Quick pillion pickups & drops!\`:\`On duty: Jhatpat food delivery\`,\`good\`),this.newRide()},startJobWithVehicle(e,t){let n=this.W;if(this.m)return n.hud.toast(\`Finish the mission first\`,\`info\`);if(n.player.v&&this.jobKind()===e)return this.toggleRide(e);if(n.player.v)return this.toggleRide(e);n.call?.(t),setTimeout(()=>{this.ride||this.toggleRide(e)},350)},endRide(){let e=this.ride;if(e){this.ride=null,this.carry?.clear();for(let e of[...this.folk||[]])e.job&&this.gone(e);this.W.hud.obj(null),this.W.hud.objExtra?.(\`\`),this.W.hud.timer(null),e.earned&&this.W.hud.big(\`Off duty\`,\`Earned ₹\${e.earned} · \${e.trips||0} trips\`,4,\`good\`)}},async roadPoint(e,t,n,r,i=0,a=0){let o=this.W.G,s=null;for(let c=0;c<12;c++){let l=yf()*6.283,u=(n+yf()*(r-n))*.75,d=e+Math.cos(l)*u,f=t+Math.sin(l)*u,p=o.nearest(d,f,50,e=>o.cls[e]>1&&o.cls[e]<7);if(!p||xf(p.x-e,p.z-t)<n*.6)continue;let m=await this.W.st.route([e,t],[p.x,p.z]);if(!m)continue;let h=Tf(m);if(h<n||h>r){h>r&&(!s||h<s.L)&&(s={x:p.x,z:p.z,L:h,far:1});continue}let g=m.length>5?(m[4]-e)*i+(m[5]-t)*a:0,_={x:p.x,z:p.z,L:h,s:g>0?0:60};if((!s||s.far||_.s+h<s.s+s.L)&&(s=_),c>5&&s&&!s.far)break}return s},async newRide(){let e=this.W,t=e.player,n=this.ride;if(!n)return;this.folk||=[],this.carry||=new ic(e);for(let e of n.folks||[])e&&this.gone(e);let r=this.isPax(n.kind),i=n.kind===\`bus\`;Object.assign(n,{st:\`find\`,who:null,folks:[],from:null,to:null,t:0,mood:5,paxCount:1,paxIds:[]}),e.hud.obj({en:i?\`Bus stop: Looking for passengers\`:r?\`\${this.jobLabel(n.kind)}: Looking for a passenger\`:\`Waiting for an order\`}),e.hud.timer(null);let a=-Math.sin(t.yaw),o=-Math.cos(t.yaw),s=await this.roadPoint(t.x,t.z,i?55:45,i?320:260,a,o);if(this.ride!==n)return;if(!s){e.hud.obj({en:\`Nobody around here. Drive to a busier road.\`}),n.retry=e.time+6,n.st=\`dry\`;return}let c=await this.roadPoint(s.x,s.z,i?520:420,i?1750:1500);if(this.ride!==n)return;if(!c){n.retry=e.time+4,n.st=\`dry\`;return}let l=this.spot(s.x,s.z),u=i?2+Math.floor(yf()*3):1,d=[],f=[];if(r)for(let t=0;t<u;t++){let n=bf(Sf);d.push(n);if(t<3){let r=t===0?l:{...l,x:l.x+(t%2?1:-1)*.85*Math.ceil(t/2),z:l.z+.55*Math.ceil(t/2)},i=this.person(n,r,e.people.clips.wave?\`wave\`:\`idle\`);i&&(i.job=1,i.face=1,f.push(i))}}else{let t=this.person(\`dukandar\`,l,e.people.clips.wave?\`wave\`:\`idle\`);t&&(t.job=1,t.face=1,f.push(t)),d.push(\`dukandar\`)}let p=this.near(c.x,c.z),m=e.G.nearest(c.x,c.z,40,t=>e.G.name[t]>0),h=p?.name.en||m&&e.names[e.G.name[m.e]]||\`\`,g=this.near(s.x,s.z),_=e.G.nearest(s.x,s.z,40,t=>e.G.name[t]>0),v=g?.name.en||_&&e.names[e.G.name[_.e]]||\`\`,y=bf(wf),b=i?Math.round((u*20+c.L/1e3*80)/5)*5:n.kind===\`auto\`?Math.round((30+c.L/1e3*60)/5)*5:n.kind===\`bike_taxi\`?Math.round((25+c.L/1e3*50)/5)*5:n.kind===\`taxi\`?Math.round((25+c.L/1e3*55)/5)*5:Math.round((30+c.L/1e3*60)/5)*5;Object.assign(n,{st:\`go\`,who:f[0]||null,folks:f,id:d[0],paxIds:d,paxCount:u,from:{...l,n:v},to:{x:c.x,z:c.z,n:h},L:c.L,fare:b,what:y}),e.hud.obj({en:i?\`Bus stop: Pick up \${u} passengers\${v?\` at \`+v:\`\`}\`:n.kind===\`auto\`?\`Auto ride: Pick up \${Cf[d[0]]}\${v?\` at \`+v:\`\`}\`:n.kind===\`bike_taxi\`?\`Bike taxi: Pick up \${Cf[d[0]]}\${v?\` at \`+v:\`\`}\`:r?\`Pick up \${Cf[d[0]]}\`:\`Collect \${y} from the shopkeeper\`})},rideTarget(){let e=this.ride;return e.st===\`go\`?{x:e.from.rx,z:e.from.rz,r:e.kind===\`bus\`?10:5}:e.st===\`on\`?{x:e.dst?.rx??e.to.x,z:e.dst?.rz??e.to.z,r:e.kind===\`bus\`?10:5}:null},rideTick(e,t){let n=this.ride,r=this.W,i=r.player,a=this.isPax(n.kind),o=n.kind===\`bus\`;if(n.st===\`dry\`)r.time>n.retry&&(n.retry=1e9,this.newRide());else{if(i.v)n.off=0,n.grace=25;else if(n.off=(n.off||0)+e,n.st===\`on\`&&n.kind===\`food\`&&(n.off=0),n.off>(n.grace||25)&&(this.endRide(),r.hud.toast(\`You left the vehicle. Off duty.\`,\`info\`)),a)return;if(!(i.v&&n.kind===\`food\`&&this.isPax(this.jobKind())&&!this.ride)){if(n.st===\`go\`){let e=n.who;if(!e)return;let s=o?14:a?8.5:7.5,c=o?9:7;if(xf(e.x-i.x,e.z-i.z)<s&&t<c){n.st=\`board\`,e.face=0,e.v=2.4;let t=Math.sign((e.x-i.x)*Math.cos(i.yaw)-(e.z-i.z)*Math.sin(i.yaw))||-1;for(let r of n.folks||[e])r.face=0,r.v=2.4,r.to=[i.x+Math.cos(i.yaw)*t*(o?1.8:1.05),i.z-Math.sin(i.yaw)*t*(o?1.8:1.05)];n.bt=0}}else if(n.st===\`board\`){if(n.bt+=e,t>(o?12:9)){n.st=\`go\`;for(let e of n.folks||[])e.to=null;return}if(!n.who?.to||n.bt>(o?2.2:3)){if(a){for(let e of n.folks||[])e&&this.gone(e);n.folks=[];for(let e of n.paxIds||[n.id])this.carry.board(this.cast_(e),\`fare\`)}else this.carry.take(\`samosa\`),n.who&&(n.who.job=0,n.who.off=1);r.audio.play(/door_car_1|ui_tick/,{vol:.5}),n.st=\`on\`;let e=i.v?.k===\`cycle\`?4.8:o?6.2:n.kind===\`bike_taxi\`?9.2:n.kind===\`auto\`||n.kind===\`taxi\`?5.8:8.1;n.t=n.t0=n.L/e+38,n.lx=void 0,r.hud.obj({en:o?\`Drop \${n.paxCount} passengers\${n.to.n?\` at \`+n.to.n:\` at the next stop\`}. Fare ₹\${n.fare}.\`:a?\`Take \${Cf[n.id]}\${n.to.n?\` to \`+n.to.n:\` home\`}. Fare ₹\${n.fare}.\`: \`Deliver the \${n.what}\${n.to.n?\` near \`+n.to.n:\`\`}. Pays ₹\${n.fare}.\`})}}else if(n.st===\`on\`){n.t-=e,r.hud.timer(Math.max(0,n.t));let s=i.v;if(s){if(n.lx!==void 0&&e){let t=xf(s.vx-n.lx,s.vz-n.lz)/e/s.pace;n.sa=(n.sa||0)+(Math.min(60,t)-(n.sa||0))*Math.min(1,e*9),n.sa>6&&(n.mood=Math.max(0,n.mood-(n.sa-6)*e*.5))}n.lx=s.vx,n.lz=s.vz}let c=a?[\`Furious\`,\`Angry\`,\`Unhappy\`,\`Fine\`,\`Happy\`,\`Happy\`][Math.round(n.mood)]:\`\`;r.hud.objExtra(c?c+\` · \${n.trips||0} done\`:\`\${n.trips||0} done\`),n.kind===\`food\`&&!n.dst&&xf(n.to.x-i.x,n.to.z-i.z)<170&&(n.dst=this.spot(n.to.x,n.to.z),n.cust=this.person(bf(Sf),n.dst,\`phone\`),n.cust&&(n.cust.job=1,n.cust.face=1));let l=n.dst||n.to,u=n.cust?.x??l.rx??l.x,d=n.cust?.z??l.rz??l.z;xf(u-i.x,d-i.z)<(o?15:a?11.5:6)&&t<(o?10:7)&&this.payRide()}}}},payRide(){let e=this.ride,t=this.W.player,n=this.isPax(e.kind),r=e.kind===\`bus\`,i=e.t<0,a=i?0:Math.round((n?e.mood/5:.4+.6*e.t/e.t0)*(r?40:25)/5)*5,o=Math.round(e.fare*(i?.7:1));e.streak=i||e.mood<2?0:e.streak+1;let s=e.streak&&e.streak%5==0?r?150:100:0;if(e.earned+=o+a+s,e.trips=(e.trips||0)+1,this.s.jobs=(this.s.jobs||0)+1,n){let n=this.carry.leave(\`fare\`),i=this.spot(t.x,t.z);n.slice(0,3).forEach((e,n)=>{let a=this.person(e.def?.id||e.name,{x:t.x+Math.cos(t.yaw)*(r?2:1.2)+n*.4,z:t.z-Math.sin(t.yaw)*(r?2:1.2)+n*.3,y:t.y,yaw:t.yaw});a&&(a.to=[i.x,i.z],a.off=1,a.v=1.5)})}else this.carry.drop(),e.cust&&(e.cust.job=0,e.cust.off=1);this.add(o+a+s,+!!e.streak,s?\`Five good trips in a row: ₹\${s} bonus!\`:i?\`Late. They paid less.\`:a?\`₹\${a} tip · Trip #\${e.trips}\`:\`Trip #\${e.trips} complete\`),e.dst=e.cust=null,this.newRide()}}`;

  js = js.slice(0, sIdx) + newEf + js.slice(eIdx);
  console.log('  OK: Replaced Ef job system with Auto Driver, Bike Taxi, Bus Driver');

  // 3. Add Pushpa vehicle display names in fD
  js = replaceExact(
    js,
    'fD={cycle:`cycle`,bike:`bike`,car:`car`,erick:`rickshaw`}',
    'fD={cycle:`cycle`,bike:`bike`,car:`car`,erick:`rickshaw`,pushpa_auto:`Pushpa Auto`,pushpa_bus:`DJ Pushpa 2 Bus`,pushpa_pajero:`Pushpa 2 Pajero`}',
    'Add Pushpa vehicle names to fD',
  );

  // 4. Bypass garage ownership gate for pushpa_auto / pushpa_bus / pushpa_pajero in e.call
  js = replaceExact(
    js,
    'let f=e.call;e.call=async i=>{if(r.v||r.m||e.over)return;let a=d(i);',
    'let f=e.call;e.call=async i=>{if(r.v||r.m||e.over)return;if(i===`pushpa_auto`||i===`pushpa_bus`||i===`pushpa_pajero`){if(t.stars>1)return e.hud.toast(`Nobody will bring your vehicle while the police are after you`,`bad`);await f(i),p(r.veh[i]);return}let a=d(i);',
    'Allow spawning Pushpa Auto/Bus/Pajero directly in Shift Mode',
  );

  // 5. Upgrade Phone Work menu with Auto Driver, Bike Taxi, Bus Driver, and Food Delivery
  const jobStart = 'job:()=>{let n=t.jobKind(),r=t.ride;return{t:`Work`,';
  const jobEnd = '}},rob:()=>{';
  const jsIdx = js.indexOf(jobStart);
  const jeIdx = js.indexOf(jobEnd, jsIdx);
  if (jsIdx === -1 || jeIdx === -1) {
    throw new Error(`Could not locate Phone Work menu (${jsIdx}..${jeIdx})`);
  }
  const newJobMenu = `job:()=>{let n=t.jobKind(),r=t.ride,s=e.player.v,o=r?t.jobLabel(r.kind):\'\';return{t:\`Work\`,top:r?\`<p>On duty: <b>\${o}</b> · \${r.trips||0} trips · Streak \${r.streak||0}<br><b>\${cD(r.earned||0)}</b>earned this shift (unlimited)</p>\`:\`<p>Pick a shift job for unlimited continuous pickups & drops across the city.</p>\`,L:r?[{a:\`Stop work\`,b:\`End \${o} shift and keep earnings\`,use:()=>{t.toggleRide(),I()}}]:s?[...(n===\`auto\`?[{a:\`Start Auto Driver\`,b:\`Unlimited passenger pickups & drops\`,use:()=>{t.toggleRide(\`auto\`),I()}}]:[]),...(n===\`bike_taxi\`?[{a:\`Start Bike Taxi\`,b:\`Unlimited quick pillion rides\`,use:()=>{t.toggleRide(\`bike_taxi\`),I()}}]:[]),...(n===\`bus\`?[{a:\`Start Bus Driver\`,b:\`Unlimited group pickups & city stops\`,use:()=>{t.toggleRide(\`bus\`),I()}}]:[]),{a:\`Deliver Food\`,b:\`Jhatpat hot food orders\`,use:()=>{t.toggleRide(\`food\`),I()}}]:[{a:\`Auto Driver\`,b:\`Bring Pushpa Auto · Unlimited pickups & drops\`,use:()=>{I(),t.startJobWithVehicle(\`auto\`,\`pushpa_auto\`)}},{a:\`Bike Taxi\`,b:\`Bring Bike · Quick pillion rides\`,use:()=>{I(),t.startJobWithVehicle(\`bike_taxi\`,\`bike\`)}},{a:\`Bus Driver\`,b:\`Bring DJ Pushpa 2 Bus · Group stops\`,use:()=>{I(),t.startJobWithVehicle(\`bus\`,\`pushpa_bus\`)}},...[` + '`bike`,`cycle`' + `].filter(A).map(e=>({a:\`Food Delivery (\${fD[e]})\`,b:\`Bring my \${fD[e]} for orders\`,use:()=>{I(),t.startJobWithVehicle(\`food\`,e)}}))]`;
  js = js.slice(0, jsIdx) + newJobMenu + js.slice(jeIdx);
  console.log('  OK: Upgraded Phone Work menu');

  // 6. Update Controls screen & mount toast
  js = replaceExact(
    js,
    '[`T`,`Work: passengers or food delivery`]',
    '[`T`,`Work: Auto Driver, Bike Taxi, Bus Driver, Food`]',
    'Update Controls T hotkey hint',
  );
  js = replaceExact(
    js,
    't.k===`erick`&&!r.s.h_erick&&(r.s.h_erick=1,wO.toast(`Press T to pick up passengers and earn fares.`,`info`))',
    '(t.k===`erick`||t.k===`bike`||t.id===`pushpa_auto`||t.id===`pushpa_bus`)&&!r.s.h_erick&&(r.s.h_erick=1,wO.toast(`Press T to start unlimited passenger pickups & drops!`,`info`))',
    'Update vehicle mount hint toast',
  );
  js = replaceExact(
    js,
    '[`Work`,`Passengers in a rickshaw, food on a bike`]',
    '[`Work`,`Auto Driver, Bike Taxi, Bus Driver (unlimited)`]',
    'Update Help More screen Work description',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('  OK: Saved', jsPath);
}

// 7. Bump cache buster in play.html so browsers load fresh JS immediately
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=5');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('  OK: Bumped play.html index-CdHvFLdu.js -> ?v=5');

// 8. Sync patched files to dist/kanpur-game if it exists
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('  OK: Synced patched JS & HTML to dist/kanpur-game');
}

console.log('DONE: Shift Mode passenger jobs patched cleanly!');
