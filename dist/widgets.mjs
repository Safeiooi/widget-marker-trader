import {
  fmt,
  quote,
  watch,
  read,
  write,
  category,
  validPair,
} from "./market.mjs";
import { ico, spark, pctMarkup } from "./visual.mjs";
export const layouts = {
  price: ["ป้ายราคา", "ราคาและการเปลี่ยนแปลง", "chip"],
  chart: ["กราฟย่อ", "ราคาพร้อมกราฟแนวโน้ม", "line"],
  list: ["รายการติดตาม", "หลายคู่ในหน้าต่างเดียว", "list"],
};
export const themes = { dark: "เข้ม", light: "สว่าง" };
export function config() {
  const s = read("widget", {});
  return {
    layout: Object.hasOwn(layouts, s.layout) ? s.layout : "price",
    pair: validPair(s.pair) ? s.pair : "EUR/USD",
    theme: Object.hasOwn(themes, s.theme) ? s.theme : "dark",
  };
}
export function widgetURL(c) {
  const u = new URL("./classic-widget.html", location.href);
  u.search = new URLSearchParams(c);
  return u;
}
export const tinyList = () =>
  watch()
    .slice(0, 3)
    .map(
      (p) =>
        '<div class="minilist"><b>' +
        p +
        "</b><span>" +
        fmt(quote(p).value, p) +
        "</span>" +
        pctMarkup(p) +
        "</div>",
    )
    .join("");
export function mini(layout, p, theme) {
  return (
    '<div class="mini ' +
    theme +
    '"><div class="minitop"><span>' +
    (layout === "list" ? "WATCHLIST" : p) +
    '</span><i class="pin"></i></div>' +
    (layout === "list"
      ? tinyList()
      : '<div class="minibody"><strong>' +
        fmt(quote(p).value, p) +
        "</strong>" +
        pctMarkup(p) +
        "</div>" +
        (layout === "chart" ? spark(p) : "")) +
    "</div>"
  );
}
export function tiles(selected, full = false) {
  const c = config();
  return (
    '<div class="widgetsgrid">' +
    Object.entries(layouts)
      .map(
        ([k, [name, summary, ic]]) =>
          '<button class="widgettile ' +
          (full && selected === k ? "chosen" : "") +
          '" data-layout="' +
          k +
          '"><div class="tilevisual v' +
          k +
          '">' +
          mini(
            k,
            c.pair,
            full && selected === k ? c.theme : k === "chart" ? "light" : "dark",
          ) +
          '</div><div class="tilefoot"><span><b>' +
          name +
          "</b><small>" +
          summary +
          '</small></span><span class="miniopen">' +
          ico(full && selected === k ? "check" : ic, 16) +
          "</span></div></button>",
      )
      .join("") +
    "</div>"
  );
}
export function openWidget(c, toast) {
  const size =
    c.layout === "list"
      ? [385, 475]
      : c.layout === "chart"
        ? [405, 260]
        : [340, 215];
  const win = window.open(
    widgetURL(c),
    "_blank",
    "popup,width=" + size[0] + ",height=" + size[1] + ",resizable=yes",
  );
  if (!win) toast("เบราว์เซอร์บล็อกหน้าต่างใหม่ ใช้ลิงก์เปิดวิดเจ็ตในแท็บแทน");
  return win;
}
export async function pinWidget(c, toast) {
  if (!window.documentPictureInPicture) {
    toast("เบราว์เซอร์นี้รองรับการเปิดวิดเจ็ตเป็นหน้าต่างแยก");
    return openWidget(c, toast);
  }
  try {
    const win = await documentPictureInPicture.requestWindow({
      width: 365,
      height: c.layout === "list" ? 435 : 250,
    });
    const f = win.document.createElement("iframe");
    f.title = "Marker Trader widget";
    f.src = widgetURL(c);
    f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    win.document.body.append(f);
  } catch {
    toast("เปิดหน้าต่างลอยไม่ได้ กรุณาเลือกเปิดหน้าต่าง");
  }
}
let installPrompt;
export function setupInstall() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
  });
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js").catch(() => {});
}
export async function install(show) {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    await prompt.prompt();
    const c = await prompt.userChoice;
    if (c.outcome === "accepted") return;
  }
  show();
}
export const installHelp =
  '<p class="hint">บนคอมพิวเตอร์ เปิดเว็บผ่าน HTTPS ใน Chrome หรือ Edge แล้วเลือกไอคอนติดตั้งในแถบที่อยู่ หรือเมนูเบราว์เซอร์ › ติดตั้งแอป หน้าแรกของแอปที่ติดตั้งคือวิดเจ็ตตามค่าที่บันทึกไว้</p><p class="hint">บน Safari สำหรับ Mac ที่รองรับ เลือก File › Add to Dock จากหน้าวิดเจ็ต</p>';
