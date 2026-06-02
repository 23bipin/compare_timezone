"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { getSunriseSunset } from "@/lib/timezoneUtils";
import type { VisionMode } from "@/lib/visionMode";

interface ClockTime {
  hours: number;
  minutes: number;
  seconds: number;
}

interface AnalogClockProps {
  time: ClockTime;
  onDrag?: (newTime: ClockTime) => void;
  darkMode: boolean;
  clockTheme: "classic" | "dark";
  showBusiness: boolean;
  showSunRing: boolean;
  lat: number;
  lng: number;
  timezone: string;
  visionMode?: VisionMode;
  /** When true the city is on the night side — use light palette regardless of theme. */
  isNight?: boolean;
  /** When true, keep handles and 24 hr labels dark even in dark/evening mode. */
  darkHandles?: boolean;
}

const SIZE = 323;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = SIZE / 2 - 10;

// AM/PM boundary at 60% of R; ±5% hysteresis band prevents flickering at the edge
const AMPM_THRESH = 0.60;
const AMPM_HYST   = 0.05;

function timeToAngleDeg(h: number, m: number, s: number, isHour: boolean): number {
  if (isHour) return ((h % 12) + m / 60 + s / 3600) * 30;
  return (m + s / 60) * 6;
}

function polarToXY(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

function getAngleFromCenter(cx: number, cy: number, mx: number, my: number): number {
  const dx = mx - cx;
  const dy = my - cy;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return ((angle % 360) + 360) % 360;
}

function describeArc(r: number, startDeg: number, endDeg: number): string {
  const start = polarToXY(startDeg, r);
  const end = polarToXY(endDeg, r);
  let diff = endDeg - startDeg;
  if (diff < 0) diff += 360;
  if (diff === 0) return "";
  const largeArc = diff > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function clamp01(t: number) {
  return Math.max(0, Math.min(1, t));
}

export default function AnalogClock({
  time,
  onDrag,
  darkMode,
  clockTheme,
  showBusiness,
  showSunRing,
  lat,
  lng,
  visionMode = "default",
  isNight = false,
  darkHandles = false,
}: AnalogClockProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<"hour" | "minute" | null>(null);
  // Resolved AM/PM zone — updated continuously throughout the drag
  const dragZoneRef = useRef<"am" | "pm" | null>(null);

  const timeRef = useRef(time);
  const onDragRef = useRef(onDrag);
  const wheelAccumRef = useRef(0);
  timeRef.current = time;
  onDragRef.current = onDrag;

  // Pointer's radial distance as fraction of R while dragging the hour hand.
  // null when not dragging. Drives the smooth AM/PM visual blend.
  const [dragFrac, setDragFrac] = useState<number | null>(null);

  // Colour palette
  const useLightPalette = !isNight && clockTheme !== "dark" && !darkMode;
  const faceColor = useLightPalette ? "rgba(255,255,255,0.18)" : "rgba(15,23,42,0.22)";
  const borderColor = useLightPalette ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.22)";
  const handColor = darkMode ? "#ffffff" : "#1f2937";
  const textColor = useLightPalette ? "#374151" : "#94a3b8";
  const text24Color = darkMode ? "rgba(255,255,255,0.85)" : "rgba(0,0,0,0.70)";
  const centerDotColor = darkMode ? "#ffffff" : "#1f2937";

  // Stable drag handler — reads latest values through refs.
  // setDragFrac is a stable React setter, safe to call from a [] closure.
  const handleMouseMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!draggingRef.current) return;
    const onDragFn = onDragRef.current;
    if (!onDragFn) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    let clientX: number, clientY: number;
    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    const x = (clientX - rect.left) * (SIZE / rect.width);
    const y = (clientY - rect.top) * (SIZE / rect.height);
    const angle = getAngleFromCenter(CX, CY, x, y);
    const t = timeRef.current;

    if (draggingRef.current === "hour") {
      const dist = Math.sqrt((x - CX) ** 2 + (y - CY) ** 2);
      const frac = dist / R;

      // Apply hysteresis: only commit the zone switch once the pointer clears the band
      if (frac > AMPM_THRESH + AMPM_HYST) {
        dragZoneRef.current = "pm";
      } else if (frac < AMPM_THRESH - AMPM_HYST) {
        dragZoneRef.current = "am";
      }
      // Pointer inside the band → keep current zone (no change to dragZoneRef.current).
      // Guard: initialise if startDrag couldn't compute position (e.g. svgRef not ready).
      if (dragZoneRef.current === null) {
        dragZoneRef.current = frac > AMPM_THRESH ? "pm" : "am";
      }

      // Update visual blend state — triggers smooth label re-render
      setDragFrac(frac);

      const pm = dragZoneRef.current === "pm";
      const h12 = (angle / 30) % 12;
      const wholeH = (pm ? Math.floor(h12) + 12 : Math.floor(h12)) % 24;
      const minutes = Math.round((h12 % 1) * 60) % 60;
      onDragFn({ hours: wholeH, minutes, seconds: 0 });
    } else {
      // Minute drag — unchanged
      const rawMin = angle / 6;
      const minutes = Math.floor(rawMin) % 60;
      const seconds = Math.round((rawMin % 1) * 60) % 60;
      onDragFn({ hours: t.hours, minutes, seconds });
    }
  }, []);

  const stopDrag = useCallback(() => {
    draggingRef.current = null;
    dragZoneRef.current = null;
    setDragFrac(null);
    window.removeEventListener("mousemove", handleMouseMove);
    window.removeEventListener("mouseup", stopDrag);
    window.removeEventListener("touchmove", handleMouseMove);
    window.removeEventListener("touchend", stopDrag);
  }, [handleMouseMove]);

  const startDrag = useCallback(
    (type: "hour" | "minute") => (e: React.MouseEvent | React.TouchEvent) => {
      if (!onDragRef.current) return;
      e.preventDefault();
      draggingRef.current = type;

      if (type === "hour") {
        const svg = svgRef.current;
        if (svg) {
          const rect = svg.getBoundingClientRect();
          const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
          const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
          const x = (clientX - rect.left) * (SIZE / rect.width);
          const y = (clientY - rect.top) * (SIZE / rect.height);
          const dist = Math.sqrt((x - CX) ** 2 + (y - CY) ** 2);
          const frac = dist / R;
          // No hysteresis on initial click — commit immediately
          dragZoneRef.current = frac > AMPM_THRESH ? "pm" : "am";
          setDragFrac(frac);
        }
      } else {
        dragZoneRef.current = null;
      }

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", stopDrag);
      window.addEventListener("touchmove", handleMouseMove, { passive: false });
      window.addEventListener("touchend", stopDrag);
    },
    [handleMouseMove, stopDrag]
  );

  // Mouse-wheel: 1 minute per standard scroll notch
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!onDragRef.current) return;
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 30;
      if (e.deltaMode === 2) delta *= 600;
      wheelAccumRef.current -= delta;
      const minutesChange = Math.trunc(wheelAccumRef.current / 100);
      if (minutesChange !== 0) {
        wheelAccumRef.current -= minutesChange * 100;
        const t = timeRef.current;
        const total = ((t.hours * 60 + t.minutes + minutesChange) % 1440 + 1440) % 1440;
        onDragRef.current({ hours: Math.floor(total / 60), minutes: total % 60, seconds: 0 });
      }
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  useEffect(() => {
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopDrag);
      window.removeEventListener("touchmove", handleMouseMove);
      window.removeEventListener("touchend", stopDrag);
    };
  }, [handleMouseMove, stopDrag]);

  const hourAngle = timeToAngleDeg(time.hours, time.minutes, time.seconds, true);
  const minuteAngle = timeToAngleDeg(time.hours, time.minutes, time.seconds, false);

  const hourTip = polarToXY(hourAngle, R * 0.55);
  const hourBase = polarToXY(hourAngle + 180, R * 0.12);
  const minuteTip = polarToXY(minuteAngle, R * 0.78);
  const minuteBase = polarToXY(minuteAngle + 180, R * 0.12);

  const secondAngle = time.seconds * 6;
  const secondTip = polarToXY(secondAngle, R * 0.84);
  const secondBase = polarToXY(secondAngle + 180, R * 0.07);

  const isAchrom = visionMode === "achromatopsia";
  const secondHandColor = isAchrom ? handColor : "var(--second-hand)";
  const secondHandWidth = isAchrom ? "1.5" : "2";

  const businessStart = 9 * 30;
  const businessEnd = 17 * 30;

  const [sunriseDeg, setSunriseDeg] = useState(0);
  const [sunsetDeg, setSunsetDeg] = useState(0);
  useEffect(() => {
    const data = getSunriseSunset(lat, lng, new Date());
    setSunriseDeg(data.sunrise * 30);
    setSunsetDeg(data.sunset * 30);
  }, [lat, lng]);

  // 12-hour markers with 24-hour secondary labels in the outer bezel ring
  const hourMarkers = Array.from({ length: 12 }, (_, i) => {
    const angle = i * 30;
    const outer = polarToXY(angle, R * 0.92);
    const inner = polarToXY(angle, R * 0.82);
    const labelPos = polarToXY(angle, R * 0.71);      // 12-hr label (primary)
    const label24Pos = polarToXY(angle, R * 0.955);   // 24-hr label (secondary, outer bezel)
    return {
      angle,
      outer,
      inner,
      labelPos,
      label24Pos,
      label12: i === 0 ? 12 : i,
      label24: i === 0 ? "24" : String(i + 12),
    };
  });

  const minuteTicks = Array.from({ length: 60 }, (_, i) => {
    if (i % 5 === 0) return null;
    const angle = i * 6;
    const outer = polarToXY(angle, R * 0.92);
    const inner = polarToXY(angle, R * 0.87);
    return { outer, inner };
  }).filter(Boolean);

  // ── Smooth AM/PM visual blend ─────────────────────────────────────────────
  // blendT: 0 = inner (AM) fully active, 1 = outer (PM) fully active.
  // Transition is linear across the hysteresis band [THRESH-HYST, THRESH+HYST].
  const isDraggingHour = dragFrac !== null;
  const blendT = isDraggingHour
    ? clamp01((dragFrac! - (AMPM_THRESH - AMPM_HYST)) / (AMPM_HYST * 2))
    : 0;

  const dragZone: "am" | "pm" = blendT < 0.5 ? "am" : "pm";

  // Inner 12hr (AM) labels: bright when blendT≈0, fade as pointer moves outward
  const am12Fill    = isDraggingHour ? "var(--am-glow)" : useLightPalette ? "#000000" : "#e2e8f0";
  const am12Opacity = isDraggingHour ? 1 - blendT * 0.75 : 0.85;
  const am12Weight  = isDraggingHour && blendT < 0.4 ? "700" : isDraggingHour ? "500" : "600";

  // Outer 24hr (PM) labels: dim when blendT≈0, bright as pointer moves outward
  const pm24Fill: string = isDraggingHour ? "var(--pm-glow)" : text24Color;
  const pm24Opacity: number | undefined = isDraggingHour ? 0.2 + blendT * 0.8 : undefined;
  const pm24Weight = isDraggingHour && blendT > 0.6 ? "700" : isDraggingHour ? "500" : "400";

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      width={SIZE}
      height={SIZE}
      className="select-none max-w-full"
      style={{ touchAction: "none" }}
    >
      <defs>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="6" floodOpacity="0.039" />
        </filter>
        <radialGradient id="faceGrad" cx="40%" cy="35%">
          <stop offset="0%" stopColor={faceColor} stopOpacity="1" />
          <stop offset="100%" stopColor={faceColor} stopOpacity="0.95" />
        </radialGradient>
      </defs>

      {/* Face — also acts as the hour-drag target for the whole clock area */}
      <circle
        cx={CX} cy={CY} r={R}
        fill="url(#faceGrad)" stroke={borderColor} strokeWidth="1.5" filter="url(#shadow)"
        style={{ cursor: onDrag ? "grab" : "default" }}
        onMouseDown={startDrag("hour")}
        onTouchStart={startDrag("hour")}
      />

      {/* Sunrise/sunset ring */}
      {showSunRing && (
        <path
          d={describeArc(R * 0.95, sunriseDeg, sunsetDeg)}
          fill="none"
          stroke="var(--sun-arc)"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.5"
        />
      )}

      {/* Business hours arc */}
      {showBusiness && (
        <path
          d={describeArc(R * 0.88, businessStart, businessEnd % 360)}
          fill="none"
          stroke="var(--business-arc)"
          strokeWidth="6"
          strokeLinecap={isAchrom ? "butt" : "round"}
          strokeDasharray={isAchrom ? "8 6" : undefined}
          opacity="0.45"
        />
      )}

      {/* Minute ticks */}
      {minuteTicks.map((tick, i) => (
        <line
          key={i}
          x1={tick!.outer.x}
          y1={tick!.outer.y}
          x2={tick!.inner.x}
          y2={tick!.inner.y}
          stroke={textColor}
          strokeWidth="1"
          opacity="0.4"
        />
      ))}

      {/* AM/PM threshold ring — visible throughout the entire hour drag */}
      {isDraggingHour && (
        <circle
          cx={CX}
          cy={CY}
          r={R * AMPM_THRESH}
          fill="none"
          stroke={dragZone === "am" ? "var(--am-glow)" : "var(--pm-glow)"}
          strokeWidth={isAchrom && dragZone === "pm" ? "2.5" : "1.5"}
          opacity="0.6"
          strokeDasharray={isAchrom && dragZone === "pm" ? undefined : "4 3"}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Hour markers with dual 12/24-hr labels */}
      {hourMarkers.map(({ angle, outer, inner, labelPos, label24Pos, label12, label24 }) => (
        <g key={angle}>
          {/* Hour tick */}
          <line x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke={textColor} strokeWidth="2" opacity="0.7" />
          {/* Inner 12hr label — glows in AM mode */}
          <text
            x={labelPos.x}
            y={labelPos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="13"
            fontWeight={am12Weight}
            fill={am12Fill}
            opacity={am12Opacity}
          >
            {label12}
          </text>
          {/* Outer 24hr label — glows in PM mode */}
          <text
            x={label24Pos.x}
            y={label24Pos.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="8"
            fontWeight={pm24Weight}
            fill={pm24Fill}
            opacity={pm24Opacity}
          >
            {label24}
          </text>
        </g>
      ))}

      {/* Hour hand */}
      <line
        x1={hourBase.x}
        y1={hourBase.y}
        x2={hourTip.x}
        y2={hourTip.y}
        stroke={handColor}
        strokeWidth="6"
        strokeLinecap="round"
        style={{ cursor: onDrag ? "grab" : "default" }}
        onMouseDown={startDrag("hour")}
        onTouchStart={startDrag("hour")}
      />

      {/* Minute hand */}
      <line
        x1={minuteBase.x}
        y1={minuteBase.y}
        x2={minuteTip.x}
        y2={minuteTip.y}
        stroke={handColor}
        strokeWidth="4"
        strokeLinecap="round"
        style={{ cursor: onDrag ? "grab" : "default" }}
        onMouseDown={startDrag("minute")}
        onTouchStart={startDrag("minute")}
      />

      {/* Second hand — decorative, non-interactive */}
      <line
        x1={secondBase.x}
        y1={secondBase.y}
        x2={secondTip.x}
        y2={secondTip.y}
        stroke={secondHandColor}
        strokeWidth={secondHandWidth}
        strokeLinecap="round"
        style={{ pointerEvents: "none" }}
      />

      {/* Center dot */}
      <circle cx={CX} cy={CY} r={6} fill={handColor} />
      <circle cx={CX} cy={CY} r={3} fill={centerDotColor} />
    </svg>
  );
}
