export const STAGES = ["Idea", "Scripted", "Shot", "Edited", "Posted"] as const;
export const PILLARS = ["Marketing", "D2C brand building", "Tech & automation", "Business growth", "Aesthetic short film"];
export const FORMATS = ["Talking head reel", "Voiceover + B-roll", "Screen recording tutorial", "Cinematic short (no talking)", "Carousel post"];
export const LENGTHS = ["15 sec", "30 sec", "45 sec", "60 sec", "90 sec"];
export const GEAR = ["Phone only", "Phone + tripod + lav mic", "Phone + gimbal", "Mirrorless camera"];
export const PLACES = ["Home desk / room", "Bytedepth office or warehouse", "Outdoors / street", "Café", "Car"];

export type Settings = {
  brand: string;
  handle: string;
  what: string;
  audience: string;
  voice: string;
  currency: string;
  margin: number | null;
  target: number | null;
  ue?: { aov: number; cogs: number; ship: number; fee: number; rto: number; cpa: number };
};

export const DEFAULT_SETTINGS: Settings = {
  brand: "Bytedepth",
  handle: "nitisfoundry",
  what: "",
  audience: "",
  voice: "",
  currency: "₹",
  margin: null,
  target: null,
};
