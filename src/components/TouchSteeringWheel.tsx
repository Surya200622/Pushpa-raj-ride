import React, { useEffect, useRef, useState } from 'react';

interface TouchSteeringWheelProps {
  scale: number;
  forceLandscape: boolean;
  onSteer: (value: number) => void;
}

const MAX_WHEEL_DEG = 100;

export const TouchSteeringWheel: React.FC<TouchSteeringWheelProps> = ({
  scale,
  forceLandscape,
  onSteer,
}) => {
  const [deg, setDeg] = useState(0);
  const [active, setActive] = useState(false);
  const degRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const prevAngleRef = useRef(0);
  const prevPtRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const centerRef = useRef<{ cx: number; cy: number }>({ cx: 0, cy: 0 });
  const onSteerRef = useRef(onSteer);
  onSteerRef.current = onSteer;

  useEffect(() => {
    return () => {
      onSteerRef.current(0);
    };
  }, []);

  const releaseWheel = () => {
    pointerIdRef.current = null;
    degRef.current = 0;
    setActive(false);
    setDeg(0);
    onSteer(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    centerRef.current = { cx, cy };
    pointerIdRef.current = e.pointerId;
    prevAngleRef.current = Math.atan2(e.clientY - cy, e.clientX - cx);
    prevPtRef.current = { x: e.clientX, y: e.clientY };
    setActive(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const { cx, cy } = centerRef.current;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    let dDeg: number;
    if (dist >= 12) {
      const dRad = Math.atan2(
        Math.sin(angle - prevAngleRef.current),
        Math.cos(angle - prevAngleRef.current),
      );
      dDeg = (dRad * 180) / Math.PI;
    } else {
      const localDx = forceLandscape
        ? e.clientY - prevPtRef.current.y
        : e.clientX - prevPtRef.current.x;
      dDeg = localDx * 1.4;
    }

    prevAngleRef.current = angle;
    prevPtRef.current = { x: e.clientX, y: e.clientY };

    const nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, degRef.current + dDeg));
    degRef.current = nextDeg;
    setDeg(nextDeg);
    onSteer(Math.max(-1, Math.min(1, nextDeg / MAX_WHEEL_DEG)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    releaseWheel();
  };

  return (
    <div
      role="slider"
      aria-label="Steering wheel"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round((deg / MAX_WHEEL_DEG) * 100)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-[144px] h-[144px] sm:w-[164px] sm:h-[164px] pointer-events-auto touch-none select-none cursor-grab active:cursor-grabbing"
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'bottom right',
      }}
    >
      <div
        className="w-full h-full rounded-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.72)]"
        style={{
          transform: `rotate(${deg.toFixed(1)}deg)`,
          transition: active ? 'none' : 'transform 150ms ease-out',
        }}
      >
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible">
          {/* Outer dark frosted halo */}
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="rgba(16,23,20,0.55)"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.5"
          />

          {/* Three metallic spokes */}
          <path
            d="M 16 58 L 44 58 L 44 66 L 16 66 Z"
            fill="#25312b"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
          />
          <path
            d="M 76 58 L 104 58 L 104 66 L 76 66 Z"
            fill="#25312b"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
          />
          <path
            d="M 54 74 L 66 74 L 64 106 L 56 106 Z"
            fill="#25312b"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
          />

          {/* Main steering rim */}
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#141a17"
            strokeWidth="14"
          />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke={active ? '#d9a843' : 'rgba(245,241,230,0.22)'}
            strokeWidth="1.5"
          />
          <circle
            cx="60"
            cy="60"
            r="39"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          />

          {/* Top 12 o'clock center alignment stripe */}
          <rect
            x="56.5"
            y="6.5"
            width="7"
            height="15"
            rx="2"
            fill="#d9a843"
          />

          {/* Side ergonomic grip wraps */}
          <path
            d="M 15.5 46 A 46 46 0 0 0 15.5 74"
            fill="none"
            stroke="#be242c"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 104.5 46 A 46 46 0 0 1 104.5 74"
            fill="none"
            stroke="#be242c"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Center horn / Pushpa hub */}
          <circle
            cx="60"
            cy="60"
            r="17"
            fill="#101714"
            stroke="#d9a843"
            strokeWidth="2.2"
          />
          <circle cx="60" cy="60" r="12" fill="#be242c" />
          <text
            x="60"
            y="63.5"
            textAnchor="middle"
            fill="#f5f1e6"
            fontSize="9"
            fontWeight="800"
            fontFamily="Barlow Condensed, sans-serif"
            letterSpacing="0.8"
          >
            PR
          </text>
        </svg>
      </div>
    </div>
  );
};
