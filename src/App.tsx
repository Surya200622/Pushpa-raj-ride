import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bike,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Flame,
  Fuel,
  MapPin,
  Maximize2,
  Megaphone,
  Menu,
  Music,
  Pause,
  Play,
  Route,
  Shirt,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CharacterShowcase } from './components/CharacterShowcase';
import { GameModal, type ModalId } from './components/GameModal';
import { GarageShowcase } from './components/GarageShowcase';
import { LoadingScreen, GAME_LOGO_URL, preloadLoadingAssets } from './components/LoadingScreen';
import { GandhipuramCityView } from './components/GandhipuramCityView';
import { ShiftModeModal, type ShiftModeKind, type ShiftWeather } from './components/ShiftModeModal';
import { CoffeeMenu, PetrolMenu } from './components/PitStopMenu';
import { MobileLeftControls, MobileRightControls } from './components/MobileDriveControls';
import { KovaiGameEngine } from './game/engine';
import { getDailyChallenge, levels, routes } from './game/missions';
import { loadProgress, saveProgress } from './game/progress';
import { soundEngine } from './game/sound';
import {
  formatVehicleCc,
  type DailyChallengeDef,
  type GameOptions,
  type HudSnapshot,
  type InputKeys,
  type RideEndSummary,
  type WeatherMode,
} from './game/types';

const HERO_POSTER_URL = '/assets/aistudio/Coimbatore_Streets__Ride_of_the_RX100_8c159405.png';

const EMPTY_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 0,
  rpm: 1400,
  stress: 0,
  time: '00:00',
  goal: '· 100 cc',
  district: 'GANDHIPURAM',
  destination: 'Town Hall',
  distanceLabel: '1.8 km',
  progress: 0,
  tripKm: 'TRIP 0.00 km',
  help: '',
  say: '',
  objective: '',
  musicRelief: false,
  cruise: false,
  rear: false,
  free: true,
  cc: 100,
  cash: 0,
  netRide: 0,
  deductions: '',
  cleanHud: '0 / 1000 m · 00:00',
  cleanRun: false,
  coffeeHold: 0,
  coffeeMenuOpen: false,
  coffeeTime: 0,
  coffeeCue: '',
  fuel: 100,
  nextBunkDist: 392,
  refuelHold: 0,
  refuelMenuOpen: false,
  refuelCue: '',
  refuelTime: 0,
  signal: 0,
  weather: 'golden',
  isMission: false,
  splitText: '',
  warning: false,
  nearMissCombo: 0,
  nearMissTimer: 0,
  nearMissBonus: 0,
  comboFlash: 0,
  policeChase: 0,
  policeWarn: '',
  endless: false,
  rushBestMeters: 0,
  dailyActive: false,
  dailyTarget: '',
  radar: [],
  radioStation: '91.9 FM · Kovai Breeze',
  damage: 0,
  wheelieActive: false,
  wheelieEnergy: 100,
  hornReady: true,
};

export default function App() {
  const worldRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<KovaiGameEngine | null>(null);
  const optsRef = useRef<GameOptions>(loadProgress());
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

  const [opts, setOpts] = useState<GameOptions>(optsRef.current);
  const [menuEntered, setMenuEntered] = useState(false);
  const [inRide, setInRide] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [startRideModalOpen, setStartRideModalOpen] = useState(false);
  const [citySession, setCitySession] = useState<{
    shift: ShiftModeKind;
    weather: ShiftWeather;
    placeId: string;
  } | null>(null);
  const cityActiveRef = useRef(false);
  cityActiveRef.current = citySession !== null || shiftModalOpen || startRideModalOpen;
  const [showLoading, setShowLoading] = useState(false);
  const [loadingRouteLabel, setLoadingRouteLabel] = useState<string | undefined>(undefined);
  const [modal, setModal] = useState<ModalId>(null);
  const [characterOpen, setCharacterOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [hudHidden, setHudHidden] = useState(false);
  const [summary, setSummary] = useState<RideEndSummary | null>(null);
  const [roadSwapTick, setRoadSwapTick] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [trackName, setTrackName] = useState(soundEngine.tracks[0].name);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [isDesktopDevice, setIsDesktopDevice] = useState(true);
  const autoFullscreenTriedRef = useRef(false);
  const warmedLaunchRef = useRef(false);
  const pendingLaunchRef = useRef<{
    level: number;
    clean: boolean;
    endless?: boolean;
    daily?: DailyChallengeDef;
    startS?: number;
    route?: number;
  } | null>(null);
  const lastLaunchRef = useRef<{
    level: number;
    clean: boolean;
    endless?: boolean;
    daily?: DailyChallengeDef;
    startS?: number;
    route?: number;
  }>({ level: -1, clean: false });
  const modalRef = useRef<ModalId>(null);
  const inRideRef = useRef(false);
  const tiltBaseRef = useRef<number | null>(null);

  modalRef.current = modal;
  inRideRef.current = inRide;

  const commitOpts = useCallback((patch: Partial<GameOptions>) => {
    const next = { ...optsRef.current, ...patch };
    optsRef.current = next;
    setOpts(next);
    saveProgress(next);
    soundEngine.configure(next);
    engineRef.current?.updateOptions(next);
    if (patch.weather) {
      engineRef.current?.setWeather(patch.weather);
    }
  }, []);

  const handleToggleTilt = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        try {
          const devOrient = window.DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          };
          if (typeof devOrient?.requestPermission === 'function') {
            const state = await devOrient.requestPermission();
            if (state !== 'granted') {
              commitOpts({ tiltSteer: false });
              return;
            }
          }
        } catch {
          // Proceed cleanly on browsers without permission API
        }
      }
      tiltBaseRef.current = null;
      keysRef.current.tilt = 0;
      commitOpts({ tiltSteer: enabled });
    },
    [commitOpts],
  );

  const ensureEngine = useCallback((): KovaiGameEngine | null => {
    if (engineRef.current) return engineRef.current;
    if (!worldRef.current) return null;
    const eng = new KovaiGameEngine(worldRef.current, optsRef.current, keysRef.current, {
      onHud: (snap) => setHud(snap),
      onFinish: (sum) => {
        keysRef.current.Up = false;
        keysRef.current.Down = false;
        keysRef.current.Left = false;
        keysRef.current.Right = false;
        keysRef.current.rear = false;
        keysRef.current.wheel = 0;
        keysRef.current.wheelie = false;
        setSummary(sum);
        setOpts({ ...optsRef.current });
        setModal('end');
      },
      onRoadSwap: () => setRoadSwapTick((t) => t + 1),
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = eng;
    return eng;
  }, []);

  const enterFullscreenLandscape = useCallback(() => {
    try {
      const root = document.documentElement as HTMLElement & {
        requestFullscreen?: (opts?: FullscreenOptions) => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const req = root.requestFullscreen?.bind(root) || root.webkitRequestFullscreen?.bind(root);
      const lockLandscape = () => {
        try {
          const orient = screen.orientation as ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
          };
          orient?.lock?.('landscape')?.catch(() => {});
        } catch {
          // CSS .force-landscape fallback handles browsers that block orientation lock
        }
      };

      if (req && !document.fullscreenElement && !doc.webkitFullscreenElement) {
        const res =
          root.requestFullscreen
            ? root.requestFullscreen({ navigationUI: 'hide' }).catch(() => root.requestFullscreen?.())
            : req();
        if (res && typeof (res as Promise<void>).then === 'function') {
          (res as Promise<void>).then(lockLandscape).catch(() => lockLandscape());
        } else {
          lockLandscape();
        }
      } else {
        lockLandscape();
      }
    } catch {
      // ignore unsupported fullscreen; CSS .force-landscape still rotates into landscape
    }
  }, []);

  const exitFullscreenLandscape = useCallback(() => {
    try {
      const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
      orient?.unlock?.();
    } catch {
      // ignore unsupported orientation unlock
    }
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else if (doc.webkitFullscreenElement) {
        doc.webkitExitFullscreen?.();
      }
    } catch {
      // ignore
    }
  }, []);

  // Force full-app landscape across Loading Screen, Main Menu, Modals, and Gameplay on portrait mobile
  const forceLandscape = isPortraitMobile;

  useEffect(() => {
    const t = window.setTimeout(() => {
      void preloadLoadingAssets();
    }, 250);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    soundEngine.configure(optsRef.current);
    const checkViewport = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
      const isPortrait = window.innerHeight > window.innerWidth;
      setIsPortraitMobile(isPortrait && (coarse || window.innerWidth < 900));
      const ua = navigator.userAgent || '';
      const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
      const uaDataMobile = Boolean((navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile);
      const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle/i.test(ua) || isIPadOS || uaDataMobile;
      const isTouchOnlyTablet = coarse && !window.matchMedia('(pointer: fine)').matches;
      const desktopOk = !uaMobile && !isTouchOnlyTablet && window.innerWidth >= 900;
      setIsDesktopDevice(desktopOk);
      if (!desktopOk) {
        setShiftModalOpen(false);
        setCitySession(null);
      }
      engineRef.current?.resize();
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    document.addEventListener('fullscreenchange', checkViewport);
    document.addEventListener('webkitfullscreenchange', checkViewport as EventListener);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      document.removeEventListener('fullscreenchange', checkViewport);
      document.removeEventListener('webkitfullscreenchange', checkViewport as EventListener);
      engineRef.current?.dispose();
      engineRef.current = null;
      soundEngine.dispose();
    };
  }, []);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.resize();
    const raf = window.requestAnimationFrame(() => engineRef.current?.resize());
    const t1 = window.setTimeout(() => engineRef.current?.resize(), 120);
    const t2 = window.setTimeout(() => engineRef.current?.resize(), 360);
    const t3 = window.setTimeout(() => engineRef.current?.resize(), 680);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [inRide, forceLandscape, showLoading]);

  // Optional mobile tilt steering (deviceorientation)
  useEffect(() => {
    if (!inRide || !opts.tiltSteer || modal) {
      keysRef.current.tilt = 0;
      tiltBaseRef.current = null;
      return;
    }
    const onOrientation = (e: DeviceOrientationEvent) => {
      const screenAngle =
        typeof screen.orientation?.angle === 'number'
          ? screen.orientation.angle
          : (window as unknown as { orientation?: number }).orientation || 0;
      const isNativeLandscape = window.innerWidth > window.innerHeight;
      let raw = 0;
      if (isNativeLandscape) {
        raw = screenAngle === 270 || screenAngle === -90 ? -(e.beta ?? 0) : (e.beta ?? 0);
      } else {
        raw = e.gamma ?? 0;
      }
      if (tiltBaseRef.current === null) {
        tiltBaseRef.current = raw;
      }
      const delta = raw - tiltBaseRef.current;
      const deadzone = 2.4;
      if (Math.abs(delta) <= deadzone) {
        keysRef.current.tilt = 0;
        return;
      }
      const adjusted = delta > 0 ? delta - deadzone : delta + deadzone;
      const fullDeg = 18 / Math.max(0.5, optsRef.current.tiltGain || 1);
      keysRef.current.tilt = Math.max(-1, Math.min(1, adjusted / fullDeg));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      keysRef.current.tilt = 0;
    };
  }, [inRide, opts.tiltSteer, modal]);

  const warmupPendingRide = useCallback(() => {
    const req = pendingLaunchRef.current;
    if (!req) return;
    warmedLaunchRef.current = true;
    const eng = ensureEngine();
    if (!eng) return;
    eng.startRide(optsRef.current, req.level, req.clean, {
      endless: req.endless,
      daily: req.daily,
      startS: req.startS,
      route: req.route,
      startPaused: true,
    });
  }, [ensureEngine]);

  const finishLoadingIntoRide = useCallback(() => {
    const req = pendingLaunchRef.current;
    pendingLaunchRef.current = null;
    setShowLoading(false);
    if (!req) return;
    const eng = ensureEngine();
    if (!eng) return;
    if (!warmedLaunchRef.current) {
      eng.startRide(optsRef.current, req.level, req.clean, {
        endless: req.endless,
        daily: req.daily,
        startS: req.startS,
        route: req.route,
      });
    } else {
      eng.setPaused(false);
    }
    warmedLaunchRef.current = false;
    setInRide(true);
  }, [ensureEngine]);

  const startRide = useCallback(
    (
      level = -1,
      clean = false,
      extra?: { endless?: boolean; daily?: DailyChallengeDef; startS?: number; route?: number },
    ) => {
      const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
      if (isTouchDevice) {
        enterFullscreenLandscape();
      }
      lastLaunchRef.current = { level, clean, ...extra };
      pendingLaunchRef.current = { level, clean, ...extra };
      warmedLaunchRef.current = false;
      const routeIdx = extra?.daily
        ? extra.daily.route
        : extra?.route ?? (level >= 0 ? (levels[level]?.route ?? optsRef.current.route) : clean ? 0 : optsRef.current.route);
      // Highway Ride ALWAYS launches existing linear straight-road mode for all 7 routes!
      const label = extra?.daily
        ? extra.daily.title
        : extra?.endless
        ? 'Endless Rush'
        : clean
        ? '1 km · No Crash'
        : level >= 0 && levels[level]
        ? levels[level].name
        : routes[routeIdx]?.label ?? 'Coimbatore';
      setLoadingRouteLabel(label);
      keysRef.current.Up = false;
      keysRef.current.Down = false;
      keysRef.current.Left = false;
      keysRef.current.Right = false;
      keysRef.current.rear = false;
      keysRef.current.wheel = 0;
      keysRef.current.wheelie = false;
      setSummary(null);
      setModal(null);
      setHudHidden(false);
      setInRide(false);
      setShowLoading(true);
    },
    [enterFullscreenLandscape],
  );

  const jumpCheckpoint = useCallback(
    (route: number, startS: number) => {
      if (inRideRef.current && engineRef.current) {
        lastLaunchRef.current = { level: -1, clean: false, route, startS };
        setModal(null);
        setHudHidden(false);
        engineRef.current.jumpToCheckpoint(route, startS);
      } else {
        startRide(-1, false, { route, startS });
      }
    },
    [startRide],
  );

  const clearKeys = useCallback(() => {
    keysRef.current.Up = false;
    keysRef.current.Down = false;
    keysRef.current.Left = false;
    keysRef.current.Right = false;
    keysRef.current.rear = false;
    keysRef.current.wheel = 0;
    keysRef.current.wheelie = false;
  }, []);

  const togglePause = useCallback(() => {
    if (!inRideRef.current) return;
    if (modalRef.current === 'paused') {
      setModal(null);
      engineRef.current?.setPaused(false);
    } else if (!modalRef.current) {
      clearKeys();
      setModal('paused');
      engineRef.current?.setPaused(true);
    }
  }, [clearKeys]);

  useEffect(() => {
    soundEngine.setTrackChangeListener((track, playing) => {
      setTrackName(track.name);
      setRadioPlaying(playing);
    });
    const kickBgm = () => soundEngine.ensureBgmPlaying();
    window.addEventListener('pointerdown', kickBgm, { passive: true });
    window.addEventListener('keydown', kickBgm, { passive: true });
    return () => {
      soundEngine.setTrackChangeListener(null);
      window.removeEventListener('pointerdown', kickBgm);
      window.removeEventListener('keydown', kickBgm);
    };
  }, []);

  const toggleRadio = useCallback(() => {
    const next = !soundEngine.playing;
    soundEngine.playTrack(soundEngine.index, next, true);
    setRadioPlaying(soundEngine.playing);
    setTrackName(soundEngine.tracks[soundEngine.index].name);
  }, []);

  const nextTrack = useCallback(() => {
    soundEngine.playTrack(soundEngine.index + 1, true);
    setRadioPlaying(soundEngine.playing);
    setTrackName(soundEngine.tracks[soundEngine.index].name);
  }, []);

  const selectTrack = useCallback((idx: number) => {
    soundEngine.playTrack(idx, true);
    setRadioPlaying(soundEngine.playing);
    setTrackName(soundEngine.tracks[soundEngine.index].name);
  }, []);

  const cycleWeather = useCallback(() => {
    const order: WeatherMode[] = ['morning', 'golden', 'rain', 'night'];
    const next = order[(order.indexOf(optsRef.current.weather) + 1) % order.length];
    commitOpts({ weather: next });
  }, [commitOpts]);

  const toggleFullscreen = useCallback(() => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        enterFullscreenLandscape();
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else {
        doc.webkitExitFullscreen?.();
      }
    } catch {
      // ignore unsupported fullscreen
    }
  }, [enterFullscreenLandscape]);

  const handleFirstMobileGesture = useCallback(() => {
    if (autoFullscreenTriedRef.current) return;
    const coarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (!coarse) return;
    autoFullscreenTriedRef.current = true;
    enterFullscreenLandscape();
  }, [enterFullscreenLandscape]);

  const quitToMenu = useCallback(() => {
    clearKeys();
    engineRef.current?.setPaused(true);
    setModal(null);
    setInRide(false);
    setHudHidden(false);
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouchDevice) {
      exitFullscreenLandscape();
    }
  }, [clearKeys, exitFullscreenLandscape]);

  // Keyboard bindings
  useEffect(() => {
    const mapKey = (code: string): keyof Pick<InputKeys, 'Up' | 'Down' | 'Left' | 'Right'> | null => {
      if (code === 'ArrowUp' || code === 'KeyW') return 'Up';
      if (code === 'ArrowDown' || code === 'KeyS' || code === 'Space') return 'Down';
      if (code === 'ArrowLeft' || code === 'KeyA') return 'Left';
      if (code === 'ArrowRight' || code === 'KeyD') return 'Right';
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (cityActiveRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const mapped = mapKey(e.code);
      if (mapped) {
        if (inRideRef.current && !modalRef.current) e.preventDefault();
        keysRef.current[mapped] = true;
        return;
      }
      if (e.repeat) return;
      if (e.code === 'KeyB') {
        keysRef.current.rear = true;
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keysRef.current.wheelie = true;
      } else if (e.code === 'KeyF' && inRideRef.current && !modalRef.current) {
        engineRef.current?.toggleCruise();
      } else if (e.code === 'KeyH' && inRideRef.current && !modalRef.current) {
        engineRef.current?.honk();
      } else if (e.code === 'KeyC' && inRideRef.current) {
        commitOpts({ view: optsRef.current.view === 'chase' ? 'helmet' : 'chase' });
      } else if (e.code === 'KeyM') {
        toggleRadio();
      } else if (e.code === 'KeyU' && inRideRef.current) {
        setHudHidden((h) => !h);
      } else if (e.code === 'KeyG') {
        toggleFullscreen();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (modalRef.current && modalRef.current !== 'paused' && modalRef.current !== 'end') {
          setModal(inRideRef.current ? 'paused' : null);
        } else {
          togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = mapKey(e.code);
      if (mapped) keysRef.current[mapped] = false;
      if (e.code === 'KeyB') keysRef.current.rear = false;
      if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keysRef.current.wheelie = false;
      }
    };

    const onBlur = () => {
      keysRef.current.Up = false;
      keysRef.current.Down = false;
      keysRef.current.Left = false;
      keysRef.current.Right = false;
      keysRef.current.rear = false;
      keysRef.current.wheel = 0;
      keysRef.current.wheelie = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [commitOpts, toggleFullscreen, togglePause, toggleRadio]);

  const holdKey = (k: 'Up' | 'Down' | 'Left' | 'Right', down: boolean) => {
    keysRef.current[k] = down;
  };

  const selectedRoute = routes[opts.route] || routes[0];
  const daily = getDailyChallenge();
  const dailyDone = opts.dailyDoneDate === daily.dateKey;
  const stressColor = hud.warning ? 'bg-[#d42f36]' : 'bg-[#17835a]';
  const pitMenuOpen = hud.coffeeMenuOpen || hud.refuelMenuOpen;
  const showTouchControls = !isDesktopDevice && opts.touchOn && !modal && !pitMenuOpen && hud.coffeeTime <= 0;

  return (
    <div
      onPointerDownCapture={handleFirstMobileGesture}
      className={
        forceLandscape
          ? 'force-landscape bg-[#0a0f0d]'
          : 'app-stage relative w-full h-full overflow-hidden bg-[#0a0f0d]'
      }
    >
      {/* Isolated WebGL viewport mount */}
      <div ref={worldRef} className="absolute inset-0 w-full h-full" />

      {/* Multi-image Cinematic Loading Screen (triggered after clicking Start Ride) */}
      {showLoading && (
        <LoadingScreen
          routeLabel={loadingRouteLabel}
          onWarmup={warmupPendingRide}
          onComplete={finishLoadingIntoRide}
          onRequestFullscreen={enterFullscreenLandscape}
        />
      )}

      {/* Subtle transition overlay on highway <-> city route swaps */}
      {roadSwapTick > 0 && (
        <div
          key={roadSwapTick}
          className="absolute inset-0 z-20 bg-[#0b120f] pointer-events-none road-fade"
        />
      )}

      {/* WebGL context lost notice */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0a0f0d]/95 p-6 text-center">
          <div className="max-w-sm">
            <h2 className="font-display text-2xl text-[#e8c166] mb-2">Graphics paused</h2>
            <p className="text-sm text-[#b9c2ba]">
              WebGL context was temporarily interrupted. Reload or tap anywhere once restored.
            </p>
          </div>
        </div>
      )}

      {/* LOBBY / TITLE SCREEN */}
      {!inRide && !showLoading && !citySession && (
        <div className="absolute inset-0 z-10 overflow-hidden bg-[#0a0f0d] menu-enter">
          {/* Animated map / hero backdrop */}
          {!posterFailed ? (
            <img
              src={HERO_POSTER_URL}
              alt="Pushpa Raj walking beside his RX100 bike on a sunlit Coimbatore street wearing his dark green baroque gold shirt"
              referrerPolicy="no-referrer"
              onError={() => setPosterFailed(true)}
              className={`absolute inset-0 w-full h-full object-cover object-[center_15%] ${!menuEntered ? 'map-video-pan' : ''}`}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0a1310] via-[#10241c] to-[#261113]" />
          )}

          {/* Animated Open-World Map Route Overlay (shown on PLAY landing screen) */}
          {!menuEntered && (
            <svg
              viewBox="0 0 1280 720"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45 mix-blend-screen"
            >
              <defs>
                <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {/* Subtle city street grid lines */}
              <g stroke="rgba(255,255,255,0.08)" strokeWidth="1">
                <line x1="0" y1="180" x2="1280" y2="180" />
                <line x1="0" y1="360" x2="1280" y2="360" />
                <line x1="0" y1="540" x2="1280" y2="540" />
                <line x1="220" y1="0" x2="220" y2="720" />
                <line x1="480" y1="0" x2="480" y2="720" />
                <line x1="740" y1="0" x2="740" y2="720" />
                <line x1="1020" y1="0" x2="1020" y2="720" />
              </g>
              {/* Flowing Gold & Emerald GPS route paths */}
              <path
                d="M110 560 C240 440, 340 460, 480 360 S720 200, 910 260 S1120 140, 1210 110"
                fill="none"
                stroke="#f6c927"
                strokeWidth="3.5"
                strokeDasharray="14 14"
                filter="url(#routeGlow)"
                className="route-dash-flow"
              />
              <path
                d="M90 220 C260 280, 380 180, 560 290 S840 480, 1060 440 S1180 560, 1230 610"
                fill="none"
                stroke="#24d67e"
                strokeWidth="3"
                strokeDasharray="12 16"
                filter="url(#routeGlow)"
                className="route-dash-flow"
                style={{ animationDuration: '9s' }}
              />
              {/* Pulsing Pickup (P) & Drop (D) waypoint nodes */}
              <g filter="url(#routeGlow)">
                <circle cx="480" cy="360" r="10" fill="#f6c927" />
                <circle cx="480" cy="360" r="20" fill="none" stroke="#f6c927" strokeWidth="2" opacity="0.6" className="animate-ping" />
                <circle cx="910" cy="260" r="10" fill="#24d67e" />
                <circle cx="910" cy="260" r="20" fill="none" stroke="#24d67e" strokeWidth="2" opacity="0.6" className="animate-ping" style={{ animationDelay: '0.8s' }} />
              </g>
            </svg>
          )}

          {/* Measured dark forest-obsidian scrim keeping sunlit hero & RX100 vibrant */}
          <div
            className="absolute inset-0"
            style={{
              background: !menuEntered
                ? 'radial-gradient(circle at center, rgba(6,10,8,0.42) 0%, rgba(6,9,8,0.82) 100%)'
                : 'linear-gradient(96deg, rgba(6,9,8,0.94) 0%, rgba(10,16,13,0.74) 38%, rgba(10,14,12,0.16) 66%, rgba(8,11,10,0.28) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-36 sm:h-44 pointer-events-none"
            style={{
              background:
                'linear-gradient(0deg, rgba(8,12,10,0.9) 0%, rgba(14,16,14,0.22) 55%, rgba(8,12,10,0) 100%)',
            }}
          />

          {/* STAGE 1: CLEAN SINGLE LANDING SCREEN WITH PLAY BUTTON & MAP ANIMATION */}
          {!menuEntered ? (
            <div className="relative z-10 flex flex-col justify-between h-full px-5 sm:px-10 py-4 sm:py-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-cond tracking-[0.14em] text-[#f5f1e6]">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d9a843]" />
                  <span>COIMBATORE</span>
                  <span className="opacity-40" aria-hidden="true">·</span>
                  <span className="font-tamil text-[12px] sm:text-[13px] tracking-normal text-[#e8c166]">கோயம்புத்தூர்</span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={() => commitOpts({ muted: !opts.muted })}
                    aria-label="Toggle mute"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/15 hover:bg-[#19241f] flex items-center justify-center transition-colors shrink-0"
                  >
                    {opts.muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4 text-[#f5f1e6]" />}
                  </button>
                  <button
                    onClick={toggleFullscreen}
                    aria-label="Fullscreen landscape"
                    className="flex items-center gap-1.5 px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-full bg-[#101714]/88 border border-white/15 hover:bg-[#19241f] font-cond text-xs sm:text-sm tracking-wider text-[#f5f1e6] transition-colors shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#d9a843]" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center text-center gap-4 sm:gap-5 px-4">
                <h1 className="sr-only">Pushpa Raj Ride</h1>
                {!logoFailed ? (
                  <img
                    src={GAME_LOGO_URL}
                    alt="Pushpa Raj Ride"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="h-[clamp(108px,32cqh,250px)] w-auto max-w-full object-contain select-none drop-shadow-[0_16px_38px_rgba(0,0,0,0.85)]"
                  />
                ) : (
                  <span className="font-display text-[clamp(3rem,12cqh,6.8rem)] leading-[0.88] tracking-tight block">
                    <span className="block text-[#f5f1e6]">PUSHPA RAJ</span>
                    <span className="block text-[#d42f36]">RIDE</span>
                  </span>
                )}
                <p className="font-cond text-sm sm:text-lg tracking-[0.18em] uppercase text-[#e8c166]/95 drop-shadow">
                  Auto Driver · Bike Taxi · Bus Driver · Open World
                </p>
                <button
                  onClick={() => setMenuEntered(true)}
                  className="group relative flex items-center gap-3 px-12 sm:px-16 py-3.5 sm:py-4 rounded-xl bg-gradient-to-r from-[#d42f36] via-[#be242c] to-[#e09d12] hover:brightness-110 active:scale-[0.98] text-[#fffdf7] border border-[#ffe899]/60 font-cond text-2xl sm:text-3xl font-extrabold tracking-[0.18em] shadow-[0_16px_42px_rgba(212,47,54,0.5)] transition-all"
                >
                  <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current transition-transform group-hover:translate-x-0.5" />
                  <span>PLAY</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-xs text-[#c5cdc6]/90 tracking-wide text-center">
                <span>Pushpa Raj Ride · 7 Coimbatore routes</span>
                <span className="hidden sm:inline opacity-40" aria-hidden="true">·</span>
                <span>Shift Mode by <strong className="text-[#e8c166] font-semibold">Siddhanth Kapoor</strong></span>
                <span className="hidden sm:inline opacity-40" aria-hidden="true">·</span>
                <span>Remake by <strong className="text-[#5cd09d] font-semibold">Surya CS</strong></span>
              </div>
            </div>
          ) : (
            /* STAGE 2: NEATLY REMADE UNIFIED MAIN MENU */
            <div className="relative z-10 flex flex-col justify-between h-full menu-enter">
              {/* Top bar */}
              <div className="flex items-center justify-between px-5 sm:px-10 pt-3 sm:pt-6">
                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    onClick={() => setMenuEntered(false)}
                    className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#101714]/88 border border-white/12 hover:bg-[#19241f] hover:border-[#d9a843]/50 font-cond text-xs sm:text-sm tracking-wider text-[#e8c166] transition-colors"
                    title="Back to Play Screen"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> TITLE
                  </button>
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-cond tracking-[0.14em] text-[#f5f1e6]">
                    <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d9a843]" />
                    <span>COIMBATORE</span>
                    <span className="hidden sm:inline opacity-40" aria-hidden="true">·</span>
                    <span className="hidden sm:inline font-tamil text-[12px] sm:text-[13px] tracking-normal text-[#e8c166]">கோயம்புத்தூர்</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={() => setCharacterOpen(true)}
                    className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#126b49] border border-[#5cd09d]/35 hover:bg-[#17835a] font-cond text-sm sm:text-base tracking-wider text-[#f5f1e6] transition-colors whitespace-nowrap shrink-0 shadow"
                  >
                    <Shirt className="w-4 h-4 text-[#e8c166]" /> CHARACTER
                  </button>
                  <button
                    onClick={() => setGarageOpen(true)}
                    className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#18241e] border border-[#d9a843]/45 hover:bg-[#23332b] font-cond text-sm sm:text-base tracking-wider text-[#f5f1e6] transition-colors whitespace-nowrap shrink-0 shadow"
                  >
                    <Bike className="w-4 h-4 text-[#d9a843]" /> GARAGE
                  </button>
                  <button
                    onClick={() => setModal('rideMenu')}
                    className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#101714]/88 border border-white/12 hover:bg-[#19241f] hover:border-[#d9a843]/50 font-cond text-sm sm:text-base tracking-wider text-[#f5f1e6] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Menu className="w-4 h-4 text-[#d9a843]" /> MENU
                  </button>
                  <button
                    onClick={() => commitOpts({ muted: !opts.muted })}
                    aria-label="Toggle mute"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#19241f] flex items-center justify-center transition-colors shrink-0"
                  >
                    {opts.muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4 text-[#f5f1e6]" />}
                  </button>
                  <button
                    onClick={toggleFullscreen}
                    aria-label="Fullscreen landscape"
                    className="flex items-center gap-1.5 px-2.5 sm:px-3.5 h-9 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#19241f] font-cond text-xs sm:text-sm tracking-wider text-[#f5f1e6] transition-colors shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#d9a843]" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                </div>
              </div>

              {/* Center-left hero logo & neatly grouped actions */}
              <main className="flex flex-col justify-center px-5 sm:px-12 max-w-[74%] sm:max-w-xl overflow-visible my-auto">
                <h1 className="sr-only">Pushpa Raj Ride</h1>
                <div className="relative w-fit -ml-1 sm:-ml-2 shrink-0">
                  {!logoFailed ? (
                    <img
                      src={GAME_LOGO_URL}
                      alt="Pushpa Raj Ride"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoFailed(true)}
                      className="relative h-[clamp(72px,22cqh,164px)] w-auto max-w-full object-contain object-left select-none drop-shadow-[0_12px_30px_rgba(0,0,0,0.78)]"
                    />
                  ) : (
                    <span className="relative font-display text-[clamp(2.4rem,9cqh,5.5rem)] leading-[0.88] tracking-tight block">
                      <span className="block text-[#f5f1e6]">PUSHPA RAJ</span>
                      <span className="block text-[#d42f36]">RIDE</span>
                    </span>
                  )}
                </div>

                {/* Mode & route pill */}
                <div className="mt-2 sm:mt-3 w-fit flex flex-wrap items-center gap-2 sm:gap-2.5 px-3 py-1.5 rounded-lg bg-[#101714]/82 border border-white/12 font-cond text-xs sm:text-base tracking-wider text-[#f5f1e6] backdrop-blur-sm">
                  <Route className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d9a843]" />
                  <button
                    onClick={() => commitOpts({ free: !opts.free })}
                    title="Switch ride mode"
                    className="hover:text-[#e8c166] transition-colors underline underline-offset-4 decoration-[#d9a843]/60 whitespace-nowrap"
                  >
                    {opts.free ? 'FREE RIDE' : 'TIMED RIDE'}
                  </button>
                  <span className="text-[#f5f1e6]/35" aria-hidden="true">/</span>
                  <button
                    onClick={() => setModal('routes')}
                    className="flex items-center gap-1 hover:text-[#e8c166] transition-colors whitespace-nowrap"
                  >
                    <span>{selectedRoute.from} → {selectedRoute.to}</span>
                    <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d9a843]" />
                  </button>
                </div>

                {/* Neat primary action stack */}
                <div className="mt-3 sm:mt-4 flex flex-col gap-2.5 max-w-md">
                  <button
                    onClick={() => {
                      clearKeys();
                      if (radioPlaying) toggleRadio();
                      engineRef.current?.setPaused(true);
                      setSummary(null);
                      setModal(null);
                      setHudHidden(false);
                      setInRide(false);
                      setShowLoading(false);
                      setCitySession({ shift: 'free', weather: 'evening', placeId: 'kanpur' });
                    }}
                    className="w-full flex items-center justify-between px-5 sm:px-6 py-2.5 sm:py-3.5 rounded-xl bg-gradient-to-r from-[#f6c927] to-[#e09d12] hover:from-[#ffd647] hover:to-[#ebaa1e] text-[#14100b] border border-[#ffe899]/70 font-cond tracking-wider transition-all shadow-[0_10px_28px_rgba(246,201,39,0.38)]"
                  >
                    <span className="flex items-center gap-2.5 text-lg sm:text-xl font-extrabold">
                      <Sun className="w-5 h-5" /> SHIFT MODE
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest opacity-80">
                      Auto · Bike Taxi · Bus
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => setStartRideModalOpen(true)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 rounded-xl bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6] border border-white/15 font-cond text-base sm:text-xl font-bold tracking-wider transition-colors whitespace-nowrap shadow-[0_10px_24px_rgba(190,36,44,0.36)]"
                    >
                      <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" /> START RIDE
                    </button>
                    <button
                      onClick={() => startRide(-1, false, { endless: true })}
                      className="flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2.5 sm:py-3 rounded-xl bg-[#126b49] hover:bg-[#17835a] border border-white/12 font-cond text-sm sm:text-lg font-bold tracking-wider text-[#f5f1e6] transition-colors whitespace-nowrap shadow-lg"
                    >
                      <Flame className="w-4 h-4 text-[#e8c166]" /> ENDLESS RUSH
                    </button>
                  </div>

                  {/* Daily Challenge Banner */}
                  <button
                    onClick={() => startRide(-1, false, { daily })}
                    className="w-full flex items-center gap-3 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#101714]/90 border border-white/12 hover:border-[#d9a843]/55 text-left transition-colors shadow-lg backdrop-blur-sm"
                  >
                    <div
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 ${
                        dailyDone
                          ? 'bg-[#126b49] text-[#f5f1e6]'
                          : 'bg-[#d9a843]/16 text-[#e8c166] border border-[#d9a843]/35'
                      }`}
                    >
                      {dailyDone ? <Check className="w-4 h-4 sm:w-5 sm:h-5" /> : <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-cond text-[10px] sm:text-xs tracking-widest text-[#e8c166]">
                        <span>DAILY CHALLENGE</span>
                        {opts.dailyStreak > 0 && (
                          <span className="text-[#5cd09d]">· {opts.dailyStreak}d streak</span>
                        )}
                      </div>
                      <div className="font-cond text-sm sm:text-base text-[#f5f1e6] leading-tight truncate">
                        {daily.title} · {dailyDone ? 'Completed today' : `+₹${daily.reward}`}
                      </div>
                    </div>
                  </button>
                </div>

                <p className="hidden sm:block mt-2.5 text-xs sm:text-sm text-[#c5cdc6] max-w-md leading-relaxed">
                  {selectedRoute.label} · {opts.weather === 'morning' ? 'Morning' : opts.weather === 'golden' ? 'Golden hour' : opts.weather === 'rain' ? 'Monsoon' : 'Night'} · {formatVehicleCc(opts.bike)}
                </p>
              </main>

              {/* Compact Quick-Resume Card */}
              <aside className="hidden lg:flex flex-col gap-2.5 absolute right-10 bottom-14 z-10 w-64 rounded-xl bg-[#101714]/90 border border-white/12 p-4 shadow-2xl backdrop-blur-sm">
                <div className="flex items-center justify-between font-cond text-[11px] font-bold tracking-[0.16em] text-[#e8c166]">
                  <span>QUICK RESUME</span>
                  <span className="text-[#5cd09d] tabular-nums">
                    {opts.cash < 0 ? `₹-${Math.abs(opts.cash)}` : `₹${opts.cash}`}
                  </span>
                </div>
                <div>
                  <div className="font-cond text-lg font-bold text-[#f5f1e6] leading-tight truncate">
                    {selectedRoute.label}
                  </div>
                  <div className="text-xs text-[#9aa59d] truncate mt-0.5">
                    {selectedRoute.from} → {selectedRoute.to} · {formatVehicleCc(opts.bike)}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-cond tracking-wider text-[#9aa59d] border-t border-white/10 pt-2">
                  <span>{opts.weather === 'morning' ? 'MORNING' : opts.weather === 'golden' ? 'DUSK' : opts.weather === 'rain' ? 'MONSOON' : 'NIGHT'} · {opts.free ? 'FREE' : 'TIMED'}</span>
                  <span className="tabular-nums">{Math.round((opts.totalMeters || 0) / 1000)} km total</span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    onClick={() => startRide(-1, false)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#be242c] hover:bg-[#d42f36] text-[#f5f1e6] font-cond text-sm font-bold tracking-wider transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> RESUME
                  </button>
                  <button
                    onClick={() => setModal('routes')}
                    className="px-3 py-2 rounded-lg bg-[#19241f] hover:bg-[#24332c] border border-white/10 text-[#f5f1e6] font-cond text-xs font-semibold tracking-wider transition-colors"
                  >
                    MAP
                  </button>
                </div>
              </aside>

              <footer className="px-5 sm:px-12 pb-2.5 sm:pb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[#b9c2ba]">
                <span>
                  Pushpa Raj Ride · Shift Mode by <strong className="text-[#e8c166] font-semibold">Siddhanth Kapoor</strong> · Remake by <strong className="text-[#5cd09d] font-semibold">Surya CS</strong>
                </span>
                <div className="flex items-center gap-4 font-cond text-xs sm:text-sm tracking-wider text-[#e8c166] tabular-nums">
                  {opts.rushBestMeters > 0 && <span>Rush best · {opts.rushBestMeters} m</span>}
                  {opts.cleanBestMs > 0 && <span>1 km best · {(opts.cleanBestMs / 1000).toFixed(2)} s</span>}
                </div>
              </footer>
            </div>
          )}
        </div>
      )}

      {/* IN-RIDE HUD */}
      {inRide && (
        <>
          {/* Top-right 5 circular ride tools (Camera, Kovai FM, Mute, Fullscreen, Pause) */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5">
            <button
              onClick={() => commitOpts({ view: opts.view === 'chase' ? 'helmet' : 'chase' })}
              title="Camera (C)"
              aria-label="Change camera"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#1b2722] flex items-center justify-center transition-colors shadow"
            >
              <Camera className="w-4 h-4 text-[#f5f1e6]" />
            </button>
            <button
              onClick={() => setModal('radio')}
              title="Kovai FM (M)"
              aria-label="Radio"
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors shadow ${
                radioPlaying
                  ? 'bg-[#be242c] text-[#f5f1e6] border-white/25'
                  : 'bg-[#101714]/88 border-white/12 hover:bg-[#1b2722] text-[#f5f1e6]'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              onClick={() => commitOpts({ muted: !opts.muted })}
              aria-label="Mute"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#1b2722] flex items-center justify-center transition-colors shadow"
            >
              {opts.muted ? <VolumeX className="w-4 h-4 text-[#f07177]" /> : <Volume2 className="w-4 h-4 text-[#f5f1e6]" />}
            </button>
            <button
              onClick={toggleFullscreen}
              title="Fullscreen (G)"
              aria-label="Fullscreen"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#1b2722] flex items-center justify-center transition-colors shadow"
            >
              <Maximize2 className="w-4 h-4 text-[#f5f1e6]" />
            </button>
            <button
              onClick={togglePause}
              title="Pause (Esc)"
              aria-label="Pause ride"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101714]/88 border border-white/12 hover:bg-[#1b2722] flex items-center justify-center transition-colors shadow"
            >
              <Pause className="w-4 h-4 text-[#f5f1e6]" />
            </button>
          </div>

          {!hudHidden && (
            <div className="absolute inset-0 z-10 pointer-events-none">
              {/* Top-left route navigator */}
              <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2">
                <div className="w-48 sm:w-60 bg-[#101714]/88 border border-white/12 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-lg">
                  <div className="font-cond text-[10px] sm:text-[11px] font-bold tracking-[0.14em] text-[#e8c166] uppercase truncate">
                    {hud.district}
                  </div>
                  <div className="flex items-center justify-between gap-2 font-cond text-base sm:text-lg font-semibold leading-tight mt-0.5 text-[#f5f1e6]">
                    <span className="flex items-center gap-1.5 truncate">
                      <Flag className="w-3.5 h-3.5 text-[#d9a843] shrink-0" />
                      {hud.destination}
                    </span>
                    <span className="text-[#e8c166] shrink-0 tabular-nums">{hud.distanceLabel}</span>
                  </div>
                  <div className="mt-1.5 sm:mt-2 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#d9a843] rounded-full transition-all duration-150"
                      style={{ width: `${Math.round(hud.progress * 100)}%` }}
                    />
                  </div>
                </div>

                {/* CRUISE & REAR quick buttons */}
                <div className="flex items-center gap-2 pointer-events-auto touch-none select-none">
                  <button
                    onClick={() => engineRef.current?.toggleCruise()}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-cond font-bold tracking-wider border transition-colors shadow ${
                      hud.cruise
                        ? 'bg-[#126b49] text-[#f5f1e6] border-[#5cd09d]/60'
                        : 'bg-[#101714]/88 text-[#f5f1e6] border-white/12 hover:bg-[#1b2722]'
                    }`}
                  >
                    CRUISE
                  </button>
                  <button
                    onPointerDown={() => { keysRef.current.rear = true; }}
                    onPointerUp={() => { keysRef.current.rear = false; }}
                    onPointerLeave={() => { keysRef.current.rear = false; }}
                    onPointerCancel={() => { keysRef.current.rear = false; }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-cond font-bold tracking-wider border transition-colors shadow ${
                      hud.rear
                        ? 'bg-[#be242c] text-[#f5f1e6] border-white/25'
                        : 'bg-[#101714]/88 text-[#f5f1e6] border-white/12 hover:bg-[#1b2722]'
                    }`}
                  >
                    REAR
                  </button>
                </div>

                {/* Dialogue / help banner */}
                {(hud.say || hud.help || hud.damage > 0) && (
                  <div className="max-w-xs space-y-1">
                    {hud.say && (
                      <div className="bg-[#101714]/92 border border-[#d9a843]/40 rounded-lg px-3 py-1.5 font-cond text-sm sm:text-base text-[#f5f1e6] shadow">
                        {hud.say}
                      </div>
                    )}
                    {hud.help && (
                      <div className="text-xs font-cond tracking-wide text-[#c5cdc6] bg-[#101714]/88 border border-white/10 px-3 py-1 rounded-lg w-fit shadow">
                        {hud.help}
                      </div>
                    )}
                    {hud.damage > 0 && (
                      <div
                        className={`text-[11px] font-cond font-semibold tracking-wider px-2.5 py-0.5 rounded-lg w-fit shadow border ${
                          hud.damage >= 80
                            ? 'text-[#f5f1e6] bg-[#7a161b]/95 border-[#d42f36] animate-pulse'
                            : hud.damage >= 50
                            ? 'text-[#f7e2a8] bg-[#36260d]/92 border-[#d9a843]/55'
                            : 'text-[#b9c2ba] bg-[#101714]/88 border-white/12'
                        }`}
                      >
                        {hud.damage >= 80
                          ? `CRITICAL ${hud.damage}% · Petrol bunk${hud.nextBunkDist !== null ? ` ${hud.nextBunkDist} m` : ' now!'}`
                          : hud.damage >= 50
                          ? `Bike damage ${hud.damage}% · Bunk${hud.nextBunkDist !== null ? ` ${hud.nextBunkDist} m` : ' ahead'}`
                          : `Bike damage ${hud.damage}%`}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Center-top mission objective */}
              {hud.objective && (
                <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 bg-[#101714]/92 border border-[#d9a843]/45 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 font-cond text-sm sm:text-lg tracking-wide text-[#f5f1e6] text-center whitespace-nowrap shadow-lg">
                  {hud.objective}
                </div>
              )}

              {/* 1 KM Clean Run HUD */}
              {hud.cleanRun && (
                <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 bg-[#101714]/90 border border-[#d9a843]/50 rounded-lg px-3 sm:px-4 py-1 sm:py-1.5 font-cond text-sm sm:text-lg tracking-wider text-[#e8c166] tabular-nums whitespace-nowrap shadow">
                  {hud.cleanHud}
                </div>
              )}

              {/* Free Ride wallet readout */}
              {hud.free && !hud.cleanRun && (
                <div className="absolute top-14 right-3 sm:top-16 sm:right-4 bg-[#101714]/88 border border-white/12 rounded-lg px-3 py-1 sm:py-1.5 font-cond tabular-nums shadow">
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap">
                    <span className="text-[#b9c2ba]">
                      Wallet <span className={hud.cash < 0 ? 'text-[#f07177]' : 'text-[#e8c166]'}>{hud.cash < 0 ? `₹-${Math.abs(hud.cash)}` : `₹${hud.cash}`}</span>
                    </span>
                    <span className={hud.netRide >= 0 ? 'text-[#5cd09d]' : 'text-[#f07177]'}>
                      Ride {hud.netRide >= 0 ? `+₹${hud.netRide}` : `−₹${Math.abs(hud.netRide)}`}
                    </span>
                  </div>
                  {hud.deductions && (
                    <div className="text-[10px] sm:text-[11px] text-[#f07177] text-right">{hud.deductions}</div>
                  )}
                </div>
              )}

              {/* Near-miss combo badge */}
              {hud.nearMissCombo > 0 && (
                <div className="absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 bg-[#101714]/94 border border-[#d9a843] rounded-lg px-3.5 py-1 text-center font-cond shadow-lg">
                  <div className="text-base sm:text-lg font-bold tracking-wider text-[#e8c166] tabular-nums">
                    NEAR MISS ×{hud.nearMissCombo}
                  </div>
                  <div className="h-1 w-24 bg-white/12 rounded overflow-hidden mt-0.5 mx-auto">
                    <div
                      className="h-full bg-[#d9a843]"
                      style={{ width: `${Math.min(100, (hud.nearMissTimer / 3.8) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Police chase warning badge */}
              {hud.policeChase > 0 && (
                <div className="absolute top-[74px] sm:top-[82px] left-1/2 -translate-x-1/2 bg-[#1f0c0d]/94 border border-[#d42f36] rounded-lg px-3.5 py-1 text-center font-cond whitespace-nowrap shadow">
                  <span className="text-sm sm:text-base font-bold tracking-wider text-[#f07177]">
                    {hud.policeWarn || 'POLICE PATROL'} · {Math.ceil(hud.policeChase)} s
                  </span>
                  <span className="ml-2 text-[11px] text-[#f5f1e6] hidden sm:inline">
                    Ease off to clear
                  </span>
                </div>
              )}

              {/* Compact Lane Radar (hidden during pit-stop menu) */}
              {!pitMenuOpen && hud.coffeeTime <= 0 && (
              <div
                aria-label="Lane radar"
                className="absolute right-3 sm:right-4 top-[42%] -translate-y-1/2 w-[50px] h-[88px] sm:w-[58px] sm:h-[104px] rounded-lg bg-[#0d1411]/88 border border-white/14 overflow-hidden shadow"
              >
                <div className="absolute inset-y-0 left-1/3 border-l border-dashed border-white/18" />
                <div className="absolute inset-y-0 left-2/3 border-l border-dashed border-white/18" />
                {hud.radar.map((blip, i) => {
                  const topPct = Math.max(2, Math.min(96, 84 - (blip.dz / 68) * 80));
                  const leftPct = Math.max(10, Math.min(90, 50 + blip.dx * 42));
                  if (blip.kind === 'signalRed' || blip.kind === 'signalGreen') {
                    return (
                      <div
                        key={`sig_${i}`}
                        className={`absolute inset-x-0 h-[3px] ${
                          blip.kind === 'signalRed' ? 'bg-[#d42f36]' : 'bg-[#2fb37c]'
                        }`}
                        style={{ top: `${topPct}%` }}
                      />
                    );
                  }
                  if (blip.kind === 'breaker') {
                    return (
                      <div
                        key={`br_${i}`}
                        className="absolute inset-x-1 h-[3px] bg-[#d9a843]/90 rounded-sm"
                        style={{ top: `${topPct}%` }}
                      />
                    );
                  }
                  if (blip.kind === 'event') {
                    return (
                      <div
                        key={`ev_${i}`}
                        className="absolute w-3.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#e8c166]"
                        style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                      />
                    );
                  }
                  const color =
                    blip.kind === 'oncoming'
                      ? 'bg-[#d42f36]'
                      : blip.kind === 'cow'
                      ? 'bg-[#e8c166]'
                      : blip.kind === 'police'
                      ? 'bg-[#4f9df5] ring-2 ring-[#d42f36]/80'
                      : 'bg-[#f5f1e6]';
                  const size = blip.kind === 'cow' || blip.kind === 'police' ? 'w-2.5 h-2.5' : 'w-2 h-2.5';
                  return (
                    <div
                      key={`b_${i}`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-[2px] ${size} ${color}`}
                      style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                    />
                  );
                })}
                <div
                  className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-b-[9px] border-l-transparent border-r-transparent border-b-[#d9a843]"
                  style={{ top: '84%' }}
                />
              </div>
              )}

              {/* Hold 2s progress pill when stopping at Coffee Shop or Petrol Bunk */}
              {(hud.coffeeHold > 0.05 || hud.refuelHold > 0.05) && !pitMenuOpen && (
                <div className="absolute top-[52%] left-1/2 -translate-x-1/2 bg-[#101714]/94 border border-[#d9a843]/55 rounded-xl px-4 py-2 text-center shadow-xl min-w-[200px]">
                  <div className="font-cond text-sm sm:text-base font-bold tracking-wider text-[#f5f1e6]">
                    {hud.coffeeHold > 0.05
                      ? `Coffee shop · ${Math.max(0, 2 - hud.coffeeHold).toFixed(1)} s`
                      : `Petrol bunk · ${Math.max(0, 2 - hud.refuelHold).toFixed(1)} s`}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-white/12 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#d9a843] rounded-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, ((hud.coffeeHold > 0.05 ? hud.coffeeHold : hud.refuelHold) / 2) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Petrol bunk refuelling banner */}
              {hud.refuelTime > 0 && hud.refuelCue && (
                <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 bg-[#101714]/94 border border-[#d9a843]/55 px-4 py-1.5 sm:py-2 rounded-lg font-cond text-base sm:text-lg text-[#f5f1e6] whitespace-nowrap flex items-center gap-2 shadow">
                  <Fuel className="w-4 h-4 text-[#d9a843]" />
                  <span>{hud.refuelCue}</span>
                </div>
              )}

              {/* Filter coffee / drink break caption */}
              {hud.coffeeTime > 0 && hud.coffeeCue && (
                <div className="absolute bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 bg-[#0e3425]/94 border border-[#5cd09d]/40 px-4 py-1.5 sm:py-2 rounded-lg font-cond text-base sm:text-lg text-[#f5f1e6] whitespace-nowrap shadow">
                  {hud.coffeeCue}
                </div>
              )}
            </div>
          )}

          {/* Bottom-left aligned column: Bunk distance + STRESS card cleanly above < > buttons */}
          <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 flex flex-col items-start gap-2 pointer-events-none">
            {!hudHidden && !pitMenuOpen && hud.nextBunkDist !== null && (
              <div
                className={`px-2.5 py-1 rounded-lg border font-cond text-[11px] sm:text-xs font-bold tracking-wider flex items-center gap-1.5 tabular-nums shadow ${
                  hud.fuel <= 18 || hud.damage >= 80
                    ? 'bg-[#7a161b]/94 border-[#d42f36] text-[#f5f1e6] animate-pulse'
                    : hud.fuel <= 35 || hud.damage >= 50
                    ? 'bg-[#36260d]/92 border-[#d9a843]/60 text-[#f7e2a8]'
                    : 'bg-[#101714]/88 border-white/12 text-[#b9c2ba]'
                }`}
              >
                <Fuel className={`w-3.5 h-3.5 ${hud.fuel <= 18 ? 'text-[#ff6b72]' : 'text-[#d9a843]'}`} />
                <span>{hud.nextBunkDist <= 8 ? 'AT PETROL BUNK' : `PETROL BUNK · ${hud.nextBunkDist} m`}</span>
              </div>
            )}
            {!hudHidden && !pitMenuOpen && (
              <div className="w-[158px] sm:w-[178px] h-[72px] sm:h-[78px] bg-[#101714]/90 border border-white/12 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col justify-between tabular-nums shadow-lg">
                <div className="flex items-center justify-between gap-2 font-cond text-[11px] sm:text-xs font-bold tracking-wider leading-none">
                  <span className={`flex items-center gap-1 ${hud.warning ? 'text-[#f07177]' : 'text-[#b9c2ba]'}`}>
                    <Activity className={`w-3.5 h-3.5 ${hud.warning ? 'text-[#d42f36]' : 'text-[#d9a843]'}`} />
                    <span>STRESS</span>
                    {hud.musicRelief && <Music className="w-3 h-3 text-[#5cd09d] ml-0.5" />}
                  </span>
                  <span className={`text-sm font-bold ${hud.warning ? 'text-[#f07177]' : 'text-[#f5f1e6]'}`}>
                    {hud.stress}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${stressColor}`}
                    style={{ width: `${hud.stress}%` }}
                  />
                </div>
                <div className="font-cond text-[11px] sm:text-xs text-[#b9c2ba] flex items-center justify-between gap-2 leading-none">
                  <span>{hud.time} · {formatVehicleCc(opts.bike)}</span>
                  <span className={`flex items-center gap-1 ${hud.fuel <= 18 ? 'text-[#f07177] font-bold' : 'text-[#5cd09d]'}`}>
                    <Fuel className={`w-3 h-3 ${hud.fuel <= 18 ? 'animate-pulse text-[#d42f36]' : ''}`} />
                    {Math.round(hud.fuel)}%
                  </span>
                </div>
              </div>
            )}

            {showTouchControls && (
              <MobileLeftControls
                bike={opts.bike}
                touchSize={opts.touchSize}
                gear={hud.gear}
                hornReady={hud.hornReady}
                wheelieActive={hud.wheelieActive}
                onHoldKey={holdKey}
                onHonk={() => engineRef.current?.honk()}
                onWheelie={(down) => { keysRef.current.wheelie = down; }}
              />
            )}
          </div>

          {/* Bottom-right aligned column: TRIP / SPEED card cleanly above controls */}
          <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end gap-1.5 pointer-events-none">
            {!hudHidden && !pitMenuOpen && opts.instruments && (
              <div className="w-[158px] sm:w-[178px] h-[72px] sm:h-[78px] bg-[#101714]/90 border border-white/12 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col justify-between tabular-nums shadow-lg">
                <div className="font-cond text-[10px] sm:text-[11px] font-bold tracking-widest text-[#e8c166] leading-none">
                  {hud.tripKm}
                </div>
                <div className="flex items-baseline gap-1.5 leading-none">
                  <span className="font-display italic text-[28px] sm:text-[34px] leading-none text-[#f5f1e6]">
                    {hud.speedKmh}
                  </span>
                  <span className="font-cond text-[10px] sm:text-xs text-[#9aa59d]">KM/H</span>
                  <span
                    className={`ml-auto self-center px-2 py-0.5 rounded-md font-cond text-xs sm:text-sm font-bold leading-none ${
                      hud.gear < 0 ? 'bg-[#be242c] text-[#f5f1e6]' : 'bg-[#d9a843] text-[#0a0f0d]'
                    }`}
                  >
                    {hud.gear < 0 ? 'R' : hud.gear === 0 ? 'N' : hud.gear}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${hud.wheelieActive ? 'bg-[#d42f36]' : 'bg-[#17835a]'}`}
                    style={{ width: `${Math.min(100, (hud.rpm / 8000) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Compact Wheelie Boost stamina gauge when active or recharging */}
            {!hudHidden && !pitMenuOpen && (hud.wheelieActive || hud.wheelieEnergy < 99) && (
              <div className="w-[158px] sm:w-[178px] bg-[#101714]/90 border border-[#d9a843]/40 rounded-lg px-2.5 py-1 flex items-center gap-2 font-cond shadow">
                <Flame className={`w-3.5 h-3.5 ${hud.wheelieActive ? 'text-[#d42f36] animate-pulse' : 'text-[#d9a843]'}`} />
                <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${hud.wheelieActive ? 'bg-[#d42f36]' : 'bg-[#d9a843]'}`}
                    style={{ width: `${hud.wheelieEnergy}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-[#e8c166] tabular-nums">{hud.wheelieEnergy}%</span>
              </div>
            )}

            {showTouchControls && (
              <MobileRightControls
                bike={opts.bike}
                touchSize={opts.touchSize}
                gear={hud.gear}
                hornReady={hud.hornReady}
                forceLandscape={forceLandscape}
                onHoldKey={holdKey}
                onHonk={() => engineRef.current?.honk()}
                onSteer={(val) => { keysRef.current.wheel = val; }}
              />
            )}
          </div>

          {/* Interactive Coffee Shop Menu Overlay */}
          {hud.coffeeMenuOpen && !modal && (
            <CoffeeMenu
              cash={hud.cash}
              stress={hud.stress}
              free={hud.free}
              onOrder={(drink) => engineRef.current?.orderCoffee(drink)}
              onClose={() => engineRef.current?.closeCoffeeMenu()}
            />
          )}

          {/* Interactive Petrol Bunk Menu Overlay */}
          {hud.refuelMenuOpen && !modal && (
            <PetrolMenu
              cash={hud.cash}
              fuelPct={hud.fuel}
              cc={hud.cc}
              damage={hud.damage}
              free={hud.free}
              onBuyFuel={(cost, targetPct) => engineRef.current?.buyFuel(cost, targetPct)}
              onRepair={(cost) => engineRef.current?.repairBike(cost)}
              onClose={() => engineRef.current?.closeRefuelMenu()}
            />
          )}
        </>
      )}

      {/* MODALS */}
      <GameModal
        modal={modal}
        opts={opts}
        summary={summary}
        inRide={inRide}
        radioPlaying={radioPlaying}
        trackName={trackName}
        onClose={() => setModal(inRide ? 'paused' : null)}
        onOpen={(id) => setModal(id)}
        onOpenCharacter={() => {
          setModal(null);
          if (inRideRef.current) engineRef.current?.setPaused(true);
          setCharacterOpen(true);
        }}
        onUpdateOpts={commitOpts}
        onToggleTilt={handleToggleTilt}
        onCycleWeather={cycleWeather}
        onStartMission={(i) => startRide(i, false)}
        onStartEndless={() => startRide(-1, false, { endless: true })}
        onStartDaily={() => startRide(-1, false, { daily: getDailyChallenge() })}
        onJumpCheckpoint={jumpCheckpoint}
        onRestart={() =>
          startRide(lastLaunchRef.current.level, lastLaunchRef.current.clean, {
            endless: lastLaunchRef.current.endless,
            daily: lastLaunchRef.current.daily,
            startS: lastLaunchRef.current.startS,
            route: lastLaunchRef.current.route,
          })
        }
        onQuit={quitToMenu}
        onResume={() => {
          setModal(null);
          engineRef.current?.setPaused(false);
        }}
        onNextMission={() => startRide(lastLaunchRef.current.level + 1, false)}
        onToggleRadio={toggleRadio}
        onNextTrack={nextTrack}
        onSelectTrack={selectTrack}
        onAddSongs={(files) => {
          soundEngine.addLocalFiles(files);
          setTrackName(soundEngine.tracks[soundEngine.index].name);
        }}
      />

      {/* SEPARATE 3D CHARACTER WARDROBE MENU (ALL OUTFITS FREE & UNLOCKED) */}
      <CharacterShowcase
        open={characterOpen}
        outfit={opts.outfit || 'emerald'}
        onSelectOutfit={(id) => commitOpts({ outfit: id })}
        onClose={() => {
          setCharacterOpen(false);
          if (inRideRef.current) setModal('paused');
        }}
        onStartRide={
          !inRide
            ? () => {
                setCharacterOpen(false);
                startRide(-1, false);
              }
            : undefined
        }
      />

      {/* START RIDE CHOOSER (Linear Coimbatore Routes 1-7) */}
      <ShiftModeModal
        mode="startRide"
        open={startRideModalOpen}
        onClose={() => setStartRideModalOpen(false)}
        onLaunch={(shift, weather, placeId) => {
          setStartRideModalOpen(false);
          const routeIdx = Math.max(0, Math.min(routes.length - 1, Number(placeId) || 0));
          const mappedWeather: WeatherMode =
            weather === 'morning'
              ? 'morning'
              : weather === 'monsoon'
              ? 'rain'
              : weather === 'night'
              ? 'night'
              : 'golden';
          commitOpts({ route: routeIdx, weather: mappedWeather, free: shift === 'free' });
          startRide(-1, false, { route: routeIdx });
        }}
      />

      {/* FULL SHIFT MODE (Enabled on Desktop, Android & iOS mobiles) */}
      {citySession && (
        <div className="absolute inset-0 z-30">
          <GandhipuramCityView onExit={() => setCitySession(null)} />
        </div>
      )}

      {/* SEPARATE 3D GARAGE SHOWCASE (YAMAHA RX 100, PUSHPA 2 AUTO-RICKSHAW & BIKES) */}
      <GarageShowcase
        open={garageOpen}
        opts={opts}
        onUpdateOpts={commitOpts}
        onClose={() => {
          setGarageOpen(false);
          if (inRideRef.current) setModal('paused');
        }}
        onStartRide={
          !inRide
            ? () => {
                setGarageOpen(false);
                startRide(-1, false);
              }
            : undefined
        }
      />
    </div>
  );
}
