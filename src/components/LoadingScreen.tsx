import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, MapPin, Maximize2 } from 'lucide-react';

export const GAME_LOGO_URL = '/assets/pushpa-raj-logo.png';

export interface LoadingSlide {
  src: string;
  location: string;
  tamil: string;
  caption: string;
  position: string;
}

export const LOADING_SLIDES: LoadingSlide[] = [
  {
    src: '/assets/aistudio/Golden_Walk_Through_the_Logging_Forest_7aa61216.png',
    location: 'RED SANDERS TRAIL',
    tamil: 'மருதமலை காடு',
    caption: 'Heavy mist, dust tracks & timber convoys',
    position: 'object-[68%_18%]',
  },
  {
    src: '/assets/aistudio/Cinematic_Mountain_Valley_Sunset_Retreat_32f73f11.png',
    location: 'OOTY FOOTHILLS',
    tamil: 'ஊட்டி அடிவாரம்',
    caption: 'Sunset waterfalls, ridge climbs & night rain',
    position: 'object-[72%_18%]',
  },
  {
    src: '/assets/aistudio/Golden_Swagger_in_the_Dust_27fe5a98.png',
    location: 'MARUDHAMALAI GHAT',
    tamil: 'மருதமலை சாலை',
    caption: 'Weave past temple processions & street carts',
    position: 'object-[65%_16%]',
  },
  {
    src: '/assets/aistudio/Coimbatore_Streets__Ride_of_the_RX100_8c159405.png',
    location: 'COIMBATORE CITY',
    tamil: 'கோயம்புத்தூர்',
    caption: 'Ride the RX100 from Gandhipuram to Town Hall',
    position: 'object-[72%_20%]',
  },
];

const RIDE_TIPS = [
  'Hold Brake (S) at a standstill to paddle backwards in Reverse.',
  'Tap Horn (H) to clear crossing pedestrians and street cows.',
  'Press E or Shift for a Wheelie boost along open stretches.',
  'Pull into green filter coffee bays to calm traffic stress.',
  'Repairs unlock at 50% bike damage at any petrol bunk.',
];

interface LoadingScreenProps {
  routeLabel?: string;
  onWarmup?: () => void;
  onComplete: () => void;
  onRequestFullscreen: () => void;
}

const SLIDE_DURATION_MS = 2500;
const TOTAL_SHOWCASE_MS = SLIDE_DURATION_MS * LOADING_SLIDES.length; // 10s across 4 slides

const preloadedImages = new Map<string, HTMLImageElement>();
let preloadPromise: Promise<void> | null = null;

function decodeImage(url: string): Promise<void> {
  const existing = preloadedImages.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return typeof existing.decode === 'function'
      ? existing.decode().catch(() => {})
      : Promise.resolve();
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      preloadedImages.set(url, img);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

export function preloadLoadingAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;
  const urls = [GAME_LOGO_URL, ...LOADING_SLIDES.map((s) => s.src)];
  preloadPromise = Promise.all(urls.map(decodeImage)).then(() => {});
  return preloadPromise;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  routeLabel,
  onWarmup,
  onComplete,
  onRequestFullscreen,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const [logoFailed, setLogoFailed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const completedRef = useRef(false);
  const assetRatioRef = useRef(0);
  const warmedRef = useRef(false);

  const finishLoading = (fromUserGesture = false) => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (!warmedRef.current) {
      warmedRef.current = true;
      onWarmup?.();
    }
    setProgress(100);
    setExiting(true);
    window.setTimeout(() => onComplete(), fromUserGesture ? 220 : 300);
  };

  // Preload & decode all 4 uploaded artwork slides + transparent logo, and warm up 3D engine after first slide paints
  useEffect(() => {
    let cancelled = false;
    const urls = [GAME_LOGO_URL, ...LOADING_SLIDES.map((s) => s.src)];
    let loaded = 0;

    const bump = () => {
      if (cancelled) return;
      loaded += 1;
      assetRatioRef.current = Math.min(1, loaded / urls.length);
      if (loaded >= urls.length) {
        setAssetsReady(true);
      }
    };

    urls.forEach((url) => {
      void decodeImage(url).then(bump);
    });

    // Wait two animation frames + a short beat so slide 0 renders crisply before synchronous WebGL shader compilation
    let raf1 = 0;
    let raf2 = 0;
    let warmTimer = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        warmTimer = window.setTimeout(() => {
          if (cancelled || warmedRef.current) return;
          warmedRef.current = true;
          onWarmup?.();
        }, 280);
      });
    });

    const startTime = performance.now();
    const timer = window.setInterval(() => {
      if (cancelled || completedRef.current) return;
      const elapsed = performance.now() - startTime;
      const timeRatio = Math.min(1, elapsed / TOTAL_SHOWCASE_MS);
      const blended = Math.min(1, timeRatio * 0.8 + assetRatioRef.current * 0.2);
      const pct = Math.round(blended * 100);
      setProgress(pct);

      const nextSlide = Math.min(
        LOADING_SLIDES.length - 1,
        Math.floor(elapsed / SLIDE_DURATION_MS),
      );
      setActiveIdx((prev) => (prev === nextSlide ? prev : nextSlide));

      if (elapsed >= TOTAL_SHOWCASE_MS && (assetRatioRef.current >= 1 || elapsed >= TOTAL_SHOWCASE_MS + 1400)) {
        finishLoading(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(warmTimer);
      window.clearInterval(timer);
    };
  }, []);

  const currentSlide = LOADING_SLIDES[activeIdx] || LOADING_SLIDES[0];
  const tipText = RIDE_TIPS[activeIdx % RIDE_TIPS.length];

  return (
    <div
      className={`absolute inset-0 z-30 overflow-hidden bg-[#0a0f0d] transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Crossfading multi-image slideshow with subtle Ken Burns motion */}
      {LOADING_SLIDES.map((slide, idx) => {
        const isActive = idx === activeIdx;
        return (
          <div
            key={slide.src}
            className={`absolute inset-0 transition-opacity duration-300 ease-out ${
              isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
            }`}
          >
            {!failedSlides[idx] ? (
              <img
                src={slide.src}
                alt={slide.location}
                loading="eager"
                decoding="sync"
                referrerPolicy="no-referrer"
                onError={() => setFailedSlides((prev) => ({ ...prev, [idx]: true }))}
                className={`w-full h-full object-cover ${slide.position} ${
                  isActive ? 'ken-burns' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0a1310] via-[#10241c] to-[#261113]" />
            )}
          </div>
        );
      })}

      {/* Editorial dark forest-obsidian scrim matching the main menu */}
      <div
        className="absolute inset-0 z-[2] pointer-events-none"
        style={{
          background:
            'linear-gradient(96deg, rgba(6,9,8,0.94) 0%, rgba(9,14,11,0.78) 38%, rgba(9,13,11,0.18) 66%, rgba(6,9,8,0.34) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[44%] z-[2] pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(6,9,8,0.94) 0%, rgba(8,12,10,0.48) 55%, rgba(6,9,8,0) 100%)',
        }}
      />

      {/* Top bar matching Main Menu */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-3.5 sm:pt-6">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-cond tracking-[0.14em] text-[#f5f1e6]">
          <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d9a843]" />
          <span>{currentSlide.location}</span>
          <span className="opacity-40" aria-hidden="true">·</span>
          <span className="font-tamil text-[12px] sm:text-[13px] tracking-normal text-[#e8c166]">
            {currentSlide.tamil}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRequestFullscreen}
            aria-label="Enter fullscreen landscape"
            className="flex items-center gap-1.5 px-3 sm:px-3.5 h-8 sm:h-9 rounded-full bg-[#101714]/88 border border-white/14 hover:bg-[#19241f] hover:border-[#d9a843]/50 font-cond text-xs sm:text-sm tracking-wider text-[#f5f1e6] transition-colors shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#d9a843]" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
          <button
            onClick={() => finishLoading(true)}
            className="flex items-center gap-1 px-3.5 sm:px-4 h-8 sm:h-9 rounded-full bg-[#be242c] hover:bg-[#d42f36] border border-white/15 font-cond text-xs sm:text-sm font-bold tracking-wider text-[#f5f1e6] transition-colors shrink-0 shadow-lg"
          >
            <span>{assetsReady && progress >= 95 ? 'ENTER' : 'SKIP'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center-left Transparent Brand Logo matching Main Menu */}
      <div className="relative z-10 flex flex-col justify-center h-[calc(100%-156px)] sm:h-[calc(100%-184px)] px-5 sm:px-12 max-w-[60%] sm:max-w-xl">
        <div className="relative w-fit">
          {!logoFailed ? (
            <img
              src={GAME_LOGO_URL}
              alt="Pushpa Raj Ride"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="relative h-[clamp(96px,35cqh,255px)] w-auto max-w-full object-contain object-left select-none drop-shadow-[0_12px_28px_rgba(0,0,0,0.78)]"
            />
          ) : (
            <div className="relative font-display text-4xl sm:text-6xl text-[#f5f1e6] leading-none">
              <span className="block">PUSHPA RAJ</span>
              <span className="block text-[#d42f36]">RIDE</span>
            </div>
          )}
        </div>

        <p className="mt-2 sm:mt-3 font-cond text-sm sm:text-lg tracking-wider text-[#f5f1e6]/90 max-w-md leading-snug drop-shadow">
          {routeLabel ? `${routeLabel} · ${currentSlide.caption}` : currentSlide.caption}
        </p>
      </div>

      {/* Bottom Loading Bar */}
      <div className="absolute inset-x-0 bottom-0 z-10 px-5 sm:px-12 pb-3.5 sm:pb-6 flex items-end">
        <div className="flex-1 max-w-xl">
          <div className="flex items-center justify-between gap-3 mb-1.5 font-cond tabular-nums">
            <span className="text-[11px] sm:text-xs font-semibold tracking-[0.16em] text-[#e8c166] uppercase truncate">
              {assetsReady ? (routeLabel ? `Entering ${routeLabel}` : 'Ready to ride') : 'Loading route'} · {activeIdx + 1}/{LOADING_SLIDES.length}
            </span>
            <span className="text-sm sm:text-base font-bold text-[#f5f1e6]">
              {progress}%
            </span>
          </div>
          <div className="h-1.5 sm:h-2 w-full rounded-full bg-white/12 overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full transition-all duration-100 ease-out"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #be242c 0%, #d9a843 100%)',
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] sm:text-xs text-[#c5cdc6] truncate">
            {tipText}
          </p>
        </div>
      </div>
    </div>
  );
};
