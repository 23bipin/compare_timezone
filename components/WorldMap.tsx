"use client";

import { useState, useEffect } from "react";
import { ComposableMap, Geographies, Geography, Marker, useMapContext } from "react-simple-maps";
import { motion } from "framer-motion";
import { getNightPolygon } from "@/lib/daynight";
import type { VisionMode } from "@/lib/visionMode";

const GEO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

interface MapCity {
  name: string;
  lat: number;
  lng: number;
}

interface WorldMapProps {
  cities: MapCity[];
  darkMode: boolean;
  visionMode?: VisionMode;
}

/** Builds a <clipPath id="land-only"> from the already-loaded geography shapes. */
function LandClipPath({ geographies }: { geographies: unknown[] }) {
  const ctx = useMapContext();
  if (!ctx) return null;
  const { path } = ctx as { path: (geo: unknown) => string | null };
  return (
    <defs>
      <clipPath id="land-only">
        {geographies.map((geo) => {
          const g = geo as { rsmKey: string };
          const d = path(geo);
          return d ? <path key={g.rsmKey + "-cp"} d={d} /> : null;
        })}
      </clipPath>
    </defs>
  );
}

/** Night-side overlay clipped to land areas only. */
function NightOverlay({ date }: { date: Date }) {
  const ctx = useMapContext();
  if (!ctx) return null;
  const { path } = ctx as { path: (feature: unknown) => string | null };
  const nightFeature = getNightPolygon(date);
  const d = path(nightFeature);
  if (!d) return null;
  return (
    <path
      d={d}
      fill="var(--night-fill)"
      clipPath="url(#land-only)"
      style={{ pointerEvents: "none" }}
    />
  );
}

export default function WorldMap({ cities, darkMode, visionMode = "default" }: WorldMapProps) {
  const [mapDate, setMapDate] = useState(() => new Date());

  // Update day/night shading every 60 s
  useEffect(() => {
    const id = setInterval(() => setMapDate(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const landFill = darkMode ? "#1e293b" : "#dbeafe";
  const borderColor = darkMode ? "#334155" : "#bfdbfe";
  const bgColor = darkMode ? "#0f172a" : "#eff6ff";
  const labelColor = darkMode ? "#f1f5f9" : "#1e40af";
  const isAchrom = visionMode === "achromatopsia";

  return (
    <div className="absolute inset-0 overflow-hidden">
      <ComposableMap
        projection="geoNaturalEarth1"
        projectionConfig={{ scale: 160, center: [15, 10] }}
        style={{ width: "100%", height: "100%" }}
        preserveAspectRatio="xMidYMid slice"
      >
        <rect x={0} y={0} width="100%" height="100%" fill={bgColor} />
        <Geographies geography={GEO_URL}>
          {({ geographies }: { geographies: unknown[] }) => (
            <>
              {/* Build the land clip path from the same geography data */}
              <LandClipPath geographies={geographies} />
              {geographies.map((geo: unknown) => {
                const g = geo as { rsmKey: string };
                return (
                  <Geography
                    key={g.rsmKey}
                    geography={geo}
                    fill={landFill}
                    stroke={borderColor}
                    strokeWidth={0.5}
                    style={{
                      default: { outline: "none" },
                      hover: { outline: "none", fill: darkMode ? "#334155" : "#bfdbfe" },
                      pressed: { outline: "none" },
                    }}
                  />
                );
              })}
            </>
          )}
        </Geographies>

        {/* Night-side overlay — land only, above land fills, below city markers */}
        <NightOverlay date={mapDate} />

        {/* City markers — always on top */}
        {cities.map((city) => (
          <Marker key={city.name} coordinates={[city.lng, city.lat]}>
            {!isAchrom && (
              <motion.circle
                r={8}
                fill="none"
                stroke="var(--dot-fill)"
                strokeWidth={2}
                initial={{ r: 4, opacity: 0.8 }}
                animate={{ r: 14, opacity: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
              />
            )}
            {isAchrom
              ? <polygon points="0,-7 7,0 0,7 -7,0" fill="var(--dot-fill)" stroke="var(--dot-stroke)" strokeWidth="2" />
              : <circle r={5} fill="var(--dot-fill)" stroke="var(--dot-stroke)" strokeWidth={1.5} />
            }
            <text
              x={0}
              y={-12}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill={labelColor}
              style={{ pointerEvents: "none", userSelect: "none" }}
            >
              {city.name}
            </text>
          </Marker>
        ))}
      </ComposableMap>
    </div>
  );
}
