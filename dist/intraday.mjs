// The user's browser connects directly. Market data lives only in this tab's memory.
const endpoint = "wss://api.derivws.com/trading/v1/options/ws/public";
const bars = new Map(),
  ticks = new Map(),
  symbolMap = new Map(),
  requests = new Map(),
  subs = new Map(),
  pending = new Set(),
  errors = new Map();
let socket,
  needed = new Set(),
  timer,
  retry = 1500,
  onTick = () => {},
  onChange = () => {},
  sequence = 1,
  drawTimer,
  heartbeat;
export const barsFor = (p) => bars.get(p) || [];
export const lastTick = (p) => ticks.get(p);
export function liveStatus(p) {
  if (!navigator.onLine) return "ออฟไลน์";
  if (errors.has(p)) return errors.get(p);
  if (ticks.has(p) && Date.now() - ticks.get(p)[0] < 120000)
    return "Deriv · รับราคาตลาด";
  if (symbolMap.size && !symbolMap.has(p)) return "Deriv ไม่รองรับคู่นี้";
  return barsFor(p).length ? "Deriv · รอ tick ใหม่" : "กำลังเชื่อมต่อ Deriv";
}
function redraw() {
  if (!drawTimer)
    drawTimer = setTimeout(() => {
      drawTimer = null;
      onChange();
    }, 1000);
}
function send(data, tag) {
  if (socket?.readyState !== 1) return;
  const id = sequence++;
  if (tag) requests.set(id, tag);
  socket.send(JSON.stringify({ ...data, req_id: id }));
}
function connect() {
  if (!needed.size || socket || !navigator.onLine) return;
  try {
    socket = new WebSocket(endpoint);
  } catch {
    return;
  }
  socket.onopen = () => {
    retry = 1500;
    send({ active_symbols: "brief" });
    heartbeat = setInterval(() => send({ ping: 1 }), 30000);
  };
  socket.onmessage = (e) => {
    let j;
    try {
      j = JSON.parse(e.data);
    } catch {
      return;
    }
    const tag = requests.get(j.req_id);
    if (j.error) {
      if (tag) {
        errors.set(
          tag.p,
          "Deriv · " +
            (j.error.code === "RateLimit" ? "ถึงโควตา" : "รับราคาไม่ได้"),
        );
        requests.delete(j.req_id);
        setTimeout(() => {
          if (!subs.has(tag.p)) {
            pending.delete(tag.p);
            schedule();
          }
        }, 60000);
      }
      redraw();
      return;
    }
    if (j.active_symbols) {
      symbolMap.clear();
      for (const r of j.active_symbols) {
        if (
          r.market === "forex" &&
          /^[A-Z]{3}\/[A-Z]{3}$/.test(r.underlying_symbol_name)
        )
          symbolMap.set(r.underlying_symbol_name, r.underlying_symbol);
      }
      schedule();
      redraw();
      return;
    }
    const p =
      tag?.p ||
      [...subs].find(([, id]) => id === j.subscription?.id)?.[0] ||
      [...symbolMap].find(([, s]) => s === j.tick?.symbol)?.[0];
    if (!p) return;
    if (j.subscription?.id) {
      if (needed.has(p)) subs.set(p, j.subscription.id);
      else {
        send({ forget: j.subscription.id });
        pending.delete(p);
      }
    }
    if (j.candles) {
      if (needed.has(p)) {
        const incoming = j.candles
          .map((a) => ({
            t: Number(a.epoch) * 1000,
            o: Number(a.open),
            h: Number(a.high),
            l: Number(a.low),
            c: Number(a.close),
          }))
          .filter(
            (b) =>
              Object.values(b).every(Number.isFinite) && b.l > 0 && b.l <= b.h,
          );
        const current = barsFor(p).at(-1);
        if (current && current.t >= incoming.at(-1)?.t) {
          if (current.t === incoming.at(-1)?.t) {
            const historical = incoming.pop();
            incoming.push({
              ...current,
              o: historical.o,
              h: Math.max(historical.h, current.h),
              l: Math.min(historical.l, current.l),
            });
          } else incoming.push(current);
        }
        bars.set(p, incoming.slice(-288));
      }
      redraw();
    }
    if (j.tick && needed.has(p)) {
      const t = Number(j.tick.epoch) * 1000,
        v = Number(j.tick.quote);
      if (
        !Number.isFinite(t) ||
        !(v > 0) ||
        !Number.isFinite(v) ||
        t < (ticks.get(p)?.[0] ?? 0) ||
        t > Date.now() + 60000
      )
        return;
      ticks.set(p, [t, v]);
      const period = Math.floor(t / 300000) * 300000,
        arr = barsFor(p),
        last = arr.at(-1);
      if (!last || period > last.t)
        arr.push({ t: period, o: v, h: v, l: v, c: v });
      else if (period === last.t) {
        last.h = Math.max(last.h, v);
        last.l = Math.min(last.l, v);
        last.c = v;
      }
      bars.set(p, arr.slice(-288));
      errors.delete(p);
      onTick(p, v, t);
      redraw();
    }
    if (tag) requests.delete(j.req_id);
  };
  socket.onerror = () => socket?.close();
  socket.onclose = () => {
    socket = null;
    clearInterval(heartbeat);
    subs.clear();
    pending.clear();
    requests.clear();
    symbolMap.clear();
    clearTimeout(timer);
    if (needed.size) {
      timer = setTimeout(connect, retry);
      retry = Math.min(retry * 2, 60000);
    }
    redraw();
  };
}
function schedule() {
  if (socket?.readyState !== 1 || !symbolMap.size) return;
  for (const [p, id] of subs)
    if (!needed.has(p)) {
      send({ forget: id });
      subs.delete(p);
      pending.delete(p);
    }
  const p = [...needed].find((k) => !pending.has(k) && symbolMap.has(k));
  if (!p) return;
  pending.add(p);
  errors.delete(p);
  send(
    {
      ticks_history: symbolMap.get(p),
      style: "candles",
      granularity: 300,
      count: 288,
      end: "latest",
      adjust_start_time: 1,
    },
    { p },
  );
  send({ ticks: symbolMap.get(p), subscribe: 1 }, { p });
  clearTimeout(timer);
  timer = setTimeout(schedule, 650);
}
export function listenFX(pairs, receive, changed) {
  onTick = receive;
  onChange = changed;
  needed = new Set(pairs);
  for (const p of bars.keys())
    if (!needed.has(p)) {
      bars.delete(p);
      ticks.delete(p);
    }
  if (!needed.size) {
    clearTimeout(timer);
    if (socket) socket.close();
    return;
  }
  if (socket) schedule();
  else connect();
}
