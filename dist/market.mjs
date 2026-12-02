import {
  stockPairs,
  stockNames,
  isStock,
  stockSeries,
  stockStatus,
  refreshStock,
  initStocks,
  getStockKey,
} from "./stocks.mjs";
import { listenFX, barsFor, lastTick, liveStatus } from "./intraday.mjs";
export const DAY = 86400000;
export const defaults = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "XAU/USD",
  "USD/THB",
  "XAG/USD",
  "BTC/USD",
];
export const assets = {
  XAU: "Gold Spot",
  XAG: "Silver Spot",
  XPT: "Platinum",
  XPD: "Palladium",
  BTC: "Bitcoin",
  ETH: "Ethereum",
};
const currencies = {
  EUR: "Euro",
  USD: "US Dollar",
  GBP: "British Pound",
  JPY: "Japanese Yen",
  THB: "Thai Baht",
  AUD: "Australian Dollar",
  CHF: "Swiss Franc",
  CAD: "Canadian Dollar",
  NZD: "NZ Dollar",
  SGD: "Singapore Dollar",
  CNY: "Chinese Yuan",
  HKD: "HK Dollar",
};
const thaiNames = {
  EUR: "ยูโร",
  USD: "ดอลลาร์สหรัฐ",
  GBP: "ปอนด์อังกฤษ",
  JPY: "เยนญี่ปุ่น",
  THB: "บาทไทย",
  AUD: "ดอลลาร์ออสเตรเลีย",
  CHF: "ฟรังก์สวิส",
  CAD: "ดอลลาร์แคนาดา",
  XAU: "ทองคำ",
  XAG: "โลหะเงิน",
  XPT: "แพลทินัม",
  XPD: "พัลลาเดียม",
  BTC: "บิตคอยน์",
  ETH: "อีเธอเรียม",
};
export const category = (p) =>
  isStock(p)
    ? "Stocks"
    : ["BTC", "ETH"].includes(p.split("/")[0])
      ? "Crypto"
      : assets[p.split("/")[0]]
        ? "Metals"
        : "Forex";
export const title = (p) =>
  p
    .split("/")
    .map((s) => stockNames[s] || assets[s] || currencies[s] || s)
    .join(" / ");
export const thaiTitle = (p) =>
  p
    .split("/")
    .map((s) => stockNames[s] || thaiNames[s] || s)
    .join(" / ");
export function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem("marker1." + k)) ?? d;
  } catch {
    return d;
  }
}
export function write(k, v) {
  try {
    localStorage.setItem("marker1." + k, JSON.stringify(v));
  } catch {}
}
export const watch = () => read("watch", defaults);
export const fmt = (v, p) =>
  Number.isFinite(v)
    ? v.toLocaleString("en-US", {
        minimumFractionDigits: digits(p),
        maximumFractionDigits: digits(p),
      })
    : "—";
export const digits = (p) =>
  category(p) !== "Forex"
    ? 2
    : p.endsWith("/JPY") || p.endsWith("/THB")
      ? 3
      : 5;
export const dateLabel = (t, withTime = false) =>
  t
    ? new Intl.DateTimeFormat("th-TH-u-ca-gregory", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(withTime
          ? { hour: "2-digit", minute: "2-digit", hour12: false }
          : {}),
      }).format(t)
    : "—";
export const today = (ms = Date.now()) =>
  new Date(ms).toISOString().slice(0, 10);
export function cross(row, p) {
  const [a, b] = p.split("/"),
    base = a === "EUR" ? 1 : row[a],
    quote = b === "EUR" ? 1 : row[b];
  return base > 0 && quote > 0 ? quote / base : null;
}
export function appendPoint(history, point) {
  const last = history.at(-1);
  if (
    !Number.isFinite(point[0]) ||
    !Number.isFinite(point[1]) ||
    point[1] <= 0 ||
    point[0] < (last?.[0] ?? 0)
  )
    return history;
  return [...(last?.[0] === point[0] ? history.slice(0, -1) : history), point]
    .filter((x) => x[0] >= point[0] - 370 * DAY)
    .slice(-1800);
}
export function candles(points) {
  const bars = [];
  for (const [t, v] of points) {
    const d = new Date(t),
      monday = t - ((d.getUTCDay() + 6) % 7) * DAY;
    const key = today(monday);
    let b = bars.at(-1);
    if (!b || b.key !== key) {
      bars.push({ key, t, o: v, h: v, l: v, c: v });
      continue;
    }
    b.h = Math.max(b.h, v);
    b.l = Math.min(b.l, v);
    b.c = v;
  }
  return bars;
}
export function hits(a, v) {
  return (
    a.on && Number.isFinite(v) && (a.dir === "up" ? v >= a.level : v <= a.level)
  );
}
export const locked = (name, task) =>
  globalThis.navigator?.locks
    ? navigator.locks.request("marker1." + name, task)
    : task();
export const changeRules = (fn) =>
  locked("rules", () => {
    const old = read("rules", []),
      list = fn(old);
    if (JSON.stringify(list) !== JSON.stringify(old)) write("rules", list);
    return list;
  });
async function evaluate(pair, v, t, feed = "default") {
  const fresh =
    feed === "live"
      ? 120000
      : category(pair) === "Forex" || isStock(pair)
        ? 4 * DAY
        : 10 * 60000;
  if (Date.now() - t > fresh || t > Date.now() + 60000) return;
  const fired = [];
  await changeRules((rules) =>
    rules.map((a) => {
      if (
        a.pair !== pair ||
        (a.feed || "default") !== feed ||
        !hits(a, v) ||
        t < (a.lastObservation ?? 0)
      )
        return a;
      fired.push(a);
      return {
        ...a,
        on: false,
        fired: Date.now(),
        price: feed === "live" ? null : v,
        lastObservation: t,
      };
    }),
  );
  for (const a of fired) {
    const msg = pair + " ถึง " + fmt(v, pair);
    window.dispatchEvent(new CustomEvent("pricealert", { detail: msg }));
    if (globalThis.Notification?.permission === "granted") {
      try {
        new Notification("Marker Trader", {
          body: msg,
          tag: a.id,
          icon: "./icons/icon-192.png",
        });
      } catch {
        navigator.serviceWorker
          ?.getRegistration()
          .then((r) =>
            r?.showNotification("Marker Trader", { body: msg, tag: a.id }),
          )
          .catch(() => {});
      }
    }
  }
}
let seed = { fx: {}, spot: {} },
  fx = {},
  spot = {},
  historyMemo = new Map(),
  codes = [],
  timer,
  refreshing = false,
  interest = () => [],
  notify = () => {};
export function currencyCodes() {
  return codes;
}
function restore() {
  fx = { ...seed.fx, ...read("fx", {}) };
  spot = { ...seed.spot };
  for (const [k, arr] of Object.entries(read("spot", {}))) {
    if (Array.isArray(arr) && arr.length) spot[k] = arr;
  }
  const dates = Object.keys(fx).sort();
  codes = [
    "EUR",
    ...Object.keys(fx[dates.at(-1)] || {}).filter((s) => s !== "EUR"),
  ].sort();
  historyMemo.clear();
}
export const fxMode = () => read("fxMode", "daily");
export const isLive = (p) => category(p) === "Forex" && fxMode() === "live";
export const liveBars = barsFor;
let ruleCache = read("rules", []);
export function syncLive() {
  ruleCache = read("rules", []);
  const a =
    fxMode() === "live"
      ? interest().filter((p) => category(p) === "Forex")
      : [];
  const b = ruleCache
    .filter((r) => r.on && r.feed === "live")
    .map((r) => r.pair);
  listenFX(
    [...new Set([...a, ...b])],
    (p, v, t) => {
      if (
        ruleCache.some((r) => r.pair === p && r.feed === "live" && hits(r, v))
      )
        evaluate(p, v, t, "live").then(() => {
          ruleCache = read("rules", []);
        });
    },
    notify,
  );
}
export function points(p) {
  if (isLive(p)) return barsFor(p).map((b) => [b.t, b.c]);
  return referencePoints(p);
}
function referencePoints(p) {
  if (isStock(p)) return stockSeries(p);
  if (category(p) !== "Forex") return spot[p] || [];
  if (!historyMemo.has(p))
    historyMemo.set(
      p,
      Object.entries(fx)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([d, r]) => [Date.parse(d + "T00:00:00Z"), cross(r, p)])
        .filter((x) => x[1] > 0),
    );
  return historyMemo.get(p);
}
export function quote(p) {
  const a = points(p),
    last = a.at(-1),
    prev = a.at(-2);
  return {
    t: isLive(p) ? (lastTick(p)?.[0] ?? last?.[0]) : last?.[0],
    value: last?.[1],
    pct: prev ? (last[1] / prev[1] - 1) * 100 : null,
  };
}
export const allPairs = () => [
  ...new Set([
    ...defaults,
    ...stockPairs(),
    "AUD/USD",
    "USD/CAD",
    "USD/CHF",
    "NZD/USD",
    "EUR/GBP",
    "EUR/JPY",
    "GBP/JPY",
    "EUR/THB",
    "GBP/THB",
    "JPY/THB",
    ...Object.keys(assets).map((s) => s + "/USD"),
    ...currencyCodes().flatMap((a) =>
      currencyCodes()
        .filter((b) => b !== a)
        .map((b) => a + "/" + b),
    ),
  ]),
];
export const validPair = (p) => typeof p === "string" && allPairs().includes(p);
export function status(p) {
  if (isStock(p)) return stockStatus(p);
  if (isLive(p)) return liveStatus(p);
  const s = read("lastOK", {})[category(p) === "Forex" ? "fx" : p],
    q = quote(p);
  if (
    !navigator.onLine ||
    !s ||
    Date.now() - s > (category(p) === "Forex" ? 7 * 3600000 : 150000)
  )
    return "ข้อมูลที่บันทึกไว้";
  if (category(p) !== "Forex" && Date.now() - q.t > 10 * 60000)
    return "ราคาล่าสุดจากแหล่งข้อมูล";
  return category(p) === "Forex" ? "อัตราอ้างอิงรายวัน" : "ราคาสปอต";
}
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
}
function updated(k, success = true) {
  const ok = read("lastOK", {});
  ok[k] = success ? Date.now() : 0;
  write("lastOK", ok);
}
async function exchange() {
  const d = today(Date.now() - 370 * DAY),
    j = await json("https://api.frankfurter.dev/v1/" + d + "..");
  if (
    j.base !== "EUR" ||
    !j.rates ||
    !Object.values(j.rates).some((r) => r.USD > 0)
  )
    throw Error("FX");
  const cleaned = Object.fromEntries(
    Object.entries(j.rates).filter(
      ([k, r]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(k) &&
        r &&
        Object.values(r).some((v) => Number.isFinite(v) && v > 0),
    ),
  );
  if (!Object.keys(cleaned).length) throw Error("FX");
  write("fx", cleaned);
  updated("fx");
  restore();
  for (const p of new Set(
    read("rules", [])
      .filter((a) => a.on && category(a.pair) === "Forex")
      .map((a) => a.pair),
  )) {
    const pt = referencePoints(p).at(-1);
    if (pt) await evaluate(p, pt[1], pt[0]);
  }
}
async function spotPrice(p) {
  const base = p.split("/")[0],
    j = await json("https://api.gold-api.com/price/" + base);
  const t = Date.parse(j.updatedAt),
    v = j.price;
  if (
    j.symbol !== base ||
    !Number.isFinite(t) ||
    !(v > 0) ||
    !Number.isFinite(v) ||
    t > Date.now() + 60000
  )
    throw Error("spot");
  const local = read("spot", {}),
    prev = (local[p] || seed.spot[p] || []).at(-1);
  if (prev && t < prev[0]) throw Error("old");
  local[p] = appendPoint(local[p] || seed.spot[p] || [], [t, v]);
  write("spot", local);
  updated(p);
  restore();
  await evaluate(p, v, t);
}
let stocksBusy = false;
async function updateStockQuotes(pairs) {
  if (stocksBusy) return;
  stocksBusy = true;
  try {
    for (const p of pairs) {
      const result = await refreshStock(p);
      const latest = result.points.at(-1);
      if (result.alertEligible && latest)
        await evaluate(p, latest[1], latest[0]);
      notify();
    }
  } finally {
    stocksBusy = false;
  }
}
export async function refresh(force = false) {
  syncLive();
  if (!refreshing && navigator.onLine && getStockKey()) {
    const requested = new Set([
      ...interest(),
      ...read("rules", [])
        .filter((a) => a.on)
        .map((a) => a.pair),
    ]);
    const stocks = [...requested].filter(isStock);
    if (stocks.length) updateStockQuotes(stocks);
  }
  if (refreshing || !navigator.onLine) {
    notify();
    return;
  }
  refreshing = true;
  try {
    await locked("prices", async () => {
      const now = Date.now(),
        attempts = read("attempts", {}),
        ok = read("lastOK", {});
      if (
        now - (attempts.fx || 0) > 60000 &&
        (force || now - (ok.fx || 0) > 3 * 3600000)
      ) {
        attempts.fx = now;
        write("attempts", attempts);
        try {
          await exchange();
        } catch {
          updated("fx", false);
        }
        notify();
      }
      const pairs = [
        ...new Set([
          ...interest(),
          ...read("rules", [])
            .filter((a) => a.on)
            .map((a) => a.pair),
        ]),
      ].filter(
        (p) =>
          category(p) !== "Forex" &&
          Object.keys(assets).includes(p.split("/")[0]),
      );
      for (const p of pairs) {
        if (Date.now() - (attempts[p] || 0) < 60000) continue;
        attempts[p] = Date.now();
        write("attempts", attempts);
        try {
          await spotPrice(p);
        } catch {
          updated(p, false);
        }
        notify();
        await delay(1100);
      }
      restore();
      notify();
    });
  } finally {
    refreshing = false;
  }
}
export async function startMarket(getInterest, onChange) {
  interest = getInterest;
  notify = onChange;
  await Promise.all([
    initStocks(),
    (async () => {
      try {
        seed = await (await fetch("./data/seed.json")).json();
      } catch {}
    })(),
  ]);
  restore();
  notify();
  window.addEventListener("storage", (e) => {
    if (e.key?.startsWith("marker1.") && !e.key.endsWith("attempts")) {
      restore();
      if (
        e.key.endsWith("rules") ||
        e.key.endsWith("watch") ||
        e.key.endsWith("fxMode")
      )
        syncLive();
      notify();
    }
  });
  window.addEventListener("online", () => refresh());
  window.addEventListener("offline", notify);
  clearInterval(timer);
  timer = setInterval(() => refresh(), 60000);
  refresh();
}
