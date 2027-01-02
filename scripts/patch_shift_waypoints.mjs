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

console.log('Patching Shift Mode for full-map diverse locations + Pickup/Drop waypoints...');
const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

if (js.includes('__PUSHPA_SHIFT_WAYPOINTS__')) {
  console.log('  SKIP: __PUSHPA_SHIFT_WAYPOINTS__ already applied');
} else {
  // 1. Add rideWaypoints() + pickMapSpot() with rolling recent-location memory so every trip uses different locations across the full map
  const anchor = '/*__PUSHPA_SHIFT_JOBS__*/Ef={';
  const aIdx = js.indexOf(anchor);
  if (aIdx === -1) {
    throw new Error('Could not find __PUSHPA_SHIFT_JOBS__ marker. Run scripts/patch_shift_jobs.mjs first.');
  }

  // Insert recent history into ride object initialization
  js = replaceExact(
    js,
    'this.ride={kind:n,streak:0,earned:0,trips:0,paxCount:1,paxIds:[],folks:[],st:`find`,off:0,grace:45}',
    'this.ride={kind:n,streak:0,earned:0,trips:0,recent:[],paxCount:1,paxIds:[],folks:[],st:`find`,off:0,grace:45}',
    'Track recent pickup/drop locations in ride state',
  );

  // Add pickMapSpot + rideWaypoints methods and upgrade newRide() to roam across the whole map with no repeats
  const oldNewRideTarget = 'async newRide(){let e=this.W,t=e.player,n=this.ride;if(!n)return;this.folk||=[],this.carry||=new ic(e);for(let e of n.folks||[])e&&this.gone(e);let r=this.isPax(n.kind),i=n.kind===`bus`;Object.assign(n,{st:`find`,who:null,folks:[],from:null,to:null,t:0,mood:5,paxCount:1,paxIds:[]}),e.hud.obj({en:i?`Bus stop: Looking for passengers`:r?`${this.jobLabel(n.kind)}: Looking for a passenger`:`Waiting for an order`}),e.hud.timer(null);let a=-Math.sin(t.yaw),o=-Math.cos(t.yaw),s=await this.roadPoint(t.x,t.z,i?55:45,i?320:260,a,o);if(this.ride!==n)return;if(!s){e.hud.obj({en:`Nobody around here. Drive to a busier road.`}),n.retry=e.time+6,n.st=`dry`;return}let c=await this.roadPoint(s.x,s.z,i?520:420,i?1750:1500);if(this.ride!==n)return;if(!c){n.retry=e.time+4,n.st=`dry`;return}';

  const newNewRideReplacement = `/*__PUSHPA_SHIFT_WAYPOINTS__*/isFreshSpot(e,t,n,r=300){for(let i of n||[])if(xf(i.x-e,i.z-t)<r)return!1;return!0},async pickMapSpot(e,t,n,r,i=[],a=0,o=0,s=!1){let c=this.W.G,l=this.places||[];if(l.length>4){let u=[];for(let d=0;d<l.length;d++){let f=l[d];if(!f||typeof f.x!=='number'||typeof f.z!=='number')continue;let p=xf(f.x-e,f.z-t);if(p<n*.55||p>r*1.15)continue;if(!this.isFreshSpot(f.x,f.z,i,s?340:260))continue;let m=s?p*0.05:p*0.001,h=a||o?(f.x-e)*a+(f.z-t)*o:0;u.push({p:f,dist:p,score:yf()*2200+(h>0?320:0)+m})}if(!u.length){for(let d=0;d<l.length;d++){let f=l[d];if(!f||typeof f.x!=='number'||typeof f.z!=='number')continue;let p=xf(f.x-e,f.z-t);if(p<n*.45||p>r*1.6)continue;if(!this.isFreshSpot(f.x,f.z,i,160))continue;u.push({p:f,dist:p,score:yf()*2000})}}u.sort((e,t)=>t.score-e.score);for(let d=0;d<Math.min(10,u.length);d++){let f=u[d].p,p=c.nearest(f.x,f.z,95,e=>c.cls[e]>1&&c.cls[e]<7);if(!p||xf(p.x-e,p.z-t)<n*.45)continue;let m=await this.W.st.route([e,t],[p.x,p.z]);if(!m)continue;let h=Tf(m);if(h>=n*.55&&h<=r*1.45)return{x:p.x,z:p.z,L:h,name:f.name?.en||f.name?.ro||''}}}for(let u=0;u<3;u++){let d=await this.roadPoint(e,t,n,r,a,o);if(d&&this.isFreshSpot(d.x,d.z,i,u===0?260:u===1?120:0))return d}return await this.roadPoint(e,t,n*.6,r*1.2,a,o)},rideWaypoints(){let e=this.ride;if(!e||!e.from||!e.to)return null;let t=e.st==='go'||e.st==='board',n=e.dst?.rx??e.to.x,r=e.dst?.rz??e.to.z;return{st:e.st,kind:e.kind,fare:e.fare||0,paxCount:e.paxCount||1,pickup:t?{x:e.from.rx??e.from.x,z:e.from.rz??e.from.z,n:e.from.n||'Pickup'}:null,drop:{x:n,z:r,n:e.to.n||'Destination'}}},async newRide(){let e=this.W,t=e.player,n=this.ride;if(!n)return;this.folk||=[],this.carry||=new ic(e),n.recent||=[];for(let e of n.folks||[])e&&this.gone(e);let r=this.isPax(n.kind),i=n.kind==='bus',first=(n.trips||0)===0;Object.assign(n,{st:'find',who:null,folks:[],from:null,to:null,t:0,mood:5,paxCount:1,paxIds:[]}),e.hud.obj({en:i?'Bus stop: Finding next stop on full map':r?(this.jobLabel(n.kind)+': Finding a new passenger'):'Waiting for an order'}),e.hud.timer(null);let a=-Math.sin(t.yaw),o=-Math.cos(t.yaw),s=await this.pickMapSpot(t.x,t.z,first?(i?90:70):(i?260:200),first?(i?520:420):(i?2400:2100),n.recent,a,o,!first);if(this.ride!==n)return;if(!s){e.hud.obj({en:'Nobody around here. Drive to a busier road.'}),n.retry=e.time+5,n.st='dry';return}let c=await this.pickMapSpot(s.x,s.z,i?750:600,i?3600:3000,[...n.recent,{x:s.x,z:s.z}],0,0,!0);if(this.ride!==n)return;if(!c){n.retry=e.time+4,n.st='dry';return}n.recent.push({x:s.x,z:s.z},{x:c.x,z:c.z}),n.recent.length>18&&n.recent.splice(0,n.recent.length-18);`;

  js = replaceExact(js, oldNewRideTarget, newNewRideReplacement, 'Upgrade newRide() with full-map diverse locations & rideWaypoints()');

  // Use resolved landmark name from pickMapSpot when available
  js = replaceExact(
    js,
    'h=p?.name.en||m&&e.names[e.G.name[m.e]]||``,g=this.near(s.x,s.z),_=e.G.nearest(s.x,s.z,40,t=>e.G.name[t]>0),v=g?.name.en||_&&e.names[e.G.name[_.e]]||``',
    'h=c.name||p?.name.en||m&&e.names[e.G.name[m.e]]||``,g=this.near(s.x,s.z),_=e.G.nearest(s.x,s.z,40,t=>e.G.name[t]>0),v=s.name||g?.name.en||_&&e.names[e.G.name[_.e]]||``',
    'Use resolved landmark names for pickup and drop-off',
  );

  // Also show destination & fare in HUD objective extra during pickup phase
  js = replaceExact(
    js,
    'e.hud.obj({en:i?`Bus stop: Pick up ${u} passengers${v?` at `+v:``}`:n.kind===`auto`?`Auto ride: Pick up ${Cf[d[0]]}${v?` at `+v:``}`:n.kind===`bike_taxi`?`Bike taxi: Pick up ${Cf[d[0]]}${v?` at `+v:``}`:r?`Pick up ${Cf[d[0]]}`:`Collect ${y} from the shopkeeper`})',
    'e.hud.obj({en:i?`Bus stop: Pick up ${u} passengers${v?` at `+v:``}`:n.kind===`auto`?`Auto ride: Pick up ${Cf[d[0]]}${v?` at `+v:``}`:n.kind===`bike_taxi`?`Bike taxi: Pick up ${Cf[d[0]]}${v?` at `+v:``}`:r?`Pick up ${Cf[d[0]]}`:`Collect ${y} from the shopkeeper`}),e.hud.objExtra?.(`→ ${h||`Destination`} · ₹${b}`)',
    'Show drop-off destination and fare while heading to pickup',
  );

  // 2. Render BOTH Pickup (P - gold) & Drop-off (D - green) waypoints + route connectors on the FULL MAP (M)
  const fullMapTarget = 'let y=t.game.target();if(y){let[t,n]=this.T(y.x,y.z);iT(e,t*r,n*r,11*r)}aT(e,h*r,g*r,11*r,-i.yaw)';
  const fullMapReplacement = `let wp=t.game.rideWaypoints?.();if(wp){let drawBadge=(wx,wz,col,glyph,lbl,sub)=>{let[mx,my]=this.T(wx,wz);e.setTransform(1,0,0,1,0,0),e.beginPath(),e.arc(mx*r,my*r,12*r,0,7),e.fillStyle=col,e.fill(),e.lineWidth=2.6*r,e.strokeStyle=\`#121317\`,e.stroke(),e.fillStyle=\`#121317\`,e.font=\`800 \${12*r}px UI\`,e.textAlign=\`center\`,e.textBaseline=\`middle\`,e.fillText(glyph,mx*r,my*r+.5*r),p(lbl,mx+16,my+1,\`700 13px UI\`,col),u.push({a:mx,b:my,r:18,x:wx,z:wz,name:lbl,sub})},drawLine=(x1,z1,x2,z2,col,dash)=>{let[ax,ay]=this.T(x1,z1),[bx,by]=this.T(x2,z2);e.setTransform(1,0,0,1,0,0),e.save(),e.beginPath(),e.setLineDash(dash.map(e=>e*r)),e.moveTo(ax*r,ay*r),e.lineTo(bx*r,by*r),e.strokeStyle=col,e.lineWidth=3*r,e.stroke(),e.restore()},jobLbl=t.game.jobLabel?.(wp.kind)||\`Work\`,fareTxt=\`₹\${wp.fare}\`;if(wp.pickup){drawLine(i.x,i.z,wp.pickup.x,wp.pickup.z,\`rgba(246,201,39,.92)\`,[8,6]);drawLine(wp.pickup.x,wp.pickup.z,wp.drop.x,wp.drop.z,\`rgba(36,214,126,.85)\`,[6,6]);drawBadge(wp.drop.x,wp.drop.z,\`#24d67e\`,\`D\`,\`DROP: \${wp.drop.n}\`,\`\${jobLbl} destination · \${fareTxt}\`);drawBadge(wp.pickup.x,wp.pickup.z,\`#f6c927\`,\`P\`,\`PICKUP: \${wp.pickup.n}\`,\`\${jobLbl} pickup · \${wp.paxCount} pax · \${fareTxt}\`)}else{drawLine(i.x,i.z,wp.drop.x,wp.drop.z,\`rgba(36,214,126,.95)\`,[8,5]);drawBadge(wp.drop.x,wp.drop.z,\`#24d67e\`,\`D\`,\`DROP: \${wp.drop.n}\`,\`\${jobLbl} destination · \${fareTxt}\`)}}else{let y=t.game.target();if(y){let[t,n]=this.T(y.x,y.z);iT(e,t*r,n*r,11*r)}}aT(e,h*r,g*r,11*r,-i.yaw)`;

  js = replaceExact(js, fullMapTarget, fullMapReplacement, 'Render Pickup & Drop-off waypoints and routes on Full Map (M)');

  // 3. Render BOTH Pickup (P - gold) & Drop-off (D - green) waypoints on the MINIMAP
  const miniMapTarget = 'let y=e.game.target();if(y){let e=v(y.x,y.z);e[2]?rT(n,e[0],e[1],5*a,gw):iT(n,e[0],e[1],7*a)}';
  const miniMapReplacement = `let wp=e.game.rideWaypoints?.();if(wp){let dot=(wx,wz,col,glyph,sz)=>{let[mx,my]=v(wx,wz);n.setTransform(1,0,0,1,mx,my),n.beginPath(),n.arc(0,0,sz*a,0,7),n.fillStyle=col,n.fill(),n.lineWidth=1.8*a,n.strokeStyle=\`#121317\`,n.stroke(),n.fillStyle=\`#121317\`,n.font=\`800 \${Math.round(sz*1.15)*a}px UI\`,n.textAlign=\`center\`,n.textBaseline=\`middle\`,n.fillText(glyph,0,.5*a)};dot(wp.drop.x,wp.drop.z,\`#24d67e\`,\`D\`,wp.pickup?5.2:6.5);wp.pickup&&dot(wp.pickup.x,wp.pickup.z,\`#f6c927\`,\`P\`,6.5)}else{let y=e.game.target();if(y){let e=v(y.x,y.z);e[2]?rT(n,e[0],e[1],5*a,gw):iT(n,e[0],e[1],7*a)}}`;

  js = replaceExact(js, miniMapTarget, miniMapReplacement, 'Render Pickup & Drop-off waypoints on Minimap');

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('  OK: Saved', jsPath);
}

// 4. Bump cache buster in play.html -> ?v=6
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=6');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('  OK: Bumped play.html index-CdHvFLdu.js -> ?v=6');

// 5. Sync to dist/kanpur-game if present
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('  OK: Synced patched JS & HTML to dist/kanpur-game');
}

console.log('DONE: Full-map diverse locations & Pickup/Drop waypoints patched cleanly!');
