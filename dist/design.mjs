import { read, write, validPair } from "./market.mjs";
export const presets = {
  grove: {
    name: "Bamboo Grove",
    caption: "ป่าไผ่ · แพนด้าแดง",
    plate: "panda-scene.webp",
    scene: "forest",
    pet: "panda",
    frame: "pixel",
    accent: "#93e5ad",
    font: "arcade",
    rise: "spark",
    fall: "pulse",
  },
  summit: {
    name: "Frost Peak",
    caption: "ยอดเขาหิมะ · เสือหิมะขาว",
    plate: "leopard-scene.webp",
    scene: "frost",
    pet: "leopard",
    frame: "glow",
    accent: "#b3b6ff",
    font: "mono",
    rise: "pulse",
    fall: "flash",
  },
  orbit: {
    name: "Midnight",
    caption: "ท้องฟ้ายามค่ำ · มินิมอล",
    plate: "wallpaper.webp",
    scene: "night",
    pet: "none",
    frame: "line",
    accent: "#dab4ff",
    font: "display",
    rise: "flash",
    fall: "pulse",
  },
};
export const fontNames = { arcade: "Arcade", mono: "Mono", display: "Display" };
export const frames = {
  pixel: "พิกเซล",
  glow: "เรืองแสง",
  line: "เส้นเรียบ",
  none: "ไม่มี",
};
export const pets = {
  panda: "แพนด้าแดง",
  leopard: "เสือหิมะขาว",
  none: "ไม่มีตัวละคร",
};
export const effects = {
  spark: "ประกายดาว",
  pulse: "เรืองแสง",
  flash: "แฟลช",
  none: "ปิด",
};
export const colors = ["#93e5ad", "#b3b6ff", "#ffb88e", "#f6a8d2", "#87d7f0"];
export const scenes = { forest: "ป่าไผ่", frost: "ภูเขาหิมะ", night: "ท้องฟ้ายามค่ำ" };
export const sizes = {
  small: { label: "เล็ก", width: 300, height: 160 },
  medium: { label: "กลาง", width: 386, height: 202 },
  large: { label: "ใหญ่", width: 470, height: 242 },
};
const clamp = (n, min, max, fallback) =>
  Number.isFinite(+n) ? Math.max(min, Math.min(max, +n)) : fallback;
export const id = () =>
  globalThis.crypto?.randomUUID?.() ||
  "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const key = (v, map, def) => (Object.hasOwn(map, v) ? v : def);
export function cardDefaults(pair = "NVDA/USD") {
  return {
    id: id(),
    pair,
    scene: "forest",
    pet: "panda",
    frame: "pixel",
    accent: colors[0],
    font: "arcade",
    fontSize: 42,
    size: "medium",
    weight: 2,
    rise: "spark",
    fall: "pulse",
    motion: true,
    x: 0.5,
    y: 0.48,
  };
}
export function normalize(obj = {}, fallback = "NVDA/USD") {
  const d = cardDefaults(fallback);
  return {
    ...d,
    id:
      typeof obj.id === "string" && /^[a-z\d-]{1,50}$/i.test(obj.id)
        ? obj.id
        : d.id,
    pair: validPair(obj.pair) ? obj.pair : fallback,
    scene: key(obj.scene, scenes, d.scene),
    pet: key(obj.pet, pets, d.pet),
    frame: key(obj.frame, frames, d.frame),
    font: key(obj.font, fontNames, d.font),
    size: key(obj.size, sizes, d.size),
    accent: /^#[a-f\d]{6}$/i.test(obj.accent) ? obj.accent : d.accent,
    weight: clamp(obj.weight, 1, 5, 2),
    fontSize: clamp(obj.fontSize, 24, 62, 42),
    rise: key(obj.rise, effects, d.rise),
    fall: key(obj.fall, effects, d.fall),
    motion: obj.motion !== false,
    x: clamp(obj.x, 0, 1, 0.5),
    y: clamp(obj.y, 0, 1, 0.48),
  };
}
export function makeBoard(raw) {
  const cards = Array.isArray(raw?.cards)
    ? raw.cards
        .slice(0, 16)
        .filter((x) => x && typeof x === "object")
        .map((o) => normalize(o))
    : [];
  if (!cards.length) cards.push(cardDefaults());
  const ids = new Set();
  for (const c of cards) {
    if (ids.has(c.id)) c.id = id();
    ids.add(c.id);
  }
  return {
    version: 2,
    cards,
    selected: cards.some((c) => c.id === raw?.selected)
      ? raw.selected
      : cards[0].id,
    grid: raw?.grid === true,
  };
}
export const boardKey = "desk.v2";
export const getBoard = () => makeBoard(read(boardKey, null));
export const saveBoard = (b) => write(boardKey, b);
export function applyPreset(c, k) {
  const p = presets[k];
  if (!p) return;
  for (const key of ["pet", "scene", "accent", "frame", "font", "rise", "fall"])
    c[key] = p[key];
}
export function widgetLink(c) {
  const u = new URL("./widget.html", location.href);
  u.searchParams.set("card", JSON.stringify(c));
  return u;
}
