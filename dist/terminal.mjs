import { getStockKey, setStockKey } from "./stocks.mjs";
import {
  startMarket,
  refresh,
  watch,
  read,
  write,
  points,
  quote,
  fmt,
  category,
  title,
  thaiTitle,
  dateLabel,
  validPair,
  allPairs,
  currencyCodes,
  changeRules,
  status,
  fxMode,
  isLive,
  syncLive,
} from "./market.mjs";
import {
  ico,
  badge,
  pctMarkup,
  spark,
  plot,
  periodDays,
  escape,
} from "./visual.mjs";
import {
  config,
  layouts,
  themes,
  tiles,
  widgetURL,
  openWidget,
  pinWidget,
  install,
  setupInstall,
  installHelp,
} from "./widgets.mjs";
const $ = (s) => document.querySelector(s),
  main = $("#main"),
  dialog = $("#dialog"),
  rootNav = $("#nav");
let page = "terminal",
  pair = read("selected", "EUR/USD"),
  period = read("period", "1Y"),
  type = read("chart", "candles"),
  sma = read("sma", false),
  expanded = false,
  filter = "ทั้งหมด",
  query = "",
  toastTimer,
  lastWidth = 0;
const tabs = {
  terminal: ["เทอร์มินัล", "grid"],
  widgets: ["วิดเจ็ต", "widgets"],
  alerts: ["แจ้งเตือน", "bell"],
};
function toast(s) {
  const t = $("#toast");
  t.textContent = s;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4200);
}
function act(name, label, ic, cls = "lightbtn") {
  return (
    '<button class="' +
    cls +
    '" data-act="' +
    name +
    '">' +
    (ic ? ico(ic, 16) : "") +
    label +
    "</button>"
  );
}
const options = (arr, selected) =>
  arr
    .map(
      ([k, v]) =>
        '<option value="' +
        escape(k) +
        '" ' +
        (k === selected ? "selected" : "") +
        ">" +
        escape(v) +
        "</option>",
    )
    .join("");
function modal(name, html) {
  $("#dialogTitle").textContent = name;
  $("#dialogBody").innerHTML = html;
  if (!dialog.open) dialog.showModal();
}
function clock() {
  const e = $("#clock");
  if (!e) return;
  e.textContent = new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Bangkok",
  });
}
function head(en, th, action) {
  const date = new Intl.DateTimeFormat("th-TH-u-ca-gregory", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
  return (
    '<div class="pagehead"><div><div class="eyebrow">' +
    en +
    "</div><h1>" +
    th +
    '</h1></div><div class="headtools"><div class="timebox"><time id="clock"></time><small>กรุงเทพฯ · ' +
    date +
    "</small></div>" +
    action +
    "</div></div>"
  );
}
function go(p) {
  if (location.hash === "#" + p) {
    route();
    return;
  }
  location.hash = p;
}
function route() {
  page = Object.hasOwn(tabs, location.hash.slice(1))
    ? location.hash.slice(1)
    : "terminal";
  expanded = false;
  render();
}
function pick(p) {
  if (!validPair(p)) return;
  pair = p;
  write("selected", p);
  render();
  refresh();
}
function ticker(p) {
  const q = quote(p);
  return (
    '<button title="' +
    status(p) +
    " · " +
    dateLabel(q.t, category(p) !== "Forex" || isLive(p)) +
    '" class="ticker ' +
    (p === pair ? "active" : "") +
    '" data-pair="' +
    p +
    '" aria-label="ดูกราฟ ' +
    p +
    '"><div class="tickerhead">' +
    badge(p) +
    '<div class="pairlabel">' +
    p +
    "<small>" +
    title(p).split(" / ")[0] +
    '</small></div><span class="typepill">' +
    category(p) +
    '</span></div><div class="tickerbody"><div><strong class="tickerprice">' +
    fmt(q.value, p) +
    "</strong>" +
    pctMarkup(p, "pill") +
    "</div>" +
    spark(p) +
    "</div></button>"
  );
}
function chart() {
  const fx = category(pair) === "Forex",
    live = isLive(pair),
    q = quote(pair);
  return (
    '<section class="chartpanel ' +
    (expanded ? "expanded" : "") +
    '" aria-label="กราฟราคา"><div class="charttools"><span class="kicker">' +
    ico("candles", 18) +
    'กราฟราคา</span><div class="periods" aria-label="ช่วงเวลา">' +
    Object.keys(periodDays)
      .map(
        (k) =>
          '<button data-period="' +
          k +
          '" class="' +
          (period === k ? "sel" : "") +
          '" aria-pressed="' +
          (period === k) +
          '">' +
          (live ? { "1M": "1H", "3M": "3H", "6M": "6H", "1Y": "24H" }[k] : k) +
          "</button>",
      )
      .join("") +
    '</div><div class="toolgroup"><button title="กราฟเส้น" aria-label="กราฟเส้น" data-type="line" class="' +
    (type === "line" || !fx ? "sel" : "") +
    '">' +
    ico("line", 17) +
    '</button><button title="' +
    (live ? "แท่ง 5 นาที" : "แท่งรายสัปดาห์จากอัตรารายวัน") +
    '" aria-label="กราฟแท่ง"  data-type="candles" ' +
    (!fx ? "disabled" : "") +
    ' class="' +
    (type === "candles" && fx ? "sel" : "") +
    '">' +
    ico("candles", 16) +
    '</button><i class="divider"></i><button data-act="sma" aria-pressed="' +
    sma +
    '" class="' +
    (sma ? "sel" : "") +
    '" title="ค่าเฉลี่ยเคลื่อนที่ 5 จุด">MA 5</button><i class="divider"></i><button data-act="expand" aria-label="' +
    (expanded ? "ย่อกราฟ" : "ขยายกราฟ") +
    '">' +
    ico("expand", 16) +
    '</button></div></div><div class="charttop"><div><div class="instrument">' +
    badge(pair) +
    "<strong>" +
    pair +
    '</strong><span class="chartname">' +
    title(pair) +
    '</span></div><div><strong class="chartvalue">' +
    fmt(q.value, pair) +
    "</strong>" +
    pctMarkup(pair) +
    '</div></div><div class="chartmeta"><span class="databadge">' +
    category(pair) +
    " · " +
    pair.split("/")[1] +
    "</span><br>" +
    status(pair) +
    '</div></div><div id="graph" class="graph" tabindex="0" aria-label="กราฟ ' +
    pair +
    ' ใช้ลูกศรซ้ายขวาอ่านค่า"></div><div class="chartfoot"><span><i class="dot"></i>' +
    (live
      ? "Deriv · Forex"
      : fx
        ? "Source: ECB statistics · Frankfurter"
        : category(pair) === "Stocks"
          ? status(pair)
          : "Gold API · " +
            (category(pair) === "Metals" ? "ต่อทรอยออนซ์" : "ต่อเหรียญ")) +
    "</span><span>" +
    (live
      ? "แท่ง 5 นาที"
      : fx && type === "candles"
        ? "แท่งสัปดาห์จากอัตรารายวัน"
        : fx
          ? "อัตรารายวัน"
          : category(pair) === "Stocks"
            ? "ราคาปิด"
            : "จุดที่บันทึกบนเครื่อง") +
    " · " +
    dateLabel(q.t, live || !fx) +
    "</span></div></section>"
  );
}
function watchPanel() {
  const list = watch();
  return (
    '<section class="watchpanel"><div class="watchhead"><h2>' +
    ico("mark", 18) +
    'รายการติดตาม <span class="count">' +
    list.length +
    "</span></h2>" +
    act("add", "", "plus", "iconbtn addicon") +
    '</div><div class="watchcols"><span>สินทรัพย์</span><span>ราคา</span><span>เปลี่ยนแปลง</span></div><div class="watchlist">' +
    (list
      .map(
        (p) =>
          '<button data-pair="' +
          p +
          '" class="watchrow ' +
          (p === pair ? "active" : "") +
          '"><span class="watchpair">' +
          badge(p, false) +
          p +
          '</span><span class="val">' +
          fmt(quote(p).value, p) +
          "</span>" +
          pctMarkup(p) +
          "</button>",
      )
      .join("") || '<div class="empty">เพิ่มคู่แรกเพื่อเริ่มติดตาม</div>') +
    '</div><button class="watchfoot" data-act="manage">' +
    ico("sliders", 15) +
    "จัดการรายการติดตาม</button></section>"
  );
}
function terminal() {
  return (
    head(
      "MARKET TERMINAL",
      "ภาพรวมตลาด",
      '<select class="feedselect" aria-label="แหล่งราคา Forex" id="fxmode">' +
        options(
          [
            ["daily", "Forex · รายวัน"],
            ["live", "Forex · ระหว่างวัน"],
          ],
          fxMode(),
        ) +
        "</select>" +
        act("add", "เพิ่มสินทรัพย์", "plus", "primary"),
    ) +
    '<div class="tickergrid">' +
    ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD"].map(ticker).join("") +
    '</div><div class="dashboardgrid">' +
    chart() +
    watchPanel() +
    '</div><div class="sectionhead"><h2>' +
    ico("widgets", 21) +
    'วิดเจ็ตเดสก์ท็อป</h2><button class="textbtn" data-nav="widgets">ดูวิดเจ็ตทั้งหมด ' +
    ico("chevron", 14) +
    "</button></div>" +
    tiles(null)
  );
}
function studio() {
  const c = config(),
    plist = [...new Set([c.pair, ...watch(), "EUR/USD", "XAU/USD"])];
  return (
    head(
      "WIDGET STUDIO",
      "วิดเจ็ตเดสก์ท็อป",
      act("install", "ติดตั้งวิดเจ็ต", "download", "primary"),
    ) +
    tiles(c.layout, true) +
    '<div class="configgrid"><section class="contentpanel configpanel"><h2>ปรับแต่ง' +
    layouts[c.layout][0] +
    "</h2>" +
    (c.layout === "list"
      ? '<p class="hint">วิดเจ็ตใช้คู่เดียวกับรายการติดตามของคุณ</p>'
      : '<label class="field">สินทรัพย์<select id="widgetpair">' +
        options(
          plist.map((p) => [p, p]),
          c.pair,
        ) +
        "</select></label>") +
    '<label class="field">ธีม<select id="widgettheme">' +
    options(Object.entries(themes), c.theme) +
    '</select></label><div class="actions">' +
    act("pop", "เปิดหน้าต่าง", "pop", "primary") +
    (window.documentPictureInPicture
      ? act("pin", "ลอยด้านหน้า", "widgets")
      : "") +
    '<a class="lightbtn" href="' +
    escape(widgetURL(c)) +
    '" target="_blank" rel="noopener">เปิดในแท็บ</a></div></section><section class="contentpanel configpanel"><h2>ติดตั้งเฉพาะวิดเจ็ต</h2>' +
    installHelp +
    '<div class="actions">' +
    act("install", "วิธีติดตั้ง", "download") +
    "</div></section></div>"
  );
}
function alerts() {
  const rules = read("rules", []);
  return (
    head(
      "PRICE ALERTS",
      "แจ้งเตือนราคา",
      act("newalert", "ตั้งแจ้งเตือน", "plus", "primary"),
    ) +
    '<section class="contentpanel rulespane"><div class="panelhead"><h2>กฎแจ้งเตือน <span class="count">' +
    rules.length +
    "</span></h2>" +
    act("permission", "แจ้งเตือนระบบ", "bell") +
    '</div><p class="hint">เปิดเทอร์มินัลหรือวิดเจ็ตค้างไว้เพื่อให้ตรวจราคา Forex ตรวจตามแหล่งราคาที่เลือกในกฎ ส่วนโลหะและคริปโตตรวจประมาณทุกนาที กฎจะหยุดเมื่อแจ้งเตือนแล้ว</p>' +
    (rules.length
      ? rules
          .map(
            (a) =>
              '<div class="rulerow"><div><strong>' +
              a.pair +
              ' <span class="stateflag ' +
              (a.on ? "" : "off") +
              '">' +
              (a.on ? "กำลังติดตาม" : a.fired ? "แจ้งแล้ว" : "พักไว้") +
              "</span></strong><small>" +
              (a.dir === "up" ? "สูงกว่าหรือเท่ากับ " : "ต่ำกว่าหรือเท่ากับ ") +
              fmt(a.level, a.pair) +
              " · " +
              (a.feed === "live"
                ? "Deriv ระหว่างวัน"
                : category(a.pair) === "Forex"
                  ? "ECB รายวัน"
                  : category(a.pair) === "Stocks"
                    ? "Alpha Vantage · ราคาปิด"
                    : "Gold API") +
              (a.fired
                ? " · " +
                  dateLabel(a.fired, true) +
                  (a.price ? " ที่ " + fmt(a.price, a.pair) : "")
                : "") +
              '</small></div><div class="rowactions"><button data-toggle="' +
              a.id +
              '" class="lightbtn">' +
              (a.on ? "พัก" : "เริ่มใหม่") +
              '</button><button data-delete="' +
              a.id +
              '" class="iconbtn" aria-label="ลบกฎ">' +
              ico("trash", 17) +
              "</button></div></div>",
          )
          .join("")
      : '<div class="empty">ยังไม่มีกฎแจ้งเตือน กด “ตั้งแจ้งเตือน” เพื่อเลือกคู่และราคาเป้าหมาย</div>') +
    "</section>"
  );
}
function render() {
  rootNav.innerHTML = Object.entries(tabs)
    .map(
      ([key, [label, icon]]) =>
        '<a href="#' +
        key +
        '" ' +
        (page === key ? 'class="active" aria-current="page"' : "") +
        ">" +
        ico(icon, 17) +
        label +
        "</a>",
    )
    .join("");
  main.className = "workspace " + (page === "widgets" ? "studio" : "");
  main.innerHTML =
    page === "widgets" ? studio() : page === "alerts" ? alerts() : terminal();
  const add = $(".addicon");
  if (add) add.setAttribute("aria-label", "เพิ่มสินทรัพย์");
  clock();
  draw();
  if (dialog.open && $("#managed")) manage(true);
}
function draw() {
  const g = $("#graph");
  if (g) plot(g, pair, { period, type, sma });
}
function addDialog() {
  query = "";
  filter = "ทั้งหมด";
  modal(
    "เพิ่มสินทรัพย์",
    '<label class="findbox">' +
      ico("search") +
      '<input id="find" aria-label="ค้นหาคู่เงินหรือสินทรัพย์" placeholder="เช่น EUR/USD, USDTHB หรือ ทองคำ" autocomplete="off"></label><div class="filters" id="filters"></div><div class="searchlist" id="results"></div>',
  );
  search();
  $("#find").focus();
}
function search() {
  const cats = ["ทั้งหมด", "Stocks", "Forex", "Metals", "Crypto"];
  $("#filters").innerHTML = cats
    .map(
      (k) =>
        '<button data-filter="' +
        k +
        '" class="' +
        (k === filter ? "active" : "") +
        '">' +
        ({ Stocks: "หุ้น", Metals: "โลหะ", Crypto: "คริปโต" }[k] || k) +
        "</button>",
    )
    .join("");
  const norm = (s) => s.toLowerCase().replace(/[\s\/-]/g, ""),
    q = norm(query),
    list = allPairs()
      .filter(
        (p) =>
          (filter === "ทั้งหมด" || category(p) === filter) &&
          (!q || [p, title(p), thaiTitle(p)].some((n) => norm(n).includes(q))),
      )
      .slice(0, 55),
    tracked = watch();
  $("#results").innerHTML =
    list
      .map(
        (p) =>
          '<button class="searchrow" data-add="' +
          p +
          '" ' +
          (tracked.includes(p) ? "disabled" : "") +
          '><span class="side">' +
          badge(p, false) +
          "<span><strong>" +
          p +
          "</strong><small>" +
          thaiTitle(p) +
          "</small></span></span>" +
          ico(tracked.includes(p) ? "check" : "plus", 17) +
          "</button>",
      )
      .join("") || '<div class="empty">ไม่พบคู่ที่รองรับ</div>';
}
function manage(only = false) {
  const b =
    watch()
      .map(
        (p) =>
          '<div class="searchrow"><span class="side">' +
          badge(p, false) +
          p +
          '</span><button class="iconbtn" data-remove="' +
          p +
          '" aria-label="นำ ' +
          p +
          ' ออกจากรายการ">' +
          ico("trash", 16) +
          "</button></div>",
      )
      .join("") || '<div class="empty">รายการว่าง</div>';
  if (only) {
    $("#managed").innerHTML = b;
    return;
  }
  modal(
    "จัดการรายการติดตาม",
    '<div class="searchlist" id="managed">' +
      b +
      '</div><div class="actions">' +
      act("add", "เพิ่มสินทรัพย์", "plus") +
      "</div>",
  );
}
function newAlert() {
  const plist = [...new Set([pair, ...watch(), ...allPairs()])];
  modal(
    "ตั้งแจ้งเตือนราคา",
    '<form id="ruleform"><label class="field">สินทรัพย์<select id="rulepair">' +
      options(
        plist.map((p) => [p, p]),
        pair,
      ) +
      '</select></label><label class="field" id="feedfield">แหล่งราคา Forex<select id="rulefeed">' +
      options(
        [
          ["default", "ECB รายวัน"],
          ["live", "Deriv ระหว่างวัน"],
        ],
        fxMode() === "live" ? "live" : "default",
      ) +
      '</select></label><label class="field">แจ้งเมื่อราคา<select id="ruledir"><option value="up">สูงกว่าหรือเท่ากับ</option><option value="down">ต่ำกว่าหรือเท่ากับ</option></select></label><label class="field">ราคาเป้าหมาย<input id="level" type="number" step="any" min="0.000000001" required inputmode="decimal" placeholder="' +
      fmt(quote(pair).value, pair) +
      '"></label><p id="rulehint" class="hint"></p><div class="actions"><button type="submit" class="primary">บันทึกการแจ้งเตือน</button></div></form>',
  );
  ruleHint();
}
function ruleHint() {
  const p = $("#rulepair").value;
  $("#feedfield").hidden = category(p) !== "Forex";
  $("#rulehint").textContent =
    (category(p) === "Forex"
      ? $("#rulefeed").value === "live"
        ? "ตรวจ tick ใหม่จาก Deriv เมื่อคู่เปิดซื้อขายและรองรับ"
        : "ตรวจจากอัตราอ้างอิงรายวัน"
      : category(p) === "Stocks"
        ? "ตรวจราคาปิดจากคีย์ Alpha Vantage ในแท็บนี้"
        : "ตรวจราคาสปอตประมาณทุกนาที") + " ขณะเปิดเว็บหรือวิดเจ็ต";
}
function settings() {
  modal(
    "ตั้งค่าและแหล่งข้อมูล",
    '<div class="settingsblock"><h3>หุ้นสหรัฐ</h3><p class="hint">ดูข้อมูลย้อนหลังและวันที่กำกับ หรือใส่คีย์ Alpha Vantage ส่วนตัวสำหรับราคาปิด</p><label class="field">Alpha Vantage API key<input type="password" id="marketStockKey" placeholder="คีย์ส่วนตัวของแท็บนี้" autocomplete="off"></label><button class="lightbtn" data-act="saveStock">บันทึกคีย์</button></div><div class="settingsblock"><h3>Forex · ระหว่างวัน</h3><p class="hint">เลือก “Forex · ระหว่างวัน” เพื่อรับราคาจาก Deriv โดยตรงสำหรับคู่ที่ตลาดรองรับ กราฟใช้แท่ง 5 นาที เปอร์เซ็นต์เทียบแท่งก่อนหน้า</p><a href="https://developers.deriv.com/docs/workflows/" target="_blank" rel="noopener">Deriv Market Data</a></div><div class="settingsblock"><h3>Forex · อัตราอ้างอิงรายวัน</h3><p class="hint">คำนวณคู่เงินจากอัตราฐาน EUR ในวันทำการ ใช้กราฟเส้นรายวัน หรือแท่งรายสัปดาห์ที่รวมจุดอ้างอิงของสัปดาห์นั้น ราคาสำหรับส่งคำสั่งซื้อขายให้ตรวจที่โบรกเกอร์</p><a href="https://frankfurter.dev/v1/" target="_blank" rel="noopener">Source: ECB statistics · Frankfurter</a></div><div class="settingsblock"><h3>โลหะและคริปโต · ราคาสปอต</h3><p class="hint">ตรวจราคาประมาณทุกนาที กราฟสะสมจุดที่เครื่องได้รับ เปอร์เซ็นต์เทียบตัวอย่างก่อนหน้า โลหะคิดเป็น USD ต่อทรอยออนซ์ คริปโตคิดต่อเหรียญ</p><a href="https://gold-api.com/docs" target="_blank" rel="noopener">Gold API</a></div><div class="settingsblock"><h3>ข้อมูลบนเครื่อง</h3><p class="hint">รายการติดตามและกฎแจ้งเตือนอยู่ในเบราว์เซอร์นี้ เมื่อออฟไลน์จะเห็นราคาที่บันทึกไว้</p></div><div class="actions">' +
      act("refresh", "ตรวจข้อมูลอีกครั้ง", "refresh") +
      act("install", "ติดตั้งวิดเจ็ต", "download") +
      '<a class="lightbtn" download href="./marker-trader.zip">ดาวน์โหลด ZIP</a></div>',
  );
}
function setWidget(key, val) {
  write("widget", { ...config(), [key]: val });
  render();
}
const actions = {
  saveStock: () => {
    setStockKey($("#marketStockKey").value);
    dialog.close();
    refresh(true);
    toast("อัปเดตคีย์หุ้นของแท็บนี้แล้ว");
  },
  settings,
  add: addDialog,
  manage: () => manage(),
  newalert: newAlert,
  close: () => dialog.close(),
  expand: () => {
    expanded = !expanded;
    render();
  },
  sma: () => {
    sma = !sma;
    write("sma", sma);
    render();
  },
  refresh: async () => {
    dialog.close();
    await refresh(true);
    toast("ตรวจสอบข้อมูลแล้ว ดูเวลาและแหล่งข้อมูลใต้กราฟ");
  },
  pop: () => openWidget(config(), toast),
  pin: () => pinWidget(config(), toast),
  install: () =>
    install(() =>
      modal(
        "ติดตั้งเฉพาะวิดเจ็ต",
        installHelp +
          '<div class="actions"><a class="primary" href="' +
          escape(widgetURL(config())) +
          '">เปิดหน้าวิดเจ็ต</a></div>',
      ),
    ),
  permission: async () => {
    if (!("Notification" in window))
      return toast("เบราว์เซอร์นี้แสดงการเตือนภายในหน้าเว็บ");
    try {
      const v = await Notification.requestPermission();
      toast(
        v === "granted" ? "เปิดการแจ้งเตือนระบบแล้ว" : "ใช้การแจ้งเตือนภายในหน้าเว็บ",
      );
    } catch {
      toast("ใช้การแจ้งเตือนภายในหน้าเว็บ");
    }
  },
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button,[data-nav]");
  if (!b) return;
  const d = b.dataset;
  if (d.act) {
    await actions[d.act]?.();
    return;
  }
  if (d.nav) {
    go(d.nav);
    return;
  }
  if (d.pair) {
    pick(d.pair);
    return;
  }
  if (d.period) {
    period = d.period;
    write("period", period);
    render();
    return;
  }
  if (d.type) {
    type = d.type;
    write("chart", type);
    render();
    return;
  }
  if (d.layout) {
    write("widget", { ...config(), layout: d.layout });
    go("widgets");
    return;
  }
  if (d.filter) {
    filter = d.filter;
    search();
    return;
  }
  if (d.add) {
    const p = d.add;
    if (validPair(p)) {
      write("watch", [...new Set([...watch(), p])]);
      dialog.close();
      pick(p);
      toast("เพิ่ม " + p + " ในรายการติดตามแล้ว");
    }
    return;
  }
  if (d.remove) {
    write(
      "watch",
      watch().filter((p) => p !== d.remove),
    );
    render();
    return;
  }
  if (d.toggle || d.delete) {
    await changeRules((a) =>
      d.delete
        ? a.filter((r) => r.id !== d.delete)
        : a.map((r) =>
            r.id === d.toggle ? { ...r, on: !r.on, fired: null } : r,
          ),
    );
    render();
    refresh();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "find") {
    query = e.target.value;
    search();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "widgetpair") setWidget("pair", e.target.value);
  if (e.target.id === "widgettheme") setWidget("theme", e.target.value);
  if (e.target.id === "rulepair" || e.target.id === "rulefeed") ruleHint();
  if (e.target.id === "fxmode") {
    write("fxMode", e.target.value);
    syncLive();
    render();
  }
});
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "ruleform") return;
  e.preventDefault();
  const p = $("#rulepair").value,
    level = Number($("#level").value);
  if (!validPair(p) || !Number.isFinite(level) || level <= 0) return;
  const rule = {
    id: crypto.randomUUID(),
    pair: p,
    dir: $("#ruledir").value,
    level,
    feed: category(p) === "Forex" ? $("#rulefeed").value : "default",
    on: true,
    created: Date.now(),
  };
  await changeRules((list) => [rule, ...list]);
  dialog.close();
  go("alerts");
  toast("บันทึกการแจ้งเตือนแล้ว");
  refresh(true);
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
window.addEventListener("hashchange", route);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && expanded) {
    expanded = false;
    render();
  }
});
window.addEventListener("resize", () => {
  if (lastWidth !== window.innerWidth || expanded) {
    lastWidth = window.innerWidth;
    draw();
  }
});
window.addEventListener("pricealert", (e) => {
  toast(e.detail);
  render();
});
$(".settings").innerHTML = ico("sliders", 17) + "<span>ตั้งค่า</span>";
setupInstall();
route();
setInterval(clock, 1000);
startMarket(
  () => [pair, ...watch(), "EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD"],
  () => {
    if (!validPair(pair)) pair = "EUR/USD";
    render();
  },
);
