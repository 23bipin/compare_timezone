"use client";

import { useState, useEffect, useCallback, useRef, CSSProperties } from "react";
import { DateTime } from "luxon";
import AnalogClock from "./AnalogClock";
import CitySearch from "./CitySearch";
import { City } from "@/data/cities";
import { getGmtOffset } from "@/lib/timezoneUtils";
import { isNightAt } from "@/lib/daynight";
import type { VisionMode } from "@/lib/visionMode";

interface ClockTime {
  hours: number;
  minutes: number;
  seconds: number;
}

interface ClockWidgetProps {
  city: City;
  onCityChange: (city: City) => void;
  manualTime: DateTime | null;
  onDrag: (dt: DateTime) => void;
  darkMode: boolean;
  clockTheme: "classic" | "dark";
  showBusiness: boolean;
  showSunRing: boolean;
  isDifferentDay: boolean;
  visionMode?: VisionMode;
  darkHandles?: boolean;
}

export default function ClockWidget({
  city,
  onCityChange,
  manualTime,
  onDrag,
  darkMode,
  clockTheme,
  showBusiness,
  showSunRing,
  isDifferentDay,
  visionMode = "default",
  darkHandles = false,
}: ClockWidgetProps) {
  const [liveTime, setLiveTime] = useState<DateTime>(() =>
    DateTime.fromMillis(0, { zone: city.timezone })
  );
  const [nightSide, setNightSide] = useState(false);

  useEffect(() => {
    const tick = () => setLiveTime(DateTime.now().setZone(city.timezone));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [city.timezone]);

  // Recompute night side once a minute and whenever city changes
  useEffect(() => {
    const check = () => setNightSide(isNightAt(city.lat, city.lng, new Date()));
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [city.lat, city.lng]);

  const displayed = manualTime ? manualTime.setZone(city.timezone) : liveTime;

  const clockTime: ClockTime = {
    hours: displayed.hour,
    minutes: displayed.minute,
    seconds: displayed.second,
  };

  const handleDrag = useCallback(
    (newTime: ClockTime) => {
      const now = manualTime || DateTime.now().setZone(city.timezone);
      const newDt = now
        .setZone(city.timezone)
        .set({ hour: newTime.hours, minute: newTime.minutes, second: newTime.seconds });
      onDrag(newDt.setZone("UTC"));
    },
    [city.timezone, manualTime, onDrag]
  );

  const pad = (n: number) => String(n).padStart(2, "0");

  const [editField, setEditField] = useState<"hour" | "minute" | "second" | null>(null);
  const [editValue, setEditValue] = useState("");

  const hourBoxRef = useRef<HTMLInputElement>(null);
  const minBoxRef = useRef<HTMLInputElement>(null);
  const secBoxRef = useRef<HTMLInputElement>(null);
  const digitalRef = useRef<HTMLDivElement>(null);
  const displayedRef = useRef(displayed);
  displayedRef.current = displayed;
  const handleDragRef = useRef(handleDrag);
  handleDragRef.current = handleDrag;

  const commitEdit = () => {
    const val = parseInt(editValue, 10);
    if (!isNaN(val)) {
      const d = displayedRef.current;
      if (editField === "hour" && val >= 0 && val <= 23) {
        handleDrag({ hours: val, minutes: d.minute, seconds: d.second });
      } else if (editField === "minute" && val >= 0 && val <= 59) {
        handleDrag({ hours: d.hour, minutes: val, seconds: d.second });
      } else if (editField === "second" && val >= 0 && val <= 59) {
        handleDrag({ hours: d.hour, minutes: d.minute, seconds: val });
      }
    }
    setEditField(null);
  };

  // Imperative wheel listener so we can preventDefault (React wheel is passive)
  useEffect(() => {
    const el = digitalRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      const d = displayedRef.current;

      const isInBox = (ref: { current: HTMLInputElement | null }) => {
        const rect = ref.current?.getBoundingClientRect();
        return rect && e.clientX >= rect.left && e.clientX <= rect.right;
      };

      if (isInBox(hourBoxRef)) {
        const newH = ((d.hour + delta) % 24 + 24) % 24;
        handleDragRef.current({ hours: newH, minutes: d.minute, seconds: d.second });
      } else if (isInBox(minBoxRef)) {
        const newM = ((d.minute + delta) % 60 + 60) % 60;
        handleDragRef.current({ hours: d.hour, minutes: newM, seconds: d.second });
      } else if (isInBox(secBoxRef)) {
        const newS = ((d.second + delta) % 60 + 60) % 60;
        handleDragRef.current({ hours: d.hour, minutes: d.minute, seconds: newS });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // On the night side use light text/borders; on the day side use dark.
  // darkMode overrides to light. Between 17:00–04:59 local time the clock inverts to dark.
  const light = darkMode;

  // --- Time segment box styles ---
  const segFocusBorder = "var(--focus-ring-color)";
  const segBaseBorder = light ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.16)";
  const segBg = light ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
  const segColor = light ? "#ffffff" : "#111827";
  const segShadow = light ? "0 1px 4px rgba(0,0,0,0.6)" : "0 1px 3px rgba(0,0,0,0.1)";

  const segBoxStyle = (field: "hour" | "minute" | "second"): CSSProperties => {
    const focused = editField === field;
    const isAchrom = visionMode === "achromatopsia";
    return {
      width: "3.16rem",
      textAlign: "center",
      background: focused
        ? light ? "rgba(255,255,255,0.13)" : "rgba(59,130,246,0.05)"
        : segBg,
      border: `${focused && isAchrom ? "3px" : "2px"} solid ${focused ? segFocusBorder : segBaseBorder}`,
      borderRadius: "8px",
      color: segColor,
      textShadow: segShadow,
      padding: "4px 0",
      outline: "none",
      caretColor: focused ? segFocusBorder : "transparent",
      boxShadow: focused
        ? "0 0 0 3px rgba(96,165,250,0.18)"
        : light
        ? "inset 0 1px 3px rgba(0,0,0,0.35)"
        : "inset 0 1px 2px rgba(0,0,0,0.08)",
      transition: "border-color 0.15s, box-shadow 0.15s, background 0.15s",
      fontSize: "2.03rem",
      fontFamily: "ui-monospace, 'Courier New', monospace",
      fontWeight: focused && isAchrom ? "900" : "700",
      letterSpacing: "-0.02em",
      cursor: "text",
    };
  };

  const sepStyle = (size: string, opacity: number): CSSProperties => ({
    color: segColor,
    opacity,
    fontFamily: "ui-monospace, 'Courier New', monospace",
    fontSize: size,
    fontWeight: "700",
    padding: "0 3px",
    userSelect: "none",
    flexShrink: 0,
  });

  // --- Date segment box styles ---
  const dateColor = light ? "rgba(209,213,219,0.85)" : "rgba(75,85,99,0.85)";
  const dateBorder = light ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.11)";
  const dateBg = light ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)";

  const dateBoxStyle = (width: string): CSSProperties => ({
    width,
    textAlign: "center",
    background: dateBg,
    border: `1px solid ${dateBorder}`,
    borderRadius: "5px",
    color: dateColor,
    padding: "2px 0",
    outline: "none",
    caretColor: "transparent",
    boxShadow: light
      ? "inset 0 1px 2px rgba(0,0,0,0.25)"
      : "inset 0 1px 2px rgba(0,0,0,0.05)",
    fontSize: "0.79rem",
    fontFamily: "ui-monospace, 'Courier New', monospace",
    fontWeight: "500",
    cursor: "default",
    userSelect: "none",
  });

  const dateSlashStyle: CSSProperties = {
    color: dateColor,
    fontFamily: "ui-monospace, monospace",
    fontSize: "0.79rem",
    padding: "0 3px",
    opacity: 0.7,
    userSelect: "none",
  };

  const isRG = visionMode === "deuteranopia" || visionMode === "protanopia";
  const isTri = visionMode === "tritanopia";
  const isAchromCard = visionMode === "achromatopsia";

  const diffDayBorderActive = isDifferentDay
    ? isRG
      ? light ? "border-blue-400/70" : "border-blue-400/80"
      : isTri
      ? light ? "border-pink-400/70" : "border-pink-400/80"
      : isAchromCard
      ? light ? "border-gray-400/80" : "border-gray-300/80"
      : light ? "border-amber-400/60" : "border-amber-400/70"
    : null;

  const cardBorder = isDifferentDay
    ? diffDayBorderActive!
    : light ? "border-white/25" : "border-black/12";

  const cardBg = isDifferentDay
    ? isRG
      ? light ? "bg-blue-950/20" : "bg-blue-50/15"
      : isTri
      ? light ? "bg-pink-950/20" : "bg-pink-50/15"
      : isAchromCard
      ? light ? "bg-gray-900/20" : "bg-gray-100/15"
      : light ? "bg-amber-950/20" : "bg-amber-50/15"
    : "";

  const gmtBg = light ? "bg-white/10 text-blue-200" : "bg-blue-50/80 text-blue-700";

  const diffDayBadge = isRG
    ? light ? "bg-blue-500/30 text-blue-200" : "bg-blue-100 text-blue-700"
    : isTri
    ? light ? "bg-pink-500/30 text-pink-200" : "bg-pink-100 text-pink-700"
    : isAchromCard
    ? light ? "bg-gray-500/30 text-gray-200" : "bg-gray-100 text-gray-700"
    : light ? "bg-amber-500/30 text-amber-200" : "bg-amber-100 text-amber-700";

  const diffDayIcon = isRG ? " 📅" : isAchromCard ? " ≠" : "";

  return (
    <div
      className={`relative flex flex-col items-center gap-3 rounded-2xl border backdrop-blur-[2px] p-5 shadow-lg w-full max-w-sm transition-all ${cardBorder} ${cardBg}`}
    >
      {isDifferentDay && (
        <div
          className={`absolute top-2 right-3 text-xs font-medium px-2 py-0.5 rounded-full ${diffDayBadge}`}
        >
          Different day{diffDayIcon}
        </div>
      )}

      {/* City search */}
      <div className="w-full">
        <CitySearch selected={city} onSelect={onCityChange} darkMode={light} />
      </div>

      {/* GMT offset */}
      <div className={`text-xs font-mono px-3 py-1 rounded-full ${gmtBg}`}>
        {city.name} · {getGmtOffset(city.timezone, displayed)}
      </div>

      {/* Analog clock */}
      <AnalogClock
        time={clockTime}
        onDrag={handleDrag}
        darkMode={darkMode}
        clockTheme={clockTheme}
        showBusiness={showBusiness}
        showSunRing={showSunRing}
        lat={city.lat}
        lng={city.lng}
        timezone={city.timezone}
        visionMode={visionMode}
        isNight={nightSide}
        darkHandles={darkHandles}
      />

      {/* Digital time — segmented input boxes */}
      <div className="text-center">
        <div ref={digitalRef} className="flex items-center justify-center select-none">
          {/* HH */}
          <input
            ref={hourBoxRef}
            type="text"
            inputMode="numeric"
            value={editField === "hour" ? editValue : pad(displayed.hour)}
            readOnly={editField !== "hour"}
            onChange={(e) => { if (editField === "hour") setEditValue(e.target.value); }}
            onFocus={() => {
              setEditValue(pad(displayed.hour));
              setEditField("hour");
              setTimeout(() => hourBoxRef.current?.select(), 0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditField(null);
              if (e.key === "Tab") {
                e.preventDefault();
                commitEdit();
                setTimeout(() => minBoxRef.current?.focus(), 10);
              }
            }}
            onBlur={commitEdit}
            style={segBoxStyle("hour")}
            title="Scroll or click to change hours"
          />

          <span style={sepStyle("1.81rem", 0.65)}>:</span>

          {/* MM */}
          <input
            ref={minBoxRef}
            type="text"
            inputMode="numeric"
            value={editField === "minute" ? editValue : pad(displayed.minute)}
            readOnly={editField !== "minute"}
            onChange={(e) => { if (editField === "minute") setEditValue(e.target.value); }}
            onFocus={() => {
              setEditValue(pad(displayed.minute));
              setEditField("minute");
              setTimeout(() => minBoxRef.current?.select(), 0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditField(null);
              if (e.key === "Tab") {
                e.preventDefault();
                commitEdit();
                setTimeout(() => secBoxRef.current?.focus(), 10);
              }
            }}
            onBlur={commitEdit}
            style={segBoxStyle("minute")}
            title="Scroll or click to change minutes"
          />

          <span style={sepStyle("1.81rem", 0.65)}>:</span>

          {/* SS */}
          <input
            ref={secBoxRef}
            type="text"
            inputMode="numeric"
            value={editField === "second" ? editValue : pad(displayed.second)}
            readOnly={editField !== "second"}
            onChange={(e) => { if (editField === "second") setEditValue(e.target.value); }}
            onFocus={() => {
              setEditValue(pad(displayed.second));
              setEditField("second");
              setTimeout(() => secBoxRef.current?.select(), 0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditField(null);
            }}
            onBlur={commitEdit}
            style={segBoxStyle("second")}
            title="Scroll or click to change seconds"
          />
        </div>

        {/* Date — segmented input boxes: DD / MM / YYYY */}
        <div className="flex items-center justify-center mt-2">
          <input
            type="text"
            readOnly
            tabIndex={-1}
            value={pad(displayed.day)}
            style={dateBoxStyle("2.26rem")}
          />
          <span style={dateSlashStyle}>/</span>
          <input
            type="text"
            readOnly
            tabIndex={-1}
            value={pad(displayed.month)}
            style={dateBoxStyle("2.26rem")}
          />
          <span style={dateSlashStyle}>/</span>
          <input
            type="text"
            readOnly
            tabIndex={-1}
            value={String(displayed.year)}
            style={dateBoxStyle("3.38rem")}
          />
        </div>
      </div>
    </div>
  );
}
