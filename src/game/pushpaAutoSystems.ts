// Pushpa Raj Ride — Mumbai Auto–style Shifts, Fare Meter, Share Auto,
// Collectible Notebook (48 Cards + Streets %), Garage Cosmetics/Upgrades,
// Daily Seeded Scoreboard, Rider Arguments, and Portable Browser Save System.

export type ShiftModeId = 'morning' | 'evening' | 'night' | 'monsoon' | 'daily' | 'free';
export type TimeOfDayId = 'morning' | 'noon' | 'golden' | 'sunset' | 'dusk' | 'night';
export type SkyWeatherId = 'dry' | 'after_rain' | 'rain';
export type SteeringFeel = 'gentle' | 'normal' | 'quick';
export type PictureQuality = 'auto' | 'hd' | 'balanced' | 'light';

export interface ShiftModeDef {
  id: ShiftModeId;
  name: string;
  tamil: string;
  desc: string;
  startHour: number; // 0..24
  durationSec: number; // 0 = unlimited (free ride)
  defaultSky: SkyWeatherId;
  defaultTime: TimeOfDayId;
  lockedShiftsRequired?: number;
  seaLinkClosed?: boolean;
}

export const SHIFT_MODES: ReadonlyArray<ShiftModeDef> = [
  {
    id: 'daily',
    name: "Today's shift",
    tamil: 'இன்றைய சவாரி',
    desc: 'Same start, same passengers for everyone. Best of 3 drives.',
    startHour: 8,
    durationSec: 600,
    defaultSky: 'dry',
    defaultTime: 'morning',
    seaLinkClosed: true,
  },
  {
    id: 'morning',
    name: 'Morning',
    tamil: 'காலை',
    desc: '8 to 11. Soft light, dry streets.',
    startHour: 8,
    durationSec: 600,
    defaultSky: 'dry',
    defaultTime: 'morning',
  },
  {
    id: 'evening',
    name: 'Evening',
    tamil: 'மாலை',
    desc: '5 to 8. Golden light, full streets & Katta at 6 PM.',
    startHour: 17,
    durationSec: 600,
    defaultSky: 'dry',
    defaultTime: 'golden',
  },
  {
    id: 'night',
    name: 'Night',
    tamil: 'இரவு',
    desc: '11 to 2. Quiet streets, +25% night fare after midnight.',
    startHour: 23,
    durationSec: 600,
    defaultSky: 'dry',
    defaultTime: 'night',
  },
  {
    id: 'monsoon',
    name: 'Monsoon',
    tamil: 'மழைக்காலம்',
    desc: 'Heavy rain, wet reflections & double tips.',
    startHour: 19,
    durationSec: 600,
    defaultSky: 'rain',
    defaultTime: 'dusk',
    lockedShiftsRequired: 3,
  },
  {
    id: 'free',
    name: 'Free Ride',
    tamil: 'இலவச பயணம்',
    desc: 'No clock, no rent. Pick your hour and sky.',
    startHour: 17,
    durationSec: 0,
    defaultSky: 'dry',
    defaultTime: 'golden',
  },
];

export const TIME_OF_DAY_META: ReadonlyArray<{ id: TimeOfDayId; label: string; hour: number }> = [
  { id: 'morning', label: 'Morning', hour: 8 },
  { id: 'noon', label: 'Noon', hour: 12.5 },
  { id: 'golden', label: 'Golden hour', hour: 17 },
  { id: 'sunset', label: 'Sunset', hour: 18.2 },
  { id: 'dusk', label: 'Dusk', hour: 19.2 },
  { id: 'night', label: 'Night', hour: 22.5 },
];

export const SKY_WEATHER_META: ReadonlyArray<{ id: SkyWeatherId; label: string }> = [
  { id: 'dry', label: 'Dry' },
  { id: 'after_rain', label: 'After the rain' },
  { id: 'rain', label: 'Raining' },
];

// === 10 PRESET SPAWN LOCATIONS ("Where do you start?") ===
export interface SpawnLocationDef {
  id: string;
  hotkey: string;
  name: string;
  tamil: string;
  desc: string;
  zone: 'coimbatore' | 'bridge' | 'chennai';
  x: number;
  z: number;
  heading: number;
}

export const SPAWN_LOCATIONS: ReadonlyArray<SpawnLocationDef> = [
  { id: 'villa', hotkey: '1', name: 'Pushpa Villa', tamil: 'புஷ்பா இல்லம்', desc: 'Home garage & quiet lane', zone: 'coimbatore', x: -662, z: 108, heading: Math.PI / 2 },
  { id: 'gandhipuram', hotkey: '2', name: 'Gandhipuram', tamil: 'காந்திபுரம்', desc: 'Busy hub, short waits', zone: 'coimbatore', x: -680, z: 42, heading: Math.PI },
  { id: 'rspuram', hotkey: '3', name: 'RS Puram', tamil: 'ஆர்.எஸ்.புரம்', desc: 'Cafés & tree-lined lanes', zone: 'coimbatore', x: -855, z: -180, heading: Math.PI },
  { id: 'townhall', hotkey: '4', name: 'Town Hall', tamil: 'டவுன் ஹால்', desc: 'Clock tower & market bags', zone: 'coimbatore', x: -680, z: 346, heading: Math.PI },
  { id: 'valankulam', hotkey: '5', name: 'Valankulam Lake', tamil: 'வாலாங்குளம்', desc: 'Lake wall & 6 PM Katta', zone: 'coimbatore', x: -250, z: 360, heading: -Math.PI / 2 },
  { id: 'marudhamalai', hotkey: '6', name: 'Marudhamalai Base', tamil: 'மருதமலை அடிவாரம்', desc: 'Temple climb & cool breeze', zone: 'coimbatore', x: -1020, z: -340, heading: 0 },
  { id: 'peelamedu', hotkey: '7', name: 'Peelamedu Airport', tamil: 'பீளமேடு', desc: 'Fast travellers & flyover', zone: 'coimbatore', x: -340, z: -330, heading: Math.PI / 2 },
  { id: 'koyambedu', hotkey: '8', name: 'Koyambedu', tamil: 'கோயம்பேடு', desc: 'Skyway gate & night buses', zone: 'chennai', x: 380, z: 22, heading: Math.PI / 2 },
  { id: 'tnagar', hotkey: '9', name: 'T. Nagar', tamil: 'தி.நகர்', desc: 'Silk shops & lively crowds', zone: 'chennai', x: 680, z: -165, heading: Math.PI },
  { id: 'marina', hotkey: '0', name: 'Marina Beach', tamil: 'மெரினா கடற்கரை', desc: 'Sea breeze & lighthouse', zone: 'chennai', x: 1180, z: 185, heading: 0 },
];

// === SHIFT GOALS ===
export interface ShiftGoalDef {
  id: string;
  label: string;
  tamil: string;
  target: number;
  bonus: number;
}

export const SHIFT_GOALS: ReadonlyArray<ShiftGoalDef> = [
  { id: 'no_horn_2', label: 'Two rides without the horn', tamil: 'ஹார்ன் இல்லாமல் 2 சவாரி', target: 2, bonus: 25 },
  { id: 'complete_3', label: 'Complete three drop-offs', tamil: '3 சவாரிகளை முடியுங்கள்', target: 3, bonus: 30 },
  { id: 'clean_drive', label: 'Two smooth rides (no crashes)', tamil: 'மோதல் இல்லாமல் 2 சவாரி', target: 2, bonus: 35 },
  { id: 'visit_katta', label: 'Stop by the Katta tea wall', tamil: 'கட்டா டீ கடையை பாருங்கள்', target: 1, bonus: 20 },
  { id: 'share_run', label: 'Finish one Share Auto run', tamil: '1 ஷேர் ஆட்டோ முடி', target: 1, bonus: 40 },
];

// === FARE METER CONSTANTS (Exact Mumbai Auto Formula) ===
export const METER_BASE_INR = 27;
export const METER_BASE_KM = 0.7;
export const METER_PER_KM = 20;
export const NIGHT_SURCHARGE_MULT = 1.25; // 00:00..05:00
export const SHIFT_RENT_INR = 30;
export const FUEL_COST_PER_KM = 3.4;

export function calculateMeterFare(distMeters: number, hour24: number): number {
  const km = Math.max(0.1, distMeters / 1000);
  const extraKm = Math.max(0, km - METER_BASE_KM);
  let fare = METER_BASE_INR + extraKm * METER_PER_KM;
  if (hour24 >= 0 && hour24 < 5) fare *= NIGHT_SURCHARGE_MULT;
  return Math.round(fare);
}

export function roundUpTo5(val: number): number {
  return Math.ceil(val / 5) * 5;
}

// === SHARE AUTO / SHARE CAR ===
export interface ShareStop {
  id: string;
  passenger: string;
  destName: string;
  destTamil: string;
  x: number;
  z: number;
  fare: number;
  dropped: boolean;
  patience: number; // 0..100
}

export interface ShareRunState {
  active: boolean;
  pickupName: string;
  pickupX: number;
  pickupZ: number;
  pickedUp: boolean;
  stops: ShareStop[];
  banter: string;
}

const SHARE_NAMES = ['Priya', 'Karthik', 'Pinky', 'Meena', 'Arjun', 'Revathi', 'Suresh', 'Deepa', 'Vikram'];
const SHARE_BANTERS = [
  'Three of us, three places. Nobody here knows anybody.',
  'First one to Town Hall gets the window breeze!',
  'Sir, meter is off — share rate only, right?',
  'Office morning rush, Anna! Take the shortcut!',
];

export function generateShareRun(nearX: number, nearZ: number, hour24: number): ShareRunState {
  const pool = SPAWN_LOCATIONS.filter((l) => Math.hypot(l.x - nearX, l.z - nearZ) > 220);
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  const stops: ShareStop[] = shuffled.map((loc, idx) => {
    const dist = Math.hypot(loc.x - nearX, loc.z - nearZ);
    const solo = calculateMeterFare(dist * 0.72, hour24);
    return {
      id: `share_${idx}_${loc.id}`,
      passenger: SHARE_NAMES[(idx * 3 + Math.floor(Math.random() * 3)) % SHARE_NAMES.length],
      destName: loc.name,
      destTamil: loc.tamil,
      x: loc.x,
      z: loc.z,
      fare: Math.max(15, roundUpTo5(solo * 0.5)),
      dropped: false,
      patience: 100,
    };
  });
  return {
    active: true,
    pickupName: 'Gandhipuram Stand',
    pickupX: nearX,
    pickupZ: nearZ,
    pickedUp: false,
    stops,
    banter: SHARE_BANTERS[Math.floor(Math.random() * SHARE_BANTERS.length)],
  };
}

// === MID-RIDE ARGUMENTS / DIALOGUES ===
export interface RiderArgumentDef {
  id: string;
  speaker: string;
  line: string;
  tamil: string;
  opt1: { label: string; goodwillDelta: number; tipDelta: number; reply: string };
  opt2: { label: string; goodwillDelta: number; tipDelta: number; reply: string };
}

export const RIDER_ARGUMENTS: ReadonlyArray<RiderArgumentDef> = [
  {
    id: 'meter_doubt',
    speaker: 'Passenger',
    line: 'Anna, why does the meter feel fast today?',
    tamil: 'அண்ணா, மீட்டர் வேகமா ஓடுற மாதிரி இருக்கே?',
    opt1: { label: 'Check my route — straight line!', goodwillDelta: +12, tipDelta: 10, reply: 'Fair enough, carry on.' },
    opt2: { label: 'Petrol is ₹102, give ₹20 extra!', goodwillDelta: -22, tipDelta: 20, reply: 'Hmph. Next time I walk.' },
  },
  {
    id: 'horn_noise',
    speaker: 'Elder',
    line: 'We are passing a hospital — go easy on the horn.',
    tamil: 'மருத்துவமனை பக்கம் ஹார்ன் மெதுவா அடிப்பா.',
    opt1: { label: 'Sorry sir, quiet driving now.', goodwillDelta: +16, tipDelta: 15, reply: 'Good lad. Bless you.' },
    opt2: { label: 'Traffic won’t move without horn!', goodwillDelta: -18, tipDelta: 0, reply: 'Tsk. No patience these days.' },
  },
  {
    id: 'rain_shortcut',
    speaker: 'Commuter',
    line: 'Take the flyover before the signal floods!',
    tamil: 'மழைக்கு முன்னாடி மேம்பாலம் எடுங்க!',
    opt1: { label: 'Holding tight, Pushpa style!', goodwillDelta: +14, tipDelta: 18, reply: 'Super driving, brother!' },
    opt2: { label: 'Main road only — safer.', goodwillDelta: -6, tipDelta: 5, reply: 'Okay, hope we reach on time.' },
  },
  {
    id: 'tea_break',
    speaker: 'Student',
    line: 'My exam starts in 10 minutes — can you hurry?',
    tamil: 'பரீட்சைக்கு 10 நிமிஷம் தான் இருக்குண்ணா!',
    opt1: { label: 'Don’t worry, you will reach first!', goodwillDelta: +18, tipDelta: 20, reply: 'Thank you so much Anna!' },
    opt2: { label: 'Double fare for fast ride.', goodwillDelta: -24, tipDelta: 25, reply: 'You are taking advantage...' },
  },
];

// === GARAGE COSMETICS & WORKS UPGRADES ===
export interface HoodColorDef {
  id: string;
  name: string;
  hex: number;
  css: string;
  price: number;
}

export const HOOD_COLORS: ReadonlyArray<HoodColorDef> = [
  { id: 'black', name: 'Black', hex: 0x181a1e, css: '#181a1e', price: 0 },
  { id: 'bottle_green', name: 'Bottle green', hex: 0x0f4d35, css: '#0f4d35', price: 400 },
  { id: 'night_blue', name: 'Night blue', hex: 0x162b54, css: '#162b54', price: 400 },
  { id: 'ash', name: 'Ash', hex: 0x5c6268, css: '#5c6268', price: 400 },
];

export interface GarlandDef {
  id: string;
  name: string;
  tamil: string;
  price: number;
  unlockHint?: string;
  colorHex: number;
  accentHex: number;
}

export const GARLANDS: ReadonlyArray<GarlandDef> = [
  { id: 'none', name: 'None', tamil: 'இல்லை', price: 0, colorHex: 0x000000, accentHex: 0x000000 },
  { id: 'marigold', name: 'Marigold', tamil: 'சாமந்தி மாலை', price: 0, unlockHint: 'Pushpa gift', colorHex: 0xf59e0b, accentHex: 0xea580c },
  { id: 'mogra', name: 'Mogra', tamil: 'மல்லிகை பூ', price: 60, colorHex: 0xfff8e7, accentHex: 0xe8e0c5 },
  { id: 'shells', name: 'Shells', tamil: 'சங்கு மாலை', price: 120, unlockHint: 'From Marina', colorHex: 0xede0c8, accentHex: 0x38bdf8 },
];

export interface BumperMottoDef {
  id: string;
  text: string;
  tamil: string;
  price: number;
}

export const BUMPER_MOTTOS: ReadonlyArray<BumperMottoDef> = [
  { id: 'slow', text: 'Slow is also a speed', tamil: 'மெதுவும் ஒரு வேகம் தான்', price: 0 },
  { id: 'jhukega', text: 'Jhukega Nahi Sala', tamil: 'புஷ்பா · வளைய மாட்டேன்', price: 0 },
  { id: 'kovai_pace', text: 'No hurry, this is Kovai', tamil: 'அவசரமில்லை, இது கோவை', price: 100 },
  { id: 'kaapi_first', text: 'Kaapi first, then the ride', tamil: 'முதலில் காபி, அப்புறம் சவாரி', price: 150 },
  { id: 'sea_all', text: 'The sea belongs to everybody', tamil: 'கடல் எல்லோருக்கும் சொந்தம்', price: 150 },
  { id: 'meet_again', text: 'We will meet again', tamil: 'மீண்டும் சந்திப்போம்', price: 150 },
];

export interface WorksUpgradeDef {
  id: 'pompom_horn' | 'sofa_seat' | 'shocks' | 'engine_tune' | 'own_auto';
  name: string;
  tamil: string;
  price: number;
  desc: string;
}

export const WORKS_UPGRADES: ReadonlyArray<WorksUpgradeDef> = [
  { id: 'pompom_horn', name: 'Pom-pom horn', tamil: 'பம்பம் ஹார்ன்', price: 40, desc: 'Riders stop minding how often you honk.' },
  { id: 'sofa_seat', name: 'Sofa seat', tamil: 'சோபா சீட்', price: 100, desc: 'Jolts cost 1/5 less goodwill.' },
  { id: 'shocks', name: 'New shock absorbers', tamil: 'புதிய ஷாக்ஸ்', price: 150, desc: 'Potholes & kerbs cost 1/3 less goodwill.' },
  { id: 'engine_tune', name: 'Engine tune', tamil: 'எஞ்சின் டியூன்', price: 220, desc: '+1/8 pull, helps up Marudhamalai & Ooty.' },
  { id: 'own_auto', name: 'Own the ride', tamil: 'சொந்த வாகனம்', price: 500, desc: 'No more ₹30 shift rent, forever.' },
];

// === NOTEBOOK: 48 COLLECTIBLE CARDS (14 Riders, 14 Places, 12 Katta, 8 Food) ===
export type CardCategory = 'riders' | 'places' | 'katta' | 'food';

export interface NotebookCardDef {
  id: string;
  category: CardCategory;
  title: string;
  hint: string;
}

export const NOTEBOOK_CARDS: ReadonlyArray<NotebookCardDef> = [
  // 14 Riders
  { id: 'r_cake', category: 'riders', title: 'Holds something very level', hint: 'A birthday cake from Sri Krishna Bakery.' },
  { id: 'r_hurry', category: 'riders', title: 'Tells you to hurry', hint: 'Always five minutes late for Town Hall.' },
  { id: 'r_exam', category: 'riders', title: 'Sleeps before the exam', hint: 'Revising notes all the way to Peelamedu.' },
  { id: 'r_sea', category: 'riders', title: 'Waits by the sea', hint: 'Watches the Marina tide turn amber.' },
  { id: 'r_pitch', category: 'riders', title: 'Pitch in ten minutes', hint: 'Carries a cricket kit bag across town.' },
  { id: 'r_count', category: 'riders', title: 'Counts along', hint: 'Tracks every single meter and rupee.' },
  { id: 'r_cinema', category: 'riders', title: 'Two showings, one key', hint: 'Projectionist rushing to evening show.' },
  { id: 'r_cymbal', category: 'riders', title: 'Carries a temple bell', hint: 'Morning regular to Marudhamalai.' },
  { id: 'r_trees', category: 'riders', title: 'Knows every tree', hint: 'Points out gulmohar along RS Puram.' },
  { id: 'r_dawn', category: 'riders', title: 'Goes home at dawn', hint: 'Finished a long night shift at Central.' },
  { id: 'r_pocket', category: 'riders', title: 'Checks his pocket twice', hint: 'Worried about losing his railway ticket.' },
  { id: 'r_marks', category: 'riders', title: 'Gives marks for everything', hint: 'Rates horn volume and smooth stops.' },
  { id: 'r_photo', category: 'riders', title: 'Photographs autos', hint: 'Loves painted bumper mottos & tassels.' },
  { id: 'r_first', category: 'riders', title: 'You will see it first', hint: 'Shares a secret shortcut near Valankulam.' },

  // 14 Places
  { id: 'p_villa', category: 'places', title: 'Pushpa Raj Villa', hint: 'Your home garage and glowing bay.' },
  { id: 'p_gandhi', category: 'places', title: 'Gandhipuram Arch', hint: 'Gateway to the heart of Kovai.' },
  { id: 'p_townhall', category: 'places', title: 'Red-brick Clock Tower', hint: 'Town Hall landmark above the bazaar.' },
  { id: 'p_valan', category: 'places', title: 'Still water, by the traffic', hint: 'Valankulam Lake promenade & lights.' },
  { id: 'p_marudha', category: 'places', title: 'Temple on the granite hill', hint: 'Marudhamalai hairpin climb.' },
  { id: 'p_ooty', category: 'places', title: 'Seven hairpin turns', hint: 'Misty tea-estate ghat road to Ooty.' },
  { id: 'p_airport', category: 'places', title: 'Where the jets climb', hint: 'Coimbatore International Airport.' },
  { id: 'p_skyway', category: 'places', title: 'Cables over the valley', hint: 'The Grand NH-48 Skyway Bridge.' },
  { id: 'p_lc', category: 'places', title: 'Wait for the 25 coaches', hint: 'Gandhipuram Railway Level Crossing.' },
  { id: 'p_koyam', category: 'places', title: 'Gate to Chennai', hint: 'Koyambedu highway junction.' },
  { id: 'p_tnagar', category: 'places', title: 'Silks, lights and crowds', hint: 'T. Nagar chaat and shopping lane.' },
  { id: 'p_central', category: 'places', title: 'Red arches & clock spire', hint: 'Chennai Central railway terminus.' },
  { id: 'p_lighthouse', category: 'places', title: 'Striped tower by the bay', hint: 'Marina Lighthouse facing east.' },
  { id: 'p_marina', category: 'places', title: 'A bench that faces east', hint: 'Marina Beach cool-breeze promenade.' },

  // 12 Katta (6 PM Valankulam Hangout)
  { id: 'k_radio', category: 'katta', title: 'Listens to a radio', hint: 'Vasant brings his pocket FM every evening.' },
  { id: 'k_shortcut', category: 'katta', title: 'Knows a shortcut', hint: 'Irfan skips every jam via side lanes.' },
  { id: 'k_counts', category: 'katta', title: 'Counts everything', hint: 'Selvam remembers every diesel price since 2012.' },
  { id: 'k_paint', category: 'katta', title: 'Paint on his sleeves', hint: 'Murugan paints mottos on auto bumpers.' },
  { id: 'k_early', category: 'katta', title: 'Up before the birds', hint: 'Raju starts his shift at 4:30 AM.' },
  { id: 'k_bag', category: 'katta', title: 'Has a new suitcase', hint: 'Kumar is saving to buy his own auto.' },
  { id: 'k_sit', category: 'katta', title: 'Sit down with them once', hint: 'Stop beside the string of lights at Valankulam.' },
  { id: 'k_rain', category: 'katta', title: 'Sit there when it rains', hint: 'Hot chai under the awning in monsoon.' },
  { id: 'k_night', category: 'katta', title: 'Sit there late at night', hint: 'Quiet stories after 10 PM.' },
  { id: 'k_treat', category: 'katta', title: 'Pay for everybody once', hint: 'Buy a round of filter coffee for the Katta.' },
  { id: 'k_all6', category: 'katta', title: 'Meet all six drivers', hint: 'Become a Valankulam regular.' },
  { id: 'k_sunset', category: 'katta', title: 'Stay a minute at sunset', hint: 'Watch the lake turn gold.' },

  // 8 Food
  { id: 'f_kaapi', category: 'food', title: 'Brass davara & froth', hint: 'Order Filter Coffee at a tea shop.' },
  { id: 'f_chai', category: 'food', title: 'Small, sweet and hot', hint: 'Ginger Masala Chai in a glass.' },
  { id: 'f_bun', category: 'food', title: 'Soft, toasted and red', hint: 'Classic Bun Butter Jam.' },
  { id: 'f_puff', category: 'food', title: 'Flaky golden triangles', hint: 'Egg Puff from Sri Krishna Bakery.' },
  { id: 'f_bhel', category: 'food', title: 'In a paper cone', hint: 'Spicy Bhelpuri at Ajay Chaat.' },
  { id: 'f_rose', category: 'food', title: 'Comes with a straw', hint: 'Chilled pink Kovai Rose Milk.' },
  { id: 'f_coconut', category: 'food', title: 'Sipped by the waves', hint: 'Tender Coconut at Marina Beach.' },
  { id: 'f_samosa', category: 'food', title: 'Only when it rains', hint: 'Hot Samosa & Vadai in monsoon.' },
];

// === RANDOM PRIVACY-FRIENDLY DRIVER NAMES ===
const NAME_ADJ = ['Kaapi', 'High Tide', 'Monsoon', 'Masala', 'Saffron', 'Kovai', 'Marina', 'Ghat', 'Marigold', 'Dawn', 'Golden', 'Express'];
const NAME_NOUN = ['Sparrow', 'Inventor', 'Captain', 'Rider', 'Cruiser', 'Boss', 'Runner', 'Guru', 'Pilot', 'Comet', 'Star', 'Legend'];

export function generateRandomDriverName(): string {
  const a = NAME_ADJ[Math.floor(Math.random() * NAME_ADJ.length)];
  const n = NAME_NOUN[Math.floor(Math.random() * NAME_NOUN.length)];
  const num = 10 + Math.floor(Math.random() * 89);
  return `${a} ${n} ${num}`;
}

export interface ScoreboardEntry {
  name: string;
  earnings: number;
  rides: number;
  km: number;
  stars: number;
  isPlayer?: boolean;
}

export function getSeededLeaderboard(
  tab: 'today' | 'week' | 'all',
  playerName: string,
  playerBestEarnings: number,
  playerRides: number,
  playerKm: number,
): ScoreboardEntry[] {
  const d = new Date();
  const baseSeed = tab === 'today' ? d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate() : tab === 'week' ? d.getFullYear() * 100 + Math.floor(d.getDate() / 7) : 7777;
  let s = baseSeed;
  const rnd = () => {
    s = (s * 16807 + 13) % 2147483647;
    return (s % 10000) / 10000;
  };
  const scale = tab === 'today' ? 1 : tab === 'week' ? 2.4 : 4.2;
  const entries: ScoreboardEntry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = NAME_ADJ[Math.floor(rnd() * NAME_ADJ.length)];
    const n = NAME_NOUN[Math.floor(rnd() * NAME_NOUN.length)];
    const num = 10 + Math.floor(rnd() * 89);
    entries.push({
      name: `${a} ${n} ${num}`,
      earnings: Math.round((85 + rnd() * 145) * scale),
      rides: Math.max(2, Math.round((2 + rnd() * 5) * (tab === 'today' ? 1 : 2))),
      km: Number(((2.2 + rnd() * 5.8) * (tab === 'today' ? 1 : 1.8)).toFixed(1)),
      stars: Number((4.0 + rnd() * 1.0).toFixed(1)),
    });
  }
  if (playerBestEarnings > 0) {
    entries.push({
      name: playerName,
      earnings: playerBestEarnings,
      rides: playerRides,
      km: Number(playerKm.toFixed(1)),
      stars: 4.8,
      isPlayer: true,
    });
  }
  return entries.sort((a, b) => b.earnings - a.earnings).slice(0, 20);
}

// === PERSISTENT PUSHPA AUTO META STATE ===
export interface InterruptedShiftState {
  mode: ShiftModeId;
  timeLeftSec: number;
  cashSoFar: number;
  rides: number;
  km: number;
  spawnId: string;
}

export interface PushpaAutoSave {
  driverName: string;
  shiftsCompleted: number;
  dailyBestEarnings: number;
  dailyDrivesLeft: number;
  dailyDateKey: string;
  bestEarnings: number;
  bestRides: number;
  bestKm: number;
  hoodColorId: string;
  ownedHoods: string[];
  garlandId: string;
  ownedGarlands: string[];
  mottoId: string;
  ownedMottos: string[];
  ownedUpgrades: string[];
  unlockedCards: string[];
  visitedCells: string[]; // "gx,gz" 60m grid cells for Streets %
  kattaVisits: number;
  calmCamera: boolean;
  steeringFeel: SteeringFeel;
  pictureQuality: PictureQuality;
  keepSmooth: boolean;
  pedalsOnLeft: boolean;
  autoThrottle: boolean;
  interruptedShift: InterruptedShiftState | null;
}

const AUTO_SAVE_KEY = 'pushpaAutoMetaV1';
export const TOTAL_STREETS_CELLS = 140; // representative drivable street coverage grid

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function makeDefaultAutoSave(): PushpaAutoSave {
  return {
    driverName: generateRandomDriverName(),
    shiftsCompleted: 0,
    dailyBestEarnings: 0,
    dailyDrivesLeft: 3,
    dailyDateKey: getTodayDateKey(),
    bestEarnings: 0,
    bestRides: 0,
    bestKm: 0,
    hoodColorId: 'black',
    ownedHoods: ['black'],
    garlandId: 'marigold',
    ownedGarlands: ['none', 'marigold'],
    mottoId: 'jhukega',
    ownedMottos: ['slow', 'jhukega'],
    ownedUpgrades: [],
    unlockedCards: ['p_villa'],
    visitedCells: [],
    kattaVisits: 0,
    calmCamera: false,
    steeringFeel: 'normal',
    pictureQuality: 'auto',
    keepSmooth: true,
    pedalsOnLeft: false,
    autoThrottle: false,
    interruptedShift: null,
  };
}

export function loadAutoSave(): PushpaAutoSave {
  const base = makeDefaultAutoSave();
  try {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PushpaAutoSave>;
    const merged: PushpaAutoSave = {
      ...base,
      ...parsed,
      ownedHoods: Array.isArray(parsed.ownedHoods) ? parsed.ownedHoods : base.ownedHoods,
      ownedGarlands: Array.isArray(parsed.ownedGarlands) ? parsed.ownedGarlands : base.ownedGarlands,
      ownedMottos: Array.isArray(parsed.ownedMottos) ? parsed.ownedMottos : base.ownedMottos,
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades) ? parsed.ownedUpgrades : base.ownedUpgrades,
      unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : base.unlockedCards,
      visitedCells: Array.isArray(parsed.visitedCells) ? parsed.visitedCells : base.visitedCells,
    };
    const today = getTodayDateKey();
    if (merged.dailyDateKey !== today) {
      merged.dailyDateKey = today;
      merged.dailyDrivesLeft = 3;
      merged.dailyBestEarnings = 0;
    }
    return merged;
  } catch {
    return base;
  }
}

export function saveAutoSave(data: PushpaAutoSave): void {
  try {
    localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function exportAutoSaveText(data: PushpaAutoSave): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}

export function importAutoSaveText(raw: string): PushpaAutoSave | null {
  try {
    const trimmed = raw.trim();
    const json = trimmed.startsWith('{') ? trimmed : decodeURIComponent(escape(atob(trimmed)));
    const parsed = JSON.parse(json) as Partial<PushpaAutoSave>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = makeDefaultAutoSave();
    return { ...base, ...parsed };
  } catch {
    return null;
  }
}

export function getStreetsPct(visitedCells: ReadonlyArray<string>): number {
  return Math.min(100, Math.round((visitedCells.length / TOTAL_STREETS_CELLS) * 100));
}

export function getRankStamp(earnings: number, stars: number): string {
  if (earnings >= 300 && stars >= 4.5) return 'Kovai Legend';
  if (earnings >= 180) return 'Wild Fire';
  if (earnings >= 90) return 'Steady Driver';
  if (earnings >= 25) return 'On The Road';
  return 'Meter Down';
}
