export const VISION_MODES = [
  "default",
  "deuteranopia",
  "protanopia",
  "tritanopia",
  "achromatopsia",
] as const;

export type VisionMode = typeof VISION_MODES[number];

export const VISION_LABELS: Record<VisionMode, string> = {
  default:       "Default",
  deuteranopia:  "Deuteranopia (Red-Green)",
  protanopia:    "Protanopia (Red-Green, dark reds)",
  tritanopia:    "Tritanopia (Blue-Yellow)",
  achromatopsia: "Achromatopsia (Grayscale)",
};
