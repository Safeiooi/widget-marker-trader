import {
  startMarket,
  refresh,
  category,
  fmt,
  dateLabel,
  quote,
  watch,
  read,
  write,
  validPair,
  allPairs,
  status,
  fxMode,
  isLive,
  syncLive,
} from "./market.mjs";
import { badge, pctMarkup, spark, ico } from "./visual.mjs";
import {
  config,
  layouts,
  themes,
  pinWidget,
  install,
  setupInstall,
  installHelp,
} from "./widgets.mjs";
const $ = (q) => document.querySelector(q),
  params = new URLSearchParams(location.search);
let state, messageTimer;
function message(m) {
  $("#toast").textContent = m;
  $("#toast").hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => ($("#toast").hidden = true), 4000);
}
function value() {
  const c = config(),
    p = params.get("pair"),
    l = params.get("layout"),
    t = params.get("theme");
  return {
    layout: Object.hasOwn(layouts, l) ? l : c.layout,
    theme: Object.hasOwn(themes, t) ? t : c.theme,
    pair: validPair(p) ? p : c.pair,
  };
}
const opts = (entries, v) =>
  entries
    .map(
      ([k, n]) =>
        "<option " +
        (k === v ? "selected" : "") +
        ' value="' +
        k +
        '">' +
        n +
        "</option>",
    )
    .join("");
function item(p) {
  const q = quote(p);
  return (
    '<div class="wrow"><span>' +
    badge(p, false) +
    p +
    "</span><span>" +
    fmt(q.value, p) +
    "</span>" +
    pctMarkup(p) +
    "<small>" +
    status(p) +
    " · " +
    dateLabel(q.t, category(p) !== "Forex" || isLive(p)) +
    "</small></div>"
  );
}
function render() {
  state = value();
  const { layout, theme, pair } = state,
    q = quote(pair),
    fx = category(pair) === "Forex";
  document.body.className = "widget " + theme;
  document.title =
    (layout === "list" ? "Watchlist" : pair + " " + fmt(q.value, pair)) +
    " · Marker Trader";
  $("#widget").innerHTML =
    layout === "list"
      ? '<strong class="wlisttitle">WATCHLIST · ' +
        watch().length +
        "</strong>" +
        (watch().map(item).join("") || "<p>เพิ่มคู่ที่เทอร์มินัลเพื่อเริ่มติดตาม</p>")
      : '<div class="wtitle"><span>' +
        badge(pair, false) +
        pair +
        "</span><small>" +
        category(pair).toUpperCase() +
        '</small></div><div class="wprice"><strong>' +
        fmt(q.value, pair) +
        "</strong>" +
        pctMarkup(pair) +
        "</div>" +
        (layout === "chart" ? spark(pair, 60) : "") +
        '<div class="sourceinfo"><span>' +
        (isLive(pair) ? "Deriv" : fx ? "ECB · Frankfurter" : "Gold API") +
        " · " +
        status(pair) +
        "</span><span>" +
        dateLabel(q.t, !fx || isLive(pair)) +
        "</span></div>";
  if ($("#controls").open && !$("#wlayout"))
    $("#fields").innerHTML =
      '<div class="fields"><label>ราคา Forex<select id="fxmode">' +
      opts(
        [
          ["daily", "ECB รายวัน"],
          ["live", "Deriv ระหว่างวัน"],
        ],
        fxMode(),
      ) +
      '</select></label><label>รูปแบบ<select id="wlayout">' +
      opts(
        Object.entries(layouts).map(([k, x]) => [k, x[0]]),
        layout,
      ) +
      '</select></label><label>ธีม<select id="wtheme">' +
      opts(Object.entries(themes), theme) +
      "</select></label>" +
      (layout !== "list"
        ? '<label>สินทรัพย์<select id="wpair">' +
          opts(
            [...new Set([pair, ...watch(), ...allPairs()])].map((p) => [p, p]),
            pair,
          ) +
          "</select></label>"
        : "") +
      "</div>";
}
$("#wbuttons").innerHTML =
  (window.documentPictureInPicture && window.parent === window
    ? '<button id="pin" title="ลอยด้านหน้า" aria-label="ลอยด้านหน้า">' +
      ico("widgets", 16) +
      "</button>"
    : "") +
  '<button id="install" title="ติดตั้งวิดเจ็ต" aria-label="ติดตั้งวิดเจ็ต">' +
  ico("download", 15) +
  "</button>";
$("#pin")?.addEventListener("click", () => pinWidget(state, message));
$("#install").onclick = () =>
  install(() => {
    $("#helpbody").innerHTML = installHelp;
    $("#help").showModal();
  });
document.addEventListener("change", (e) => {
  if (e.target.id === "fxmode") {
    write("fxMode", e.target.value);
    syncLive();
    render();
    return;
  }
  const key = { wlayout: "layout", wtheme: "theme", wpair: "pair" }[
    e.target.id
  ];
  if (!key) return;
  state = { ...state, [key]: e.target.value };
  write("widget", state);
  for (const [k, v] of Object.entries(state)) params.set(k, v);
  history.replaceState(null, "", "?" + params);
  $("#fields").replaceChildren();
  render();
  refresh();
});
$("#controls").addEventListener("toggle", () => {
  if ($("#controls").open) render();
  else $("#fields").replaceChildren();
});
window.addEventListener("pricealert", (e) => message(e.detail));
setupInstall();
startMarket(
  () => (state?.layout === "list" ? watch() : [state?.pair || "EUR/USD"]),
  render,
);
