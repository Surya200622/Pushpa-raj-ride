import type { DailyChallengeDef, MissionDef, RouteDef, SimState, WeatherMode } from './types';

export const routes: RouteDef[] = [
  {
    from: 'Gandhipuram',
    to: 'Town Hall',
    km: 1800,
    time: 360,
    label: 'Cross Cut Market',
    info: 'Market lanes, bakery boards, and passing Southern Railway trains',
    displayKm: '11.2 km',
    difficulty: 1,
    tag: 'Traffic: Dense Urban',
    accent: 'gold',
    checkpoints: ['Gandhipuram', 'BrookeFields Mall', 'Town Hall Clock Tower', 'Gandhipuram Flyover'],
  },
  {
    from: 'Ukkadam',
    to: 'Singanallur',
    km: 3600,
    time: 780,
    label: 'Valankulam Lake',
    info: 'Palm-lined lakefront promenade with Western Ghats views',
    displayKm: '8.5 km',
    difficulty: 2,
    tag: 'Environment: Lakefront Scenic',
    accent: 'teal',
    checkpoints: ['Valankulam Promenade', 'Floating Bridge', 'Lake Bund Road'],
  },
  {
    from: 'Lakshmi Mills',
    to: 'Peelamedu',
    km: 5100,
    time: 1140,
    label: 'Textile Corridor',
    info: 'Elevated flyover piers, spinning mills, and IT towers',
    displayKm: '6.8 km',
    difficulty: 2,
    tag: 'Type: Industrial & Tech Corridor',
    accent: 'gold',
    checkpoints: ['Lakshmi Mills', 'Avinashi Hwy Start', 'Peelamedu'],
  },
  {
    from: 'Uppilipalayam',
    to: 'Neelambur',
    km: 7200,
    time: 660,
    label: 'Avinashi Road Hwy',
    info: 'Avinashi Road Hwy Flyovers, Airport CJB jet landings, and three Free Ride exits',
    displayKm: '14.2 km',
    difficulty: 2,
    tag: 'Speed: High-Speed Expressway',
    accent: 'gold',
    checkpoints: ['Airport T1 · CJB', 'Kaniyur Toll Plaza', 'Free Ride Slip Lanes'],
  },
  {
    from: 'Vadavalli',
    to: 'Marudhamalai',
    km: 4200,
    time: 840,
    label: 'Marudhamalai Ghat',
    info: 'Hairpin hill climb, granite boulders, and glowing Murugan temple',
    displayKm: '12.0 km',
    difficulty: 3,
    tag: 'Elevation: Hill Climb',
    accent: 'gold',
    checkpoints: ['Ghat Foothills', 'Marudhamalai Temple', 'Hairpin Hill Climb'],
  },
  {
    from: 'Race Course',
    to: 'Red Fields',
    km: 2600,
    time: 520,
    label: 'Race Course Loop',
    info: 'Fairy-lit rain tree boulevard, heritage bungalows, and night walkers',
    displayKm: '5.0 km',
    difficulty: 1,
    tag: 'Vibe: Scenic Evening Loop',
    accent: 'teal',
    checkpoints: ['Race Course Pavilion', 'Red Fields', 'Fairy-Lit Boulevard'],
  },
  {
    from: 'Mettupalayam',
    to: 'Ooty Foothills',
    km: 4800,
    time: 900,
    label: 'Ooty Foothills',
    info: 'Misty sweeping curves, terraced tea estates, and eucalyptus slopes',
    displayKm: '18.5 km',
    difficulty: 3,
    tag: 'Terrain: Mountain Ghat',
    accent: 'teal',
    checkpoints: ['Nilgiri Tea Bend', 'Mettupalayam Foothills', 'Tea Estate Overlook'],
  },
];

export const levels: MissionDef[] = [
  {
    route: 0,
    name: 'Morning coffee',
    place: 'Cross Cut Road',
    length: 320,
    limit: 84,
    stops: [157],
    radius: 7,
    hold: 1,
    desc: 'Pick up the brass tumbler at the middle stop. Reach Cross Cut Road in 1:24.',
  },
  {
    route: 1,
    name: 'Tiffin run',
    place: 'Valankulam Bund',
    length: 670,
    limit: 165,
    stops: [153, 347, 542],
    radius: 6,
    hold: 1.5,
    desc: 'Make three hot idli deliveries in alternating lanes. Finish in 2:45.',
  },
  {
    route: 2,
    name: 'Silk saree parcel',
    place: 'Lakshmi Mills',
    length: 920,
    limit: 218,
    stops: [233, 610],
    radius: 5,
    hold: 1.5,
    clean: true,
    desc: 'Make two stops in 3:38. One vehicle scrape ruins the gift box.',
  },
  {
    route: 0,
    name: 'Last train to Kovai',
    place: 'Town Hall',
    length: 1350,
    limit: 326,
    stops: [206, 523, 808, 1120],
    radius: 4,
    hold: 2,
    signals: true,
    desc: 'Make four pickups, obey every signal and reach Town Hall in 5:26.',
  },
  {
    route: 1,
    weather: 'rain',
    name: 'Monsoon check',
    place: 'Ukkadam Lake Rd',
    length: 860,
    limit: 226,
    stops: [141, 337, 524, 728],
    radius: 5,
    hold: 1.6,
    maxHits: 2,
    desc: 'Monsoon · Four handoffs in 3:46. Wet brakes need extra room. Two hits end the ride.',
  },
  {
    route: 2,
    weather: 'night',
    name: 'Night pharmacy',
    place: 'Peelamedu',
    length: 1120,
    limit: 265,
    stops: [211, 426, 735, 990],
    radius: 4,
    hold: 2,
    signals: true,
    desc: 'Night · Collect four prescriptions in 4:25. Obey every signal.',
  },
  {
    route: 0,
    weather: 'rain',
    name: 'Pump spares courier',
    place: 'Gandhipuram',
    length: 1420,
    limit: 342,
    stops: [164, 435, 702, 1002, 1260],
    radius: 4,
    hold: 1.5,
    clean: true,
    desc: 'Monsoon · Five precision drops in 5:42. One impact damages the parts.',
  },
  {
    route: 1,
    weather: 'night',
    name: 'Double shift',
    place: 'Singanallur Lake',
    length: 2100,
    limit: 505,
    stops: [157, 390, 618, 897, 1193, 1517, 1768, 1994],
    radius: 4,
    hold: 2,
    signals: true,
    maxHits: 2,
    desc: 'Night · Eight drops in 8:25. Obey every signal. A second hit ends the shift.',
  },
  {
    route: 3,
    name: 'Airport CJB drop',
    place: 'Peelamedu',
    length: 2650,
    limit: 195,
    stops: [1080, 2380],
    radius: 10,
    hold: 1.5,
    maxHits: 2,
    desc: 'Avinashi Rd · Two express passenger drops toward Airport CJB. Finish in 3:15.',
  },
  {
    route: 3,
    weather: 'rain',
    name: 'Sitra monsoon rush',
    place: 'SITRA · CJB',
    length: 3400,
    limit: 248,
    stops: [1220, 2440, 3160],
    radius: 9,
    hold: 1.5,
    clean: true,
    desc: 'Monsoon · Avinashi flyover sprint with urgent flight cargo. Zero crashes allowed.',
  },
  {
    route: 3,
    weather: 'night',
    name: 'Night terminal',
    place: 'Airport T1',
    length: 4200,
    limit: 295,
    stops: [1100, 2600, 3920],
    radius: 10,
    hold: 1.8,
    maxHits: 2,
    desc: 'Night · Catch the late jet landing past Airport T1. Finish in 4:55.',
  },
  {
    route: 3,
    name: 'Kaniyur toll express',
    place: 'Neelambur',
    length: 6200,
    limit: 420,
    stops: [1480, 3360, 5600],
    radius: 11,
    hold: 2,
    maxHits: 3,
    desc: 'Avinashi Hwy · Full-length highway run across seven flyovers to Neelambur.',
  },
  {
    route: 4,
    name: 'Temple prasadam',
    place: 'Marudhamalai Temple',
    length: 980,
    limit: 225,
    stops: [260, 580, 860],
    radius: 6,
    hold: 1.5,
    desc: 'Ghat Road · Carry warm prasadam up the hairpin climb to Marudhamalai foothills.',
  },
  {
    route: 4,
    weather: 'rain',
    name: 'Monsoon ghat climb',
    place: 'Murugan Gopuram',
    length: 1320,
    limit: 295,
    stops: [340, 760, 1140],
    radius: 6,
    hold: 1.6,
    maxHits: 2,
    desc: 'Monsoon · Steep wet bends past granite boulders. Two hits end the climb.',
  },
  {
    route: 5,
    weather: 'night',
    name: 'Evening walkers drop',
    place: 'Race Course Pavilion',
    length: 840,
    limit: 185,
    stops: [280, 620],
    radius: 6,
    hold: 1.5,
    desc: 'Night · Two swift drops beneath the fairy-lit rain tree boulevard.',
  },
  {
    route: 5,
    weather: 'night',
    name: 'Heritage bakery run',
    place: 'Red Fields',
    length: 1480,
    limit: 310,
    stops: [240, 580, 960, 1280],
    radius: 5,
    hold: 1.5,
    clean: true,
    desc: 'Night · Four cake box drops around Race Course. Zero bumps allowed.',
  },
  {
    route: 6,
    name: 'Nilgiri tea crate',
    place: 'Ooty Foothills',
    length: 1250,
    limit: 250,
    stops: [320, 740, 1080],
    radius: 7,
    hold: 1.5,
    desc: 'Foothills · Three tea-estate pickups along misty eucalyptus curves.',
  },
  {
    route: 6,
    weather: 'rain',
    name: 'Misty ridge express',
    place: 'Coonoor Turn',
    length: 1960,
    limit: 370,
    stops: [420, 880, 1340, 1740],
    radius: 7,
    hold: 1.6,
    maxHits: 2,
    desc: 'Monsoon · Express uphill run under the Nilgiri Mountain Railway viaduct.',
  },
];

export interface LandmarkCheckpoint {
  name: string;
  route: number;
  s: number;
}

export const LANDMARK_CHECKPOINTS: ReadonlyArray<LandmarkCheckpoint> = [
  { name: 'Gandhipuram', route: 0, s: 0 },
  { name: 'BrookeFields Mall', route: 0, s: 240 },
  { name: 'Town Hall Clock Tower', route: 0, s: 360 },
  { name: 'Valankulam Promenade', route: 1, s: 120 },
  { name: 'Floating Bridge', route: 1, s: 460 },
  { name: 'Lakshmi Mills', route: 2, s: 0 },
  { name: 'Gandhipuram Flyover', route: 2, s: 360 },
  { name: 'Avinashi Hwy Start', route: 3, s: 0 },
  { name: 'Airport T1 · CJB', route: 3, s: 2560 },
  { name: 'Kaniyur Toll Plaza', route: 3, s: 10940 },
  { name: 'Ghat Foothills', route: 4, s: 120 },
  { name: 'Marudhamalai Temple', route: 4, s: 480 },
  { name: 'Race Course Pavilion', route: 5, s: 180 },
  { name: 'Nilgiri Tea Bend', route: 6, s: 360 },
];

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyChallenge(now = new Date()): DailyChallengeDef {
  const dateKey = getTodayDateKey(now);
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const route = hash % 7;
  const weathers: WeatherMode[] = ['golden', 'rain', 'night'];
  const weather = route === 5 ? 'night' : weathers[(hash >> 3) % weathers.length];
  const targetMeters = route === 3 ? 2600 + ((hash >> 5) % 4) * 500 : 900 + ((hash >> 5) % 4) * 300;
  const maxContacts = hash % 2 === 0 ? 1 : 2;
  const minNearMisses = 2 + ((hash >> 7) % 4);
  const reward = 3000 + ((hash >> 9) % 5) * 500;
  const titles = [
    'Morning Kovai Dash',
    'Cross Cut Weave Challenge',
    'Valankulam Clean Run',
    'Textile Corridor Sprint',
    'Avinashi Express Trial',
    'Marudhamalai Ghat Climb',
    'Race Course Night Loop',
    'Ooty Mist Foothill Run',
  ];
  const wLabel = weather === 'golden' ? 'Golden hour' : weather === 'rain' ? 'Monsoon' : 'Night';
  return {
    dateKey,
    title: titles[hash % titles.length],
    route,
    weather,
    targetMeters,
    maxContacts,
    minNearMisses,
    reward,
    desc: `${wLabel} · Ride ${targetMeters} m, score ${minNearMisses} near misses, max ${maxContacts} bump${maxContacts > 1 ? 's' : ''}.`,
  };
}

export function evaluateObjective(s: SimState, dt: number): void {
  const m = s.mission;
  if (s.failure) return;
  if (s.stress >= 100) {
    s.failure = 'Stress reached 100%';
    return;
  }
  if (!m) return;
  if (s.people) s.failure = 'Pedestrian collision';
  else if (m.maxHits && s.contacts >= m.maxHits) s.failure = 'Too many impacts';
  else if (m.clean && s.contacts) s.failure = 'Cargo damaged';
  else if (m.signals && s.reds) s.failure = 'Red light crossed';
  else if (s.time > m.limit) s.failure = 'Time ran out';
  if (s.failure) return;

  const at = m.stops[s.delivered];
  s.stop = at;
  s.targetX = s.delivered % 2 ? -2.88 : 0.06;
  if (at != null) {
    if (s.s > at + m.radius) {
      s.failure = 'Missed stop ' + (s.delivered + 1);
      return;
    }
    s.inLane = Math.abs(s.x - s.targetX) <= 1.16;
    s.dwell = s.s >= at - m.radius && s.inLane && s.v < 0.3 ? s.dwell + dt : 0;
    if (s.dwell >= m.hold) {
      s.dwell = 0;
      s.delivered++;
      s.stop = m.stops[s.delivered];
      s.receipt = 1.6;
    }
  }
  s.receipt = Math.max(0, (s.receipt || 0) - dt);
}
