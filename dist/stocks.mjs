// Stock archives and personal end-of-day prices are separate series throughout.
export const stockNames = {
  NVDA: "NVIDIA", AAPL: "Apple", MSFT: "Microsoft", TSLA: "Tesla",
  AMZN: "Amazon", GOOGL: "Alphabet Class A", GOOG: "Alphabet Class C",
  META: "Meta Platforms", AMD: "Advanced Micro Devices", INTC: "Intel",
  AVGO: "Broadcom", TSM: "Taiwan Semiconductor ADR", NFLX: "Netflix",
  PLTR: "Palantir Technologies", COIN: "Coinbase", MU: "Micron Technology",
  ARM: "Arm Holdings ADR", QCOM: "Qualcomm", AMAT: "Applied Materials",
  TXN: "Texas Instruments", ORCL: "Oracle", ADBE: "Adobe", CRM: "Salesforce",
  IBM: "IBM", CSCO: "Cisco Systems", CRWD: "CrowdStrike", PANW: "Palo Alto Networks",
  NOW: "ServiceNow", SHOP: "Shopify", AXP: "American Express", JPM: "JPMorgan Chase",
  BAC: "Bank of America", GS: "Goldman Sachs", V: "Visa", MA: "Mastercard",
  "BRK.B": "Berkshire Hathaway Class B", WMT: "Walmart", COST: "Costco",
  HD: "Home Depot", KO: "Coca-Cola", PEP: "PepsiCo", MCD: "McDonald's",
  SBUX: "Starbucks", DIS: "Walt Disney", NKE: "Nike", UBER: "Uber Technologies",
  ABNB: "Airbnb", BA: "Boeing", CAT: "Caterpillar", GE: "GE Aerospace",
  XOM: "Exxon Mobil", CVX: "Chevron", JNJ: "Johnson & Johnson", LLY: "Eli Lilly",
  UNH: "UnitedHealth Group", PFE: "Pfizer", ABT: "Abbott Laboratories",
  T: "AT&T", VZ: "Verizon", TMUS: "T-Mobile US", F: "Ford", GM: "General Motors"
};

const marketCodes = new Set("EUR USD GBP JPY THB AUD CHF CAD NZD SGD CNY HKD BGN BRL CZK DKK HUF IDR ILS INR ISK KRW MXN MYR NOK PHP PLN RON SEK TRY ZAR XAU XAG XPT XPD BTC ETH".split(" "));
const validTicker = (s) => /^[A-Z]{1,5}(?:\.[A-Z])?$/.test(s) && !marketCodes.has(s);
const namespace = "marker1.stocks.";
const DAY = 86400000;
const histories = new Map();
const archiveSources = new Map();
const recent = new Map();
const errors = new Map();
const pending = new Map();
const retryAfter = new Map();
const timeFmt = new Intl.DateTimeFormat("th-TH-u-ca-gregory", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
});
let initialization, revision = 0, memoryKey = "";
function readStorage(where, key, fallback) {
  try { return JSON.parse(globalThis[where].getItem(namespace + key)) ?? fallback; }
  catch { return fallback; }
}
function saveStorage(where, key, value) {
  try { globalThis[where].setItem(namespace + key, JSON.stringify(value)); } catch {}
}
const custom = new Set(readStorage("localStorage", "custom", []).filter(validTicker));
globalThis.addEventListener?.("storage", (e) => {
  if (e.key !== namespace + "custom" && e.key !== null) return;
  custom.clear();
  for (const symbol of readStorage("localStorage", "custom", []).filter(validTicker)) custom.add(symbol);
});
export function stockPairs() {
  return [...new Set([...Object.keys(stockNames), ...custom])].map((symbol) => symbol + "/USD");
}
export function registerStockTicker(input) {
  const value = String(input).trim().toUpperCase();
  if (!validTicker(value)) return false;
  if (!(value in stockNames)) {
    const saved = readStorage("localStorage", "custom", []);
    custom.add(value);
    saveStorage("localStorage", "custom", [...new Set([...saved.filter(validTicker), ...custom])]);
  }
  return true;
}
export function isStock(pair) {
  if (typeof pair !== "string" || !pair.endsWith("/USD")) return false;
  const symbol = pair.slice(0, -4);
  return Object.hasOwn(stockNames, symbol) || custom.has(symbol);
}
export function getStockKey() {
  return readStorage("sessionStorage", "key", memoryKey);
}
export function setStockKey(value) {
  const key = String(value || "").trim();
  if (key === getStockKey()) return;
  revision++;
  memoryKey = key;
  saveStorage("sessionStorage", "key", key);
  saveStorage("sessionStorage", "prices", {});
  recent.clear(); errors.clear(); retryAfter.clear(); pending.clear();
}
function normalized(rows) {
  const result = new Map();
  for (const [date, raw] of rows) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const stamp = Date.parse(date), price = Number(raw);
    if (Number.isFinite(stamp) && stamp <= Date.now() && Number.isFinite(price) && price > 0) result.set(stamp, price);
  }
  return [...result].sort((a,b) => a[0]-b[0]);
}
export function initStocks() {
  if (!initialization) {
    for (const [p, value] of Object.entries(readStorage("sessionStorage", "prices", {}))) {
      if (getStockKey() && isStock(p) && Array.isArray(value?.points) && value.points.length) recent.set(p,value);
    }
    initialization = fetch(new URL("./data/stocks-history.json", import.meta.url))
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(({series}) => {
        for (const [ticker, value] of Object.entries(series)) {
          const p = ticker + "/USD";
          histories.set(p,normalized(value.points));
          archiveSources.set(p,value.source);
        }
      }).catch(() => { initialization = null; });
  }
  return initialization;
}
export function stockSeries(pair) {
  return recent.get(pair)?.points ?? histories.get(pair) ?? [];
}
function sourceOf(pair) {
  return recent.has(pair) ? "Alpha Vantage" : archiveSources.get(pair) || "";
}
export function stockStatus(pair) {
  const points = stockSeries(pair), source = sourceOf(pair);
  const latest = points.at(-1);
  const label = latest
    ? (recent.has(pair) ? "ราคาปิด" : "ประวัติ") + " · " + source + " · " + timeFmt.format(latest[0])
    : (getStockKey() ? "รอราคาปิด Alpha Vantage" : "ใส่คีย์ Alpha Vantage เพื่อดูราคาปิด");
  return errors.get(pair) ? label + " · " + errors.get(pair) : label;
}
function response(pair, alertEligible = false) {
  return {points:stockSeries(pair),source:sourceOf(pair),alertEligible,error:errors.get(pair)};
}
function reserveCall() {
  const day = new Date().toISOString().slice(0,10);
  const usage = readStorage("localStorage","quota",{});
  const count = usage.day === day ? (Number(usage.count) || 0) : 0;
  if (count >= 25) return false;
  saveStorage("localStorage","quota",{day,count:count+1});
  return true;
}
async function update(pair, key, session, signal) {
  const allowed = globalThis.navigator?.locks
    ? await navigator.locks.request("marker1.stocks.quota",reserveCall)
    : reserveCall();
  if (!allowed) {
    errors.set(pair,"ครบโควตา 25 ครั้งวันนี้");
    return response(pair);
  }
  const symbol = pair.slice(0,-4);
  const url = new URL("https://www.alphavantage.co/query");
  url.search = new URLSearchParams({function:"TIME_SERIES_DAILY",symbol,apikey:key});
  try {
    const options = {cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"};
    const timeout = AbortSignal.timeout(14000);
    options.signal = signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal || timeout;
    const r = await fetch(url, options);
    if (r.status === 429) throw new Error("ผู้ให้บริการจำกัดจำนวนคำขอ");
    if (!r.ok) throw new Error("ติดต่อ Alpha Vantage ไม่สำเร็จ");
    const data = await r.json();
    if (session !== revision || getStockKey() !== key) return response(pair);
    if (data.Note || data.Information) {
      const message = String(data.Note || data.Information);
      throw new Error(/rate limit|requests? per (day|minute)|frequency/i.test(message) ? "ผู้ให้บริการจำกัดจำนวนคำขอ" : "โปรดตรวจคีย์และสิทธิ์ของบัญชี");
    }
    if (String(data["Meta Data"]?.["2. Symbol"] || "").toUpperCase() !== symbol) throw new Error("ไม่พบข้อมูลของสัญลักษณ์นี้");
    // Use raw closes exclusively; never combine with an adjusted or archival series.
    const points = normalized(Object.entries(data["Time Series (Daily)"] || {}).map(([date,row]) => [date,row["4. close"]]));
    if (!points.length) throw new Error("ไม่พบราคาปิด");
    const prev = recent.get(pair);
    if (prev && prev.points.at(-1)[0] > points.at(-1)[0]) throw new Error("ข้อมูลที่ได้เก่ากว่าค่าบนเครื่อง");
    recent.set(pair,{points,checked:Date.now()});
    saveStorage("sessionStorage","prices",Object.fromEntries(recent));
    errors.delete(pair);
    // Weekends and exchange closures produce older valid closes. Dates are session labels in UTC.
    const age = Date.now() - points.at(-1)[0];
    return response(pair, age >= 0 && age <= 4*DAY);
  } catch (err) {
    if (session === revision && getStockKey() === key) {
      errors.set(pair,err?.name === "TypeError" || /Abort|Timeout/.test(err?.name) ? "ยังเชื่อมต่อไม่ได้" : err.message || "อ่านข้อมูลไม่ได้");
      retryAfter.set(pair,Date.now()+60*60000);
    }
    return response(pair);
  }
}
export async function refreshStock(pair,{signal}={}) {
  await initStocks();
  const key = getStockKey();
  if (!isStock(pair) || !key || globalThis.navigator?.onLine === false) return response(pair);
  if (pending.has(pair)) return pending.get(pair);
  if ((recent.get(pair)?.checked ?? 0) + 8*3600000 > Date.now() || (retryAfter.get(pair) || 0) > Date.now()) return response(pair);
  const task = update(pair,key,revision,signal);
  pending.set(pair,task);
  try { return await task; } finally { if (pending.get(pair) === task) pending.delete(pair); }
}
