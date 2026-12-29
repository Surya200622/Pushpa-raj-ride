import React from 'react';
import type { BikeCC, WeatherMode } from '../game/types';
import type { TimeOfDayId } from '../game/pushpaAutoSystems';

interface CockpitGlassOverlayProps {
  visible: boolean;
  bike: BikeCC;
  weather: WeatherMode;
  timeOfDay?: TimeOfDayId;
  inGameHour?: number;
  speedKmh: number;
  gear: number;
  steerAngle: number; // radians
  fareInr?: number;
}

/**
 * Photorealistic First-Person Windshield & Cockpit Overlay:
 * - Auto-Rickshaw: Exact wide trapezoidal steel A-pillars, open blue-striped monsoon side flaps,
 *   lush orange marigold garland with green mango leaves, right-side nimbu-mirchi charm,
 *   pink lower-left sticker, full dashboard shelf (red-LED digital meter, glowing sunset music phone,
 *   live rotating analog speedometer, mini sailboat painting, checkered cloth + HORN IS A LANGUAGE card),
 *   and sculpted khaki-cuffed driver hands gripping the chrome handlebar! Adapts seamlessly to Day vs Night!
 * - Pushpa 2 Pajero SUV: tinted windshield glass, A-pillars, rear-view mirror, infotainment skyline & Ganesha charm.
 * - Bikes & Scooters: curved polycarbonate helmet visor glass + sheen + rain streaks.
 */
export const CockpitGlassOverlay: React.FC<CockpitGlassOverlayProps> = ({
  visible,
  bike,
  weather,
  timeOfDay,
  speedKmh,
  gear,
  steerAngle,
  fareInr = 27,
}) => {
  if (!visible) return null;

  const isRain = weather === 'rain';
  const isNight = timeOfDay === 'night' || timeOfDay === 'dusk' || weather === 'night';
  const isSunset = timeOfDay === 'sunset';
  const steerDeg = Math.max(-42, Math.min(42, ((steerAngle * 180) / Math.PI) * 1.45));
  const speedoNeedleDeg = -125 + Math.min(250, (speedKmh / 80) * 250);

  const glassTint = isNight
    ? 'rgba(30, 48, 82, 0.08)'
    : isRain
    ? 'rgba(140, 178, 200, 0.12)'
    : 'rgba(210, 232, 248, 0.05)';

  // Authentic cabin interior light level: bright & warm in daytime, dark moody silhouette at night while screens/LEDs glow!
  const cabinFilter = isNight
    ? 'brightness(0.36) saturate(0.85)'
    : isSunset
    ? 'brightness(0.76) saturate(1.1) sepia(0.08)'
    : 'brightness(1.0) saturate(1.06)';

  const rainStreakLayer = isRain && (
    <div
      className="absolute inset-0 pointer-events-none opacity-45"
      style={{
        backgroundImage:
          'repeating-linear-gradient(106deg, rgba(225,245,255,0.28) 0px, rgba(225,245,255,0.28) 1px, transparent 1px, transparent 34px), radial-gradient(circle at 22% 32%, rgba(255,255,255,0.5) 0 2px, transparent 3px), radial-gradient(circle at 74% 44%, rgba(255,255,255,0.45) 0 2.5px, transparent 3.5px), radial-gradient(circle at 48% 20%, rgba(255,255,255,0.4) 0 1.8px, transparent 2.8px)',
      }}
    />
  );

  // === 1. PUSHPA 2 PAJERO SUV FIRST-PERSON WINDSHIELD GLASS & COCKPIT ===
  if (bike === 'pajero') {
    return (
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(118deg, rgba(255,255,255,0.14) 0%, ${glassTint} 26%, transparent 52%, rgba(255,255,255,0.06) 76%, ${glassTint} 100%)`,
            boxShadow: 'inset 0 0 90px rgba(0,0,0,0.42)',
          }}
        />
        {rainStreakLayer}

        {/* Top laminated sun-visor tint band */}
        <div
          className="absolute top-0 left-0 right-0 h-[10vh]"
          style={{
            background: 'linear-gradient(180deg, rgba(14,24,26,0.72) 0%, rgba(18,36,42,0.34) 70%, transparent 100%)',
          }}
        />

        {/* Interior Rear-View Mirror at Top-Center */}
        <div className="absolute top-[2.5vh] left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div className="w-1.5 h-[3vh] bg-[#16191b]" />
          <div className="w-[150px] sm:w-[210px] h-[36px] sm:h-[46px] rounded-xl bg-[#181d20] border-[3px] border-[#0e1113] shadow-2xl overflow-hidden flex items-center justify-center">
            <div
              className="w-full h-full opacity-75"
              style={{
                background: 'linear-gradient(180deg, #4b6174 0%, #7d6d5f 55%, #2b3035 100%)',
              }}
            />
          </div>
        </div>

        {/* Left & Right A-Pillars */}
        <div className="absolute top-0 bottom-0 left-0 w-[26px] sm:w-[44px] bg-gradient-to-r from-[#0d1012] via-[#1c2124] to-[#0e1113] skew-x-[7deg] -translate-x-3 shadow-2xl" />
        <div className="absolute top-0 bottom-0 right-0 w-[26px] sm:w-[44px] bg-gradient-to-l from-[#0d1012] via-[#1c2124] to-[#0e1113] -skew-x-[7deg] translate-x-3 shadow-2xl" />

        {isRain && (
          <>
            <div
              className="absolute bottom-[13vh] left-[28%] w-[24vw] h-[5px] bg-[#0f1214]/92 origin-left rounded-full"
              style={{ animation: 'wiperSweep 1.8s ease-in-out infinite' }}
            />
            <div
              className="absolute bottom-[13vh] left-[58%] w-[22vw] h-[5px] bg-[#0f1214]/92 origin-left rounded-full"
              style={{ animation: 'wiperSweep 1.8s ease-in-out infinite' }}
            />
          </>
        )}

        {/* Infotainment screen with twilight skyline wallpaper + Ganesha dash charm */}
        <div className="absolute bottom-[12.5vh] left-1/2 -translate-x-1/2 hidden sm:flex items-center gap-3">
          <div
            className="w-[116px] h-[52px] rounded-lg border-2 border-[#2a3038] overflow-hidden shadow-xl flex flex-col justify-between p-1.5"
            style={{ background: 'linear-gradient(180deg, #1b3648 0%, #c87b4e 62%, #181c24 100%)' }}
          >
            <span className="text-[8px] font-cond tracking-widest text-white/80">KOVAI · SKYWAY</span>
            <span className="text-[11px] font-display text-[#ffe89c] leading-none">{speedKmh} km/h</span>
          </div>
          <div className="w-6 h-7 rounded-t-full rounded-b bg-gradient-to-b from-[#fb923c] to-[#c2410c] border border-[#fde047]/70 shadow-lg flex items-center justify-center text-[10px]">
            🙏
          </div>
        </div>

        {/* Bottom Sculpted SUV Dashboard & Live Turning Steering Wheel */}
        <div className="absolute bottom-0 left-0 right-0 h-[14vh] min-h-[78px] bg-gradient-to-t from-[#090b0d] via-[#181c20] to-[#23282e] border-t-2 border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.65)]">
          <div className="absolute top-2.5 right-[22%] sm:right-[28%] px-4 py-1.5 rounded-xl bg-black/80 border border-[#f6c927]/35 flex items-center gap-3">
            <span className="font-display text-xl sm:text-2xl text-[#f6c927] tabular-nums leading-none">{speedKmh}</span>
            <span className="font-cond text-[10px] text-white/60 uppercase">KM/H</span>
            <span className="px-2 py-0.5 rounded bg-[#c4242c] font-cond text-xs font-black text-white">
              {gear < 0 ? 'R' : gear === 0 ? 'N' : gear}
            </span>
          </div>
          <div
            className="absolute -bottom-[52px] right-[18%] sm:right-[24%] w-[165px] h-[165px] sm:w-[210px] sm:h-[210px] rounded-full border-[14px] sm:border-[18px] border-[#15181b] shadow-2xl flex items-center justify-center transition-transform duration-75"
            style={{ transform: `rotate(${steerDeg}deg)` }}
          >
            <div className="w-full h-[10px] bg-[#1c2024] rounded-full flex items-center justify-center">
              <div className="w-11 h-11 rounded-full bg-[#111315] border-2 border-[#f6c927] flex items-center justify-center font-cond text-[9px] font-black text-[#e02828]">
                P2
              </div>
            </div>
            <div className="absolute bottom-0 w-[12px] h-1/2 bg-[#1c2024]" />
          </div>
        </div>
      </div>
    );
  }

  // === 2. EXACT MUMBAI-AUTO–STYLE FIRST-PERSON AUTO-RICKSHAW WINDSHIELD, FRAME & COCKPIT ===
  if (bike === 'auto') {
    const marigoldColors = ['#f59e0b', '#ea580c', '#fb923c', '#d97706', '#f97316'];
    const leafPositions = [1, 5, 9, 13, 17, 21, 25];

    return (
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
        {/* Subtle curved laminated glass reflection */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(120deg, rgba(255,255,255,0.08) 0%, ${glassTint} 30%, transparent 58%, rgba(255,255,255,0.05) 82%)`,
          }}
        />
        {rainStreakLayer}

        {/* === EXTERIOR FRAME: Curved Canopy Brow + Trapezoidal Flared Black Steel A-Pillars + Blue Monsoon Flaps === */}
        <svg
          viewBox="0 0 1280 720"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          style={{ filter: cabinFilter }}
        >
          {/* Open Side Monsoon Blue-Striped Flaps with Red Trim (Top-Left & Top-Right edges!) */}
          <polygon points="0,0 135,0 175,86 0,126" fill="#16427a" opacity="0.96" />
          <line x1="0" y1="126" x2="175" y2="86" stroke="#c82828" strokeWidth="7" />
          <line x1="0" y1="62" x2="152" y2="32" stroke="#1e569e" strokeWidth="6" opacity="0.6" />

          <polygon points="1280,0 1125,0 1078,96 1280,148" fill="#16427a" opacity="0.96" />
          <line x1="1280" y1="148" x2="1078" y2="96" stroke="#c82828" strokeWidth="7" />
          <line x1="1280" y1="74" x2="1102" y2="36" stroke="#1e569e" strokeWidth="6" opacity="0.6" />

          {/* Wide Trapezoidal Black Steel Left & Right Windshield A-Pillars flaring outward! */}
          <polygon points="118,0 144,0 282,598 256,598" fill="#181b20" />
          <polygon points="140,0 146,0 284,598 278,598" fill="#323842" opacity="0.55" />

          <polygon points="1116,0 1144,0 1002,598 974,598" fill="#181b20" />
          <polygon points="1114,0 1120,0 978,598 972,598" fill="#323842" opacity="0.55" />

          {/* Top Curved Dark Canvas Canopy Header */}
          <path d="M0,0 L1280,0 L1280,28 Q640,56 0,28 Z" fill="#111317" />

          {/* Lower Black Cowl Shelf Base */}
          <path d="M0,642 Q640,572 1280,624 L1280,720 L0,720 Z" fill="#15181c" />
          <path d="M0,642 Q640,572 1280,624" stroke="#2c3138" strokeWidth="6" fill="none" />

          {/* Right-Side White & Red Checkered Cloth laid across dashboard shelf */}
          <g clipPath="url(#clothClip)">
            <defs>
              <clipPath id="clothClip">
                <polygon points="902,608 1175,612 1265,720 892,720" />
              </clipPath>
            </defs>
            <polygon points="902,608 1175,612 1265,720 892,720" fill="#f2ece4" />
            {[626, 654, 682, 706].map((yy) => (
              <line key={`h${yy}`} x1="880" y1={yy} x2="1270" y2={yy + 8} stroke="#b83b3b" strokeWidth="5" opacity="0.72" />
            ))}
            {[938, 982, 1028, 1076, 1124, 1172].map((xx) => (
              <line key={`v${xx}`} x1={xx} y1="600" x2={xx + 42} y2="725" stroke="#b83b3b" strokeWidth="5" opacity="0.72" />
            ))}
          </g>

          {/* Lower-Left Cute Pink Flower Sticker on Windshield Glass! */}
          <g transform="translate(340, 502) scale(0.9)">
            {[0, 60, 120, 180, 240, 300].map((ang) => (
              <ellipse
                key={ang}
                cx="0"
                cy="-10"
                rx="6"
                ry="8"
                fill="#f472b6"
                transform={`rotate(${ang})`}
                opacity="0.92"
              />
            ))}
            <circle cx="0" cy="0" r="5" fill="#fde047" />
          </g>
        </svg>

        {/* === TOP LUSH MARIGOLD GARLAND + GREEN MANGO LEAVES (TORAN) === */}
        <svg
          viewBox="0 0 1280 140"
          preserveAspectRatio="none"
          className="absolute top-0 left-0 right-0 w-full h-[14vh] min-h-[78px]"
          style={{ filter: cabinFilter }}
        >
          <path d="M120,16 Q640,68 1150,16" stroke="#3a2810" strokeWidth="3" fill="none" />
          {leafPositions.map((idx) => {
            const x = 140 + (idx / 26) * 990;
            const t = (x - 140) / 990;
            const y = 18 + Math.sin(t * Math.PI) * 34;
            return (
              <path
                key={`leaf${idx}`}
                d={`M${x},${y} Q${x - 12},${y + 28} ${x - 2},${y + 58} Q${x + 12},${y + 28} ${x},${y} Z`}
                fill="#1d6b2e"
                stroke="#11451c"
                strokeWidth="1.5"
              />
            );
          })}
          {Array.from({ length: 28 }).map((_, i) => {
            const t = i / 27;
            const x = 128 + t * 1024;
            const y = 14 + Math.sin(t * Math.PI) * 34 + (i % 2 === 0 ? -4 : 5);
            const r = 20 + (i % 3) * 4;
            return (
              <g key={`mg${i}`} transform={`translate(${x}, ${y})`}>
                <circle r={r} fill={marigoldColors[i % marigoldColors.length]} />
                <circle r={r * 0.72} fill={marigoldColors[(i + 2) % marigoldColors.length]} opacity="0.85" />
                <circle r={r * 0.42} fill="#fbbf24" opacity="0.7" />
              </g>
            );
          })}
        </svg>

        {/* === RIGHT-SIDE HANGING NIMBU-MIRCHI (Yellow Lemon + Leaves + Red/Green Chilies) === */}
        <svg
          viewBox="0 0 110 210"
          className="absolute top-[7vh] right-[27%] w-[64px] sm:w-[86px] h-auto"
          style={{ filter: cabinFilter }}
        >
          <line x1="55" y1="0" x2="55" y2="34" stroke="#e5e0c8" strokeWidth="2.5" />
          <ellipse cx="55" cy="54" rx="22" ry="26" fill="#facc15" stroke="#ca8a04" strokeWidth="2" />
          <ellipse cx="48" cy="46" rx="6" ry="10" fill="#fef08a" opacity="0.65" />
          <path d="M55,80 Q32,126 30,178 Q56,144 55,80 Z" fill="#166534" />
          <path d="M55,82 Q78,128 76,176 Q54,142 55,82 Z" fill="#15803d" />
          <path d="M55,90 Q66,138 60,188 Q50,152 55,90 Z" fill="#16a34a" />
          <path d="M62,130 Q84,158 78,186 Q68,168 62,130 Z" fill="#dc2626" />
        </svg>

        {/* === SINGLE CENTER WIPER BLADE (sweeps ONLY in rain!) === */}
        {isRain && (
          <div
            className="absolute top-[7.5vh] left-1/2 -translate-x-1/2 w-[5px] h-[34vh] bg-[#101318]/90 origin-top rounded-full"
            style={{ animation: 'autoWiperSweep 1.65s ease-in-out infinite' }}
          />
        )}

        {/* === DASHBOARD PROPS (Digital Fare Meter, Sunset Music Phone, Live Analog Speedo, Sailboat Picture, HORN IS A LANGUAGE Card) === */}
        <div className="absolute bottom-0 left-0 right-0 h-[28vh] min-h-[150px] flex items-end justify-center">
          {/* 1. Black Digital Fare Meter Box (Left) — lifted cleanly above bottom hint bar! */}
          <div
            className="absolute left-[14%] sm:left-[17%] bottom-[6.2vh] w-[96px] sm:w-[144px] h-[64px] sm:h-[82px] rounded-md bg-gradient-to-b from-[#2f353d] via-[#171a1f] to-[#0f1114] border-2 border-[#383e47] shadow-2xl p-2 flex flex-col justify-between"
            style={{ filter: isNight ? 'brightness(0.95)' : undefined }}
          >
            <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-mono text-[#ff3b30] tracking-wider">
              <span className="font-tamil">மீட்டர்</span>
              <span>FOR HIRE</span>
            </div>
            <div className="flex items-center justify-end pr-1">
              <span
                className="font-mono text-lg sm:text-2xl font-black tracking-widest text-[#ff3b30]"
                style={{ textShadow: '0 0 10px rgba(255,59,48,0.85)' }}
              >
                ₹{fareInr}
              </span>
            </div>
            <div className="w-2.5 h-1.5 rounded-sm bg-[#ff3b30] shadow-[0_0_6px_#ff3b30]" />
          </div>

          {/* 2. Mounted Horizontal Smartphone (Sunset Album Cover + Music Bar) — clearly left of hand! */}
          <div className="hidden sm:flex absolute left-[28.5%] bottom-[11.5vh] w-[108px] h-[54px] rounded-lg bg-[#111317] border-[3px] border-[#252930] shadow-2xl overflow-hidden items-center gap-1.5 p-1">
            <div
              className="w-[40px] h-full rounded shrink-0"
              style={{
                background: 'linear-gradient(180deg, #ff7e5f 0%, #feb47b 55%, #6b2142 100%)',
                boxShadow: 'inset 0 0 8px rgba(255,180,90,0.6)',
              }}
            />
            <div className="flex-1 flex flex-col justify-between h-full py-0.5 pr-0.5">
              <div className="text-[7px] font-cond font-bold text-[#ffe89c] tracking-wider uppercase truncate">
                KOVAI FM · 91.9
              </div>
              <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full w-2/3 bg-[#f6c927]" />
              </div>
              <div className="text-[6px] text-white/65 tracking-widest">◄  ❚❚  ►</div>
            </div>
          </div>

          {/* 3. Center Round White-Faced Analog Speedometer with LIVE rotating red needle — clearly above handlebar! */}
          <div
            className="absolute left-1/2 -translate-x-1/2 bottom-[14.2vh] w-[66px] h-[66px] sm:w-[86px] sm:h-[86px] rounded-full border-[5px] border-[#23272e] shadow-2xl flex items-center justify-center"
            style={{
              background: isNight
                ? 'radial-gradient(circle, #c8d2dc 0%, #8c96a4 85%, #4a525e 100%)'
                : 'radial-gradient(circle, #ffffff 0%, #e5e7eb 88%, #9ca3af 100%)',
              boxShadow: isNight ? '0 0 18px rgba(255,235,190,0.3)' : undefined,
            }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {Array.from({ length: 9 }).map((_, idx) => {
                const a = (-125 + idx * 31.25) * (Math.PI / 180);
                const x1 = 50 + Math.sin(a) * 34;
                const y1 = 50 - Math.cos(a) * 34;
                const x2 = 50 + Math.sin(a) * 43;
                const y2 = 50 - Math.cos(a) * 43;
                return (
                  <line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={idx >= 6 ? '#dc2626' : '#111827'}
                    strokeWidth={idx % 2 === 0 ? 3.5 : 2}
                  />
                );
              })}
              <g transform={`rotate(${speedoNeedleDeg} 50 50)`} style={{ transition: 'transform 120ms linear' }}>
                <polygon points="48,54 52,54 50,14" fill="#dc2626" />
              </g>
              <circle cx="50" cy="50" r="7" fill="#181b20" />
              <circle cx="50" cy="50" r="3" fill="#dc2626" />
            </svg>
          </div>

          {/* 4. Small Wooden-Framed Sailboat Picture beside Speedometer — clearly visible right of right hand! */}
          <div
            className="hidden md:flex absolute left-[63.5%] bottom-[13vh] w-[52px] h-[48px] rounded-sm border-[4px] border-[#d9933c] shadow-xl overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #93c5fd 0%, #bfdbfe 52%, #1d4ed8 55%, #1e3a8a 100%)',
              filter: cabinFilter,
            }}
          >
            <svg viewBox="0 0 40 36" className="w-full h-full">
              <polygon points="14,22 26,22 23,26 17,26" fill="#7c2d12" />
              <polygon points="20,6 20,21 11,21" fill="#f8fafc" />
              <polygon points="21,10 21,21 28,21" fill="#ef4444" />
            </svg>
          </div>

          {/* 5. Upright Printed Sign on Right Checkered Shelf: அமைதி காக்க / HORN IS A LANGUAGE */}
          <div
            className="absolute right-[13%] sm:right-[15%] bottom-[11vh] px-3 py-1.5 rounded-sm bg-[#fff8ee] border-2 border-[#d8361f] shadow-xl flex flex-col items-center rotate-[1deg]"
            style={{ filter: cabinFilter }}
          >
            <span className="font-tamil text-[11px] sm:text-xs font-bold text-[#c81e1e] leading-none">
              அமைதி காக்க
            </span>
            <span className="font-cond text-[9px] sm:text-[10px] font-black tracking-[0.14em] text-[#7f1d1d] uppercase mt-0.5 whitespace-nowrap">
              HORN IS A LANGUAGE
            </span>
          </div>

          {/* 6. LIVE SCULPTED PUSHPA RAJ HANDS & CHROME AUTO HANDLEBAR (rotates gently with steering!) */}
          <svg
            viewBox="0 0 700 180"
            className="absolute -bottom-[10px] left-1/2 w-[500px] sm:w-[680px] h-auto"
            style={{
              transform: `translateX(-50%) rotate(${steerDeg * 0.28}deg)`,
              transformOrigin: '50% 90%',
              transition: 'transform 80ms linear',
              filter: cabinFilter,
            }}
          >
            <rect x="330" y="96" width="40" height="90" rx="6" fill="#181b20" />
            <rect x="195" y="64" width="310" height="22" rx="10" fill="url(#chromeBar)" />
            <defs>
              <linearGradient id="chromeBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="45%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <rect x="165" y="61" width="90" height="28" rx="12" fill="#181b20" />
            <rect x="445" y="61" width="90" height="28" rx="12" fill="#181b20" />
            <circle cx="268" cy="75" r="6" fill="#f97316" />
            <circle cx="432" cy="75" r="6" fill="#ef4444" />
            <rect x="316" y="56" width="68" height="44" rx="14" fill="#232830" stroke="#475569" strokeWidth="2" />
            <path d="M98,180 L176,82 L222,102 L166,180 Z" fill="#a86d42" />
            <path d="M84,180 L132,126 L180,152 L144,180 Z" fill="#b49a68" />
            <path d="M168,78 Q210,50 248,66 Q256,88 228,108 L184,108 Q160,96 168,78 Z" fill="#b57649" stroke="#7c4723" strokeWidth="2" />
            <path d="M602,180 L524,82 L478,102 L534,180 Z" fill="#a86d42" />
            <path d="M616,180 L568,126 L520,152 L556,180 Z" fill="#b49a68" />
            <path d="M532,78 Q490,50 452,66 Q444,88 472,108 L516,108 Q540,96 532,78 Z" fill="#b57649" stroke="#7c4723" strokeWidth="2" />
          </svg>
        </div>
      </div>
    );
  }

  // === 3. MOTORCYCLES & SCOOTERS — REAL HELMET VISOR & WINDSCREEN GLASS ===
  return (
    <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden select-none">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(8,14,18,0.62) 100%), linear-gradient(122deg, rgba(255,255,255,0.14) 0%, ${glassTint} 25%, transparent 48%, rgba(255,255,255,0.06) 76%)`,
        }}
      />
      {rainStreakLayer}

      <div
        className="absolute top-0 left-0 right-0 h-[11vh]"
        style={{
          background: 'linear-gradient(180deg, rgba(10,12,14,0.88) 0%, rgba(16,22,26,0.42) 60%, transparent 100%)',
        }}
      />
      <div className="absolute top-[11vh] right-6 px-2 py-0.5 rounded bg-black/35 border border-[#f6c927]/35 font-cond text-[10px] font-bold tracking-[0.18em] text-[#ffe170]/75 uppercase">
        PUSHPA · {bike === 125 ? 'SCOOTER' : `${bike}CC`}
      </div>
      <div
        className="absolute bottom-0 left-0 right-0 h-[9vh] min-h-[52px]"
        style={{
          background: 'linear-gradient(0deg, rgba(10,12,14,0.92) 0%, rgba(16,18,20,0.52) 65%, transparent 100%)',
        }}
      >
        <div
          className="mx-auto mt-1 w-fit flex items-center gap-10 sm:gap-14 transition-transform duration-75"
          style={{ transform: `rotate(${steerDeg * 0.35}deg)` }}
        >
          <div className="w-[56px] sm:w-[82px] h-[11px] rounded-full bg-[#181b1f] border border-white/15" />
          <div className="w-[10px] h-[10px] rounded-full bg-[#f6c927]/70" />
          <div className="w-[56px] sm:w-[82px] h-[11px] rounded-full bg-[#181b1f] border border-white/15" />
        </div>
      </div>
    </div>
  );
};
