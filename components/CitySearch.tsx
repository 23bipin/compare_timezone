"use client";

import { useState, useRef, useEffect } from "react";
import { cities, City } from "@/data/cities";
import { getGmtOffset } from "@/lib/timezoneUtils";

interface CitySearchProps {
  selected: City;
  onSelect: (city: City) => void;
  darkMode: boolean;
}

export default function CitySearch({ selected, onSelect, darkMode }: CitySearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered =
    query.length >= 2
      ? cities
          .filter(
            (c) =>
              c.name.toLowerCase().includes(query.toLowerCase()) ||
              c.country.toLowerCase().includes(query.toLowerCase()) ||
              c.timezone.toLowerCase().includes(query.toLowerCase())
          )
          .slice(0, 10)
      : [];

  useEffect(() => {
    setHighlighted(0);
  }, [query]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter" && filtered[highlighted]) {
      select(filtered[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  function select(city: City) {
    onSelect(city);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  }

  const base = darkMode
    ? "bg-gray-800 text-gray-100 border-gray-600 placeholder-white"
    : "bg-white text-gray-900 border-gray-300 placeholder-gray-400";

  const dropBase = darkMode
    ? "bg-gray-800 border-gray-600 text-gray-100"
    : "bg-white border-gray-200 text-gray-900";

  return (
    <div className="relative w-full">
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${base} focus-within:ring-2 focus-within:ring-blue-400`}>
        <svg className="w-4 h-4 opacity-50 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          className="bg-transparent outline-none w-full text-sm"
          placeholder={selected.name}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
        />
        {query && (
          <button
            onClick={() => { setQuery(""); setOpen(false); }}
            className="opacity-50 hover:opacity-100 text-xs"
          >
            ✕
          </button>
        )}
      </div>

      {open && filtered.length > 0 && (
        <ul
          ref={listRef}
          className={`absolute z-50 top-full mt-1 w-full rounded-lg border shadow-xl max-h-60 overflow-y-auto ${dropBase}`}
        >
          {filtered.map((city, i) => (
            <li
              key={`${city.name}-${city.timezone}`}
              onMouseDown={() => select(city)}
              className={`px-3 py-2 cursor-pointer flex justify-between items-center text-sm transition-colors ${
                i === highlighted
                  ? darkMode
                    ? "bg-blue-600"
                    : "bg-blue-50"
                  : darkMode
                  ? "hover:bg-gray-700"
                  : "hover:bg-gray-50"
              }`}
            >
              <span>
                <span className="font-medium">{city.name}</span>
                <span className="ml-1 text-xs opacity-60">{city.country}</span>
              </span>
              <span className={`text-xs font-mono ${darkMode ? "text-blue-300" : "text-blue-600"}`}>
                {getGmtOffset(city.timezone)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {open && query.length >= 2 && filtered.length === 0 && (
        <div className={`absolute z-50 top-full mt-1 w-full rounded-lg border shadow-xl px-3 py-2 text-sm opacity-60 ${dropBase}`}>
          No cities found
        </div>
      )}
    </div>
  );
}
