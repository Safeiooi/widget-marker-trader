import {
  startMarket,
  refresh,
  read,
  write,
  category,
  fmt,
  title,
  thaiTitle,
  validPair,
  allPairs,
  fxMode,
  changeRules,
  status,
} from "./market.mjs";
import { registerStockTicker, setStockKey, getStockKey } from "./stocks.mjs";
import {
  getBoard,
  saveBoard,
  cardDefaults,
  id,
  applyPreset,
  normalize,
  sizes,
  widgetLink,
} from "./design.mjs";
import {
  icon,
  hydrate,
  short,
  fullname,
  glyph,
  face,
  updateFace,
  runEffect,
  inspector,
  presetTiles,
} from "./studio-view.mjs";
import { escape } from "./visual.mjs";
import { setupInstall, install, installHelp } from "./widgets.mjs";
const $ = (s) => document.querySelector(s),
  stage = $("#stage"),
  floating = !stage,
  params = new URLSearchParams(location.search);
const native =
  floating && params.get("desktop") === "1" && Boolean(window.chrome?.webview);
const bridge = (msg) => {
  if (native) window.chrome.webview.postMessage(msg);
};
if (!floating && ["#terminal", "#alerts", "#widgets"].includes(location.hash))
  location.replace("./market.html" + location.hash);
if (floating && params.has("layout") && !params.has("card") && !native)
  location.replace("./classic-widget.html" + location.search);
let board,
  card,
  tab = "design",
  pickerMode = "replace",
  filter = "Stocks",
  term = "",
  drag = null,
  toastTimer,
  ready = false,
  pinned = false,
  configuring = false;
const observed = new Map(),
  selected = () =>
    floating ? card : board.cards.find((c) => c.id === board.selected);
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 4000);
}
function modal(name, html) {
  $("#dt").textContent = name;
  $("#db").innerHTML = html;
  if (!$("#dialog").open) $("#dialog").showModal();
}
function close() {
  if ($("#dialog").open) $("#dialog").close();
}
function persist() {
  if (floating) {
    write(native ? "desktopLast" : "floatingLast", card);
    if (params.has("card")) {
      params.set("card", JSON.stringify(card));
      history.replaceState(null, "", "?" + params);
    }
  } else {
    saveBoard(board);
    $("#saved").innerHTML = "<i></i>บันทึกแล้ว";
  }
}
const bound = (v) => Math.max(0, Math.min(1, v));
function position(el, c) {
  const ax = Math.max(0, stage.clientWidth - el.offsetWidth - 24),
    ay = Math.max(0, stage.clientHeight - el.offsetHeight - 32);
  el.style.left = 12 + c.x * ax + "px";
  el.style.top = 16 + c.y * ay + "px";
}
function positionAll() {
  if (stage && board)
    for (const el of stage.children) {
      const c = board.cards.find((a) => a.id === el.dataset.id);
      if (c) position(el, c);
    }
}
function quotes(anim = true) {
  if (!ready) return;
  if (floating) updateFace($("#widgetview"), card, observed, anim);
  else
    for (const el of stage.children) {
      const c = board.cards.find((a) => a.id === el.dataset.id);
      if (c) updateFace(el, c, observed, anim);
    }
}
function drawCards() {
  if (floating) {
    $("#widgetview").innerHTML = face(card, native);
    document.title = short(card.pair) + " · Marker Trader";
  } else {
    stage.classList.toggle("gridded", board.grid);
    stage.innerHTML = board.cards
      .map(
        (c) =>
          '<div class="movable ' +
          (c.id === board.selected ? "selected" : "") +
          '" data-id="' +
          c.id +
          '" tabindex="0" role="group" aria-label="' +
          escape(short(c.pair)) +
          ' ลากหรือใช้ปุ่มลูกศร" style="--cardw:' +
          sizes[c.size].width +
          "px;--cardh:" +
          sizes[c.size].height +
          'px">' +
          face(c) +
          '<i class="handle tl"></i><i class="handle tr"></i><i class="handle bl"></i><i class="handle br"></i></div>',
      )
      .join("");
    positionAll();
    $("#count").textContent = board.cards.length + " วิดเจ็ต";
    $('[data-act="grid"]').setAttribute("aria-pressed", board.grid);
  }
  quotes(false);
}
function fields() {
  if (floating && !configuring) return;
  $("#insbody").innerHTML = inspector(selected(), tab, floating);
  $("#insbody")
    .querySelectorAll('[data-key="accent"]')
    .forEach((e) => e.setAttribute("aria-label", "สีกรอบ " + e.dataset.val));
}
function tiles() {
  if (!floating) $("#presets").innerHTML = presetTiles(selected());
}
function draw() {
  drawCards();
  fields();
  tiles();
}
function select(id) {
  if (floating || board.selected === id) return;
  board.selected = id;
  for (const el of stage.children)
    el.classList.toggle("selected", el.dataset.id === id);
  fields();
  tiles();
  persist();
}
function set(k, v, input) {
  if (k === "tab") {
    tab = v;
    fields();
    return;
  }
  const c = selected();
  Object.assign(c, normalize({ ...c, [k]: v }, c.pair));
  persist();
  drawCards();
  tiles();
  if (input?.type === "range") {
    const out = $('[data-out="' + k + '"]');
    if (out) out.textContent = c[k] + " px";
    input.style.setProperty(
      "--fill",
      (100 * (c[k] - input.min)) / (input.max - input.min) + "%",
    );
  } else if (input?.type !== "color") fields();
  if (k === "size") sizeWindow();
}
function sizeWindow() {
  if (native) {
    const s = sizes[card.size];
    bridge(
      "size:" +
        (configuring ? Math.max(380, s.width) : s.width) +
        "x" +
        (configuring ? 680 : s.height + 37),
    );
  }
}
function edit(on) {
  configuring = on;
  $("#winsettings").hidden = !on;
  document.body.classList.toggle("configuring", on);
  fields();
  sizeWindow();
}
const button = (k, label, ic) =>
  '<button class="btn secondary" data-act="' +
  k +
  '">' +
  icon(ic, 15) +
  " " +
  label +
  "</button>";
function pick(mode) {
  pickerMode = mode;
  term = "";
  filter = category(selected().pair);
  modal(
    mode === "add" ? "เพิ่มวิดเจ็ต" : "เลือกสินทรัพย์",
    '<label class="searchbox">' +
      icon("search") +
      '<input id="lookup" aria-label="ค้นหาสินทรัพย์" placeholder="ค้นหาบริษัท สัญลักษณ์ หรือคู่เงิน"></label><div id="filters" class="filters"></div><div id="results" class="asset-results"></div>',
  );
  results();
  $("#lookup").focus();
}
function results() {
  const labels = {
    Stocks: "หุ้น",
    Forex: "Forex",
    Metals: "โลหะ",
    Crypto: "คริปโต",
    All: "ทั้งหมด",
  };
  $("#filters").innerHTML = Object.entries(labels)
    .map(
      ([k, l]) =>
        '<button class="' +
        (k === filter ? "chosen" : "") +
        '" data-filter="' +
        k +
        '">' +
        l +
        "</button>",
    )
    .join("");
  const norm = (s) => s.toLowerCase().replace(/[\s/.-]/g, ""),
    q = norm(term);
  const list = allPairs()
    .filter(
      (p) =>
        (filter === "All" || category(p) === filter) &&
        (!q || [p, title(p), thaiTitle(p)].some((t) => norm(t).includes(q))),
    )
    .slice(0, 70);
  let html = list
    .map(
      (p) =>
        '<button data-pair="' +
        escape(p) +
        '" class="result">' +
        glyph(p) +
        "<span><b>" +
        escape(short(p)) +
        "</b><small>" +
        escape(fullname(p)) +
        '</small></span><span class="result-end">' +
        (p === selected().pair ? icon("check", 16) : category(p)) +
        "</span></button>",
    )
    .join("");
  const cust = term.trim().toUpperCase();
  if (
    ["Stocks", "All"].includes(filter) &&
    /^[A-Z]{1,5}(?:\.[A-Z])?$/.test(cust) &&
    !allPairs().includes(cust + "/USD")
  )
    html +=
      '<button class="result" data-custom="' +
      cust +
      '">' +
      icon("plus") +
      " เพิ่มหุ้น " +
      cust +
      " ผ่าน Alpha Vantage</button>";
  $("#results").innerHTML = html || '<p class="note">ไม่พบสินทรัพย์ที่ตรงกับคำค้น</p>';
}
function pickPair(p) {
  if (!validPair(p)) return;
  if (pickerMode === "add" && !floating) {
    if (board.cards.length >= 16) return toast("โต๊ะนี้มีวิดเจ็ตครบ 16 ใบแล้ว");
    const c = cardDefaults(p);
    if (board.cards.length % 2) applyPreset(c, "summit");
    c.x = (0.13 + board.cards.length * 0.29) % 1;
    c.y = (0.14 + board.cards.length * 0.49) % 1;
    board.cards.push(c);
    board.selected = c.id;
  } else selected().pair = p;
  persist();
  draw();
  close();
  refresh();
}
function dataDialog() {
  const key = getStockKey();
  modal(
    "แหล่งราคาและ API",
    '<div class="ds"><h3>หุ้นสหรัฐ · USD ต่อหุ้น</h3><p>ชุดเริ่มต้นแสดงราคาปิดย้อนหลังพร้อมวันที่ ใส่คีย์ Alpha Vantage ส่วนตัวเพื่อโหลดราคาปิดตามสิทธิ์ของบัญชี</p><form id="keyform"><label>Alpha Vantage API key<input type="password" id="newkey" autocomplete="off" placeholder="' +
      (key ? "มีคีย์ในแท็บนี้แล้ว" : "ใส่คีย์ส่วนตัว") +
      '"></label><div class="inline"><button class="btn primary" type="submit">บันทึกคีย์</button>' +
      (key ? button("clearKey", "ลืมคีย์", "trash") : "") +
      '<a href="https://www.alphavantage.co/support/#api-key" target="_blank" rel="noopener">รับคีย์ฟรี</a></div></form><small>คีย์อยู่ในแท็บนี้และใช้ติดต่อ Alpha Vantage โดยตรง</small></div><div class="ds"><label>แหล่งราคา Forex<select id="fxsource"><option value="daily" ' +
      (fxMode() === "daily" ? "selected" : "") +
      '>Frankfurter / ECB · อัตรารายวัน</option><option value="live" ' +
      (fxMode() === "live" ? "selected" : "") +
      '>Deriv · tick ระหว่างวันของคู่ที่รองรับ</option></select></label></div><div class="ds"><h3>โลหะและคริปโต</h3><p>Gold API ตรวจราคาสปอตประมาณทุกนาทีขณะเปิดแอป โลหะคิดต่อทรอยออนซ์ คริปโตคิดต่อเหรียญ</p><small>หุ้นย้อนหลังจาก SEC และ securities-js · <button data-act="credits" class="creditbutton">เครดิตข้อมูล</button></small></div>',
  );
}
function menu() {
  const many = !floating && board.cards.length > 1;
  modal(
    "จัดการวิดเจ็ต",
    '<div class="menulist">' +
      (many
        ? '<label>วิดเจ็ตบนโต๊ะ<select id="layer">' +
          board.cards
            .map(
              (c, i) =>
                '<option value="' +
                c.id +
                '" ' +
                (c.id === board.selected ? "selected" : "") +
                ">" +
                escape(short(c.pair)) +
                " · " +
                (i + 1) +
                "</option>",
            )
            .join("") +
          "</select></label>"
        : "") +
      button("alert", "แจ้งเตือนราคาสินทรัพย์นี้", "bell") +
      button("export", "ส่งออกดีไซน์ใบนี้", "download") +
      button("import", "นำเข้าดีไซน์", "folder") + (native ? "" : button("install","ติดตั้งเว็บวิดเจ็ต","download")) +
      (many ? button("remove", "นำวิดเจ็ตใบนี้ออก", "trash") : "") +
      "</div>",
  );
}
function alertDialog() {
  const p = selected().pair,
    rules = read("rules", []).filter((a) => a.pair === p);
  modal(
    "แจ้งเตือน " + short(p),
    '<form id="alertform" class="ds"><p>' +
      escape(status(p)) +
      '</p><label>เงื่อนไข<select id="adir"><option value="up">สูงกว่าหรือเท่ากับ</option><option value="down">ต่ำกว่าหรือเท่ากับ</option></select></label><label>ราคาเป้าหมาย<input id="alvl" type="number" min="0.000000001" step="any" required></label><button class="btn primary" type="submit">เพิ่มกฎเตือน</button><p>' +
      (category(p) === "Stocks"
        ? "ตรวจจากราคาปิดใหม่ที่ได้รับด้วยคีย์ Alpha Vantage"
        : "ตรวจตามแหล่งราคาที่เลือก") +
      " ขณะเปิดแอปและเตือนครั้งเดียวเมื่อถึงเกณฑ์</p></form>" +
      button("permission", "เปิดการแจ้งเตือนระบบ", "bell") +
      rules
        .map(
          (a) =>
            '<div class="alertrule"><b>' +
            (a.dir === "up" ? "≥ " : "≤ ") +
            fmt(a.level, p) +
            "</b><span>" +
            (a.on ? "กำลังติดตาม" : "พัก / แจ้งแล้ว") +
            '</span><button data-del="' +
            escape(a.id) +
            '" class="square" aria-label="ลบกฎ">' +
            icon("trash", 14) +
            "</button></div>",
        )
        .join(""),
  );
}
function exportDesign() {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { kind: "MarkerTraderWidget", card: selected() },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
  a.href = url;
  a.download =
    "MarkerTrader-" + short(selected().pair).replace("/", "-") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  close();
}
function importDesign() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = async () => {
    try {
      const f = input.files[0];
      if (!f || f.size > 40000) throw Error();
      const d = JSON.parse(await f.text());
      if (d.kind !== "MarkerTraderWidget" || !validPair(d.card?.pair))
        throw Error();
      const c = selected();
      Object.assign(c, normalize({ ...d.card, id: c.id, x: c.x, y: c.y }));
      persist();
      draw();
      sizeWindow();
      close();
      refresh();
      toast("นำเข้าดีไซน์แล้ว");
    } catch {
      toast("กรุณาเลือกไฟล์ดีไซน์ JSON ที่ส่งออกจากสตูดิโอ");
    }
  };
  input.click();
}
function pop() {
  const c = selected(),
    s = sizes[c.size],
    url = widgetLink(c);
  if (
    !window.open(
      url,
      "_blank",
      "popup,width=" +
        s.width +
        ",height=" +
        (s.height + 37) +
        ",resizable=yes",
    )
  )
    modal(
      "เปิดวิดเจ็ต",
      '<p>เบราว์เซอร์บล็อกหน้าต่างใหม่</p><a class="btn primary" href="' +
        escape(url) +
        '" target="_blank">เปิดในแท็บ</a>',
    );
}
async function pin() {
  if (native) {
    pinned = !pinned;
    bridge("topmost:" + (pinned ? "on" : "off"));
    $("#pinbtn").setAttribute("aria-pressed", pinned);
    return;
  }
  try {
    const s = sizes[card.size],
      win = await window.documentPictureInPicture.requestWindow({
        width: s.width,
        height: s.height + 37,
      });
    const f = win.document.createElement("iframe");
    f.src = widgetLink(card);
    f.title = short(card.pair);
    f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    win.document.body.append(f);
  } catch {
    toast("เบราว์เซอร์เปิดหน้าต่างลอยไม่ได้");
  }
}
const actions = {
  creator: () => modal("เครดิตผู้พัฒนา", `<div class="ds creator-contact">
    <p>Marker Trader พัฒนาโดย <strong>@Safeiooi</strong></p>
    <a href="https://github.com/Safeiooi" target="_blank" rel="noopener">GitHub · @Safeiooi</a>
    <a href="mailto:kamphon203@gmail.com" target="_blank" rel="noopener">kamphon203@gmail.com</a>
    <a href="https://marker-trader-studio.vercel.app/credits/safeiooi" target="_blank" rel="noopener">เปิดหน้าเครดิตบนเว็บต้นฉบับ ↗</a>
  </div>`),
  install: () => install(() => modal("ติดตั้งเว็บวิดเจ็ต", installHelp)),
  credits: () => modal("ที่มาราคาหุ้น", '<div class="ds"><p>ชุดเริ่มต้นคัดข้อมูลวันที่และราคาปิดจากเอกสาร SEC และจาก securities-js ซึ่งเผยแพร่ตาม CC BY 4.0 การไฮไลต์เขียวและแดงเกิดเมื่อข้อมูลเปลี่ยน</p><p><a href="https://github.com/securities-js/market-data" target="_blank" rel="noopener">securities-js / market-data</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="https://www.sec.gov/edgar/search/" target="_blank" rel="noopener">SEC EDGAR</a> · <a href="https://www.sec.gov/data-research/sec-markets-data/fails-deliver-data" target="_blank" rel="noopener">SEC FTD</a></p></div>'),
  close,
  add: () => pick("add"),
  asset: () => pick("replace"),
  data: dataDialog,
  menu,
  alert: alertDialog,
  export: exportDesign,
  import: importDesign,
  pop,
  settings: () => edit(!configuring),
  finish: () => edit(false),
  pin,
  newwin: () => bridge("new"),
  quit: () => bridge("close"),
  grid: () => {
    board.grid = !board.grid;
    persist();
    drawCards();
  },
  expand: () => {
    const el = $("#workpanel");
    el.classList.toggle("expanded");
    $('[data-act="expand"]').setAttribute(
      "aria-pressed",
      el.classList.contains("expanded"),
    );
    requestAnimationFrame(positionAll);
  },
  remove: () => {
    if (board.cards.length < 2) return;
    board.cards = board.cards.filter((c) => c.id !== board.selected);
    board.selected = board.cards.at(-1).id;
    persist();
    draw();
    close();
    refresh();
  },
  clearKey: () => {
    setStockKey("");
    dataDialog();
    quotes();
  },
  permission: async () => {
    if (!globalThis.Notification) return toast("เครื่องนี้ใช้ข้อความเตือนในแอป");
    try {
      toast(
        (await Notification.requestPermission()) === "granted"
          ? "เปิดการแจ้งเตือนระบบแล้ว"
          : "ใช้ข้อความเตือนในแอป",
      );
    } catch {
      toast("ใช้ข้อความเตือนในแอป");
    }
  },
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!ready || !b) return;
  const d = b.dataset;
  if (d.act) {
    await actions[d.act]?.();
    return;
  }
  if (d.key) {
    set(d.key, d.val);
    return;
  }
  if (d.preset) {
    applyPreset(selected(), d.preset);
    persist();
    draw();
    return;
  }
  if (d.filter) {
    filter = d.filter;
    results();
    return;
  }
  if (d.pair) {
    pickPair(d.pair);
    return;
  }
  if (d.custom) {
    if (registerStockTicker(d.custom)) pickPair(d.custom + "/USD");
    else toast("รหัสนี้สงวนสำหรับตลาดอื่น");
    return;
  }
  if (d.test) {
    runEffect(
      $(floating ? "#widgetview .widgetface" : ".movable.selected .widgetface"),
      selected(),
      d.test,
      true,
    );
    toast("ทดลองเอฟเฟกต์" + (d.test === "rise" ? "ราคาขึ้น" : "ราคาลง"));
    return;
  }
  if (d.del) {
    await changeRules((rs) => rs.filter((r) => r.id !== d.del));
    alertDialog();
    refresh();
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "lookup") {
    term = t.value;
    results();
  }
  if (t.dataset.control && ["range", "color"].includes(t.type))
    set(t.dataset.control, t.type === "range" ? +t.value : t.value, t);
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "layer") {
    select(t.value);
    close();
  }
  if (t.id === "fxsource") {
    write("fxMode", t.value);
    refresh(true);
    quotes();
  }
  if (t.dataset.control) {
    set(
      t.dataset.control,
      t.type === "checkbox"
        ? t.checked
        : t.type === "range"
          ? +t.value
          : t.value,
      t,
    );
    if (t.type === "color") fields();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.target.id === "keyform") {
    const v = $("#newkey").value.trim();
    if (v) {
      setStockKey(v);
      close();
      refresh(true);
      toast("บันทึกคีย์ของแท็บนี้แล้ว");
    }
  }
  if (e.target.id === "alertform") {
    const p = selected().pair,
      v = +$("#alvl").value;
    if (!(v > 0) || !Number.isFinite(v)) return;
    const a = {
      id: id(),
      pair: p,
      level: v,
      dir: $("#adir").value,
      feed: category(p) === "Forex" && fxMode() === "live" ? "live" : "default",
      on: true,
      created: Date.now(),
    };
    await changeRules((r) => [a, ...r]);
    alertDialog();
    refresh(true);
    toast("เพิ่มกฎเตือนแล้ว");
  }
});
$("#dialog").addEventListener("click", (e) => {
  if (e.target === $("#dialog")) close();
});
if (stage) {
  stage.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".movable");
    if (!el || e.button !== 0 || e.target.closest("a,button")) return;
    e.preventDefault();
    select(el.dataset.id);
    el.focus({ preventScroll: true });
    const c = selected();
    drag = { el, c, x: e.clientX, y: e.clientY, px: c.x, py: c.y };
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("dragging");
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const { el, c, x, y, px, py } = drag;
    c.x = bound(
      px +
        (e.clientX - x) / Math.max(1, stage.clientWidth - el.offsetWidth - 24),
    );
    c.y = bound(
      py +
        (e.clientY - y) /
          Math.max(1, stage.clientHeight - el.offsetHeight - 32),
    );
    position(el, c);
  });
  function end() {
    if (!drag) return;
    drag.el.classList.remove("dragging");
    drag = null;
    persist();
  }
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("focusin", (e) => {
    if (e.target.dataset.id) select(e.target.dataset.id);
  });
  stage.addEventListener("keydown", (e) => {
    const el = e.target;
    if (!el.matches(".movable")) return;
    if (e.key === "Enter") return pick("replace");
    const shifts = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (!shifts[e.key]) return;
    e.preventDefault();
    const [dx, dy] = shifts[e.key],
      s = e.shiftKey ? 15 : 4,
      c = selected();
    c.x = bound(
      c.x + (dx * s) / Math.max(1, stage.clientWidth - el.offsetWidth - 24),
    );
    c.y = bound(
      c.y + (dy * s) / Math.max(1, stage.clientHeight - el.offsetHeight - 32),
    );
    position(el, c);
    persist();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#workpanel").classList.contains("expanded"))
      actions.expand();
  });
  if (globalThis.ResizeObserver) new ResizeObserver(positionAll).observe(stage);
  else window.addEventListener("resize", positionAll);
} else {
  const sq = (a, ic, label, extra = "") =>
    '<button class="square small" data-act="' +
    a +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '" ' +
    extra +
    ">" +
    icon(ic, 15) +
    "</button>";
  $("#winbuttons").innerHTML =
    (native ? sq("newwin", "plus", "เพิ่มหน้าต่าง") : "") +
    (native || (window.documentPictureInPicture && window.top === window)
      ? sq("pin", "pin", "ปักหมุดด้านหน้า", 'id="pinbtn" aria-pressed="false"')
      : "") +
    sq("settings", "sliders", "ปรับแต่งวิดเจ็ต") +
    (native ? sq("quit", "x", "ปิดหน้าต่าง") : "");
  $("#dragbar").onpointerdown = (e) => {
    if (native && e.button === 0) {
      e.preventDefault();
      bridge("drag");
    }
  };
  if (!native) $("#dragbar").title = "Marker Trader";
}
hydrate();
if (!native) setupInstall();
if (!floating) {
  const clock = () =>
    ($("#time").textContent = new Date().toLocaleTimeString("en-GB", {
      timeZone: "Asia/Bangkok",
    }));
  clock();
  setInterval(clock, 1000);
}
window.addEventListener("pricealert", (e) => toast(e.detail));
await startMarket(
  () => (!ready ? [] : floating ? [card.pair] : board.cards.map((c) => c.pair)),
  () => {
    if (ready) {
      quotes();
      return;
    }
    board = getBoard();
    let raw = read(native ? "desktopLast" : "floatingLast", null);
    if (params.has("card"))
      try {
        raw = JSON.parse(params.get("card"));
      } catch {}
    card = raw
      ? normalize(raw)
      : normalize(board.cards.find((c) => c.id === board.selected));
    ready = true;
    draw();
    sizeWindow();
    if (!floating && location.hash === "#data") dataDialog();
  },
);
