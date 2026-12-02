import {
  category,
  title,
  fmt,
  quote,
  status,
  dateLabel,
  isLive,
} from "./market.mjs";
import { stockNames } from "./stocks.mjs";
import {
  presets,
  frames,
  pets,
  sizes,
  fontNames,
  colors,
  effects,
  scenes,
} from "./design.mjs";
import { ico, escape } from "./visual.mjs";
const shapes = {
  windows:
    '<path fill="currentColor" stroke="none" d="M2 5l8-1v7H2zm10-1 10-1.5V11H12zM2 13h8v7l-8-1zm10 0h10v8.5L12 20z"/>',
  more: '<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zm1 5 9 5 9-5M3 17l9 5 9-5"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  paint: '<path d="m3 18 2-4L17 2l5 5L10 19l-7 2zM14 5l5 5"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8L21 9h-8z"/>',
  pin: '<path d="m9 3 9 5-3 2-2 6-6-3-3 1 4-6zM10 15l-5 7"/>',
  grip: '<path d="M8 5h1m6 0h1M8 12h1m6 0h1M8 19h1m6 0h1"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
  minus: '<path d="M4 12h16"/>',
  folder: '<path d="M2 7V4h7l3 3h10v13H2z"/>',
};
export const icon = (k, n = 17) =>
  shapes[k]
    ? '<svg aria-hidden="true" width="' +
      n +
      '" height="' +
      n +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      shapes[k] +
      "</svg>"
    : ico(k, n);
export const hydrate = (root = document) =>
  root
    .querySelectorAll("i[data-icon]")
    .forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
export const short = (p) => (category(p) === "Stocks" ? p.split("/")[0] : p);
export const fullname = (p) =>
  stockNames[p.split("/")[0]] || title(p).split(" / ")[0];
const typeName = {
  Stocks: "US STOCK",
  Forex: "FOREX",
  Metals: "METALS",
  Crypto: "CRYPTO",
};
const tickerIcon = (p) =>
  category(p) === "Stocks"
    ? "chip"
    : category(p) === "Forex"
      ? "globe"
      : category(p) === "Crypto"
        ? "bolt"
        : "layers";
export const glyph = (p) =>
  '<span class="asset-glyph cat' +
  category(p) +
  '">' +
  icon(tickerIcon(p), 17) +
  "</span>";
export function styleAttrs(c) {
  return (
    "--accent:" +
    c.accent +
    ";--weight:" +
    c.weight +
    "px;--digits:" +
    c.fontSize +
    "px;--cardw:" +
    sizes[c.size].width +
    "px;--cardh:" +
    sizes[c.size].height +
    "px"
  );
}
export function face(c, desktop = false) {
  const credit = desktop
    ? '<button class="card-credit" data-act="creator">เครดิต @Safeiooi</button>'
    : '<a class="card-credit" href="./credits/safeiooi" target="_blank" rel="noopener">เครดิต @Safeiooi</a>';
  return (
    '<div class="widgetface frame-' +
    c.frame +
    " scene-" +
    c.scene +
    " font-" +
    c.font +
    '" style="' +
    styleAttrs(c) +
    '"><div class="card-shade"></div>' +
    (c.pet === "none"
      ? ""
      : '<img class="sprite" alt="' +
        pets[c.pet] +
        '" draggable="false" src="./art/' +
        c.pet +
        '.png">') +
    '<div class="facecontent"><span class="facecategory"><i></i>' +
    typeName[category(c.pair)] +
    '</span><strong class="symbol">' +
    escape(short(c.pair)) +
    '</strong><span class="company">' +
    escape(fullname(c.pair)) +
    '</span><div class="price-row"><b data-q="value">—</b><span>' +
    escape(c.pair.split("/")[1]) +
    '</span></div><span class="delta" data-q="pct">—</span></div><div class="quote-meta"><span data-q="stamp"></span>' +
    credit +
    '</div><div class="effect-layer" aria-hidden="true"><i>✦</i><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div></div>'
  );
}
export function runEffect(el, c, dir, preview = false) {
  if (
    !el ||
    (!c.motion && !preview) ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
    return;
  for (const name of ["fx-spark", "fx-flash", "fx-pulse", "rise", "fall"])
    el.classList.remove(name);
  if (c[dir] === "none") return;
  void el.offsetWidth;
  el.classList.add(dir, "fx-" + c[dir]);
}
export function updateFace(el, c, previous, allowMotion = true) {
  const target = el.querySelector(".widgetface");
  if (!target) return;
  const q = quote(c.pair),
    pct = q.pct,
    st = status(c.pair);
  const change =
    pct == null
      ? "—"
      : (pct > 0 ? "▴ +" : pct < 0 ? "▾ −" : "") +
        Math.abs(pct).toFixed(2) +
        "%";
  const v = el.querySelector('[data-q="value"]'),
    d = el.querySelector('[data-q="pct"]'),
    label = el.querySelector('[data-q="stamp"]');
  v.textContent = fmt(q.value, c.pair);
  d.textContent = change;
  d.className =
    "delta " + (pct == null || pct === 0 ? "neutral" : pct > 0 ? "up" : "down");
  d.title =
    category(c.pair) === "Stocks"
      ? "เทียบราคาปิดสองจุดล่าสุดที่แหล่งข้อมูลมี"
      : isLive(c.pair)
        ? "เทียบแท่ง 5 นาทีก่อนหน้า"
        : "เทียบข้อมูลก่อนหน้า";
  const isStock = category(c.pair) === "Stocks";
  label.textContent = isStock
    ? st
    : st +
      " · " +
      dateLabel(q.t, category(c.pair) !== "Forex" || isLive(c.pair));
  label.title = label.textContent;
  const old = previous.get(c.id);
  const stream = isStock
    ? st.split(" · ").slice(0, 2).join("/")
    : isLive(c.pair)
      ? "deriv"
      : category(c.pair);
  if (
    allowMotion &&
    old?.pair === c.pair &&
    old.stream === stream &&
    Number.isFinite(q.value) &&
    Number.isFinite(old.value) &&
    q.t >= old.t &&
    q.value !== old.value
  )
    runEffect(target, c, q.value > old.value ? "rise" : "fall");
  previous.set(c.id, { pair: c.pair, t: q.t, value: q.value, stream });
}
const options = (map, value) =>
  Object.entries(map)
    .map(
      ([key, label]) =>
        '<option value="' +
        key +
        '" ' +
        (key === value ? "selected" : "") +
        ">" +
        escape(label) +
        "</option>",
    )
    .join("");
const choose = (key, k, label, selected) =>
  '<button type="button" data-key="' +
  key +
  '" data-val="' +
  k +
  '" class="' +
  (k === selected ? "chosen" : "") +
  '" aria-pressed="' +
  (k === selected) +
  '">' +
  label +
  "</button>";
const range = (key, text, value, min, max, unit) =>
  '<label class="range-label"><span>' +
  text +
  '</span><output data-out="' +
  key +
  '">' +
  value +
  unit +
  '</output><input aria-label="' +
  text +
  '" data-control="' +
  key +
  '" type="range" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  value +
  '" style="--fill:' +
  ((value - min) / (max - min)) * 100 +
  '%"></label>';
function effectField(k, c) {
  const rising = k === "rise";
  return (
    '<div class="effect-field"><div><b class="' +
    (rising ? "positive" : "negative") +
    '">' +
    (rising ? "▴ ราคาขึ้น" : "▾ ราคาลง") +
    '</b><button class="testfx" data-test="' +
    k +
    '">ทดลอง</button></div><select data-control="' +
    k +
    '" aria-label="เอฟเฟกต์' +
    (rising ? "ราคาขึ้น" : "ราคาลง") +
    '">' +
    options(effects, c[k]) +
    "</select></div>"
  );
}
export function inspector(c, tab, standalone) {
  const style = tab === "design";
  return (
    '<div class="ins-section pickasset"><span class="fieldname">สินทรัพย์</span><button data-act="asset" class="picker">' +
    glyph(c.pair) +
    "<span><b>" +
    escape(short(c.pair)) +
    "</b><small>" +
    escape(fullname(c.pair)) +
    "</small></span>" +
    icon("down", 14) +
    '</button></div><div class="tabs">' +
    choose("tab", "design", icon("paint", 14) + " รูปลักษณ์", tab) +
    choose("tab", "effects", icon("bolt", 14) + " เอฟเฟกต์", tab) +
    "</div>" +
    (style
      ? '<div class="ins-section"><span class="fieldname">ตัวละคร</span><div class="petlist">' +
        Object.entries(pets)
          .map(([k, l]) =>
            choose(
              "pet",
              k,
              (k === "none"
                ? '<span class="nopet">∅</span>'
                : '<img src="./art/' + k + '.png" alt="">') +
                "<small>" +
                l +
                "</small>",
              c.pet,
            ),
          )
          .join("") +
        '</div></div><div class="ins-section"><div class="dual-field"><label>รูปแบบกรอบ<select data-control="frame">' +
        options(frames, c.frame) +
        '</select></label><label>ฉากหลัง<select data-control="scene">' +
        options(scenes, c.scene) +
        '</select></label></div><div class="colorrow"><span class="fieldname">สีกรอบ</span><div class="swatches">' +
        colors
          .map((color) =>
            choose(
              "accent",
              color,
              '<i style="--sw:' +
                color +
                '">' +
                (c.accent === color ? icon("check", 11) : "") +
                "</i>",
              c.accent,
            ),
          )
          .join("") +
        '<label class="custom-color" title="เลือกสีเอง">+<input aria-label="เลือกสีกรอบเอง" data-control="accent" type="color" value="' +
        c.accent +
        '"></label></div></div>' +
        range("weight", "ความหนากรอบ", c.weight, 1, 5, " px") +
        '</div><div class="ins-section"><div class="dual-field"><label>ฟอนต์ตัวเลข<select data-control="font">' +
        options(fontNames, c.font) +
        '</select></label><label>ขนาดการ์ด<select data-control="size">' +
        options(
          Object.fromEntries(
            Object.entries(sizes).map(([k, s]) => [k, s.label]),
          ),
          c.size,
        ) +
        "</select></label></div>" +
        range("fontSize", "ขนาดตัวเลข", c.fontSize, 24, 62, " px") +
        "</div>"
      : '<div class="ins-section"><label class="motion"><span>เอฟเฟกต์เมื่อราคาเปลี่ยน</span><input type="checkbox" data-control="motion" ' +
        (c.motion ? "checked" : "") +
        "></label>" +
        effectField("rise", c) +
        effectField("fall", c) +
        '<p class="note">ปุ่มทดลองแสดงเอฟเฟกต์โดยใช้ราคาบนการ์ดเท่าเดิม</p></div>') +
    '<div class="ins-foot">' +
    (standalone
      ? '<button class="btn primary wide" data-act="finish">' +
        icon("check") +
        ' เสร็จสิ้น</button><div class="win-extra"><button data-act="data">แหล่งราคา / API</button><button data-act="import">นำเข้าดีไซน์</button><button data-act="export">ส่งออกดีไซน์</button><button data-act="alert">แจ้งเตือน</button></div>'
      : '<button class="btn primary wide" data-act="pop">' +
        icon("pop", 16) +
        " เปิดเป็นวิดเจ็ต</button>") +
    "</div>"
  );
}
export function presetTiles(c) {
  return Object.entries(presets)
    .map(([k, p]) => {
      const selected = ["scene", "pet", "frame", "accent", "font"].every(
        (key) => p[key] === c[key],
      );
      return (
        '<button class="stylecard ' +
        (selected ? "chosen" : "") +
        '" data-preset="' +
        k +
        '" aria-pressed="' +
        selected +
        '"><div class="thumb" style="background-image:url(./art/' +
        p.plate +
        ')">' +
        (selected
          ? '<span class="tick">' + icon("check", 13) + "</span>"
          : "") +
        '</div><div class="styleinfo"><div><b>' +
        p.name +
        "</b><small>" +
        p.caption +
        '</small></div><i style="background:' +
        p.accent +
        '"></i></div></button>'
      );
    })
    .join("");
}
