import {
  points,
  quote,
  fmt,
  category,
  title,
  isLive,
  liveBars,
  assets,
  candles,
  dateLabel,
  DAY,
} from "./market.mjs";
const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  widgets:
    '<rect x="2" y="4" width="15" height="12" rx="2"/><path d="M7 20h13a2 2 0 0 0 2-2V9"/>',
  bell: '<path d="M4 17h16c-2-2-2-4-2-7a6 6 0 0 0-12 0c0 3 0 5-2 7Z"/><path d="M10 20c1 1.5 3 1.5 4 0"/>',
  sliders:
    '<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  trend: '<path d="m2 17 6-6 4 3 9-10m-6 0h6v6"/>',
  line: '<path d="m2 17 6-7 4 4 10-9"/>',
  candles:
    '<path d="M6 2v4m0 9v6M17 3v7m0 7v5"/><rect x="3" y="6" width="6" height="9" rx="1"/><rect x="14" y="10" width="6" height="7" rx="1"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6h1m-1 6h1m-1 6h1"/>',
  pop: '<path d="M13 4h7v7m0-7-10 10"/><path d="M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
  trash: '<path d="M3 6h18m-14 0 1 15h8l1-15M9 6V3h6v3"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-2 8M20 3v7h-7"/>',
  mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  screen:
    '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  chip: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 9h5M6 13h8"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
};
export const ico = (name, size = 18) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  (paths[name] || "") +
  "</svg>";
export const logo = () =>
  '<img alt="" width="32" height="32" src="./icons/favicon.svg"><span class="wordmark">Marker<span>Trader</span></span>';
export const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const flags = {
  EUR: "🇪🇺",
  USD: "🇺🇸",
  GBP: "🇬🇧",
  JPY: "🇯🇵",
  THB: "🇹🇭",
  AUD: "🇦🇺",
  CHF: "🇨🇭",
  CAD: "🇨🇦",
  NZD: "🇳🇿",
  SGD: "🇸🇬",
  CNY: "🇨🇳",
  HKD: "🇭🇰",
};
function flag(c) {
  if (assets[c])
    return (
      '<i class="assetcoin ' +
      c +
      '">' +
      (c === "BTC"
        ? "₿"
        : c === "ETH"
          ? "♦"
          : '<svg viewBox="0 0 24 24" width="65%" height="65%" aria-hidden="true"><path fill="currentColor" d="m8 5-2 6h12l-2-6zm-4 8-2 6h9l-2-6zm10 0-2 6h10l-2-6z"/></svg>') +
      "</i>"
    );
  return '<i class="flag f' + c + '">' + (flags[c] || c.slice(0, 2)) + "</i>";
}
export const badge = (p, dual = true) =>
  '<span aria-hidden="true" class="badges ' +
  (dual ? "dual" : "") +
  '">' +
  flag(p.split("/")[0]) +
  (dual ? flag(p.split("/")[1]) : "") +
  "</span>";
export function pctMarkup(p, style = "") {
  const val = quote(p).pct;
  return val == null
    ? '<span class="neutral pct">—</span>'
    : '<span class="pct ' +
        (val >= 0 ? "gain" : "loss") +
        " " +
        style +
        '" title="' +
        (isLive(p)
          ? "เทียบแท่ง 5 นาทีก่อนหน้า"
          : category(p) === "Forex"
            ? "เทียบวันเผยแพร่ก่อนหน้า"
            : "เทียบตัวอย่างก่อนหน้า") +
        '">' +
        (val >= 0 ? "▴ +" : "▾ −") +
        Math.abs(val).toFixed(2) +
        "%</span>";
}
export function spark(p, n = 30) {
  const raw = points(p)
    .slice(-n)
    .map((x) => x[1]);
  if (raw.length < 2) return "";
  const lo = Math.min(...raw),
    hi = Math.max(...raw),
    path = raw
      .map(
        (v, i) =>
          ((i * 96) / (raw.length - 1)).toFixed(1) +
          "," +
          (hi === lo ? 17 : 30 - (26 * (v - lo)) / (hi - lo)).toFixed(1),
      )
      .join(" ");
  return (
    '<svg aria-hidden="true" class="spark ' +
    (raw.at(-1) >= raw[0] ? "gain" : "loss") +
    '" viewBox="0 0 96 34" preserveAspectRatio="none"><polygon points="0,34 ' +
    path +
    ' 96,34" fill="currentColor" opacity=".09"/><polyline points="' +
    path +
    '" fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>'
  );
}
export const periodDays = { "1M": 31, "3M": 93, "6M": 183, "1Y": 366 };
const nsvg = "http://www.w3.org/2000/svg";
export function plot(
  holder,
  p,
  { period = "1Y", type = "candles", sma = false } = {},
) {
  const live = isLive(p);
  const all = points(p),
    latest = all.at(-1)?.[0] || 0,
    subset = all.filter(
      ([t]) =>
        t >=
        latest -
          (live
            ? { "1M": 1, "3M": 3, "6M": 6, "1Y": 24 }[period] / 24
            : periodDays[period]) *
            DAY,
    );
  if (!subset.length) {
    holder.textContent = "ยังไม่มีข้อมูลราคา";
    return;
  }
  const useBars = type === "candles" && category(p) === "Forex",
    items = useBars
      ? live
        ? liveBars(p).filter((b) => b.t >= subset[0][0])
        : candles(subset)
      : subset.map(([t, c]) => ({ t, c, h: c, l: c }));
  const W = Math.max(300, holder.clientWidth || 750),
    H = Math.max(155, holder.clientHeight || 250),
    left = 8,
    right = W - 71,
    top = 13,
    bottom = H - 29;
  const mn = Math.min(...items.map((a) => a.l)),
    mx = Math.max(...items.map((a) => a.h)),
    pad = (mx - mn) * 0.12 || mx * 0.0005,
    lo = mn - pad,
    hi = mx + pad;
  const step = (right - left) / items.length,
    x = (i) => left + step * (i + 0.5),
    y = (v) => top + ((hi - v) / (hi - lo)) * (bottom - top),
    clipId = "fill-" + Math.random().toString(36).slice(2);
  const last = items.at(-1),
    color = "#8ddcbf",
    down = "#f28e76";
  let parts = [];
  for (let i = 0; i < 5; i++) {
    const yy = top + ((bottom - top) * i) / 4;
    parts.push(
      '<path class="gridline" d="M' +
        left +
        " " +
        yy +
        "H" +
        right +
        '"/><text x="' +
        (right + 8) +
        '" y="' +
        (yy + 4) +
        '">' +
        fmt(hi - ((hi - lo) * i) / 4, p) +
        "</text>",
    );
  }
  const count = Math.min(W < 500 ? 4 : 7, items.length);
  for (let j = 0; j < count; j++) {
    const i = Math.round(((items.length - 1) * j) / Math.max(1, count - 1)),
      xx = x(i),
      dt = new Date(items[i].t);
    const intraday = latest - subset[0][0] < DAY,
      lab = new Intl.DateTimeFormat(
        intraday ? "en-GB" : "th-TH-u-ca-gregory",
        intraday
          ? { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }
          : { day: "numeric", month: "short", timeZone: "Asia/Bangkok" },
      ).format(dt);
    parts.push(
      '<path class="gridline vert" d="M' +
        xx +
        " " +
        top +
        "V" +
        bottom +
        '"/><text x="' +
        Math.min(right - 12, Math.max(19, xx)) +
        '" y="' +
        (H - 6) +
        '" text-anchor="middle">' +
        lab +
        "</text>",
    );
  }
  if (useBars) {
    const bw = Math.max(1.3, Math.min(19, step * 0.66));
    for (const [i, b] of items.entries()) {
      const col = b.c >= b.o ? color : down,
        xx = x(i);
      parts.push(
        '<path stroke="' +
          col +
          '" stroke-width="1.3" d="M' +
          xx +
          " " +
          y(b.h) +
          "V" +
          y(b.l) +
          '"/><rect x="' +
          (xx - bw / 2) +
          '" y="' +
          Math.min(y(b.o), y(b.c)) +
          '" width="' +
          bw +
          '" height="' +
          Math.max(1.5, Math.abs(y(b.o) - y(b.c))) +
          '" rx=".6" fill="' +
          col +
          '"/>',
      );
    }
  } else {
    const d = items
      .map((a, i) => (i ? "L" : "M") + x(i) + " " + y(a.c))
      .join(" ");
    parts.push(
      '<defs><linearGradient id="' +
        clipId +
        '" x2="0" y2="1"><stop stop-color="' +
        color +
        '" stop-opacity=".22"/><stop offset="1" stop-color="' +
        color +
        '" stop-opacity="0"/></linearGradient></defs><path d="' +
        d +
        " V" +
        bottom +
        " H" +
        x(0) +
        ' Z" fill="url(#' +
        clipId +
        ')"/><path d="' +
        d +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2.2"/><circle cx="' +
        x(items.length - 1) +
        '" cy="' +
        y(last.c) +
        '" r="3" fill="' +
        color +
        '"/>',
    );
  }
  if (sma && items.length >= 5) {
    let d = "";
    for (let i = 4; i < items.length; i++) {
      const avg = items.slice(i - 4, i + 1).reduce((a, b) => a + b.c, 0) / 5;
      d += (i === 4 ? "M" : "L") + x(i) + " " + y(avg) + " ";
    }
    parts.push(
      '<path fill="none" stroke="#ffc078" stroke-width="1.8" d="' + d + '"/>',
    );
  }
  const ly = y(last.c);
  parts.push(
    '<path d="M' +
      left +
      " " +
      ly +
      "H" +
      right +
      '" stroke="' +
      color +
      '" opacity=".62" stroke-dasharray="4 4"/><rect x="' +
      right +
      '" y="' +
      (ly - 9) +
      '" width="67" height="18" rx="3" fill="' +
      color +
      '"/><text class="price-tag" x="' +
      (right + 33.5) +
      '" y="' +
      (ly + 4) +
      '" text-anchor="middle">' +
      fmt(last.c, p) +
      "</text>",
  );
  const svg = document.createElementNS(nsvg, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", p + " " + period + " " + fmt(last.c, p));
  svg.innerHTML =
    parts.join("") +
    '<line class="cursorline" visibility="hidden" y1="' +
    top +
    '" y2="' +
    bottom +
    '"/>';
  holder.replaceChildren(svg);
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.hidden = true;
  holder.append(tip);
  let current = items.length - 1;
  const show = (i) => {
    current = Math.max(0, Math.min(items.length - 1, i));
    const b = items[current],
      cx = x(current),
      line = svg.lastElementChild;
    line.setAttribute("x1", cx);
    line.setAttribute("x2", cx);
    line.setAttribute("visibility", "visible");
    tip.textContent =
      dateLabel(b.t, live || category(p) !== "Forex") +
      "  ·  " +
      (useBars
        ? "O " +
          fmt(b.o, p) +
          "  H " +
          fmt(b.h, p) +
          "  L " +
          fmt(b.l, p) +
          "  C "
        : "") +
      fmt(b.c, p);
    tip.hidden = false;
  };
  const hide = () => {
    svg.lastElementChild.setAttribute("visibility", "hidden");
    tip.hidden = true;
  };
  holder.onpointermove = (e) =>
    show(
      Math.floor(
        (e.clientX - holder.getBoundingClientRect().left - left) / step,
      ),
    );
  holder.onpointerleave = hide;
  holder.onblur = hide;
  holder.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      show(current + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
}
