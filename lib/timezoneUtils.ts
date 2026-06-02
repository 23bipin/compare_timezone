import { DateTime } from "luxon";

export function getGmtOffset(timezone: string, dt?: DateTime): string {
  const d = dt || DateTime.now().setZone(timezone);
  const offset = d.offset; // in minutes
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  if (mins === 0) return `GMT ${sign}${hours}`;
  return `GMT ${sign}${hours}:${String(mins).padStart(2, "0")}`;
}

export function getOffsetMinutes(timezone: string): number {
  return DateTime.now().setZone(timezone).offset;
}

export function formatTimeDifference(tz1: string, tz2: string): string {
  const off1 = DateTime.now().setZone(tz1).offset;
  const off2 = DateTime.now().setZone(tz2).offset;
  const diffMinutes = off2 - off1;

  if (diffMinutes === 0) return "Same time";

  const absDiff = Math.abs(diffMinutes);
  const hours = Math.floor(absDiff / 60);
  const mins = absDiff % 60;

  let diffStr = "";
  if (hours > 0 && mins > 0) {
    diffStr = `${hours}h ${mins}m`;
  } else if (hours > 0) {
    diffStr = `${hours}hr${hours !== 1 ? "s" : ""}`;
  } else {
    diffStr = `${mins}m`;
  }

  return diffMinutes > 0 ? `ahead by ${diffStr}` : `behind by ${diffStr}`;
}

export function getTimeDiffLabel(city1Name: string, city2Name: string, tz1: string, tz2: string): string {
  const off1 = DateTime.now().setZone(tz1).offset;
  const off2 = DateTime.now().setZone(tz2).offset;
  const diffMinutes = off2 - off1;

  if (diffMinutes === 0) return `${city1Name} and ${city2Name} are in the same timezone`;

  const absDiff = Math.abs(diffMinutes);
  const hours = Math.floor(absDiff / 60);
  const mins = absDiff % 60;

  let diffStr = "";
  if (hours > 0 && mins > 0) diffStr = `${hours}h ${mins}m`;
  else if (hours > 0) diffStr = `${hours}hr${hours !== 1 ? "s" : ""}`;
  else diffStr = `${mins}m`;

  if (diffMinutes > 0) {
    return `${city2Name} is ${diffStr} ahead of ${city1Name}`;
  } else {
    return `${city2Name} is ${diffStr} behind ${city1Name}`;
  }
}

/** Calculate approximate sunrise and sunset hours (local time, 0-24) from lat/lng and date */
export function getSunriseSunset(lat: number, lng: number, date: Date): { sunrise: number; sunset: number } {
  const dayOfYear = getDayOfYear(date);
  const B = (360 / 365) * (dayOfYear - 81);
  const Br = (B * Math.PI) / 180;

  const declinationDeg = 23.45 * Math.sin(Br);
  const declinationRad = (declinationDeg * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;

  const cosHourAngle = -Math.tan(latRad) * Math.tan(declinationRad);

  if (cosHourAngle > 1) return { sunrise: 12, sunset: 12 }; // polar night
  if (cosHourAngle < -1) return { sunrise: 0, sunset: 24 }; // midnight sun

  const hourAngleDeg = (Math.acos(cosHourAngle) * 180) / Math.PI;
  const eot = equationOfTime(dayOfYear);
  const longitudeCorrection = lng / 15;

  const sunriseUTC = 12 - hourAngleDeg / 15 - eot / 60 - longitudeCorrection;
  const sunsetUTC = 12 + hourAngleDeg / 15 - eot / 60 - longitudeCorrection;

  return {
    sunrise: ((sunriseUTC % 24) + 24) % 24,
    sunset: ((sunsetUTC % 24) + 24) % 24,
  };
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function equationOfTime(dayOfYear: number): number {
  const B = (360 / 365) * (dayOfYear - 81);
  const Br = (B * Math.PI) / 180;
  return 9.87 * Math.sin(2 * Br) - 7.53 * Math.cos(Br) - 1.5 * Math.sin(Br);
}

export function timeToAngle(hours: number, minutes: number, seconds: number, isHour: boolean): number {
  if (isHour) {
    return ((hours % 12) + minutes / 60 + seconds / 3600) * 30;
  }
  return (minutes + seconds / 60) * 6;
}

export function angleToHours(angle: number, currentHours: number): number {
  const h = ((angle / 30) % 12 + 12) % 12;
  // Preserve AM/PM
  const isPM = currentHours >= 12;
  return isPM ? h + 12 : h;
}

export function angleToMinutes(angle: number): number {
  return Math.round((((angle / 6) % 60) + 60) % 60);
}
