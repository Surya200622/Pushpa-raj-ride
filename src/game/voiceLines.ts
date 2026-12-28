export const MALE_ACTORS = ['anna', 'murugan', 'velu', 'subbu', 'karthik'] as const;
export type MaleActorId = (typeof MALE_ACTORS)[number];

export const MALE_ACTOR_NAMES: Record<MaleActorId, string> = {
  anna: 'Anna (City Driver)',
  murugan: 'Murugan (Auto Anna)',
  velu: 'Velu (Bus/Lorry Driver)',
  subbu: 'Subbu (Traffic Police)',
  karthik: 'Karthik (Bike Machan)',
};

export interface VoiceCatalogEntry {
  id: string;
  file: string;
  actor: MaleActorId;
  ta: string;
  en: string;
  category: 'crash' | 'event' | 'landmark';
}

const V = (file: string) => `/assets/voices/${file}.mp3`;

export const VOICE_CATALOG = {
  // Car collisions (multiple distinct male voices)
  car_0: {
    id: 'car_0',
    file: V('car_anna_0'),
    actor: 'anna',
    ta: 'ஏனுங்கண்ணா! கொஞ்சம் பாத்து ஓட்டுங்கப்பா!',
    en: 'Yenunganna! Konjam paathu oottungappa!',
    category: 'crash',
  },
  car_1: {
    id: 'car_1',
    file: V('car_karthik_1'),
    actor: 'karthik',
    ta: 'அடேய்! வண்டில இடிச்சிட்டியேப்பா!',
    en: 'Adei! Vandila idichittiyeppa!',
    category: 'crash',
  },
  car_2: {
    id: 'car_2',
    file: V('car_velu_2'),
    actor: 'velu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Konjam medhuvaa ponganna!',
    category: 'crash',
  },
  car_3: {
    id: 'car_3',
    file: V('car_murugan_3'),
    actor: 'murugan',
    ta: 'என்னங்கண்ணா இம்புட்டு அவசரம்?',
    en: 'Ennanganna imbuttu avasaram?',
    category: 'crash',
  },
  car_4: {
    id: 'car_4',
    file: V('car_subbu_0'),
    actor: 'subbu',
    ta: 'ஏனுங்கண்ணா! கொஞ்சம் பாத்து ஓட்டுங்கப்பா!',
    en: 'Mirror odanjidum pola! Paathu oottunga!',
    category: 'crash',
  },
  car_5: {
    id: 'car_5',
    file: V('car_velu_1'),
    actor: 'velu',
    ta: 'அடேய்! வண்டில இடிச்சிட்டியேப்பா!',
    en: 'Brake illaya maappillai?',
    category: 'crash',
  },

  // Auto-rickshaw collisions
  auto_0: {
    id: 'auto_0',
    file: V('auto_murugan_0'),
    actor: 'murugan',
    ta: 'ஏனுங்கண்ணா! ஆட்டோவைப் பாத்து ஓட்டுங்க!',
    en: 'Yenunganna! Auto-va paathu oottunga!',
    category: 'crash',
  },
  auto_1: {
    id: 'auto_1',
    file: V('auto_anna_1'),
    actor: 'anna',
    ta: 'அடப்பாவி! ஆட்டோல இடிச்சிட்டியே!',
    en: 'Adapaavi! Auto-la idichittiye!',
    category: 'crash',
  },
  auto_2: {
    id: 'auto_2',
    file: V('auto_karthik_0'),
    actor: 'karthik',
    ta: 'ஏனுங்கண்ணா! ஆட்டோவைப் பாத்து ஓட்டுங்க!',
    en: 'Auto pinnaadi brake poduppa!',
    category: 'crash',
  },
  auto_3: {
    id: 'auto_3',
    file: V('auto_velu_1'),
    actor: 'velu',
    ta: 'அடப்பாவி! ஆட்டோல இடிச்சிட்டியே!',
    en: 'Dei! Auto-va paathu vaa!',
    category: 'crash',
  },

  // Bus / Lorry / Heavy vehicle collisions
  heavy_0: {
    id: 'heavy_0',
    file: V('heavy_velu_0'),
    actor: 'velu',
    ta: 'டேய் தம்பி! பஸ் பின்னாடி பிரேக் போடு!',
    en: 'Dei thambi! Bus pinnaadi brake podu!',
    category: 'crash',
  },
  heavy_1: {
    id: 'heavy_1',
    file: V('heavy_subbu_0'),
    actor: 'subbu',
    ta: 'டேய் தம்பி! பஸ் பின்னாடி பிரேக் போடு!',
    en: 'Periya vandinganna, thalli nillunga!',
    category: 'crash',
  },
  heavy_2: {
    id: 'heavy_2',
    file: V('heavy_anna_2'),
    actor: 'anna',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Paathuppa, munnadi lorry nikkudhu!',
    category: 'crash',
  },

  // Two-wheeler collisions
  bike_0: {
    id: 'bike_0',
    file: V('bike_karthik_0'),
    actor: 'karthik',
    ta: 'ஏய் மச்சான்! பாத்து ஓட்டி வாப்பா!',
    en: 'Hey machan! Paathu ootti vaappa!',
    category: 'crash',
  },
  bike_1: {
    id: 'bike_1',
    file: V('bike_murugan_0'),
    actor: 'murugan',
    ta: 'ஏய் மச்சான்! பாத்து ஓட்டி வாப்பா!',
    en: 'Hey! Side-la paathu vaappa!',
    category: 'crash',
  },
  bike_2: {
    id: 'bike_2',
    file: V('bike_anna_1'),
    actor: 'anna',
    ta: 'அடேய்! வண்டில இடிச்சிட்டியேப்பா!',
    en: 'Aiyo! Handle-la idichitteppa!',
    category: 'crash',
  },

  // Pedestrian close brushes (multiple distinct male voices)
  ped_0: {
    id: 'ped_0',
    file: V('car_anna_0'),
    actor: 'anna',
    ta: 'ஏனுங்கண்ணா! கொஞ்சம் பாத்து ஓட்டுங்கப்பா!',
    en: 'Aiyo anna! Paathu oottunga!',
    category: 'crash',
  },
  ped_1: {
    id: 'ped_1',
    file: V('bike_karthik_0'),
    actor: 'karthik',
    ta: 'ஏய் மச்சான்! பாத்து ஓட்டி வாப்பா!',
    en: 'Paathuppa! Manushan poraan!',
    category: 'crash',
  },
  ped_2: {
    id: 'ped_2',
    file: V('car_velu_2'),
    actor: 'velu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Konjam medhuvaa ponganna!',
    category: 'crash',
  },

  // Road hazards
  cow_0: {
    id: 'cow_0',
    file: V('cow_anna_0'),
    actor: 'anna',
    ta: 'ஐயோ மாடுங்கண்ணா! ஹார்ன் அடிச்சு போங்க!',
    en: 'Aiyo maadunganna! Horn adichu ponga!',
    category: 'crash',
  },
  cow_1: {
    id: 'cow_1',
    file: V('cow_murugan_0'),
    actor: 'murugan',
    ta: 'ஐயோ மாடுங்கண்ணா! ஹார்ன் அடிச்சு போங்க!',
    en: 'Maadu irukku, horn adinga!',
    category: 'crash',
  },
  proc_0: {
    id: 'proc_0',
    file: V('heavy_anna_2'),
    actor: 'anna',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Paathu ponganna! Saami oorvalam!',
    category: 'crash',
  },
  proc_1: {
    id: 'proc_1',
    file: V('car_subbu_0'),
    actor: 'subbu',
    ta: 'ஏனுங்கண்ணா! கொஞ்சம் பாத்து ஓட்டுங்கப்பா!',
    en: 'Medhuvaa ponga! Oorvalam pogudhu!',
    category: 'crash',
  },
  bar_0: {
    id: 'bar_0',
    file: V('bar_subbu_0'),
    actor: 'subbu',
    ta: 'ஐயோ! போலீஸ் பேரிகேட், பாத்துப் போங்க!',
    en: 'Aiyo! Police barricade, paathu ponga!',
    category: 'crash',
  },
  bar_1: {
    id: 'bar_1',
    file: V('bar_velu_0'),
    actor: 'velu',
    ta: 'ஐயோ! போலீஸ் பேரிகேட், பாத்துப் போங்க!',
    en: 'Police barricade! Slow-ah ponga!',
    category: 'crash',
  },

  // Gameplay & traffic events (all local, multi-male)
  evt_pothole_0: {
    id: 'evt_pothole_0',
    file: V('car_anna_0'),
    actor: 'anna',
    ta: 'ஏனுங்கண்ணா! கொஞ்சம் பாத்து ஓட்டுங்கப்பா!',
    en: 'Aiyo! Road-la pallam, paathu!',
    category: 'event',
  },
  evt_pothole_1: {
    id: 'evt_pothole_1',
    file: V('car_murugan_3'),
    actor: 'murugan',
    ta: 'என்னங்கண்ணா இம்புட்டு அவசரம்?',
    en: 'Periya pallam! Medhuvaa ponga!',
    category: 'event',
  },
  evt_redLight_0: {
    id: 'evt_redLight_0',
    file: V('evt_redlight_subbu'),
    actor: 'subbu',
    ta: 'ரெட் சிக்னலுங்க! வண்டிய நிப்பாட்டுங்க, போலீஸ் வராங்க!',
    en: 'Red signalunga! Police varaanga!',
    category: 'event',
  },
  evt_speedTrap_0: {
    id: 'evt_speedTrap_0',
    file: V('evt_slow_subbu'),
    actor: 'subbu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Speed camera! Medhuvaa ponganna!',
    category: 'event',
  },
  evt_speedClear_0: {
    id: 'evt_speedClear_0',
    file: V('evt_patrolclear_subbu'),
    actor: 'subbu',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Speed check clear, paathu ponga!',
    category: 'event',
  },
  evt_nearMiss_0: {
    id: 'evt_nearMiss_0',
    file: V('evt_nearmiss_karthik'),
    actor: 'karthik',
    ta: 'செமையா தப்பிச்சப்பா!',
    en: 'Semaiya thappichappa!',
    category: 'event',
  },
  evt_nearMiss_1: {
    id: 'evt_nearMiss_1',
    file: V('evt_nearmiss_murugan'),
    actor: 'murugan',
    ta: 'செமையா தப்பிச்சப்பா!',
    en: 'Nalla oottura machan!',
    category: 'event',
  },
  evt_nearMiss_2: {
    id: 'evt_nearMiss_2',
    file: V('evt_nearmiss_anna'),
    actor: 'anna',
    ta: 'செமையா தப்பிச்சப்பா!',
    en: 'Super-ah vettittu poyitta!',
    category: 'event',
  },
  evt_lowFuel_0: {
    id: 'evt_lowFuel_0',
    file: V('bar_velu_0'),
    actor: 'velu',
    ta: 'ஐயோ! போலீஸ் பேரிகேட், பாத்துப் போங்க!',
    en: 'Petrol kammiya irukku!',
    category: 'event',
  },
  evt_refuel_0: {
    id: 'evt_refuel_0',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Tank full! Safe-ah ponga!',
    category: 'event',
  },
  evt_coffee_0: {
    id: 'evt_coffee_0',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Filter coffee break! Safe ride!',
    category: 'event',
  },
  evt_repair_0: {
    id: 'evt_repair_0',
    file: V('evt_patrolclear_subbu'),
    actor: 'subbu',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Bike ready! Safe-ah ponga!',
    category: 'event',
  },
  evt_cowClear_0: {
    id: 'evt_cowClear_0',
    file: V('cow_anna_0'),
    actor: 'anna',
    ta: 'ஐயோ மாடுங்கண்ணா! ஹார்ன் அடிச்சு போங்க!',
    en: 'Maadu odhungudhu, ponga!',
    category: 'event',
  },
  evt_autoYield_0: {
    id: 'evt_autoYield_0',
    file: V('auto_murugan_0'),
    actor: 'murugan',
    ta: 'ஏனுங்கண்ணா! ஆட்டோவைப் பாத்து ஓட்டுங்க!',
    en: 'Auto vazhi vidudhu!',
    category: 'event',
  },
  evt_patrolClear_0: {
    id: 'evt_patrolClear_0',
    file: V('evt_patrolclear_subbu'),
    actor: 'subbu',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Saringanna, paathu oottunga!',
    category: 'event',
  },
  evt_rain_0: {
    id: 'evt_rain_0',
    file: V('car_velu_2'),
    actor: 'velu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Mazhai! Medhuvaa ponganna!',
    category: 'event',
  },
  evt_night_0: {
    id: 'evt_night_0',
    file: V('evt_slow_subbu'),
    actor: 'subbu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Iruttiruchu, paathu ponga!',
    category: 'event',
  },
  evt_clearSky_0: {
    id: 'evt_clearSky_0',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Clear road! Nalla payanam!',
    category: 'event',
  },
  evt_rushWave_0: {
    id: 'evt_rushWave_0',
    file: V('car_murugan_3'),
    actor: 'murugan',
    ta: 'என்னங்கண்ணா இம்புட்டு அவசரம்?',
    en: 'Traffic jasthi, paathu ponga!',
    category: 'event',
  },
  evt_signalRed_0: {
    id: 'evt_signalRed_0',
    file: V('evt_signalred_subbu'),
    actor: 'subbu',
    ta: 'சிவப்பு சிக்னலுங்க! வண்டிய நிப்பாட்டுங்க!',
    en: 'Sivappu signalunga! Vandiya nippattunga!',
    category: 'event',
  },
  evt_signalRed_1: {
    id: 'evt_signalRed_1',
    file: V('evt_signalred_anna'),
    actor: 'anna',
    ta: 'சிவப்பு சிக்னலுங்க! வண்டிய நிப்பாட்டுங்க!',
    en: 'Red signal! Stop!',
    category: 'event',
  },

  // Coimbatore landmarks (warm local male guide voices)
  lm_townhall: {
    id: 'lm_townhall',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Town Hall manikoondu ahead',
    category: 'landmark',
  },
  lm_brookefields: {
    id: 'lm_brookefields',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'BrookeFields mall on right',
    category: 'landmark',
  },
  lm_valankulam: {
    id: 'lm_valankulam',
    file: V('car_velu_2'),
    actor: 'velu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Valankulam floating bridge',
    category: 'landmark',
  },
  lm_cjb: {
    id: 'lm_cjb',
    file: V('evt_patrolclear_subbu'),
    actor: 'subbu',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Coimbatore Airport ahead',
    category: 'landmark',
  },
  lm_marudhamalai: {
    id: 'lm_marudhamalai',
    file: V('car_velu_2'),
    actor: 'velu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Marudhamalai hill road ahead',
    category: 'landmark',
  },
  lm_racecourse: {
    id: 'lm_racecourse',
    file: V('evt_patrolclear_anna'),
    actor: 'anna',
    ta: 'சரிங்கண்ணா, பாத்து ஓட்டிட்டு போங்க!',
    en: 'Race Course boulevard',
    category: 'landmark',
  },
  lm_ooty: {
    id: 'lm_ooty',
    file: V('evt_slow_subbu'),
    actor: 'subbu',
    ta: 'கொஞ்சம் மெதுவா போங்கண்ணா!',
    en: 'Ooty foothills ghat road',
    category: 'landmark',
  },
} as const satisfies Record<string, VoiceCatalogEntry>;

export type VoiceId = keyof typeof VOICE_CATALOG;

export const CRASH_POOLS = {
  car: ['car_0', 'car_1', 'car_2', 'car_3', 'car_4', 'car_5'] as const satisfies readonly VoiceId[],
  auto: ['auto_0', 'auto_1', 'auto_2', 'auto_3'] as const satisfies readonly VoiceId[],
  heavy: ['heavy_0', 'heavy_1', 'heavy_2'] as const satisfies readonly VoiceId[],
  bike: ['bike_0', 'bike_1', 'bike_2'] as const satisfies readonly VoiceId[],
  ped: ['ped_0', 'ped_1', 'ped_2'] as const satisfies readonly VoiceId[],
  cow: ['cow_0', 'cow_1'] as const satisfies readonly VoiceId[],
  procession: ['proc_0', 'proc_1'] as const satisfies readonly VoiceId[],
  barricade: ['bar_0', 'bar_1'] as const satisfies readonly VoiceId[],
};

export type TamilEventKey =
  | 'pothole'
  | 'redLight'
  | 'speedTrap'
  | 'speedClear'
  | 'nearMiss'
  | 'lowFuel'
  | 'refuel'
  | 'coffee'
  | 'repair'
  | 'cowClear'
  | 'autoYield'
  | 'patrolClear'
  | 'rain'
  | 'night'
  | 'clearSky'
  | 'rushWave'
  | 'signalRed';

export const EVENT_POOLS: Record<TamilEventKey, readonly VoiceId[]> = {
  pothole: ['evt_pothole_0', 'evt_pothole_1'],
  redLight: ['evt_redLight_0'],
  speedTrap: ['evt_speedTrap_0'],
  speedClear: ['evt_speedClear_0'],
  nearMiss: ['evt_nearMiss_0', 'evt_nearMiss_1', 'evt_nearMiss_2'],
  lowFuel: ['evt_lowFuel_0'],
  refuel: ['evt_refuel_0'],
  coffee: ['evt_coffee_0'],
  repair: ['evt_repair_0'],
  cowClear: ['evt_cowClear_0'],
  autoYield: ['evt_autoYield_0'],
  patrolClear: ['evt_patrolClear_0'],
  rain: ['evt_rain_0'],
  night: ['evt_night_0'],
  clearSky: ['evt_clearSky_0'],
  rushWave: ['evt_rushWave_0'],
  signalRed: ['evt_signalRed_0', 'evt_signalRed_1'],
};

export const LANDMARK_TEXT_TO_ID: Record<string, VoiceId> = {
  'Town Hall manikoondu ahead': 'lm_townhall',
  'BrookeFields mall on right': 'lm_brookefields',
  'Valankulam floating bridge': 'lm_valankulam',
  'Coimbatore Airport ahead': 'lm_cjb',
  'Marudhamalai hill road ahead': 'lm_marudhamalai',
  'Race Course boulevard': 'lm_racecourse',
  'Ooty foothills ghat road': 'lm_ooty',
  'Sivappu signal, stop': 'evt_signalRed_0',
};

// Deduplicated list of static MP3 asset URLs to preload locally (zero API calls)
export const UNIQUE_VOICE_FILES: readonly string[] = Array.from(
  new Set(Object.values(VOICE_CATALOG).map((entry) => entry.file)),
);
