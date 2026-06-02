"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { DateTime } from "luxon";
import dynamic from "next/dynamic";
import ClockWidget from "@/components/ClockWidget";
import { cities, City } from "@/data/cities";
import { getTimeDiffLabel } from "@/lib/timezoneUtils";
import { VISION_MODES, VISION_LABELS, type VisionMode } from "@/lib/visionMode";

const WorldMap = dynamic(() => import("@/components/WorldMap"), { ssr: false });

const UTC_CITY = cities.find((c) => c.timezone === "UTC")!;
const HELSINKI_CITY = cities.find((c) => c.name === "Helsinki") ?? UTC_CITY;
const LA_CITY = cities.find((c) => c.name === "Los Angeles") ?? UTC_CITY;
const SYDNEY_CITY = cities.find((c) => c.name === "Sydney") ?? UTC_CITY;
const TOKYO_CITY = cities.find((c) => c.name === "Tokyo") ?? UTC_CITY;

interface FavPair {
  city1: string;
  city2: string;
}

function findCity(name: string): City {
  return cities.find((c) => c.name === name) || UTC_CITY;
}

function AppContent() {
  const searchParams = useSearchParams();

  const [city1, setCity1] = useState<City>(() => {
    const p = searchParams.get("c1");
    return p ? findCity(decodeURIComponent(p)) : HELSINKI_CITY;
  });
  const [city2, setCity2] = useState<City>(() => {
    const p = searchParams.get("c2");
    return p ? findCity(decodeURIComponent(p)) : LA_CITY;
  });
  const [city3, setCity3] = useState<City>(() => {
    const p = searchParams.get("c3");
    return p ? findCity(decodeURIComponent(p)) : SYDNEY_CITY;
  });
  const [city4, setCity4] = useState<City>(() => {
    const p = searchParams.get("c4");
    return p ? findCity(decodeURIComponent(p)) : TOKYO_CITY;
  });

  const [manualUTC, setManualUTC] = useState<DateTime | null>(() => {
    const t = searchParams.get("t");
    if (t) {
      const dt = DateTime.fromISO(t, { zone: "UTC" });
      return dt.isValid ? dt : null;
    }
    return null;
  });

  const [darkMode, setDarkMode] = useState(false);
  const [clockTheme, setClockTheme] = useState<"classic" | "dark">("classic");
  const [visionMode, setVisionMode] = useState<VisionMode>("default");
  const [visionOpen, setVisionOpen] = useState(false);
  const [showBusiness, setShowBusiness] = useState(true);
  const [showSunRing, setShowSunRing] = useState(true);
  const [favPairs, setFavPairs] = useState<FavPair[]>([]);
  const [showFavPanel, setShowFavPanel] = useState(false);
  const [showExtraCities, setShowExtraCities] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("wcc_favs");
      if (saved) setFavPairs(JSON.parse(saved));
      const dm = localStorage.getItem("wcc_darkmode");
      if (dm) setDarkMode(dm === "true");
      const ct = localStorage.getItem("wcc_clocktheme");
      if (ct === "classic" || ct === "dark") setClockTheme(ct);
      const vm = localStorage.getItem("wcc_vision");
      if (vm && VISION_MODES.includes(vm as VisionMode)) setVisionMode(vm as VisionMode);
    } catch {}
  }, []);

  const toggleClockTheme = () => {
    setClockTheme((t) => {
      const next = t === "classic" ? "dark" : "classic";
      localStorage.setItem("wcc_clocktheme", next);
      return next;
    });
  };

  const resumeLive = useCallback(() => setManualUTC(null), []);

  const handleDrag = useCallback((newUTC: DateTime) => {
    setManualUTC(newUTC);
  }, []);

  const handleCity1 = useCallback((c: City) => setCity1(c), []);
  const handleCity2 = useCallback((c: City) => setCity2(c), []);
  const handleCity3 = useCallback((c: City) => setCity3(c), []);
  const handleCity4 = useCallback((c: City) => setCity4(c), []);
  const swapCities = useCallback(() => {
    setCity1(city2);
    setCity2(city1);
  }, [city1, city2]);
  const swapCities34 = useCallback(() => {
    setCity3(city4);
    setCity4(city3);
  }, [city3, city4]);

  const [isDifferentDay, setIsDifferentDay] = useState(false);
  const [isDifferentDay34, setIsDifferentDay34] = useState(false);

  useEffect(() => {
    const check = () => {
      const base = manualUTC ?? DateTime.now();
      const d1 = base.setZone(city1.timezone);
      const d2 = base.setZone(city2.timezone);
      const d3 = base.setZone(city3.timezone);
      const d4 = base.setZone(city4.timezone);
      setIsDifferentDay(d1.day !== d2.day || d1.month !== d2.month || d1.year !== d2.year);
      setIsDifferentDay34(d3.day !== d4.day || d3.month !== d4.month || d3.year !== d4.year);
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [manualUTC, city1, city2, city3, city4]);

  const toggleDark = () => {
    setDarkMode((d) => {
      localStorage.setItem("wcc_darkmode", String(!d));
      return !d;
    });
  };

  const saveFav = () => {
    const pair: FavPair = { city1: city1.name, city2: city2.name };
    const exists = favPairs.some((p) => p.city1 === pair.city1 && p.city2 === pair.city2);
    if (exists) return;
    const next = [...favPairs, pair];
    setFavPairs(next);
    localStorage.setItem("wcc_favs", JSON.stringify(next));
  };

  const loadFav = (pair: FavPair) => {
    setCity1(findCity(pair.city1));
    setCity2(findCity(pair.city2));
    setShowFavPanel(false);
  };

  const removeFav = (i: number) => {
    const next = favPairs.filter((_, idx) => idx !== i);
    setFavPairs(next);
    localStorage.setItem("wcc_favs", JSON.stringify(next));
  };

  const shareLink = () => {
    const params = new URLSearchParams({ c1: city1.name, c2: city2.name, c3: city3.name, c4: city4.name });
    if (manualUTC) params.set("t", manualUTC.toISO()!);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    navigator.clipboard.writeText(url).then(() => alert("Link copied to clipboard!"));
  };

  const diffLabel = getTimeDiffLabel(city1.name, city2.name, city1.timezone, city2.timezone);
  const diffLabel34 = getTimeDiffLabel(city3.name, city4.name, city3.timezone, city4.timezone);

  const diffDateClass = (dark: boolean) => {
    const isRG = visionMode === "deuteranopia" || visionMode === "protanopia";
    if (isRG)                       return dark ? "bg-blue-900/50 border-blue-600/50 text-blue-300"   : "bg-blue-50 border-blue-300 text-blue-700";
    if (visionMode === "tritanopia") return dark ? "bg-pink-900/50 border-pink-600/50 text-pink-300"  : "bg-pink-50 border-pink-300 text-pink-700";
    if (visionMode === "achromatopsia") return dark ? "bg-gray-700/50 border-gray-500/50 text-gray-300" : "bg-gray-100 border-gray-400 text-gray-700";
    return dark ? "bg-amber-900/50 border-amber-600/50 text-amber-300" : "bg-amber-50 border-amber-300 text-amber-700";
  };

  const bg = darkMode ? "bg-gray-950" : "bg-blue-50";
  const toolbar = darkMode
    ? "bg-gray-900/80 border-gray-700 text-gray-100"
    : "bg-white/80 border-gray-200 text-gray-800";
  const btnBase = darkMode
    ? "bg-gray-700 hover:bg-gray-600 text-gray-100 border border-gray-600"
    : "bg-white hover:bg-gray-50 text-gray-700 border border-gray-200";

  return (
    <div className={`relative min-h-screen w-full overflow-hidden ${bg}`} data-vision={visionMode}>
      {/* World map background */}
      <div style={{ position: "absolute", inset: 0, transform: "translateY(8px)" }}>
        <WorldMap
          cities={[
            { name: city1.name, lat: city1.lat, lng: city1.lng },
            { name: city2.name, lat: city2.lat, lng: city2.lng },
            { name: city3.name, lat: city3.lat, lng: city3.lng },
            { name: city4.name, lat: city4.lat, lng: city4.lng },
          ]}
          darkMode={darkMode}
          visionMode={visionMode}
        />
      </div>


      {/* Content */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Header */}
        <header
          className={`flex items-center justify-between px-4 py-2.5 border-b backdrop-blur-md shadow-sm ${toolbar}`}
        >
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h1 className="text-base font-bold tracking-tight whitespace-nowrap">Time Zone Converter</h1>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <button
              onClick={() => setShowBusiness((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                showBusiness
                  ? "bg-green-500/20 text-green-600 border border-green-400/50"
                  : btnBase
              }`}
              title="Business hours arc (9–17)"
            >
              9–5
            </button>
            <button
              onClick={() => setShowSunRing((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                showSunRing
                  ? "bg-yellow-500/20 text-yellow-600 border border-yellow-400/50"
                  : btnBase
              }`}
              title="Sunrise/sunset ring"
            >
              ☀ Sun
            </button>
            <div className="relative">
              <button
                onClick={() => setShowFavPanel((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${btnBase}`}
              >
                ★ Pairs
              </button>
              {showFavPanel && (
                <div
                  className={`absolute top-full right-0 mt-1 z-50 w-64 rounded-xl border shadow-2xl backdrop-blur-md p-3 ${
                    darkMode
                      ? "bg-gray-900/95 border-gray-700 text-white"
                      : "bg-white/95 border-gray-200 text-gray-900"
                  }`}
                >
                  <div className="text-xs font-semibold mb-2 opacity-60 uppercase tracking-wider">
                    Saved Pairs
                  </div>
                  {favPairs.length === 0 && (
                    <div className="text-xs opacity-50 py-2 text-center">No saved pairs yet</div>
                  )}
                  {favPairs.map((pair, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 py-1">
                      <button
                        onClick={() => loadFav(pair)}
                        className={`flex-1 text-left text-xs px-2 py-1.5 rounded-lg transition-colors ${
                          darkMode ? "hover:bg-gray-700" : "hover:bg-gray-100"
                        }`}
                      >
                        {pair.city1} ↔ {pair.city2}
                      </button>
                      <button
                        onClick={() => removeFav(i)}
                        className="text-xs opacity-40 hover:opacity-80 hover:text-red-500 px-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button onClick={saveFav} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${btnBase}`}>
              + Save
            </button>
            <button onClick={shareLink} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${btnBase}`}>
              Share
            </button>
            <button onClick={toggleDark} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${btnBase} ${!darkMode ? "animate-pulse-slow" : ""}`}>
              {darkMode ? "☀ Light" : "☾ Dark"}
            </button>
          </div>
        </header>

        {/* Main */}
        <main className="flex-1 flex flex-col items-center px-4 pt-3 pb-6">
          {/* Brief usage guide */}
          <p className="text-sm text-center leading-relaxed select-none text-red-500 mb-3" style={{ marginTop: "-12px" }}>
            Drag a clock hand to set time &nbsp;·&nbsp; scroll the face for ±minutes &nbsp;·&nbsp; drag hour hand inward for AM, outward for PM &nbsp;·&nbsp; click city name to search &nbsp;·&nbsp; click HH / MM / SS to type a time
          </p>

          <div className="flex-1 flex flex-col items-center justify-center gap-5 w-full">

          {manualUTC && (
            <div
              className={`flex items-center gap-3 px-4 py-2 rounded-xl border backdrop-blur-md text-sm ${
                darkMode
                  ? "bg-amber-900/60 border-amber-600/50 text-amber-200"
                  : "bg-amber-50/90 border-amber-300/70 text-amber-800"
              }`}
            >
              <span>⏸ Manual mode — clocks paused</span>
              <button
                onClick={resumeLive}
                className="px-3 py-1 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
              >
                Resume live time
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-5 items-start justify-center w-full max-w-5xl">
            <ClockWidget
              city={city1}
              onCityChange={handleCity1}
              manualTime={manualUTC}
              onDrag={handleDrag}
              darkMode={darkMode}
              clockTheme={clockTheme}
              showBusiness={showBusiness}
              showSunRing={showSunRing}
              visionMode={visionMode}
              isDifferentDay={false}
            />

            {/* Offset badge + swap + add-cities */}
            <div className="flex flex-col items-center gap-2 min-w-[130px] pt-5 self-stretch">
              {/* Swap button aligned with the city-search row */}
              <button
                onClick={swapCities}
                title="Swap cities"
                className={`flex items-center justify-center w-9 h-9 rounded-full border shadow transition-all active:scale-90 ${
                  darkMode
                    ? "bg-gray-800/90 border-gray-600 text-gray-200 hover:bg-gray-700"
                    : "bg-white/90 border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                  <path d="M3 7h14M13 3l4 4-4 4M17 13H3M7 9l-4 4 4 4" />
                </svg>
              </button>

              <div
                className={`px-4 py-2.5 rounded-2xl text-xs font-semibold text-center shadow-lg border backdrop-blur-sm max-w-[140px] ${
                  darkMode
                    ? "bg-gray-800/90 border-gray-600 text-blue-300"
                    : "bg-white/90 border-blue-200 text-blue-700"
                }`}
              >
                {diffLabel}
              </div>

              {isDifferentDay && (
                <div
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${diffDateClass(darkMode)}`}
                >
                  ≠ date
                </div>
              )}

              {/* Add more cities button — pushed to bottom, level with digital clock */}
              <div className="relative group mt-auto pb-1">
                <button
                  onClick={() => setShowExtraCities((v) => !v)}
                  className={`flex items-center justify-center w-9 h-9 rounded-full border shadow transition-all active:scale-90 text-2xl font-light text-white leading-none ${
                    showExtraCities
                      ? "bg-green-600 border-green-500"
                      : "bg-green-500 border-green-400 animate-pulse-slow"
                  }`}
                >
                  {showExtraCities ? "−" : "+"}
                </button>
                <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-lg opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 text-gray-100">
                  {showExtraCities ? "Hide extra cities" : "Add more cities to compare"}
                </div>
              </div>
            </div>

            <ClockWidget
              city={city2}
              onCityChange={handleCity2}
              manualTime={manualUTC}
              onDrag={handleDrag}
              darkMode={darkMode}
              clockTheme={clockTheme}
              showBusiness={showBusiness}
              showSunRing={showSunRing}
              visionMode={visionMode}
              isDifferentDay={isDifferentDay}
            />
          </div>

          {/* Second row */}
          {showExtraCities && <div className="flex flex-wrap gap-5 items-start justify-center w-full max-w-5xl">
            <ClockWidget
              city={city3}
              onCityChange={handleCity3}
              manualTime={manualUTC}
              onDrag={handleDrag}
              darkMode={darkMode}
              clockTheme={clockTheme}
              showBusiness={showBusiness}
              showSunRing={showSunRing}
              isDifferentDay={false}
              darkHandles
            />

            {/* Offset badge + swap for row 2 */}
            <div className="flex flex-col items-center gap-2 min-w-[130px] pt-5">
              {/* Swap button aligned with the city-search row */}
              <button
                onClick={swapCities34}
                title="Swap cities"
                className={`flex items-center justify-center w-9 h-9 rounded-full border shadow transition-all active:scale-90 ${
                  darkMode
                    ? "bg-gray-800/90 border-gray-600 text-gray-200 hover:bg-gray-700"
                    : "bg-white/90 border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                  <path d="M3 7h14M13 3l4 4-4 4M17 13H3M7 9l-4 4 4 4" />
                </svg>
              </button>

              <div
                className={`px-4 py-2.5 rounded-2xl text-xs font-semibold text-center shadow-lg border backdrop-blur-sm max-w-[140px] ${
                  darkMode
                    ? "bg-gray-800/90 border-gray-600 text-blue-300"
                    : "bg-white/90 border-blue-200 text-blue-700"
                }`}
              >
                {diffLabel34}
              </div>

              {isDifferentDay34 && (
                <div
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${diffDateClass(darkMode)}`}
                >
                  ≠ date
                </div>
              )}
            </div>

            <ClockWidget
              city={city4}
              onCityChange={handleCity4}
              manualTime={manualUTC}
              onDrag={handleDrag}
              darkMode={darkMode}
              clockTheme={clockTheme}
              showBusiness={showBusiness}
              showSunRing={showSunRing}
              visionMode={visionMode}
              isDifferentDay={isDifferentDay34}
              darkHandles
            />
          </div>}

          </div>{/* end centered wrapper */}
        </main>

        <footer
          className={`relative z-10 flex items-center justify-center gap-4 px-4 py-2.5 text-xs border-t backdrop-blur-md ${
            darkMode
              ? "bg-gray-900/50 border-white/10 text-gray-400"
              : "bg-white/40 border-black/10 text-gray-500"
          }`}
        >
          {/* Vision mode selector — bottom-right corner */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <button
              onClick={() => setVisionOpen((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                visionMode !== "default"
                  ? "bg-violet-500/20 text-violet-400 border border-violet-400/50"
                  : darkMode ? "text-gray-500 hover:text-gray-300" : "text-gray-400 hover:text-gray-600"
              }`}
              title={`Vision mode: ${VISION_LABELS[visionMode]}`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              Vision
            </button>
            {visionOpen && (
              <div className={`fixed bottom-10 right-4 z-[500] w-56 rounded-xl border shadow-2xl backdrop-blur-md p-1.5 ${
                darkMode ? "bg-gray-900/95 border-gray-700" : "bg-white/95 border-gray-200"
              }`}>
                {VISION_MODES.map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      setVisionMode(mode);
                      localStorage.setItem("wcc_vision", mode);
                      setVisionOpen(false);
                    }}
                    className={`w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors ${
                      visionMode === mode
                        ? darkMode ? "bg-violet-500/25 text-violet-300" : "bg-violet-100 text-violet-700"
                        : darkMode ? "text-gray-300 hover:bg-gray-700/60" : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {visionMode === mode && <span className="text-violet-400">✓</span>}
                    {visionMode !== mode && <span className="w-3" />}
                    {VISION_LABELS[mode]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className={darkMode ? "text-gray-500" : "text-gray-400"}>Built by bibhus</span>

          <span className={darkMode ? "text-gray-700" : "text-gray-300"}>·</span>

          <button
            onClick={() => setTermsOpen(true)}
            className={`hover:underline transition-colors ${darkMode ? "hover:text-gray-200" : "hover:text-gray-700"}`}
          >
            Terms
          </button>

          <span className={darkMode ? "text-gray-700" : "text-gray-300"}>·</span>

          <button
            onClick={() => setPrivacyOpen(true)}
            className={`hover:underline transition-colors ${darkMode ? "hover:text-gray-200" : "hover:text-gray-700"}`}
          >
            Privacy
          </button>

          <span className={darkMode ? "text-gray-700" : "text-gray-300"}>·</span>

          <a
            href="https://ko-fi.com/bibhus"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-medium transition-colors bg-[#FF5E5B] hover:bg-[#e04f4c] text-white"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3">
              <path d="M23.881 8.948c-.773-4.085-4.859-4.593-4.859-4.593H.723c-.604 0-.679.798-.679.798s-.082 9.48.83 11.4c1.368 2.906 5.45 3.152 5.45 3.152s2.895.101 4.684-.002c.975-.055 1.298-.551 1.298-1.164v-1.232h2.46c2.908 0 5.938-1.41 5.938-6.183.001-1.15-.198-2.177-.823-3.176zm-5.112 4.858c-.52 1.18-1.57 1.556-2.58 1.556H14.33v-6.01h2.084c.955 0 1.844.405 2.166 1.52.148.503.185 1.037.185 1.524 0 .487-.053.908-.196 1.41z"/>
            </svg>
            Support me on Ko-fi
          </a>
        </footer>
      </div>

      {/* Terms modal */}
      {termsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setTermsOpen(false)}
        >
          <div
            className={`relative w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              darkMode
                ? "bg-gray-900/95 border-gray-700 text-gray-200"
                : "bg-white/95 border-gray-200 text-gray-700"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setTermsOpen(false)}
              className={`absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full text-sm transition-colors ${
                darkMode ? "hover:bg-gray-700 text-gray-400 hover:text-gray-100" : "hover:bg-gray-100 text-gray-400 hover:text-gray-700"
              }`}
            >
              ✕
            </button>
            <h2 className={`text-base font-semibold mb-3 ${darkMode ? "text-gray-100" : "text-gray-800"}`}>Terms of Use</h2>
            <p className="text-sm leading-relaxed">
              This tool is provided free of charge with no guarantees of accuracy. Timezone and DST data may occasionally be incorrect — do not rely on this tool for critical scheduling. Donations via Ko-fi are voluntary and do not entitle the donor to any features, support, or uptime guarantees.
            </p>
          </div>
        </div>
      )}

      {/* Privacy modal */}
      {privacyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setPrivacyOpen(false)}
        >
          <div
            className={`relative w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              darkMode
                ? "bg-gray-900/95 border-gray-700 text-gray-200"
                : "bg-white/95 border-gray-200 text-gray-700"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setPrivacyOpen(false)}
              className={`absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full text-sm transition-colors ${
                darkMode ? "hover:bg-gray-700 text-gray-400 hover:text-gray-100" : "hover:bg-gray-100 text-gray-400 hover:text-gray-700"
              }`}
            >
              ✕
            </button>
            <h2 className={`text-base font-semibold mb-3 ${darkMode ? "text-gray-100" : "text-gray-800"}`}>Privacy Policy</h2>
            <p className="text-sm leading-relaxed">
              This app runs entirely in your browser. No personal data is collected or stored by this site. Your city preferences are saved locally in your own browser via localStorage and never transmitted anywhere. The Ko-fi donate link is a third-party service — clicking it takes you to ko-fi.com where their own privacy policy applies.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <Suspense>
      <AppContent />
    </Suspense>
  );
}
