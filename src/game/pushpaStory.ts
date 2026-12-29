export interface CutsceneShot {
  duration: number; // seconds
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLook: [number, number, number];
  toLook: [number, number, number];
  speaker: string;
  tamil: string;
  subtitle: string;
}

export interface StoryChapterDef {
  id: string;
  num: number;
  title: string;
  tamilTitle: string;
  objective: string;
  targetName: string;
  targetX: number;
  targetZ: number;
  radius: number;
  reward: number;
  dispatchTrainOnStart?: boolean;
  /** Optional smooth reposition when starting chapter 1 */
  startAtVilla?: boolean;
  shots: ReadonlyArray<CutsceneShot>;
}

/**
 * Complete 8-Chapter Continuous Story Mode: "PUSHPA 2: THE RULE — KOVAI TO CHENNAI"
 * Every chapter chains directly into the next with multi-shot 3D cinematic cutscenes
 * and zero loading breaks!
 */
export const PUSHPA_STORY_CHAPTERS: ReadonlyArray<StoryChapterDef> = [
  {
    id: 'ch1_rule',
    num: 1,
    title: 'THE RULE BEGINS',
    tamilTitle: 'ஆட்டம் ஆரம்பம்',
    objective: 'Meet your syndicate contact at Kovai Filter Tea Shop',
    targetName: 'Kovai Filter Tea Shop',
    targetX: -692,
    targetZ: 38,
    radius: 22,
    reward: 1000,
    startAtVilla: true,
    shots: [
      {
        duration: 4.0,
        fromPos: [-706, 22, 148],
        toPos: [-678, 8.5, 118],
        fromLook: [-644, 4.5, 111],
        toLook: [-646, 4.0, 108],
        speaker: 'PUSHPA RAJ',
        tamil: 'புஷ்பா என்றால் பூ என்று நினைத்தாயா? நெருப்புடா!',
        subtitle: 'Pushpa ante Flower? No... Wild Fire! Today Coimbatore & Chennai answer to the Rule.',
      },
      {
        duration: 3.6,
        fromPos: [-660, 3.8, 122],
        toPos: [-674, 3.2, 104],
        fromLook: [-652, 2.2, 108],
        toLook: [-688, 2.0, 48],
        speaker: 'PUSHPA RAJ',
        tamil: 'வண்டி எடுங்க! கோவை டீ கடையில முக்கியமான சந்திப்பு!',
        subtitle: 'Start the engine. Our first dispatch waits at Kovai Filter Tea Shop on Gandhipuram Road.',
      },
    ],
  },
  {
    id: 'ch2_railway',
    num: 2,
    title: 'RAILWAY BLOCKADE',
    tamilTitle: 'ரயில்வே முற்றுகை',
    objective: 'Reach Gandhipuram Railway Gate before the Express clears',
    targetName: 'Gandhipuram LC Gate',
    targetX: -680,
    targetZ: 132,
    radius: 26,
    reward: 1500,
    dispatchTrainOnStart: true,
    shots: [
      {
        duration: 3.6,
        fromPos: [-710, 12, 142],
        toPos: [-665, 6.5, 138],
        fromLook: [-680, 2.5, 160],
        toLook: [-680, 2.2, 160],
        speaker: 'CONTACT · VELU',
        tamil: 'அண்ணா! 25 பெட்டி எக்ஸ்பிரஸ் வருது... கேட் மூடுறதுக்கு முன்னாடி பாருங்க!',
        subtitle: 'Anna! The 25-coach Southern Express is thundering in — get eyes on the LC Gate now!',
      },
      {
        duration: 3.2,
        fromPos: [-740, 10, 178],
        toPos: [-690, 5.2, 168],
        fromLook: [-760, 2.6, 160],
        toLook: [-680, 2.0, 152],
        speaker: 'PUSHPA RAJ',
        tamil: 'ரயில் வந்தாலும் நிக்கட்டும்... ஆனா நம்ம சரக்கு நிக்கக் கூடாது!',
        subtitle: 'Even the Express stops for nobody — hold behind the gate, watch the drop, and move!',
      },
    ],
  },
  {
    id: 'ch3_foothills',
    num: 3,
    title: 'WESTERN GHATS CALL',
    tamilTitle: 'மருதமலை பயணம்',
    objective: 'Race West to Marudhamalai Foothills Bus Stand',
    targetName: 'Marudhamalai Base',
    targetX: -1056,
    targetZ: -360,
    radius: 28,
    reward: 2000,
    shots: [
      {
        duration: 3.8,
        fromPos: [-980, 28, -320],
        toPos: [-1038, 12, -342],
        fromLook: [-1100, 8, -360],
        toLook: [-1090, 6, -358],
        speaker: 'PUSHPA RAJ',
        tamil: 'அடுத்த வேலை மருதமலை அடிவாரத்தில்... வேகமா ஓட்டுங்க!',
        subtitle: 'Head West through Coimbatore to the Marudhamalai entrance arch — the buses are rolling.',
      },
      {
        duration: 3.2,
        fromPos: [-1110, 14, -395],
        toPos: [-1070, 7, -372],
        fromLook: [-1360, 42, -380],
        toLook: [-1395, 48, -380],
        speaker: 'PUSHPA RAJ',
        tamil: 'மேல முருகன் கோவிலில் ஆசீர்வாதம் வாங்கிட்டு ஆட்டத்தை பெரிதாக்கலாம்!',
        subtitle: 'Above those granite bends stands Lord Murugan. Reach the foothills to begin the climb!',
      },
    ],
  },
  {
    id: 'ch4_murugan',
    num: 4,
    title: 'CLIMB TO MURUGAN',
    tamilTitle: 'மலைக் கோவில் ஏற்றம்',
    objective: 'Climb the hairpin malai bends to Murugan Temple Top',
    targetName: 'Murugan Temple Top',
    targetX: -1458,
    targetZ: -336,
    radius: 28,
    reward: 3500,
    shots: [
      {
        duration: 4.0,
        fromPos: [-1180, 28, -280],
        toPos: [-1340, 56, -300],
        fromLook: [-1390, 42, -380],
        toLook: [-1404, 52, -380],
        speaker: 'PUSHPA RAJ',
        tamil: 'ஒவ்வொரு வளைவிலும் கவனமா ஏறுங்க... புஷ்பா குறையவே மாட்டான்!',
        subtitle: 'Three hairpin bends up the granite cliff. Hold your line past the TNSTC hill buses!',
      },
      {
        duration: 3.6,
        fromPos: [-1488, 62, -320],
        toPos: [-1452, 54, -418],
        fromLook: [-1404, 56, -380],
        toLook: [-1404, 54, -380],
        speaker: 'NARRATOR',
        tamil: 'மருதமலை உச்சி கோபுரம் உங்களுக்காக காத்திருக்கிறது!',
        subtitle: 'Reach the hilltop temple parking deck to claim blessings — then descend the return road.',
      },
    ],
  },
  {
    id: 'ch5_valankulam',
    num: 5,
    title: 'VALANKULAM SHOWDOWN',
    tamilTitle: 'வாலாங்குளம் சந்திப்பு',
    objective: 'Descend the return road and reach Valankulam Lake',
    targetName: 'Valankulam Lake',
    targetX: -340,
    targetZ: 360,
    radius: 28,
    reward: 3000,
    shots: [
      {
        duration: 3.8,
        fromPos: [-1320, 46, -480],
        toPos: [-1160, 20, -430],
        fromLook: [-1250, 22, -430],
        toLook: [-1056, 4, -360],
        speaker: 'PUSHPA RAJ',
        tamil: 'திரும்புற வழியில் கீழே இறங்கி வாலாங்குளம் ஏரிக்கு பறங்க!',
        subtitle: 'Take the behind-temple return loop down the mountain and tear across to Valankulam Lake.',
      },
      {
        duration: 3.4,
        fromPos: [-320, 14, 385],
        toPos: [-270, 9, 435],
        fromLook: [-290, 3, 412],
        toLook: [-284, 3, 396],
        speaker: 'CONTACT · DIVYA',
        tamil: 'ஐ லவ் கோவை மண்டபத்தில் காத்திருக்கேன்... ஊட்டி ஆர்டர் தயார்!',
        subtitle: 'Meet me beside the I ♥ KOVAI umbrella canopies — the Nilgiris convoy is ready to roll!',
      },
    ],
  },
  {
    id: 'ch6_ooty',
    num: 6,
    title: 'THE NILGIRIS RUN',
    tamilTitle: 'ஊட்டி மலைப் பயணம்',
    objective: 'Climb all 7 hairpins to Ooty Hilltop Bus Stand',
    targetName: 'Ooty Hilltop Bus Stand',
    targetX: -678,
    targetZ: -1304,
    radius: 34,
    reward: 5000,
    shots: [
      {
        duration: 4.2,
        fromPos: [-800, 38, -890],
        toPos: [-560, 74, -1080],
        fromLook: [-650, 32, -1010],
        toLook: [-670, 62, -1210],
        speaker: 'PUSHPA RAJ',
        tamil: 'ஏழு கொண்டைஊசி வளைவுகள்... தேயிலை தோட்டம்... அருவி... ஊட்டி ஆட்டம்!',
        subtitle: 'Seven hairpins, terraced tea estates, waterfalls, and the steam train viaduct. Conquer Ooty!',
      },
      {
        duration: 3.6,
        fromPos: [-740, 96, -1240],
        toPos: [-600, 92, -1290],
        fromLook: [-678, 82, -1304],
        toLook: [-535, 78, -1372],
        speaker: 'PUSHPA RAJ',
        tamil: 'மேல பஸ் ஸ்டாண்டுக்கு போய் சேருங்க... அடுத்தது சென்னை எக்ஸ்பிரஸ்!',
        subtitle: 'Deliver the cargo to Ooty blue-roofed Bus Stand above the mist before heading East to Chennai.',
      },
    ],
  },
  {
    id: 'ch7_skyway',
    num: 7,
    title: 'ACROSS THE SKYWAY',
    tamilTitle: 'வானப் பாலம் வழி சென்னை',
    objective: 'Cross NH-48 Skyway Bridge to Chennai Central Station',
    targetName: 'Chennai Central',
    targetX: 980,
    targetZ: 0,
    radius: 36,
    reward: 6000,
    shots: [
      {
        duration: 4.0,
        fromPos: [-160, 36, 52],
        toPos: [140, 32, -48],
        fromLook: [10, 18, 0],
        toLook: [60, 18, 0],
        speaker: 'PUSHPA RAJ',
        tamil: 'கோவையிலிருந்து சென்னை வரைக்கும் ஒரே ஆட்சி... இது புஷ்பாவின் ஆட்சி!',
        subtitle: 'Descend Ooty and blast across the Grand Cable-Stayed Skyway Bridge into Chennai!',
      },
      {
        duration: 3.6,
        fromPos: [965, 22, 42],
        toPos: [992, 16, -24],
        fromLook: [1038, 28, -45],
        toLook: [1038, 24, -45],
        speaker: 'NARRATOR',
        tamil: 'சென்னை சென்ட்ரல் கோபுரங்கள் உங்களை அழைக்கின்றன!',
        subtitle: 'The red-brick spires of Chennai Central mark the doorstep to the final showdown.',
      },
    ],
  },
  {
    id: 'ch8_marina',
    num: 8,
    title: 'MARINA RULE — FINALE',
    tamilTitle: 'மெரினா வெற்றி முழக்கம்',
    objective: 'Reach Marina Beach Lighthouse to claim the Rule!',
    targetName: 'Marina Beach Lighthouse',
    targetX: 1180,
    targetZ: 200,
    radius: 34,
    reward: 10000,
    shots: [
      {
        duration: 4.0,
        fromPos: [1150, 26, 265],
        toPos: [1202, 18, 165],
        fromLook: [1222, 28, 215],
        toLook: [1222, 22, 215],
        speaker: 'PUSHPA RAJ',
        tamil: 'கடைசி ஓட்டம்! மெரினா கலங்கரை விளக்கத்தில் கொடி நாட்டுவோம்!',
        subtitle: 'One final sprint down the coast to Marina Beach Lighthouse. Finish the Rule!',
      },
    ],
  },
];

export const FINALE_CUTSCENE_SHOTS: ReadonlyArray<CutsceneShot> = [
  {
    duration: 4.8,
    fromPos: [1165, 34, 280],
    toPos: [1270, 24, 155],
    fromLook: [1222, 28, 215],
    toLook: [1222, 26, 215],
    speaker: 'PUSHPA RAJ',
    tamil: 'புஷ்பா தலையகுனிய மாட்டான்... வில் ஃபயர்!',
    subtitle: 'From Pushpa Villa to Murugan Temple, Ooty peaks, and Marina shores — THE RULE IS COMPLETE!',
  },
  {
    duration: 4.4,
    fromPos: [-706, 22, 148],
    toPos: [-644, 14, 72],
    fromLook: [-644, 6, 111],
    toLook: [-644, 4, 111],
    speaker: 'THE END · FREE ROAM',
    tamil: 'வெற்றி! +₹10,000 போனஸ்! இனி உங்கள் இஷ்டம் போல ஓட்டுங்க!',
    subtitle: 'Grand Finale Complete (+₹10,000 Bonus)! Keep free-roaming or replay the story anytime.',
  },
];
