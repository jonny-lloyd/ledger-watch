// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: chart-line;

// Ledger Watch 3.0  |  Scriptable for iPhone
// Replace the contents of Ledger Watch. Keep your existing Large widget.
// Tap a headline for sources. Tap the comparison for history and peers.
// The widget needs no login. Only the optional Shortcuts check uses notifications.
// On supported versions, Refresh re-runs the widget.

const HOME = "https://jonny-lloyd.github.io/ledger-watch/";
const CHAINS = ["Solana", "Ethereum", "Tron", "BNB Chain"];

const DAY = 86400000, MIN = 60000;
const WHEN = { start: 360, target: 420, overdue: 435 }; // 06:00, 07:00, 07:15 UK
const PALETTE = {
  base: "#0A1325", panel: "#15243C", white: "#F5F8FF", pale: "#C7D4E9",
  soft: "#9FB0CA", rule: "#283B55", blue: "#95BDFC", bar: "#6B92C8",
  mint: "#7BD4B1", coral: "#FE9495", gold: "#F5C36A"
};
const P = PALETTE;
const effects = { Strengthened: P.mint, Weakened: P.coral, Mixed: P.gold, Watching: P.blue };
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const isApp = !!config.runsInApp && !config.runsInWidget;
const family = config.widgetFamily || "large";
const pad = n => String(n).padStart(2, "0");
const clean = x => typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "";
const nonempty = x => clean(x).length > 0;
const obj = x => !!x && typeof x === "object" && !Array.isArray(x);
const finite = n => typeof n === "number" && Number.isFinite(n);
const validPair = a => Array.isArray(a) && a.length === 2 && finite(a[0]) &&
  a[0] >= 0 && Number.isSafeInteger(a[1]) && a[1] > 0;
const validRows = a => Array.isArray(a) && a.length === CHAINS.length && a.every(validPair);

// Civil dates are UK dates even when travelling. Calendar arithmetic uses UTC
// day numbers, so a 23 or 25 hour Sunday still counts as exactly one day.
function offset(t) {
  const y = new Date(t).getUTCFullYear();
  const sunday = m => {
    const end = Date.UTC(y, m + 1, 0, 1);
    return end - new Date(end).getUTCDay() * DAY;
  };
  return t >= sunday(2) && t < sunday(9) ? 60 * MIN : 0;
}
const dayOf = t => new Date(t + offset(t)).toISOString().slice(0, 10);
const epoch = d => Date.parse(d + "T00:00:00Z");
const shift = (d, n) => new Date(epoch(d) + n * DAY).toISOString().slice(0, 10);
const realDay = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  finite(epoch(d)) && shift(d, 0) === d;
function at(d, minute) {
  const wall = epoch(d) + minute * MIN;
  return wall - offset(wall - offset(wall));
}
function shortDay(d) { return Number(d.slice(8)) + " " + months[Number(d.slice(5, 7)) - 1]; }
function timeUK(t) {
  const d = new Date(t + offset(t));
  return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
}
const stamp = t => shortDay(dayOf(t)) + " " + timeUK(t);
function nextCheck(now, mode) {
  const today = dayOf(now);
  const start = at(today, WHEN.start), target = at(today, WHEN.target);
  const cutoff = at(today, WHEN.overdue), midnight = at(shift(today, 1), 0);
  // Ask iOS for a new date at midnight, then a check before and at the target.
  // These are earliest requested times. iOS controls the actual refresh.
  if (mode === "live") return now < target ? target : midnight;
  if (mode === "waiting" && now < start) return start;
  let gap = mode === "failed" ? 15 : now < cutoff ? 10 : 30;
  const boundary = [start, target, cutoff, midnight].find(t => t > now);
  return Math.min(now + gap * MIN, boundary);
}

// Check raw amounts as well as the display values. A missing, duplicate or
// inconsistent chain must never produce a complete edition or a zero dollar row.
function pairsOf(f) {
  const haveRaw = Array.isArray(f.metrics), haveTable = Array.isArray(f.comparison);
  if (!haveRaw && !haveTable) return null;
  if ((f.metrics !== undefined && (!haveRaw || f.metrics.length !== 4)) ||
      (f.comparison !== undefined && (!haveTable || f.comparison.length !== 4))) return null;
  const pairs = CHAINS.map(name => {
    const a = haveRaw && f.metrics.find(v => Array.isArray(v) && v[0] === name);
    const b = haveTable && f.comparison.find(v => obj(v) && v.network === name);
    if ((haveRaw && !a) || (haveTable && !b)) return null;
    const pair = a ? [a[1], a[2]] : [b.revenue_usd, b.active_addresses];
    if (!validPair(pair)) return null;
    if (b && (b.revenue_usd !== pair[0] || b.active_addresses !== pair[1] ||
        !finite(b.usd_per_active_address) || b.usd_per_active_address < 0 ||
        Math.abs(b.usd_per_active_address - pair[0] / pair[1]) > 0.000000501)) return null;
    return pair;
  });
  return validRows(pairs) ? pairs : null;
}
function validStory(a, date) {
  return obj(a) && [a.topic, a.title, a.fact, a.why].every(nonempty) &&
    realDay(a.date) && a.date <= date && typeof a.effect === "string" &&
    Object.prototype.hasOwnProperty.call(effects, a.effect) &&
    Array.isArray(a.sources) && a.sources.length > 0 && a.sources.every(v =>
      Array.isArray(v) && nonempty(v[0]) && typeof v[1] === "string" && /^https:\/\/[^\s/]+\//i.test(v[1]));
}
function inspect(f, now) {
  if (!obj(f) || f.version !== 1) throw Error("Unrecognised feed version");
  if (!realDay(f.date) || typeof f.checked_at !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(f.checked_at)) throw Error("Missing or invalid date");
  const time = Date.parse(f.checked_at);
  if (!finite(time) || time > now + 2 * MIN || f.date > dayOf(now) ||
      dayOf(time) !== f.date) throw Error("Inconsistent edition time");
  if (!nonempty(f.headline) || !nonempty(f.summary) || typeof f.stale !== "boolean" ||
      !["complete", "partial"].includes(f.coverage) || !Array.isArray(f.gaps) ||
      !f.gaps.every(nonempty) || ![f.alerts, f.context].every(a =>
        Array.isArray(a) && a.length <= 10 && a.every(x => validStory(x, f.date)))) {
    throw Error("Invalid edition fields");
  }
  const rows = pairsOf(f);
  const incomplete = f.coverage !== "complete" || f.gaps.length > 0 || !rows;
  const expected = f.alerts.length ? "alert" : f.coverage === "partial" ? "partial" : "quiet";
  // Historical URLs return status=stale. Those amounts are usable only for
  // their original calendar date. No archive can qualify as the live edition.
  if (!(f.status === expected || (f.stale && f.status === "stale"))) throw Error("Inconsistent status");
  return { f, time, rows, incomplete };
}
function classify(rec, now) {
  const today = dayOf(now);
  if (rec.f.date < today) {
    if (rec.f.date === shift(today, -1) && now < at(today, WHEN.overdue)) {
      return now < at(today, WHEN.target) ? "waiting" : "late";
    }
    return "overdue";
  }
  if (rec.f.stale || now - rec.time > 30 * 3600000) return "stale";
  if (rec.incomplete) return "partial";
  return "live";
}

// Two rotating copies protect the most recent valid snapshot if a write is
// interrupted. An older installation's cache can be read but is never modified.
const SLOTS = ["ledger-watch-v3-a.json", "ledger-watch-v3-b.json", "ledger-watch-v2-a.json", "ledger-watch-v2-b.json"];
function localFile(name) {
  const fm = FileManager.local();
  return [fm, fm.joinPath(fm.documentsDirectory(), name)];
}
function readDisk(now) {
  const empty = { rec: null, history: {}, tried: {}, slot: -1, saved: 0 };
  let best = empty;
  for (const index of [0, 1, 2, 3, -1]) {
    if (index > 1 && best.slot >= 0) break;
    try {
      const [fm, path] = localFile(index < 0 ? "ledger-watch-cache.json" : SLOTS[index]);
      if (!fm.fileExists(path)) continue;
      const data = JSON.parse(fm.readString(path));
      const rec = inspect(data.feed, now);
      if (rec.incomplete || rec.f.stale || rec.f.status === "stale") continue;
      const saved = finite(data.saved) ? data.saved : 0;
      if (best.rec && (rec.time < best.rec.time || (rec.time === best.rec.time && saved <= best.saved))) continue;
      const h = {}, limit = shift(dayOf(now), -59);
      if (obj(data.history)) {
        for (const k of Object.keys(data.history)) {
          if (realDay(k) && k >= limit && k <= rec.f.date && validRows(data.history[k])) h[k] = data.history[k];
        }
      }
      h[rec.f.date] = rec.rows;
      const tried = {};
      if (obj(data.tried)) {
        for (const k of Object.keys(data.tried)) {
          if (realDay(k) && k >= limit && k < rec.f.date && !h[k] && finite(data.tried[k])) tried[k] = data.tried[k];
        }
      }
      best = { rec, history: h, tried, slot: index, saved };
    } catch (_) { /* A bad cache must not prevent a live request. */ }
  }
  return best;
}
function persist(rec, now, history, disk, tried) {
  if (classify(rec, now) !== "live" || (disk.rec && rec.time < disk.rec.time)) return false;
  try {
    const [fm, file] = localFile(SLOTS[disk.slot === 0 ? 1 : 0]);
    const saved = Math.max(now, disk.saved + 1);
    const json = JSON.stringify({ feed: rec.f, history, saved, tried });
    fm.writeString(file, json);
    return fm.readString(file) === json;
  } catch (_) { return false; }
}
async function requestJSON(path, timeout) {
  const req = new Request(HOME + path + "?v=" + Math.floor(Date.now()/60000));
  req.timeoutInterval = timeout;
  req.headers = { Accept: "application/json", "Cache-Control": "no-cache" };
  req.onRedirect = () => null;
  const body = await req.loadString();
  if (!req.response || req.response.statusCode !== 200) throw Error("Feed unavailable");
  if (!body || body.length > 180000) throw Error("Unreadable edition");
  return JSON.parse(body);
}
async function liveRequest() {
  const start = Date.now();
  for (let i = 0; i < 2; i++) {
    try {
      const f = await requestJSON("widget.json", i ? 4 : 8);
      return inspect(f, Date.now());
    } catch (e) {
      if (i || Date.now() - start >= 2200) return null;
    }
  }
  return null;
}
async function update() {
  const old = readDisk(Date.now());
  let rec = await liveRequest();
  const now = Date.now(), disk = readDisk(now);
  const older = !!(rec && disk.rec && rec.time < disk.rec.time);
  if (older) rec = null;
  const mode = rec ? classify(rec, now) : "failed";
  const history = Object.assign({}, old.history, disk.history);
  const floor = shift(dayOf(now), -59);
  for (const key of Object.keys(history)) if (key < floor) delete history[key];
  const tried = {};
  if (mode === "live") {
    const source = trackerData(rec);
    for (const [k,rows] of Object.entries(source)) {
      const pairs = rows.map(r => [r[8],r[1]]);
      if (validRows(pairs)) history[k] = pairs;
    }
  }
  let saved = true;
  if (mode === "live") {
    history[rec.f.date] = rec.rows;
    saved = persist(rec, now, history, disk, tried);
  }
  // If today's incomplete report contains a real alert, preserve its headline
  // underneath the warning. Old reports are always labelled and never green.
  const backup = disk.rec || old.rec;
  let display = rec;
  const showAlert = mode === "partial" && rec.f.alerts.length > 0;
  if (mode !== "live" && !showAlert && backup && (!rec || backup.time >= rec.time || rec.incomplete)) {
    display = backup;
  }
  return { mode, rec, display, history, now, saved, older };
}

// Weighted changes compare two adjacent periods of N calendar days. Each daily
// snapshot is counted once. Skip the result if a day is missing or the previous
// period has zero revenue. Addresses are not unique people.
function period(history, end, n, chain) {
  let rev = 0, count = 0;
  for (let i = 0; i < n; i++) {
    const day = history[shift(end, -i)];
    if (!day || !validPair(day[chain])) return null;
    rev += day[chain][0]; count += day[chain][1];
  }
  return rev / count;
}
function change(h, d, n, chain) {
  const recent = period(h, d, n, chain);
  const before = period(h, shift(d, -n), n, chain);
  return finite(recent) && before > 0 ? 100 * (recent / before - 1) : null;
}
function pct(v) {
  if (!finite(v)) return "–";
  if (Math.abs(v) < 0.05) return "0.0%";
  if (Math.abs(v) >= 10000) return ">9999%";
  return (v > 0 ? "+" : "−") + Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1) + "%";
}
function usd(x) {
  if (!finite(x)) return "–";
  if (x > 0 && x < 0.00005) return "<$0.0001";
  return "$" + x.toFixed(x >= 1 ? 2 : 4);
}
function stats(m) {
  const d = m.display.f.date;
  return CHAINS.map((name, i) => {
    const p = m.display.rows[i];
    const delta = n => m.mode === "live" ? change(m.history, d, n, i) : null;
    return { name, value: p[0] / p[1], daily: delta(1), week: delta(7), month: delta(30) };
  });
}
function headline(m) {
  if (m.mode !== "live") {
    const states = {
      waiting: ["Awaiting today’s edition", "The morning check starts at 06:00 UK."],
      late: ["Waiting for today’s update", "The 07:00 target has passed. Checking again shortly."],
      overdue: ["Update overdue", "Today’s edition could not be confirmed by 07:15 UK."],
      stale: ["Edition out of date", "The publisher flagged this edition as stale."],
      failed: ["Unable to verify today’s update", m.older ? "The response was older than the saved copy." : "The feed is unavailable or did not pass validation."],
      partial: ["Incomplete review", m.rec && clean(m.rec.f.gaps[0]) || "One or more network figures could not be verified."]
    };
    const s = states[m.mode] || states.failed;
    return { title: s[0], detail: s[1], tone: P.gold, badge: "Unverified" };
  }
  const f = m.rec.f, count = f.alerts.length;
  if (!count) return { title: "No material changes", detail: clean(f.summary), badge: "Complete", tone: P.blue };
  const badge = f.alerts.every(x => x.effect === f.alerts[0].effect) ? f.alerts[0].effect : "Mixed";
  return { title: count + " material " + (count === 1 ? "alert" : "alerts"), detail: clean(f.summary),
           badge, tone: effects[badge] };
}

// Native Scriptable layout. A regular tap always opens the sources dashboard.
const color = (hex, alpha = 1) => new Color(hex, alpha);
function row(parent) {
  const r = parent.addStack();
  r.layoutHorizontally();
  r.centerAlignContent();
  return r;
}
function label(parent, value, size, hex = P.white, weight = "regular", lines = 1, scale = 0.84) {
  const t = parent.addText(String(value));
  t.font = weight === "bold" ? Font.boldSystemFont(size)
    : weight === "semi" ? Font.semiboldSystemFont(size)
    : weight === "number" ? Font.mediumMonospacedSystemFont(size)
    : Font.regularSystemFont(size);
  t.textColor = color(hex);
  t.lineLimit = lines;
  t.minimumScaleFactor = scale;
  return t;
}
function titleBar(w, m, small) {
  const r = row(w);
  if (!small) {
    const logo = r.addStack();
    logo.layoutHorizontally();
    logo.bottomAlignContent();
    [7, 14, 10].forEach((h, i) => {
      if (i) logo.addSpacer(2);
      const bar = logo.addStack();
      bar.size = new Size(3, h);
      bar.cornerRadius = 1.5;
      bar.backgroundColor = color(i === 1 ? P.mint : P.blue);
    });
    r.addSpacer(7);
  }
  label(r, m.demo ? "DEMO ONLY" : "Ledger Watch", small ? 11 : 13, m.demo ? P.gold : P.white, "bold");
  r.addSpacer();
  if (!small) {
    label(r, m.mode === "live" && m.rec.f.alerts.length ? m.rec.f.alerts.length + (m.rec.f.alerts.length === 1 ? " alert · " : " alerts · ") + shortDay(dayOf(m.now)) : shortDay(dayOf(m.now)), 11, P.soft, "semi");
    // Older versions of Scriptable can still show the data without this control.
    if (!m.demo && typeof r.addRefreshButton === "function") {
      try { r.addSpacer(9); r.addRefreshButton("Refresh"); } catch (_) {}
    }
  }
}
function verdict(w, view, small) {
  if (small) {
    label(w, view.title, 16, view.tone, "bold", 2);
    return;
  }
  const r = row(w);
  label(r, view.title, 17, P.white, "bold", 1, 0.76);
  r.addSpacer();
  const tag = row(r);
  tag.setPadding(3, 7, 3, 7);
  tag.backgroundColor = color(view.tone, 0.14);
  tag.cornerRadius = 7;
  label(tag, view.badge, 11, view.tone, "semi");
}
// Same daily report. Only one copy of each headline is shown.
const TRACKER = HOME + "tracker/";
const metricNames = ["Transactions", "Active addrs", "DEX volume", "App fees",
  "App revenue", "Rev / addr", "Stablecoins", "Market cap", "Chain rev"];
function shortNumber(x, money = false) {
  if (!finite(x) || x < 0) return "–";
  const unit = x >= 1e9 ? 1e9 : x >= 1e6 ? 1e6 : x >= 1000 ? 1000 : 1;
  const value = x / unit;
  return (money ? "$" : "") + value.toFixed(unit === 1 || value >= 100 ? 0 : value >= 10 ? 1 : 2)
    + (unit === 1e9 ? "B" : unit === 1e6 ? "M" : unit === 1000 ? "K" : "");
}
function relative(a, b) {
  return finite(a) && a >= 0 && finite(b) && b > 0 ? a / b : null;
}
function ratioText(n) {
  if (!finite(n)) return "–";
  if (n > 0 && n < 0.01) return "<.01×";
  return n.toFixed(n < 10 ? 2 : 1) + "×";
}
function trackerData(rec) {
  const f = rec.f, dates = {}, t = f.tracker || {};
  for (const day of Array.isArray(t.days) ? t.days : []) {
    if (!Array.isArray(day) || !realDay(day[0]) || day[0] > f.date ||
        day[0] < shift(f.date, -59) || !Array.isArray(day[1]) || day[1].length !== 4) continue;
    if (day[1].every(a => Array.isArray(a) && a.length === 9 &&
        a.every(n => n === null || (finite(n) && n >= 0)))) dates[day[0]] = day[1];
  }
  const now = dates[f.date] || CHAINS.map(() => Array(9).fill(null));
  dates[f.date] = now.map((a,i) => {
    const v = a.slice();
    if (rec.rows) {
      v[1] = rec.rows[i][1]; v[5] = rec.rows[i][0] / v[1]; v[8] = rec.rows[i][0];
    }
    return v;
  });
  return dates;
}
function summaries(f) {
  const rows = f.tracker && Array.isArray(f.tracker.brief) ? f.tracker.brief : [];
  const alerts = f.alerts;
  const pick = alerts.length ? alerts.slice(0, 2) : [null];
  return pick.map((item,i) => {
    const v = rows[i], valid = Array.isArray(v) && nonempty(v[0]) && nonempty(v[1]);
    const title = valid ? clean(v[0]) : clean(item ? item.title : f.headline);
    const note = valid ? clean(v[1]) : clean(item ? item.why : f.summary).split(/\.\s/)[0];
    return { title, note, effect: item ? item.effect : "Watching", valid };
  });
}
function news(w, m, slim) {
  const f = m.rec.f;
  const items = summaries(f);
  if (!f.alerts.length) {
    label(w, "No material changes", 13, P.blue, "semi");
    w.addSpacer(4);
  }
  items.forEach((item,i) => {
    if (i) w.addSpacer(slim ? 6 : 9);
    const r = row(w);
    r.url = HOME;
    const accent = effects[item.effect] || P.blue;
    const edge = r.addStack();
    edge.size = new Size(3, slim ? 27 : 31);
    edge.cornerRadius = 1.5;
    edge.backgroundColor = color(accent);
    r.addSpacer(8);
    const block = r.addStack();
    block.layoutVertically();
    const h = row(block);
    const mark = {Strengthened:"▲", Weakened:"▼", Mixed:"◆", Watching:"•"}[item.effect];
    label(h, item.title, slim ? 13 : 14, P.white, "bold", item.valid ? 1 : 2, 0.79);
    h.addSpacer();
    label(h, mark || "•", 10, accent, "bold");
    block.addSpacer(2);
    if (item.valid || items.length < 2)
      label(block, item.note, slim ? 11 : 12, P.pale, "regular", items.length === 1 ? 2 : 1, 0.8);
    r.addSpacer(1);
  });
}
// A trace represents SOL / ETH for that metric, never an invented baseline.
// Missing days are gaps. A single observation has no directional meaning.
function trace(cell, vals, width) {
  const samples = vals.filter(finite);
  if (samples.length < 2 || typeof DrawContext === "undefined") return false;
  try {
    const h = 14, g = new DrawContext();
    g.size = new Size(width, h);
    g.opaque = false;
    g.respectScreenScale = true;
    const low = Math.min(...samples), high = Math.max(...samples);
    const ink = P.blue;
    g.setStrokeColor(color(ink));
    g.setLineWidth(1.35);
    let last = null;
    vals.forEach((v,i) => {
      if (!finite(v)) { last = null; return; }
      const x = 2 + (width - 4) * i / (vals.length - 1);
      const y = high > low ? h - 2 - (h - 4) * (v - low) / (high - low) : h / 2;
      const point = new Point(x,y);
      if (last) {
        const path = new Path();
        path.move(last); path.addLine(point); g.addPath(path); g.strokePath();
      }
      const rad = i === vals.length - 1 ? 1.8 : 0.96;
      g.setFillColor(color(ink));
      g.fillEllipse(new Rect(x-rad, y-rad, 2*rad, 2*rad));
      last = point;
    });
    const img = cell.addImage(g.getImage());
    img.imageSize = new Size(width, h);
    return true;
  } catch (_) { return false; }
}
function comparison(w, m, slim) {
  const dates = trackerData(m.display), d = m.display.f.date;
  const [sol,eth] = dates[d];
  const live = m.mode === "live";
  const chart = w.addStack();
  chart.layoutVertically();
  chart.url = TRACKER;
  const head = row(chart);
  label(head, "Solana vs Ethereum", 13, P.white, "bold");
  head.addSpacer();
  const cap = relative(eth[7],sol[7]);
  label(head, !live ? "As of " + shortDay(d) : finite(cap) ?
    "ETH cap " + cap.toFixed(1) + "× SOL" : "Base layers", 10.5, P.soft, "semi");
  chart.addSpacer(6);
  const widths = slim ? [49,49,43,34] : [57,57,49,40];
  const cell = (r,j) => {
    const c = row(r);
    c.size = new Size(widths[j],0);
    c.addSpacer();
    return c;
  };
  const h = row(chart);
  label(h, "24h · L1", 10.5, P.soft, "semi");
  h.addSpacer();
  ["SOL", "ETH", "SOL/ETH", "7d"].forEach((x,i) => {
    label(cell(h,i),x,10.5,i===0?P.mint:i===1?P.blue:P.soft,"semi");
  });
  chart.addSpacer(2);
  const keys = [0,1,2,3,4,5];
  if (live && m.rec.f.alerts.length === 1 && !slim) keys.push(8);
  for (const k of keys) {
    const r = row(chart);
    r.size = new Size(0, slim ? 17 : live ? 21 : 18);
    const a = sol[k], b = eth[k], q = relative(a,b);
    const price = x => k === 5 ? usd(x) : shortNumber(x,k > 1);
    label(r,metricNames[k],slim?10.5:11.8,P.pale,"semi",1,0.76);
    r.addSpacer();
    const font = slim ? 10.4 : 11.4;
    label(cell(r,0),price(a),font,live?P.mint:P.soft,"number",1,0.75);
    label(cell(r,1),price(b),font,live?P.blue:P.soft,"number",1,0.75);
    label(cell(r,2),ratioText(q),font,live?P.white:P.soft,"number",1,0.74);
    const box = cell(r,3);
    const vals = Array.from({length:7},(_,i)=>{
      const x = dates[shift(d,i-6)];
      return x ? relative(x[0][k], x[1][k]) : null;
    });
    if (!live || !trace(box, vals, widths[3]-5)) label(box,"–",11,P.soft);
  }
  return keys.some(k => !finite(sol[k]) || !finite(eth[k])) ? "Some data missing" : "7d · ratio trend";
}
function large(w, m, v) {
  let slim = false, tall = false;
  try {
    const screen = Device.screenSize();
    slim = Math.min(screen.width, screen.height) <= 375 || Math.max(screen.width, screen.height) < 800;
    tall = Math.max(screen.width, screen.height) >= 920;
  } catch (_) {}
  w.setPadding(slim ? 8 : 11, 14, slim ? 8 : 11, 14);
  titleBar(w, m, false);
  w.addSpacer(slim ? 5 : 8);
  if (m.mode === "live") news(w,m,slim);
  else {
    warning(w,m,v,false);
    if (m.mode === "partial" && m.rec && m.rec.f.alerts.length) {
      w.addSpacer(5);
      label(w,clean(m.rec.f.alerts[0].title),12,P.pale,"semi",2);
    }
  }
  w.addSpacer();
  let hint = "";
  if (m.display && m.display.rows) {
    w.addSpacer(slim ? 4 : 8);
    const rule = w.addStack();
    rule.size = new Size(0,1); rule.backgroundColor = color(P.rule); rule.addSpacer();
    w.addSpacer(slim ? 5 : 9);
    hint = comparison(w,m,slim);
  } else if (m.mode !== "live") {
    label(w, "Tap for the full report. A fresh check will be requested automatically.", 12, P.soft, "regular",3);
  }
  w.addSpacer();
  w.addSpacer(tall ? 10 : 6);
  if (m.mode === "live" && m.rec.f.alerts.length > 2)
    hint = "+" + (m.rec.f.alerts.length-2) + " more alerts";
  foot(w,m,hint);
}

function foot(w, m, hint) {
  const r = row(w);
  const live = m.mode === "live";
  const msg = live ? "Published " + timeUK(m.rec.time) + " UK"
    : m.display ? "As of " + stamp(m.display.time) + " UK" : "Tried " + timeUK(m.now) + " UK";
  label(r, msg, 10, P.soft);
  r.addSpacer();
  if (m.saved === false) label(r, "Cache unavailable", 10, P.gold);
  else if (hint) label(r, hint, 10, P.soft);
  if (m.display && m.saved !== false && !hint) {
    r.addSpacer();
    const d = r.addDate(new Date(m.display.time));
    d.applyRelativeStyle();
    d.font = Font.regularSystemFont(10);
    d.textColor = color(P.soft);
    d.lineLimit = 1;
  }
}
function warning(w, m, view, full) {
  label(w, view.title, full ? 19 : 16, P.gold, "bold", 2);
  w.addSpacer(5);
  label(w, view.detail, 12, P.pale, "regular", full ? 3 : 2);
  if (!full) return;
  w.addSpacer(10);
  const x = m.display;
  if (!x) {
    label(w, "No saved edition is available. Tap to open the dashboard or try Refresh.", 13, P.soft, "regular", 3);
    return;
  }
  const partial = m.mode === "partial" && x === m.rec;
  const lead = partial ? "PARTIAL EDITION" : x === m.rec && x.f.date === dayOf(m.now) ? "REFERENCE ONLY" : "PREVIOUS DATA";
  label(w, lead + "   /   " + stamp(x.time) + " UK", 10, P.soft, "semi");
  w.addSpacer(4);
  if (x.f.alerts.length) label(w, clean(x.f.alerts[0].title), 13, P.pale, "semi", 2);
  else label(w, "The current alert status is unconfirmed.", 12, P.pale, "regular", 2);
}
function compact(w, m, v, small) {
  w.setPadding(11, 13, 10, 13);
  titleBar(w, m, small);
  w.addSpacer(6);
  if (!small && m.mode === "live") {
    news(w,m,true);
    w.addSpacer();
    foot(w,m,"");
    return;
  }
  if (m.mode === "live") {
    verdict(w, v, small);
    w.addSpacer(4);
    if (small && m.rec.f.alerts.length) label(w, v.badge, 11, v.tone, "semi");
    const text = summaries(m.rec.f)[0].title;
    if (!/no material change/i.test(text)) label(w, text, small ? 11.5 : 13, P.pale, "semi", 2);
  } else if (small) label(w, v.title, 15, P.gold, "bold", 3);
  else warning(w, m, v, false);
  w.addSpacer();
  if (small) label(w, m.mode === "live" ? stamp(m.rec.time) + " UK" : "Tried " + stamp(m.now), 10, P.soft);
  else foot(w, m, "");
}
function render(m, size) {
  const w = new ListWidget(), v = headline(m);
  w.url = HOME;
  if (size.startsWith("accessory")) {
    const ok = m.mode === "live";
    if (size === "accessoryCircular") {
      label(w, ok ? String(m.rec.f.alerts.length) : "!", 20, P.white, "bold");
      label(w, ok ? "Alerts" : "Check", 10, P.white);
    } else {
      label(w, ok ? shortDay(m.rec.f.date) + " · " + v.title : "Check Ledger Watch", 12, P.white, "semi");
      if (size !== "accessoryInline") label(w, ok ? clean(m.rec.f.headline) : v.title, 11, P.pale, "regular", 2);
    }
  } else {
    w.backgroundColor = color(P.base);
    if (size === "small" || size === "medium") compact(w, m, v, size === "small");
    else large(w, m, v);
  }
  w.refreshAfterDate = new Date(nextCheck(m.now, m.mode));
  return w;
}

// The preview menu is only for manual runs. Samples never update stored data.
function trendNote(m) {
  if (m.mode !== "live") return "Period comparisons require a verified current edition.";
  let n = 0;
  while (n < 60 && m.history[shift(m.rec.f.date, -n)]) n++;
  const lines = stats(m).map(r => r.name + "   " + usd(r.value) + "   " + pct(r.daily) + "   " + pct(r.week) + "   " + pct(r.month));
  return "USD per active address · 24h\nChange vs prior day, week and month\n\n" +
    lines.join("\n") + "\n\n" + n + " consecutive daily snapshots saved. Changes compare total revenue divided by total active address-days in equal windows. 7d requires 14 days and 30d requires 60. A dash means unavailable. Daily windows may overlap. Addresses can include bots and multiple wallets per person.";
}
function sample(m, mode) {
  const demo = Object.assign({}, m, { mode, demo: true, saved: true });
  if (mode === "partial") demo.rec = null;
  if (mode === "failed") demo.display = null;
  return demo;
}
async function preview(m, w) {
  await w.presentLarge();
  const menu = new Alert();
  menu.title = "Ledger Watch";
  menu.message = "The first preview used the live connection. Test previews never change your saved data.";
  ["Revenue details", "Medium widget", "Small widget", "Test an overdue update", "Test incomplete coverage", "Test no connection"].forEach(t => menu.addAction(t));
  menu.addCancelAction("Done");
  const pick = await menu.presentSheet();
  if (pick === 0) {
    const a = new Alert();
    a.title = "Network revenue";
    a.message = trendNote(m);
    a.addAction("Done");
    await a.presentAlert();
  } else if (pick === 1) await render(m, "medium").presentMedium();
  else if (pick === 2) await render(m, "small").presentSmall();
  else if (pick >= 3 && pick <= 5) await render(sample(m, ["overdue","partial","failed"][pick - 3]), "large").presentLarge();
}
async function main() {
  let m, w;
  try {
    m = await update();
    w = render(m, family);
  } catch (e) {
    console.warn("Ledger Watch could not render: " + String(e));
    w = new ListWidget();
    w.backgroundColor = color(P.base);
    w.url = HOME;
    w.addText("Ledger Watch");
    w.addText("Update unverified. Tap for the dashboard.");
    w.refreshAfterDate = new Date(Date.now() + 15 * MIN);
    m = null;
  }
  Script.setWidget(w);
  if (isApp) {
    if (m) await preview(m, w);
    else await w.presentLarge();
  }
}
// Optional: use the Scriptable Run Script action with the text parameter
// "check" in a personal Shortcuts automation. Widget refresh never sends alerts.
async function checkAlerts() {
 const m=await update(), today=dayOf(m.now)
 const [fm,path]=localFile("ledger-watch-check-v1.json")
 let memo={}
 try { if (fm.fileExists(path)) memo=JSON.parse(fm.readString(path))||{} } catch(_){}
 if(memo.date!==today)memo={date:today}
 async function notify(id,title,body){
   const n=new Notification()
   n.title=title
   n.body=body
   n.identifier='ledger-watch-'+today+'-'+id
   n.openURL=HOME
   await n.schedule()
 }
 const f=m.rec?.f
 const material=m.rec&&f.date===today&&!f.stale&&f.status==='alert'&&f.alerts.length>0&&['live','partial'].includes(m.mode)
 if(material&&!memo.alerted){
   const a=summaries(f)
   await notify('news','Ledger Watch · '+shortDay(today)+(m.mode==='partial'?' · Partial review':''),
     a.map(x=>x.title+' · '+x.note).join('\n'))
   memo.alerted=true
 }
 if(m.mode==='live')delete memo.failedAt
 else if(!material){
   if(!memo.failedAt)memo.failedAt=m.now
   if(!memo.warned&&!memo.alerted&&m.now>=at(today,WHEN.overdue)&&m.now-memo.failedAt>=10*MIN){
     await notify('late','Ledger Watch · Check the morning feed','Two checks failed to confirm a complete edition. Tap for the latest report.')
     memo.warned=true
   }
 }
 fm.writeString(path,JSON.stringify(memo))
}

try {
  if (!config.runsInWidget && typeof args !== "undefined" && args.shortcutParameter === "check") await checkAlerts();
  else await main();
} finally { Script.complete(); }
