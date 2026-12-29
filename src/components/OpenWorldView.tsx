import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  Flag,
  Footprints,
  HelpCircle,
  Megaphone,
  Music,
  Navigation,
  Settings,
  ShoppingBag,
  TrainFront,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { PushpaAutoModals, type AutoModalType, type EarningsSummaryData } from './PushpaAutoModals';
import {
  NOTEBOOK_CARDS,
  loadAutoSave,
  saveAutoSave,
  type PushpaAutoSave,
  type ShiftModeId,
  type SkyWeatherId,
  type SpawnLocationDef,
  type TimeOfDayId,
} from '../game/pushpaAutoSystems';
import { OpenWorldEngine, type OpenWorldSnapshot } from '../game/openWorldEngine';
import { OPEN_WORLD_SHOPS, RAILWAY_Z, ROAD_SEGMENTS, WORLD_BOUNDS } from '../game/openWorldData';
import { MARUDHAMALAI_GHAT, OOTY_ANCHORS, OOTY_GHAT, getGhatMinimapPoints } from '../game/openWorldTerrain';
import { PUSHPA_HOUSE_POS } from '../game/openWorldHouse';
import { formatVehicleCc, type BikeCC, type GameOptions, type InputKeys, type WeatherMode } from '../game/types';
import { GAME_LOGO_URL } from './LoadingScreen';
import { PushpaPhone } from './PushpaPhone';
import { CockpitGlassOverlay } from './CockpitGlassOverlay';

const OPEN_WORLD_TIPS: ReadonlyArray<string> = [
  'Start at Pushpa Raj Villa & Garage! Press [G] in the bay to switch vehicles!',
  'Press [F] at your villa door anytime to rest & restore 100% Energy + Mood!',
  'Press E to step out and walk or run (Shift) around Coimbatore & Chennai!',
  'Climb the Marudhamalai & Ooty hairpin malai bends & return downhill!',
  'Press T anytime to watch the 25-Coach Express pass right south of your villa!',
  'Open the iPhone (P) for unlimited long-distance & hill drop-off rides!',
];

const OW_TUTORIAL_KEY = 'pushpaOwTutorialDoneV2';

interface TutorialStepDef {
  id: string;
  title: string;
  body: string;
  keyHint: string;
  isDone: (s: OpenWorldSnapshot) => boolean;
}

const TUTORIAL_STEPS: ReadonlyArray<TutorialStepDef> = [
  {
    id: 'house_garage',
    title: 'Pushpa Raj Villa & Garage',
    body: 'You start at your Gandhipuram villa & open vehicle garage! Press G anytime in the glowing bay to switch between Bikes, Scooter, Auto & Pajero SUV.',
    keyHint: 'G · OPEN GARAGE',
    isDone: (s) => s.garageOpen || s.totalKm >= 0.012,
  },
  {
    id: 'look',
    title: '360° GTA Camera Look',
    body: 'Click the road and move your mouse to look around your villa in 360°. Press R anytime to recenter behind your ride.',
    keyHint: 'CLICK + MOUSE · R',
    isDone: (s) => s.mouseLookUsed,
  },
  {
    id: 'drive',
    title: 'Roll Out of the Driveway',
    body: 'Use W / ↑ to throttle and A / D to steer out onto Gandhipuram Road with real wheel spin, steering & suspension physics!',
    keyHint: 'W A S D / ARROWS',
    isDone: (s) => s.totalKm >= 0.02,
  },
  {
    id: 'accept',
    title: 'Accept a Ride on iPhone',
    body: 'Open Pushpa Raj App (P) and tap "Accept Ride" for trips to Marudhamalai Temple Top, Ooty Hilltop, Town Hall, Chennai Central & Marina Beach!',
    keyHint: 'P · ACCEPT RIDE',
    isDone: (s) => Boolean(s.activeJob) || s.ridesCompleted >= 1,
  },
  {
    id: 'hills',
    title: 'Follow GPS Up Malai Bends',
    body: 'Follow the green/gold GPS line up Marudhamalai or Ooty 7-hairpin ghat roads. Drop at the top & take the return downhill road back!',
    keyHint: 'GREEN / GOLD GPS',
    isDone: (s) => s.passengerOnboard || s.ridesCompleted >= 1,
  },
  {
    id: 'rest_shop',
    title: 'Rest at Home or Visit Shops',
    body: 'Press E to step out (Shift to run). Press F at your villa door to restore 100% Energy & Mood, or enter Kovai Filter Tea Shop & stalls!',
    keyHint: 'E EXIT · F HOME / SHOP',
    isDone: (s) => s.onFoot || s.shopOpened,
  },
  {
    id: 'train',
    title: '25-Coach Express LC Gate',
    body: 'Just south of your house is Gandhipuram Railway Gate! Press T to dispatch the twin-loco 25-coach train and watch real traffic stop cleanly.',
    keyHint: 'T · DISPATCH TRAIN',
    isDone: (s) => s.trainDispatched,
  },
];

export interface InitialShiftConfig {
  mode: ShiftModeId;
  spawn: SpawnLocationDef;
  tod?: TimeOfDayId;
  sky?: SkyWeatherId;
}

interface OpenWorldViewProps {
  opts: GameOptions;
  radioPlaying: boolean;
  isDesktopDevice?: boolean;
  initialHillMap?: 'marudhamalai' | 'ooty';
  initialShiftConfig?: InitialShiftConfig;
  onUpdateOpts: (patch: Partial<GameOptions>) => void;
  onToggleRadio: () => void;
  onExit: () => void;
}

const mapX = (wx: number) => ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 100;
const mapZ = (wz: number) => ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 100;
const MARUDHAMALAI_SVG = getGhatMinimapPoints(MARUDHAMALAI_GHAT, 6)
  .map((p) => `${mapX(p.x).toFixed(1)},${mapZ(p.z).toFixed(1)}`)
  .join(' ');
const OOTY_SVG = getGhatMinimapPoints(OOTY_GHAT, 10)
  .map((p) => `${mapX(p.x).toFixed(1)},${mapZ(p.z).toFixed(1)}`)
  .join(' ');

const INITIAL_SNAP: OpenWorldSnapshot = {
  speedKmh: 0,
  gear: 0,
  steerAngle: 0,
  x: PUSHPA_HOUSE_POS.spawnX,
  z: PUSHPA_HOUSE_POS.spawnZ,
  y: 0,
  heading: PUSHPA_HOUSE_POS.spawnHeading,
  district: 'PUSHPA HOUSE',
  districtTamil: 'புஷ்பா ராஜ் இல்லம்',
  zone: 'coimbatore',
  bike: 100,
  paint: 0,
  outfit: 'emerald',
  weather: 'golden',
  camMode: 'chase',
  headlights: true,
  appOnline: true,
  activeJob: null,
  offeredJob: null,
  jobDistMeters: 0,
  jobBearingRel: 0,
  waypoints: [],
  mouseLookUsed: false,
  trainDispatched: false,
  shopOpened: false,
  ridesCompleted: 0,
  sessionEarnings: 0,
  totalCash: 0,
  totalKm: 0,
  driverRating: 4.9,
  rideHistory: [],
  trainFrontX: -840,
  trainTailX: -1395,
  trainActive: true,
  nearestGateClosed: false,
  nearestGateDist: 100,
  nearestGateName: 'Gandhipuram LC Gate',
  gates: [],
  notice: '',
  passengerOnboard: false,
  blockedWarning: '',
  isOnFlyover: false,
  onFoot: false,
  isRunning: false,
  stamina: 100,
  mood: 85,
  canEnterVehicle: false,
  distToVehicle: 0,
  nearbyShop: null,
  activeShop: null,
  nearGarage: false,
  garageOpen: false,
  nearHomeDoor: false,
  storyActive: false,
  storyCompleted: false,
  storyChapterNum: 0,
  storyTotalChapters: 8,
  storyTitle: '',
  storyTamilTitle: '',
  storyObjective: '',
  storyReward: 0,
  storyDistMeters: 0,
  storyTargetX: 0,
  storyTargetZ: 0,
  cutsceneActive: false,
  cutsceneSpeaker: '',
  cutsceneTamil: '',
  cutsceneSubtitle: '',
  cutsceneProgress: 0,
  cutsceneIsFinale: false,
  shiftMode: 'free',
  inGameHour: 17,
  timeOfDay: 'golden',
  skyWeather: 'dry',
  shiftTimeLeftSec: 0,
  shiftDurationSec: 0,
  shiftGoalLabel: '',
  shiftGoalProgress: 0,
  shiftGoalTarget: 0,
  shiftGoalDone: false,
  shiftEnded: false,
  shiftRides: 0,
  shiftTips: 0,
  shiftRent: 0,
  shiftFuel: 0,
  shiftHornCount: 0,
  goodwill: 94,
  quietZoneName: '',
  policeWarning: '',
  policeFines: 0,
  nearKatta: false,
  shareRun: null,
  activeArgument: null,
  newlyUnlockedCard: '',
  visitedCell: '',
  hoodColorId: 'black',
  garlandId: 'marigold',
  mottoId: 'jhukega',
  calmCamera: false,
};

export const OpenWorldView: React.FC<OpenWorldViewProps> = ({
  opts,
  radioPlaying,
  isDesktopDevice = true,
  initialHillMap,
  initialShiftConfig,
  onUpdateOpts,
  onToggleRadio,
  onExit,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<OpenWorldEngine | null>(null);
  const [autoSave, setAutoSave] = useState<PushpaAutoSave>(() => loadAutoSave());
  const autoSaveRef = useRef(autoSave);
  autoSaveRef.current = autoSave;
  const [autoModal, setAutoModal] = useState<AutoModalType>(null);
  const [earningsData, setEarningsData] = useState<EarningsSummaryData | null>(null);
  const shiftEndedShownRef = useRef(false);

  const commitAutoSave = useCallback((patch: Partial<PushpaAutoSave>) => {
    setAutoSave((prev) => {
      const next = { ...prev, ...patch };
      saveAutoSave(next);
      autoSaveRef.current = next;
      engineRef.current?.applyAutoCosmetics(next.hoodColorId, next.garlandId, next.mottoId, next.ownedUpgrades);
      engineRef.current?.setCalmCamera(next.calmCamera);
      engineRef.current?.setSteeringFeel(next.steeringFeel);
      engineRef.current?.setAutoThrottle(next.autoThrottle);
      return next;
    });
  }, []);
  const keysRef = useRef<InputKeys>({
    Up: false,
    Down: false,
    Left: false,
    Right: false,
    rear: false,
    tilt: 0,
    wheel: 0,
    wheelie: false,
  });

  const [snap, setSnap] = useState<OpenWorldSnapshot>({
    ...INITIAL_SNAP,
    bike: opts.bike,
    paint: opts.paint,
    outfit: opts.outfit,
    weather: opts.weather,
    totalCash: opts.cash,
  });
  const [phoneOpen, setPhoneOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [runToggle, setRunToggle] = useState(false);
  const [loadPct, setLoadPct] = useState(4);
  const [loadLabel, setLoadLabel] = useState('Initializing Coimbatore–Chennai Open World…');
  const [loadDone, setLoadDone] = useState(false);
  const [loadFade, setLoadFade] = useState(false);
  const [tipIdx, setTipIdx] = useState(0);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(OW_TUTORIAL_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [tutorialStep, setTutorialStep] = useState(0);

  const finishTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem(OW_TUTORIAL_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-advance the step-by-step tutorial as the player completes real actions!
  useEffect(() => {
    if (!loadDone || !tutorialOpen) return;
    const cur = TUTORIAL_STEPS[tutorialStep];
    if (!cur || !cur.isDone(snap)) return;
    const t = window.setTimeout(() => {
      if (tutorialStep >= TUTORIAL_STEPS.length - 1) {
        finishTutorial();
      } else {
        setTutorialStep((s) => Math.min(TUTORIAL_STEPS.length - 1, s + 1));
      }
    }, 650);
    return () => window.clearTimeout(t);
  }, [loadDone, tutorialOpen, tutorialStep, snap, finishTutorial]);

  useEffect(() => {
    if (loadDone) return;
    const iv = window.setInterval(() => {
      setTipIdx((i) => (i + 1) % OPEN_WORLD_TIPS.length);
    }, 2600);
    return () => window.clearInterval(iv);
  }, [loadDone]);

  const optsRef = useRef(opts);
  optsRef.current = opts;
  const onUpdateOptsRef = useRef(onUpdateOpts);
  onUpdateOptsRef.current = onUpdateOpts;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let eng: OpenWorldEngine | null = null;
    try {
      eng = new OpenWorldEngine(
        el,
        optsRef.current,
        keysRef.current,
        {
          onSnapshot: (s) => setSnap(s),
          onCashDelta: (delta, _rides, distMeters) => {
            const nextCash = Math.max(0, optsRef.current.cash + delta);
            onUpdateOptsRef.current({
              cash: nextCash,
              totalMeters: (optsRef.current.totalMeters || 0) + (distMeters > 0 ? distMeters : 0),
              stats: {
                ...optsRef.current.stats,
                totalCashEarned: (optsRef.current.stats.totalCashEarned || 0) + (delta > 0 ? delta : 0),
              },
            });
          },
          onContextLost: (lost) => setContextLost(lost),
          onLoadProgress: (pct, label) => {
            setLoadPct(pct);
            setLoadLabel(label);
            if (pct >= 100) {
              setLoadFade(true);
              window.setTimeout(() => setLoadDone(true), 420);
            }
          },
        },
        initialHillMap,
      );
      engineRef.current = eng;
      const saved = autoSaveRef.current;
      eng.applyAutoCosmetics(saved.hoodColorId, saved.garlandId, saved.mottoId, saved.ownedUpgrades);
      eng.setCalmCamera(saved.calmCamera);
      eng.setSteeringFeel(saved.steeringFeel);
      eng.setAutoThrottle(saved.autoThrottle);
      if (initialShiftConfig) {
        eng.configureShift(
          initialShiftConfig.mode,
          initialShiftConfig.spawn.x,
          initialShiftConfig.spawn.z,
          initialShiftConfig.spawn.heading,
          saved.ownedUpgrades,
          saved.shiftsCompleted,
          initialShiftConfig.tod,
          initialShiftConfig.sky,
        );
      }
      setInitError(null);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : String(err));
      return;
    }

    const onResize = () => eng?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      eng?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync visited street cells & auto-unlocked Notebook cards into persistent save!
  useEffect(() => {
    if (!snap.visitedCell) return;
    const prev = autoSaveRef.current;
    if (!prev.visitedCells.includes(snap.visitedCell)) {
      const next = { ...prev, visitedCells: [...prev.visitedCells, snap.visitedCell] };
      saveAutoSave(next);
      autoSaveRef.current = next;
      setAutoSave(next);
    }
  }, [snap.visitedCell]);

  useEffect(() => {
    if (!snap.newlyUnlockedCard) return;
    const prev = autoSaveRef.current;
    if (!prev.unlockedCards.includes(snap.newlyUnlockedCard)) {
      const next = { ...prev, unlockedCards: [...prev.unlockedCards, snap.newlyUnlockedCard] };
      saveAutoSave(next);
      autoSaveRef.current = next;
      setAutoSave(next);
    }
  }, [snap.newlyUnlockedCard]);

  // Open End-of-Shift Earnings Card when timed shift finishes
  useEffect(() => {
    if (snap.shiftEnded && !shiftEndedShownRef.current) {
      shiftEndedShownRef.current = true;
      const shot = engineRef.current?.captureBeautyShot() ?? null;
      const net = Math.max(0, snap.sessionEarnings - snap.shiftRent - snap.shiftFuel - snap.policeFines);
      const stars = Number(Math.max(3.5, Math.min(5.0, 3.6 + (snap.goodwill / 100) * 1.4)).toFixed(1));
      const h = Math.floor(snap.inGameHour);
      const m = Math.floor((snap.inGameHour - h) * 60);
      const timeLabel = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${snap.shiftMode.toUpperCase()} SHIFT`;
      const prev = autoSaveRef.current;
      const nextSave: PushpaAutoSave = {
        ...prev,
        shiftsCompleted: prev.shiftsCompleted + 1,
        bestEarnings: Math.max(prev.bestEarnings, net),
        bestRides: Math.max(prev.bestRides, snap.shiftRides),
        bestKm: Math.max(prev.bestKm, snap.totalKm),
        dailyBestEarnings: snap.shiftMode === 'daily' ? Math.max(prev.dailyBestEarnings, net) : prev.dailyBestEarnings,
        dailyDrivesLeft: snap.shiftMode === 'daily' ? Math.max(0, prev.dailyDrivesLeft - 1) : prev.dailyDrivesLeft,
        interruptedShift: null,
      };
      saveAutoSave(nextSave);
      setAutoSave(nextSave);
      setEarningsData({
        mode: snap.shiftMode,
        rides: snap.shiftRides,
        tips: snap.shiftTips,
        grossEarnings: Math.max(0, snap.sessionEarnings - snap.shiftTips),
        rent: snap.shiftRent,
        fuel: snap.shiftFuel,
        fines: snap.policeFines,
        net,
        savedTotal: optsRef.current.cash,
        km: snap.totalKm,
        stars,
        snapshotDataUrl: shot,
        timeLabel,
      });
      setAutoModal('earnings');
    } else if (!snap.shiftEnded) {
      shiftEndedShownRef.current = false;
    }
  }, [snap.shiftEnded]);

  // Keyboard controls for true 360° Open World driving + iPhone toggle
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        keysRef.current.Up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        keysRef.current.Down = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (snap.cutsceneActive) {
          engineRef.current?.skipCutscene();
        } else if (snap.onFoot) {
          engineRef.current?.jump();
        } else {
          keysRef.current.Down = true;
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keysRef.current.Left = true;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        keysRef.current.Right = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.setRunning(true);
      } else if (!e.repeat) {
        if (e.code === 'KeyP') {
          setPhoneOpen((v) => {
            const next = !v;
            if (next && document.pointerLockElement) document.exitPointerLock?.();
            return next;
          });
        }
        else if (e.code === 'KeyE') engineRef.current?.toggleOnFoot();
        else if (e.code === 'KeyF') engineRef.current?.interactShop();
        else if (e.code === 'KeyG') engineRef.current?.toggleGarage();
        else if (e.code === 'KeyH') engineRef.current?.honk();
        else if (e.code === 'KeyC') engineRef.current?.cycleCamera();
        else if (e.code === 'KeyR') engineRef.current?.resetCameraLook();
        else if (e.code === 'KeyM') onToggleRadio();
        else if (e.code === 'KeyT') engineRef.current?.dispatchTrainNearPlayer();
        else if (e.code === 'KeyK' && snap.nearKatta) engineRef.current?.visitKatta();
        else if (e.code === 'Digit1') {
          if (snap.activeArgument) engineRef.current?.answerArgument(1);
          else if (snap.shareRun) engineRef.current?.chooseShareStop(0);
        } else if (e.code === 'Digit2') {
          if (snap.activeArgument) engineRef.current?.answerArgument(2);
          else if (snap.shareRun) engineRef.current?.chooseShareStop(1);
        } else if (e.code === 'Digit3' && snap.shareRun) {
          engineRef.current?.chooseShareStop(2);
        }
        else if (e.code === 'Escape') {
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          } else if (engineRef.current && snap.garageOpen) {
            engineRef.current.closeGarage();
          } else if (engineRef.current && snap.activeShop) {
            engineRef.current.closeShop();
          } else {
            onExit();
          }
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keysRef.current.Up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.Down = false;
      else if (e.code === 'Space') keysRef.current.Down = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.Left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.Right = false;
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') engineRef.current?.setRunning(false);
    };
    const clear = () => {
      keysRef.current.Up = false;
      keysRef.current.Down = false;
      keysRef.current.Left = false;
      keysRef.current.Right = false;
      engineRef.current?.setRunning(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [onExit, onToggleRadio, snap.activeShop, snap.garageOpen, snap.onFoot, snap.cutsceneActive]);

  const holdKey = useCallback((k: 'Up' | 'Down' | 'Left' | 'Right', val: boolean) => {
    keysRef.current[k] = val;
  }, []);

  const handleSwitchVehicle = useCallback(
    (cc: BikeCC) => {
      onUpdateOpts({ bike: cc });
      engineRef.current?.switchVehicle(cc, optsRef.current.paint, optsRef.current.outfit);
    },
    [onUpdateOpts],
  );

  const handleSetWeather = useCallback(
    (w: WeatherMode) => {
      onUpdateOpts({ weather: w });
      engineRef.current?.setWeather(w);
    },
    [onUpdateOpts],
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0f0d] text-[#f5f1e6] select-none">
      {/* 3D Open World Canvas */}
      <div ref={hostRef} className="w-full h-full" />

      {/* Real First-Person Glass & Cockpit Overlay (Pajero, Auto, Bikes & Scooters) */}
      <CockpitGlassOverlay
        visible={snap.camMode === 'helmet' && !snap.onFoot && !snap.cutsceneActive}
        bike={snap.bike}
        weather={snap.weather}
        timeOfDay={snap.timeOfDay}
        inGameHour={snap.inGameHour}
        speedKmh={snap.speedKmh}
        gear={snap.gear}
        steerAngle={snap.steerAngle}
        fareInr={snap.activeJob?.baseFare ?? 27}
      />

      {/* Cinematic Open World Loading Menu (loads ALL assets & pre-warms shaders before reveal!) */}
      {!loadDone && !initError && (
        <div
          className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0f0d] transition-opacity duration-400 ${
            loadFade ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <img
            src="/assets/aistudio/Coimbatore_Streets__Ride_of_the_RX100_8c159405.png"
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(15,44,34,0.68) 0%, rgba(7,11,9,0.96) 78%)',
            }}
          />
          <div className="relative z-10 w-full max-w-md px-6 flex flex-col items-center text-center">
            <img
              src={GAME_LOGO_URL}
              alt="Pushpa Raj Ride"
              className="h-28 sm:h-36 w-auto object-contain drop-shadow-[0_12px_30px_rgba(0,0,0,0.8)] mb-3"
            />
            <div className="font-cond text-xs sm:text-sm font-bold tracking-[0.22em] text-[#f6c927] uppercase mb-1">
              OPEN WORLD · COIMBATORE ↔ CHENNAI
            </div>
            <div className="text-xs text-white/70 mb-5">
              300 Pedestrians · 110+ Smart Vehicles · 25-Coach Train · Interactive Shops
            </div>

            <div className="w-full h-3 rounded-full bg-white/12 border border-white/15 overflow-hidden shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16965e] via-[#f6c927] to-[#ffd84d] transition-all duration-300"
                style={{ width: `${Math.max(4, Math.min(100, loadPct))}%` }}
              />
            </div>

            <div className="mt-2.5 w-full flex items-center justify-between font-cond text-xs sm:text-sm">
              <span className="text-[#e8e3d6] truncate pr-3">{loadLabel}</span>
              <span className="font-bold text-[#f6c927] tabular-nums shrink-0">{loadPct}%</span>
            </div>

            <div className="mt-6 px-4 py-2.5 rounded-xl bg-black/45 border border-white/12 text-xs text-[#c8d4ce] font-cond tracking-wide">
              <span className="text-[#5ce8a2] font-bold uppercase mr-1.5">TIP:</span>
              {OPEN_WORLD_TIPS[tipIdx]}
            </div>
          </div>
        </div>
      )}

      {(contextLost || initError) && (
        <div className="absolute inset-0 z-50 bg-black/90 flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl bg-[#111815] border border-white/15 p-5 space-y-3">
            <div className="font-cond text-xl font-bold text-[#f6c927]">
              {initError ? 'Open World Failed to Load' : 'WebGL Context Lost'}
            </div>
            <p className="text-sm text-white/75">
              {initError || 'Graphics driver reset. Return to menu and reopen Open World.'}
            </p>
            <button onClick={onExit} className="px-4 py-2 rounded-lg bg-[#be242c] font-cond font-bold">
              BACK TO MENU
            </button>
          </div>
        </div>
      )}

      {/* Top-left District + Active Ride Pill + Back Button */}
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0e1512]/90 border border-white/15 hover:border-[#f6c927]/60 font-cond text-xs font-bold tracking-wider uppercase shadow-lg"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#f6c927]" /> Menu
          </button>
          <div className="px-3.5 py-1.5 rounded-xl bg-[#0e1512]/90 border border-white/15 shadow-lg">
            <div className="flex items-center gap-2">
              <span className="font-cond text-[10px] font-bold tracking-[0.14em] text-[#f6c927] uppercase">
                {snap.zone === 'bridge' ? 'SKYWAY BRIDGE' : snap.zone.toUpperCase()}
                {snap.isOnFlyover ? ' · FLYOVER' : ''}
              </span>
              {snap.districtTamil && (
                <span className="font-tamil text-[11px] text-[#5ce8a2]">{snap.districtTamil}</span>
              )}
            </div>
            <div className="font-cond text-base font-bold leading-tight">{snap.district}</div>
          </div>
          {/* Live 24h In-Game Clock, Shift Countdown & Goodwill Gauge */}
          <div className="px-3 py-1.5 rounded-xl bg-[#14161a]/92 border border-[#f6c927]/45 shadow-lg flex items-center gap-2.5 text-xs font-cond tabular-nums">
            <span className="flex items-center gap-1 text-[#f6c927] font-bold">
              <Clock className="w-3.5 h-3.5" />
              {String(Math.floor(snap.inGameHour)).padStart(2, '0')}:
              {String(Math.floor((snap.inGameHour % 1) * 60)).padStart(2, '0')}
            </span>
            {snap.shiftDurationSec > 0 && (
              <span className="text-[#ffe89c] font-bold">
                {Math.floor(snap.shiftTimeLeftSec / 60)}:
                {String(snap.shiftTimeLeftSec % 60).padStart(2, '0')} left
              </span>
            )}
            <span className={`font-bold ${snap.goodwill >= 70 ? 'text-[#5ce8a2]' : 'text-[#f07177]'}`}>
              😊 {snap.goodwill}%
            </span>
          </div>
        </div>

        {/* Active Shift Goal Pill */}
        {snap.shiftGoalLabel && (
          <div className="px-3 py-1 rounded-lg bg-[#1c2420]/90 border border-[#f6c927]/40 text-[11px] font-cond text-[#ffe89c] shadow max-w-xs">
            {snap.shiftGoalDone ? '✓ GOAL DONE · ' : `${snap.shiftGoalProgress}/${snap.shiftGoalTarget} · `}
            {snap.shiftGoalLabel}
          </div>
        )}

        {/* Active Rapido Navigation Pill */}
        {snap.activeJob && (
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0f241b]/92 border border-[#1ee07c]/55 shadow-lg max-w-xs">
            <Navigation
              className="w-5 h-5 text-[#1ee07c] shrink-0"
              style={{ transform: `rotate(${(-snap.jobBearingRel * 180) / Math.PI}deg)` }}
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-wider text-[#5ce8a2] uppercase">
                {snap.activeJob.phase === 'toPickup' ? 'GO TO PICKUP' : 'DROP OFF PASSENGER'}
              </div>
              <div className="font-cond text-sm font-bold truncate">
                {snap.activeJob.phase === 'toPickup'
                  ? snap.activeJob.pickup.name
                  : snap.activeJob.dropoff.name}
              </div>
            </div>
            <div className="ml-auto text-right shrink-0">
              <div className="font-display italic text-lg leading-none text-[#f6c927] tabular-nums">
                {snap.jobDistMeters >= 1000
                  ? `${(snap.jobDistMeters / 1000).toFixed(1)} km`
                  : `${snap.jobDistMeters} m`}
              </div>
              <div className="text-[9px] text-[#5ce8a2] font-bold">₹{snap.activeJob.baseFare}</div>
            </div>
          </div>
        )}

        {/* Medium-Size GPS Minimap (larger & super clear in Open World & Story Mode!) */}
        <div
          className={`rounded-2xl overflow-hidden bg-[#0e1a15]/92 border shadow-2xl relative transition-all ${
            snap.storyActive
              ? 'w-[228px] h-[142px] sm:w-[264px] sm:h-[164px] border-[#f6c927]/70'
              : 'w-[196px] h-[122px] sm:w-[232px] sm:h-[144px] border-white/20'
          }`}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="94" y="0" width="6" height="100" fill="#126896" />
            <rect x="48" y="0" width="5" height="100" fill="#1d5f82" opacity="0.6" />
            {/* Ooty Lake & lush Nilgiri / Marudhamalai mountain footprints */}
            <ellipse cx={mapX(-660)} cy={mapZ(-1125)} rx="10" ry="12" fill="#2c5e28" opacity="0.65" />
            <ellipse cx={mapX(OOTY_ANCHORS.lakeCenter.x)} cy={mapZ(OOTY_ANCHORS.lakeCenter.z)} rx="3.4" ry="2.2" fill="#1d85b0" opacity="0.9" />
            <ellipse cx={mapX(-1340)} cy={mapZ(-378)} rx="7.5" ry="4.5" fill="#6b523e" opacity="0.65" />
            <polyline points={MARUDHAMALAI_SVG} fill="none" stroke="#ff9d42" strokeWidth="1.25" strokeLinejoin="round" />
            <polyline points={OOTY_SVG} fill="none" stroke="#6ee7b7" strokeWidth="1.2" strokeLinejoin="round" />
            {ROAD_SEGMENTS.map((seg) =>
              seg.axis === 'x' ? (
                <line
                  key={seg.id}
                  x1={mapX(seg.from)}
                  y1={mapZ(seg.coord)}
                  x2={mapX(seg.to)}
                  y2={mapZ(seg.coord)}
                  stroke={seg.elevation ? '#f5c428' : '#b8c4be'}
                  strokeWidth={seg.kind === 'highway' ? 2 : 0.9}
                />
              ) : (
                <line
                  key={seg.id}
                  x1={mapX(seg.coord)}
                  y1={mapZ(seg.from)}
                  x2={mapX(seg.coord)}
                  y2={mapZ(seg.to)}
                  stroke="#b8c4be"
                  strokeWidth={seg.kind === 'highway' ? 1.8 : 0.9}
                />
              ),
            )}
            <line x1="0" y1={mapZ(RAILWAY_Z)} x2="100" y2={mapZ(RAILWAY_Z)} stroke="#f2ca2a" strokeDasharray="1.8 1.2" strokeWidth="1.2" />
            {snap.trainActive && (
              <line
                x1={Math.max(0, Math.min(100, mapX(snap.trainTailX)))}
                y1={mapZ(RAILWAY_Z)}
                x2={Math.max(0, Math.min(100, mapX(snap.trainFrontX)))}
                y2={mapZ(RAILWAY_Z)}
                stroke="#ff3d30"
                strokeWidth="3"
              />
            )}
            {/* Gold Home Marker for Pushpa Raj Villa & Garage */}
            <rect
              x={mapX(PUSHPA_HOUSE_POS.cx) - 1.8}
              y={mapZ(PUSHPA_HOUSE_POS.cz) - 1.8}
              width="3.6"
              height="3.6"
              rx="0.6"
              fill="#f6c927"
              stroke="#7a1914"
              strokeWidth="0.6"
            />
            {/* Shop dots on minimap */}
            {OPEN_WORLD_SHOPS.map((sh) => (
              <rect
                key={sh.id}
                x={mapX(sh.x) - 0.9}
                y={mapZ(sh.z) - 0.9}
                width="1.8"
                height="1.8"
                fill="#1ee07c"
              />
            ))}
            {/* Active road-following GPS route polyline */}
            {snap.activeJob && snap.waypoints.length >= 2 && (
              <polyline
                points={snap.waypoints.map((p) => `${mapX(p.x)},${mapZ(p.z)}`).join(' ')}
                fill="none"
                stroke={snap.activeJob.phase === 'toPickup' ? '#1ee07c' : '#f6c927'}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {snap.activeJob && (
              <circle
                cx={mapX(snap.activeJob.phase === 'toPickup' ? snap.activeJob.pickup.x : snap.activeJob.dropoff.x)}
                cy={mapZ(snap.activeJob.phase === 'toPickup' ? snap.activeJob.pickup.z : snap.activeJob.dropoff.z)}
                r="3.2"
                fill={snap.activeJob.phase === 'toPickup' ? '#1ee07c' : '#f6c927'}
              />
            )}
            {snap.storyActive && !snap.storyCompleted && (
              <circle
                cx={mapX(snap.storyTargetX)}
                cy={mapZ(snap.storyTargetZ)}
                r="3.8"
                fill="#e02828"
                stroke="#f6c927"
                strokeWidth="1.0"
              />
            )}
            <circle cx={mapX(snap.x)} cy={mapZ(snap.z)} r="2.8" fill="#ffffff" stroke="#c8242c" strokeWidth="1.2" />
          </svg>
          <div className="absolute bottom-1.5 left-2 text-[9px] sm:text-[10px] font-cond font-bold tracking-wider text-white/85">
            OOTY · MARUDHAMALAI · CBE · CHN
          </div>
        </div>
      </div>

      {/* Center-top Train Crossing / Notice Banner */}
      <div className="absolute top-[74px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none max-w-[70vw]">
        {(snap.blockedWarning || (snap.nearestGateClosed && snap.nearestGateDist < 120)) && (
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#7a161b]/95 border border-[#f6c927] shadow-xl animate-pulse">
            <TrainFront className="w-4 h-4 text-[#f6c927]" />
            <span className="font-cond text-xs sm:text-sm font-bold tracking-wider uppercase whitespace-nowrap">
              {snap.blockedWarning || `${snap.nearestGateName} CLOSED · 25-Coach Express!`}
            </span>
          </div>
        )}
        {snap.notice && (
          <div className="px-4 py-1.5 rounded-xl bg-[#0d1412]/90 border border-[#f6c927]/45 font-cond text-xs sm:text-sm text-[#f5f1e6] shadow-lg text-center">
            {snap.notice}
          </div>
        )}
      </div>

      {/* Top-right Quick Toolbar */}
      <div className="absolute top-3 right-3 z-20 flex flex-wrap justify-end items-center gap-1.5 max-w-[65vw]">
        <button
          onClick={() => engineRef.current?.triggerShareRun()}
          title="Start 3-Passenger Share Auto / Car Run"
          className="flex items-center gap-1 px-2.5 py-2 rounded-full bg-[#1c8a55]/95 border border-[#5ce8a2]/60 hover:brightness-110 font-cond text-[11px] font-bold tracking-wider text-white shadow-lg"
        >
          <Users className="w-3.5 h-3.5" />
          <span className="hidden md:inline">SHARE RUN</span>
        </button>
        <button
          onClick={() => setAutoModal('shifts')}
          title="Shifts & Weather"
          className="flex items-center gap-1 px-2.5 py-2 rounded-full bg-[#14161a]/92 border border-[#f6c927]/55 hover:bg-[#22262e] font-cond text-[11px] font-bold tracking-wider text-[#f6c927] shadow-lg"
        >
          <Clock className="w-3.5 h-3.5" />
          <span className="hidden md:inline">SHIFTS</span>
        </button>
        <button
          onClick={() => setAutoModal('notebook')}
          title="Notebook (Streets & 48 Cards)"
          className="w-9 h-9 rounded-full bg-[#14161a]/92 border border-white/15 hover:border-[#f6c927] flex items-center justify-center shadow text-[#f6c927]"
        >
          <BookOpen className="w-4 h-4" />
        </button>
        <button
          onClick={() => setAutoModal('autoGarage')}
          title="Auto Garage (Look & Works)"
          className="w-9 h-9 rounded-full bg-[#14161a]/92 border border-white/15 hover:border-[#f6c927] flex items-center justify-center shadow text-[#f6c927]"
        >
          <Wrench className="w-4 h-4" />
        </button>
        <button
          onClick={() => setAutoModal('scoreboard')}
          title="Daily Scoreboard"
          className="w-9 h-9 rounded-full bg-[#14161a]/92 border border-white/15 hover:border-[#f6c927] flex items-center justify-center shadow text-[#f6c927]"
        >
          <Trophy className="w-4 h-4" />
        </button>
        <button
          onClick={() => setAutoModal('autoSettings')}
          title="Settings & Save"
          className="w-9 h-9 rounded-full bg-[#14161a]/92 border border-white/15 hover:border-[#f6c927] flex items-center justify-center shadow text-white"
        >
          <Settings className="w-4 h-4" />
        </button>
        {snap.shiftMode !== 'free' && (
          <button
            onClick={() => engineRef.current?.endShiftNow()}
            title="End shift & view Earnings Card"
            className="px-2.5 py-2 rounded-full bg-[#d8361f]/95 border border-[#f6c927]/70 font-cond text-[11px] font-bold tracking-wider text-white shadow-lg"
          >
            END SHIFT
          </button>
        )}
        <button
          onClick={() => {
            setTutorialOpen(false);
            if (snap.storyActive && !snap.storyCompleted) engineRef.current?.exitStoryMode();
            else engineRef.current?.startStoryMode(0);
          }}
          title="Play Pushpa 2 Story Mode (8 Chapters + Cutscenes)"
          className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-gradient-to-r from-[#7a1419] to-[#c4242c] border border-[#f6c927] hover:brightness-110 font-cond text-[11px] font-bold tracking-wider text-[#ffe88a] shadow-lg"
        >
          <Flag className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {snap.storyActive && !snap.storyCompleted ? 'EXIT STORY' : 'PUSHPA 2 STORY'}
          </span>
        </button>
        <button
          onClick={() => {
            setTutorialStep(0);
            setTutorialOpen(true);
          }}
          title="Open World Tutorial"
          aria-label="Open World Tutorial"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-[#f6c927]/50 hover:bg-[#1a2520] flex items-center justify-center shadow text-[#f6c927]"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <button
          onClick={() => engineRef.current?.dispatchTrainNearPlayer()}
          title="Dispatch 25-Coach Train (T)"
          className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#1b6d3c]/95 border border-[#f2ca2a]/60 hover:bg-[#23854a] font-cond text-[11px] font-bold tracking-wider text-[#f2ca2a] shadow-lg"
        >
          <TrainFront className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">25-COACH TRAIN</span>
        </button>
        <button
          onClick={() => engineRef.current?.cycleCamera()}
          title="Camera (C)"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          <Camera className="w-4 h-4" />
        </button>
        <button
          onClick={onToggleRadio}
          title="Radio (M)"
          className={`w-9 h-9 rounded-full border flex items-center justify-center shadow ${
            radioPlaying ? 'bg-[#be242c] border-white/25' : 'bg-[#0e1512]/90 border-white/15 hover:bg-[#1a2520]'
          }`}
        >
          <Music className="w-4 h-4" />
        </button>
        <button
          onClick={() => onUpdateOpts({ muted: !opts.muted })}
          aria-label="Toggle mute"
          className="w-9 h-9 rounded-full bg-[#0e1512]/90 border border-white/15 hover:bg-[#1a2520] flex items-center justify-center shadow"
        >
          {opts.muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Right Docked iPhone — Pushpa Raj Ride App */}
      <div className="absolute right-3 bottom-3 sm:top-16 sm:bottom-auto z-30 flex flex-col items-end">
        <PushpaPhone
          open={phoneOpen}
          onToggleOpen={() => setPhoneOpen((v) => !v)}
          snap={snap}
          muted={opts.muted}
          radioPlaying={radioPlaying}
          onAcceptJob={() => engineRef.current?.acceptJob()}
          onSkipJob={() => engineRef.current?.skipJob()}
          onCancelJob={() => engineRef.current?.cancelJob()}
          onToggleOnline={() => engineRef.current?.toggleAppOnline()}
          onSwitchVehicle={handleSwitchVehicle}
          onFastTravel={(lm) => engineRef.current?.fastTravelTo(lm)}
          onFastTravelShop={(sh) => engineRef.current?.fastTravelToShop(sh)}
          onDispatchTrain={() => engineRef.current?.dispatchTrainNearPlayer()}
          onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onHonk={() => engineRef.current?.honk()}
          onSetWeather={handleSetWeather}
          onToggleRadio={onToggleRadio}
          onToggleMute={() => onUpdateOpts({ muted: !opts.muted })}
        />
      </div>

      {/* Active Share Auto / Share Car Multi-Stop Card */}
      {snap.shareRun && snap.shareRun.active && !snap.cutsceneActive && (
        <div className="absolute bottom-32 left-3 z-20 max-w-xs rounded-2xl bg-[#101814]/94 border border-[#5ce8a2]/65 p-3 shadow-2xl">
          <div className="font-cond text-[10px] font-bold tracking-[0.16em] text-[#5ce8a2] uppercase">
            {snap.bike === 'pajero' ? 'ஷேர் கார் · SHARE CAR' : 'ஷேர் ஆட்டோ · SHARE AUTO'}
          </div>
          <div className="text-[11px] italic text-white/75 mb-2">“{snap.shareRun.banter}”</div>
          <div className="space-y-1">
            {snap.shareRun.stops.map((st, idx) => (
              <button
                key={st.id}
                disabled={st.dropped}
                onClick={() => engineRef.current?.chooseShareStop(idx)}
                className={`w-full text-left px-2.5 py-1 rounded-lg text-xs font-cond flex items-center justify-between ${
                  st.dropped ? 'bg-white/5 text-white/35 line-through' : 'bg-[#1a2b23] hover:bg-[#234033] text-white'
                }`}
              >
                <span>[{idx + 1}] {st.passenger} → {st.destName}</span>
                <span className="text-[#f6c927] font-bold">₹{st.fare}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mid-Ride Passenger Argument / Dialogue Choices (1 / 2) */}
      {snap.activeArgument && !snap.cutsceneActive && (
        <div className="absolute bottom-36 left-1/2 -translate-x-1/2 z-30 w-[330px] max-w-[92vw] rounded-2xl bg-[#14161a]/95 border-2 border-[#f6c927] p-3.5 shadow-2xl">
          <div className="font-cond text-[10px] font-bold tracking-[0.16em] text-[#f6c927] uppercase">
            {snap.activeArgument.speaker} · {snap.activeArgument.tamil}
          </div>
          <div className="text-sm font-semibold text-white my-1">“{snap.activeArgument.line}”</div>
          <div className="flex flex-col gap-1.5 mt-2">
            <button
              onClick={() => engineRef.current?.answerArgument(1)}
              className="text-left px-3 py-1.5 rounded-lg bg-[#1c8a55] hover:bg-[#23a466] text-xs font-cond font-bold text-white"
            >
              [1] {snap.activeArgument.opt1.label}
            </button>
            <button
              onClick={() => engineRef.current?.answerArgument(2)}
              className="text-left px-3 py-1.5 rounded-lg bg-[#7a161b] hover:bg-[#9c2228] text-xs font-cond font-bold text-white"
            >
              [2] {snap.activeArgument.opt2.label}
            </button>
          </div>
        </div>
      )}

      {/* Valankulam Lake Katta Hangout Prompt */}
      {snap.nearKatta && !snap.activeShop && !snap.garageOpen && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-30 flex gap-2">
          <button
            onClick={() => engineRef.current?.visitKatta()}
            className="px-4 py-2 rounded-full bg-[#1c8a55] border-2 border-[#f6c927] font-cond text-xs sm:text-sm font-bold text-white shadow-xl"
          >
            [K] Sit at Valankulam Katta
          </button>
          <button
            onClick={() => engineRef.current?.payKattaRound()}
            className="px-4 py-2 rounded-full bg-[#f6c927] text-black font-cond text-xs sm:text-sm font-black shadow-xl"
          >
            Buy kaapi for all (₹30)
          </button>
        </div>
      )}

      {/* Newly Unlocked Notebook Card Toast */}
      {snap.newlyUnlockedCard && (
        <div className="absolute top-24 right-3 z-30 px-3.5 py-2 rounded-xl bg-[#1c352b]/95 border border-[#f6c927] shadow-2xl pointer-events-none">
          <div className="text-[9px] font-cond font-bold tracking-widest text-[#f6c927] uppercase">Notebook Card Unlocked!</div>
          <div className="font-cond text-sm font-bold text-white">
            {NOTEBOOK_CARDS.find((c) => c.id === snap.newlyUnlockedCard)?.title ?? snap.newlyUnlockedCard}
          </div>
        </div>
      )}

      {/* Quiet Zone & Police Fine Banner */}
      {(snap.quietZoneName || snap.policeWarning) && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-[#1d2d44]/92 border border-[#f6c927]/60 text-[11px] font-cond font-bold text-[#ffe89c] pointer-events-none">
          {snap.policeWarning ? `👮 ${snap.policeWarning}` : `🔕 ${snap.quietZoneName}`}
        </div>
      )}

      {/* Pushpa Auto Modals (Shifts, Where to Start, Notebook, Garage, Scoreboard, Settings, Earnings Card) */}
      <PushpaAutoModals
        active={autoModal}
        save={autoSave}
        cash={snap.totalCash}
        bike={snap.bike}
        volume={opts.vol}
        earnings={earningsData}
        onClose={() => setAutoModal(null)}
        onUpdateSave={commitAutoSave}
        onSpendCash={(amount) => {
          if (optsRef.current.cash < amount) return false;
          onUpdateOpts({ cash: optsRef.current.cash - amount });
          return true;
        }}
        onSwitchBike={handleSwitchVehicle}
        onSetVolume={(v) => onUpdateOpts({ vol: v })}
        onSelectShift={(mode, tod, sky) => {
          setAutoModal(null);
          engineRef.current?.setPaused(false);
          const spawn = { id: 'cur', hotkey: '1', name: 'Current', tamil: '', desc: '', zone: 'coimbatore' as const, x: snap.x, z: snap.z, heading: snap.heading };
          engineRef.current?.configureShift(mode, spawn.x, spawn.z, spawn.heading, autoSaveRef.current.ownedUpgrades, autoSaveRef.current.shiftsCompleted, tod, sky);
        }}
        onStartAtLocation={(loc) => {
          setAutoModal(null);
          engineRef.current?.teleportToCoords(loc.x, loc.z, loc.heading);
        }}
        onOpenModal={(m) => setAutoModal(m)}
      />

      {/* Active Pushpa 2 Story Chapter HUD Pill */}
      {snap.storyActive && !snap.cutsceneActive && !snap.storyCompleted && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[90vw]">
          <div className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#3a0d10]/95 to-[#1b1212]/95 border border-[#f6c927]/75 shadow-2xl flex items-center gap-4">
            <div>
              <div className="font-cond text-[10px] font-bold tracking-[0.16em] text-[#f6c927] uppercase">
                CHAPTER {snap.storyChapterNum}/{snap.storyTotalChapters} · {snap.storyTamilTitle}
              </div>
              <div className="font-cond text-xs sm:text-sm font-bold text-white leading-tight">
                {snap.storyTitle}: <span className="text-[#ffe4a0] font-normal">{snap.storyObjective}</span>
              </div>
            </div>
            <div className="text-right tabular-nums shrink-0">
              <div className="font-cond text-sm font-black text-[#f6c927]">{snap.storyDistMeters} m</div>
              <div className="text-[10px] font-cond font-bold text-[#5ce8a2]">+₹{snap.storyReward}</div>
            </div>
          </div>
        </div>
      )}

      {/* MASSIVE CINEMATIC LETTERBOX CUTSCENE OVERLAY */}
      {snap.cutsceneActive && (
        <div className="absolute inset-0 z-50 flex flex-col justify-between pointer-events-auto">
          {/* Top Cinema Bar + Chapter Title Card */}
          <div className="w-full bg-black/95 px-6 py-4 sm:py-5 border-b border-[#f6c927]/35 flex items-center justify-between gap-4">
            <div>
              <div className="font-cond text-[10px] sm:text-xs font-bold tracking-[0.26em] text-[#e83636] uppercase">
                {snap.cutsceneIsFinale
                  ? 'GRAND FINALE · PUSHPA 2: THE RULE'
                  : `PUSHPA 2: THE RULE · CHAPTER ${snap.storyChapterNum} OF ${snap.storyTotalChapters}`}
              </div>
              <div className="font-display text-xl sm:text-3xl tracking-wider text-[#f6c927] leading-tight">
                {snap.cutsceneIsFinale ? 'THE RULE IS COMPLETE' : snap.storyTitle}
                {!snap.cutsceneIsFinale && snap.storyTamilTitle && (
                  <span className="ml-3 text-sm sm:text-lg text-[#fff0c4]/85 font-cond font-normal">
                    {snap.storyTamilTitle}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => engineRef.current?.skipCutscene()}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-[#c8242c] border border-[#f6c927]/70 font-cond text-xs font-bold tracking-widest uppercase text-[#ffe99c] transition-colors shrink-0"
            >
              Skip [Space]
            </button>
          </div>

          {/* Bottom Cinema Bar + Dramatic Bilingual Subtitle Caption */}
          <div className="w-full bg-black/95 px-6 pt-4 pb-5 border-t border-[#f6c927]/35 flex flex-col items-center text-center gap-1.5">
            {snap.cutsceneSpeaker && (
              <div className="px-3 py-0.5 rounded-full bg-[#b91c1c] font-cond text-[10px] sm:text-[11px] font-bold tracking-[0.18em] text-[#ffe99c] uppercase">
                {snap.cutsceneSpeaker}
              </div>
            )}
            {snap.cutsceneTamil && (
              <div className="text-sm sm:text-lg font-bold text-[#ffe699] tracking-wide max-w-3xl">
                “{snap.cutsceneTamil}”
              </div>
            )}
            <div className="text-xs sm:text-base text-white/95 max-w-3xl leading-snug">
              {snap.cutsceneSubtitle}
            </div>
            <div className="w-full max-w-md h-1 bg-white/15 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-[#e02828] to-[#f6c927] transition-all duration-100"
                style={{ width: `${Math.round(snap.cutsceneProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Step-by-Step Interactive Open World Tutorial Card */}
      {loadDone && tutorialOpen && !snap.cutsceneActive && TUTORIAL_STEPS[tutorialStep] && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[330px] sm:w-[375px] max-w-[92vw] pointer-events-auto">
          {(() => {
            const step = TUTORIAL_STEPS[tutorialStep];
            const done = step.isDone(snap);
            const isLast = tutorialStep >= TUTORIAL_STEPS.length - 1;
            return (
              <div className="rounded-2xl bg-[#0c1512]/94 border border-[#f6c927]/65 shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-md p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#f6c927]/20 text-[#f6c927] font-cond text-[10px] font-bold tracking-[0.14em] uppercase">
                      STEP {tutorialStep + 1} / {TUTORIAL_STEPS.length}
                    </span>
                    <span className="font-cond text-[10px] font-bold tracking-wider uppercase text-[#5ce8a2]">
                      {done ? '✓ DONE' : step.keyHint}
                    </span>
                  </div>
                  <button
                    onClick={finishTutorial}
                    className="text-[10px] font-cond font-bold uppercase tracking-wider text-white/55 hover:text-white"
                  >
                    Skip
                  </button>
                </div>

                <div>
                  <div className="font-cond text-base font-bold text-white leading-tight">
                    {step.title}
                  </div>
                  <p className="text-[12px] text-[#cfd8d3] leading-snug mt-1">
                    {step.body}
                  </p>
                </div>

                {/* Progress dots + Next/Finish controls */}
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1">
                    {TUTORIAL_STEPS.map((st, idx) => (
                      <button
                        key={st.id}
                        aria-label={`Go to tutorial step ${idx + 1}`}
                        onClick={() => setTutorialStep(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === tutorialStep
                            ? 'w-5 bg-[#f6c927]'
                            : st.isDone(snap)
                            ? 'w-2 bg-[#1ee07c]'
                            : 'w-2 bg-white/25'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {tutorialStep > 0 && (
                      <button
                        onClick={() => setTutorialStep((s) => Math.max(0, s - 1))}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-cond text-[11px] font-bold uppercase tracking-wider"
                      >
                        Back
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (isLast) finishTutorial();
                        else setTutorialStep((s) => s + 1);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#16965e] hover:bg-[#1bb06f] font-cond text-[11px] font-bold uppercase tracking-wider text-white"
                    >
                      {isLast ? 'Finish' : 'Next'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Pushpa Raj Garage Prompt Pill */}
      {snap.nearGarage && !snap.garageOpen && !snap.activeShop && (
        <div className="absolute bottom-[34vh] left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => engineRef.current?.toggleGarage()}
            className="flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7a1914] to-[#be242c] border-2 border-[#f6c927] text-white font-cond text-sm sm:text-base font-bold tracking-wider shadow-[0_12px_32px_rgba(0,0,0,0.65)] hover:scale-105 transition-transform"
          >
            <Bike className="w-5 h-5 text-[#f6c927]" />
            <span>[G] OPEN PUSHPA RAJ GARAGE</span>
          </button>
        </div>
      )}

      {/* Villa Door Rest Prompt Pill */}
      {snap.nearHomeDoor && !snap.garageOpen && !snap.activeShop && !snap.nearGarage && (
        <div className="absolute bottom-[34vh] left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => engineRef.current?.restAtHome()}
            className="flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#135c3e] to-[#1e8a5c] border-2 border-[#f6c927] text-white font-cond text-sm sm:text-base font-bold tracking-wider shadow-[0_12px_32px_rgba(0,0,0,0.65)] hover:scale-105 transition-transform"
          >
            <Zap className="w-5 h-5 text-[#f6c927]" />
            <span>[F] REST AT PUSHPA VILLA (100%)</span>
          </button>
        </div>
      )}

      {/* Interactive In-World Pushpa Raj Garage Vehicle Switcher Modal */}
      {snap.garageOpen && (
        <div className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#101614] border-2 border-[#f6c927]/80 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#7a1914] to-[#be242c] flex items-center justify-between">
              <div>
                <div className="font-cond text-[11px] font-bold tracking-[0.16em] text-[#ffe89c] uppercase">
                  புஷ்பா ராஜ் கேரேஜ் · HOME GARAGE
                </div>
                <div className="font-display text-2xl tracking-wide text-white leading-tight">
                  Select Your Ride
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.closeGarage()}
                aria-label="Close garage"
                className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 flex items-center justify-center"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 gap-2 max-h-[60vh] overflow-y-auto">
              {([100, 125, 250, 350, 500, 'auto', 'pajero'] as BikeCC[]).map((cc) => {
                const active = snap.bike === cc;
                const desc =
                  cc === 'pajero'
                    ? '4-Wheel AWD SUV · Coilover Suspension · Best for Ooty Bends'
                    : cc === 'auto'
                    ? '3-Wheel RWD Pushpa 2 Auto · Dynamic Cornering Roll'
                    : cc === 125
                    ? 'Automatic CVT Scooter · Nimble City Steering'
                    : cc === 500
                    ? 'Heavy Classic Thumper · High Hill-Climb Torque'
                    : cc === 350
                    ? 'Plush Cruiser · Balanced Long-Distance Ride'
                    : cc === 250
                    ? 'Street Fighter · Sharp Lean & Strong Brakes'
                    : '2-Stroke Classic RX100 · Lightweight & Agile';
                return (
                  <button
                    key={String(cc)}
                    onClick={() => {
                      handleSwitchVehicle(cc);
                      engineRef.current?.closeGarage();
                    }}
                    className={`w-full text-left px-4 py-2.5 rounded-xl border transition-all flex items-center justify-between ${
                      active
                        ? 'bg-[#164a38] border-[#f6c927] text-white'
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-[#e6ece9]'
                    }`}
                  >
                    <div>
                      <div className="font-cond text-base font-bold uppercase tracking-wide">
                        {formatVehicleCc(cc)}
                      </div>
                      <div className="text-[11px] text-[#b4c2bc]">{desc}</div>
                    </div>
                    <span className="font-cond text-[11px] font-bold px-2.5 py-1 rounded-full bg-black/35 text-[#f6c927]">
                      {active ? 'ACTIVE' : 'DRIVE'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Nearby Interactive Shop Prompt Pill */}
      {snap.nearbyShop && !snap.activeShop && !snap.nearGarage && !snap.nearHomeDoor && (
        <div className="absolute bottom-[34vh] left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => engineRef.current?.interactShop()}
            className="flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#0f5c3e] to-[#168557] border-2 border-[#f6c927] text-white font-cond text-sm sm:text-base font-bold tracking-wider shadow-[0_12px_32px_rgba(0,0,0,0.65)] hover:scale-105 transition-transform"
          >
            <Coffee className="w-5 h-5 text-[#f6c927]" />
            <span>[F] OPEN {snap.nearbyShop.name.toUpperCase()}</span>
          </button>
        </div>
      )}

      {/* Interactive Shop Drawer / Menu */}
      {snap.activeShop && (
        <div className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#101814] border-2 border-[#f6c927]/70 shadow-2xl overflow-hidden">
            <div
              className="px-5 py-3.5 flex items-center justify-between"
              style={{ backgroundColor: snap.activeShop.signBg }}
            >
              <div>
                <div className="flex items-center gap-2 font-cond text-xs font-bold tracking-[0.14em] text-[#ffe89c] uppercase">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{snap.activeShop.tamil}</span>
                </div>
                <div className="font-display text-2xl tracking-wide text-white leading-tight">
                  {snap.activeShop.name}
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.closeShop()}
                aria-label="Close shop"
                className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 flex items-center justify-center"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="px-5 py-2.5 bg-black/35 border-b border-white/10 flex items-center justify-between text-xs font-cond">
              <span className="text-[#f6c927] font-bold text-sm tabular-nums">Wallet: ₹{snap.totalCash}</span>
              <span className="flex items-center gap-3">
                <span className="text-[#5ce8a2]">⚡ Energy {snap.stamina}%</span>
                <span className="text-[#ffd275]">😊 Mood {snap.mood}%</span>
              </span>
            </div>

            <div className="p-4 space-y-2 max-h-[55vh] overflow-y-auto">
              {snap.activeShop.items.map((item) => {
                const canAfford = item.price === 0 || snap.totalCash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#16221c] border border-white/10 hover:border-[#f6c927]/50 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-black/35 flex items-center justify-center text-2xl shrink-0">
                      {item.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-cond text-base font-bold leading-tight text-white">
                        {item.name}
                        {item.tamil && <span className="ml-1.5 font-tamil text-[11px] text-[#e8c166]">{item.tamil}</span>}
                      </div>
                      <div className="text-[11px] text-white/65 truncate">{item.note}</div>
                    </div>
                    <button
                      onClick={() => engineRef.current?.buyShopItem(item)}
                      disabled={!canAfford}
                      className={`px-3.5 py-1.5 rounded-lg font-cond text-sm font-bold tracking-wider shrink-0 transition-colors ${
                        !canAfford
                          ? 'bg-white/10 text-white/35 cursor-not-allowed'
                          : item.price === 0
                          ? 'bg-[#126b49] hover:bg-[#198f61] text-white'
                          : 'bg-[#f6c927] hover:bg-[#ffd84d] text-black'
                      }`}
                    >
                      {item.price === 0 ? 'FREE' : `₹${item.price}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-left Driving / Walking Controls */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-2 items-start">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0e1512]/90 border border-white/15 shadow-lg tabular-nums">
          <div>
            <div className="font-display italic text-2xl sm:text-3xl leading-none">
              {snap.onFoot ? (snap.isRunning ? 'RUN' : snap.speedKmh > 1 ? 'WALK' : 'IDLE') : snap.speedKmh}
            </div>
            <div className="font-cond text-[9px] text-white/60 tracking-widest">
              {snap.onFoot ? 'ON FOOT' : 'KM/H'}
            </div>
          </div>
          {!snap.onFoot && (
            <div
              className={`px-2 py-0.5 rounded font-cond text-xs font-bold ${
                snap.gear < 0 ? 'bg-[#be242c]' : 'bg-[#f6c927] text-black'
              }`}
            >
              {snap.gear < 0 ? 'R' : snap.gear === 0 ? 'N' : snap.gear}
            </div>
          )}
          <div className="border-l border-white/15 pl-2.5 text-[11px] font-cond leading-tight">
            <div className="text-[#f6c927] font-bold flex items-center gap-1">
              {snap.onFoot ? <Footprints className="w-3 h-3" /> : <Bike className="w-3 h-3" />}
              {snap.onFoot ? `Energy ${snap.stamina}%` : formatVehicleCc(snap.bike)}
            </div>
            <div className="text-[#5ce8a2] font-bold">₹{snap.totalCash} · {snap.ridesCompleted} drops</div>
          </div>
        </div>

        {/* On-screen Touch Controls — automatically hidden on desktops & laptops */}
        {!isDesktopDevice && (
        <div className="flex flex-wrap items-center gap-1.5 touch-none select-none max-w-[90vw]">
          <button
            aria-label="Turn left"
            onPointerDown={() => holdKey('Left', true)}
            onPointerUp={() => holdKey('Left', false)}
            onPointerLeave={() => holdKey('Left', false)}
            onPointerCancel={() => holdKey('Left', false)}
            className="w-11 h-11 rounded-xl bg-[#0e1512]/90 border border-white/15 active:bg-[#f6c927] active:text-black flex items-center justify-center shadow"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            aria-label="Turn right"
            onPointerDown={() => holdKey('Right', true)}
            onPointerUp={() => holdKey('Right', false)}
            onPointerLeave={() => holdKey('Right', false)}
            onPointerCancel={() => holdKey('Right', false)}
            className="w-11 h-11 rounded-xl bg-[#0e1512]/90 border border-white/15 active:bg-[#f6c927] active:text-black flex items-center justify-center shadow"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
          <button
            onPointerDown={() => holdKey('Up', true)}
            onPointerUp={() => holdKey('Up', false)}
            onPointerLeave={() => holdKey('Up', false)}
            onPointerCancel={() => holdKey('Up', false)}
            className="px-4 h-11 rounded-xl bg-[#126b49] border border-white/20 active:bg-[#198f61] font-cond text-xs font-bold tracking-wider shadow"
          >
            {snap.onFoot ? 'WALK' : 'GAS'}
          </button>
          <button
            onPointerDown={() => holdKey('Down', true)}
            onPointerUp={() => holdKey('Down', false)}
            onPointerLeave={() => holdKey('Down', false)}
            onPointerCancel={() => holdKey('Down', false)}
            className="px-3.5 h-11 rounded-xl bg-[#be242c] border border-white/20 active:bg-[#d93038] font-cond text-xs font-bold tracking-wider shadow"
          >
            {snap.onFoot ? 'BACK' : 'BRK/R'}
          </button>
          {snap.onFoot && (
            <button
              onClick={() => {
                const next = !runToggle;
                setRunToggle(next);
                engineRef.current?.setRunning(next);
              }}
              className={`px-3 h-11 rounded-xl border font-cond text-xs font-bold tracking-wider flex items-center gap-1 shadow ${
                runToggle || snap.isRunning
                  ? 'bg-[#f6c927] text-black border-[#ffe899]'
                  : 'bg-[#0e1512]/90 border-white/15 text-[#f6c927]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> RUN
            </button>
          )}
          <button
            onClick={() => engineRef.current?.toggleOnFoot()}
            className="px-3.5 h-11 rounded-xl bg-[#1c2b3a] hover:bg-[#273d52] border border-[#5ca8e8]/45 text-white font-cond text-xs font-bold tracking-wider flex items-center gap-1 shadow"
          >
            {snap.onFoot ? <Bike className="w-3.5 h-3.5 text-[#f6c927]" /> : <Footprints className="w-3.5 h-3.5 text-[#5ce8a2]" />}
            <span>{snap.onFoot ? (snap.canEnterVehicle ? 'ENTER [E]' : `BIKE ${snap.distToVehicle}m`) : 'EXIT [E]'}</span>
          </button>
          {snap.nearbyShop && (
            <button
              onClick={() => engineRef.current?.interactShop()}
              className="px-3.5 h-11 rounded-xl bg-[#0f5c3e] hover:bg-[#168557] border border-[#f6c927] text-[#ffe89c] font-cond text-xs font-bold tracking-wider flex items-center gap-1 shadow animate-pulse"
            >
              <Coffee className="w-3.5 h-3.5" /> SHOP [F]
            </button>
          )}
          {!snap.onFoot && (
            <button
              aria-label="Horn"
              onClick={() => engineRef.current?.honk()}
              className="w-11 h-11 rounded-xl bg-[#0e1512]/90 border border-white/15 active:bg-[#f6c927] active:text-black flex items-center justify-center shadow"
            >
              <Megaphone className="w-4 h-4" />
            </button>
          )}
        </div>
        )}

        <div className="hidden md:flex items-center gap-2 text-[10px] font-cond tracking-wider text-white/65 bg-black/45 px-2.5 py-1 rounded-lg">
          <Compass className="w-3 h-3 text-[#f6c927]" />
          <span>Click: GTA 360° Look · WASD Move · E Exit/Enter · Shift Run · F Tea/Shop · P Phone · R Reset Cam · T Train</span>
          <Flag className="w-3 h-3 text-[#1ee07c]" />
        </div>
      </div>
    </div>
  );
};
