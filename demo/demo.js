/* K4 v0.1 prototype: studies KDX-301 and KDX-118 preloaded (invented data, no real participants) so every part of the page is working and current.
   Temperatures are generated live up to the last hourly export; other files are dated so the latest arrived within the last
   few hours; the run log is rebuilt around the schedule up to the moment the page opens. Ticks stay on this screen. */
(function () {
  "use strict";
  window.K4_DEMO = true;
  const HOURLY = Array.from({ length: 24 }, (_, h) => [h, 7]);
  window.K4_DEMO_SCHED = { tmp: { times: HOURLY, days: [0, 1, 2, 3, 4, 5, 6], label: "Hourly · 7 min past", cron: "7 * * * *" } };
  const PTZ = "America/Los_Angeles", WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const SCHED = { tmp: { times: HOURLY, days: [0, 1, 2, 3, 4, 5, 6] }, pay: { times: [[11, 52]], days: [1] }, src: { times: [[9, 17]], days: [1, 2, 3, 4, 5] }, bud: { times: [[9, 23]], days: [1, 2, 3, 4, 5] } };
  function ptParts(ms) { const o = {}; new Intl.DateTimeFormat("en-US", { timeZone: PTZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(new Date(ms)).forEach(p => o[p.type] = p.value); return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, wd: WD.indexOf(o.weekday) }; }
  function ptToMs(y, m, d, h, mi) { let g = Date.UTC(y, m - 1, d, h, mi) + 8 * 36e5; for (let i = 0; i < 3; i++) { const p = ptParts(g); g -= Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Date.UTC(y, m - 1, d, h, mi); } return g; }
  const dayKey = p => Date.UTC(p.y, p.m - 1, p.d) / 864e5;
  const isoOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
  const NOW = Date.now(), T0 = dayKey(ptParts(NOW));
  const atT = (dOff, h, mi) => { const q = new Date((T0 + dOff) * 864e5); return ptToMs(q.getUTCFullYear(), q.getUTCMonth() + 1, q.getUTCDate(), h, mi); };
  function slots(k, from, to) { const out = []; for (let d = from - 864e5; d <= to + 864e5; d += 864e5) { const p = ptParts(d); if (!SCHED[k].days.includes(p.wd)) continue; for (const [h, mi] of SCHED[k].times) { const t = ptToMs(p.y, p.m, p.d, h, mi); if (t >= from && t <= to && !out.includes(t)) out.push(t); } } return out.sort((a, b) => a - b); }
  const usd0 = x => "$" + Math.round(Math.abs(x)).toLocaleString("en-US");
  const plural = (n, w) => `${n} ${n === 1 ? w : w + "s"}`;
  let shift = 0;
  const shiftDates = s => String(s).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => isoOf(Date.UTC(+y, mo - 1, +d) / 864e5 + shift));
  const realFetch = window.fetch.bind(window);
  window.fetch = (u, o) => (typeof u === "string" && /data\/config\.json$/.test(u)) ? realFetch("demo/config.json", o).then(r => r.text()).then(t => new Response(shiftDates(t), { headers: { "Content-Type": "application/json" } })) : realFetch(u, o);

  // ---------------------------------------------------------------- a week of 5-minute readings from four units, ending at the last hourly export
  const offCache = {};
  const wall = ms => { const hk = Math.floor(ms / 36e5); if (offCache[hk] === undefined) { const p = ptParts(hk * 36e5); offCache[hk] = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - hk * 36e5; } return new Date(ms + offCache[hk]).toISOString().slice(0, 16).replace("T", " "); };
  const wallAt = (dOff, h, mi) => `${isoOf(T0 + dOff)} ${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
  function genTemps(endMs) {
    let seed = 20261130; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const gauss = (m, sd) => { let u = 0; while (!u) u = rnd(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
    const step = 3e5, end = Math.floor(endMs / step) * step, start = end - 7 * 864e5, out = ["timestamp,sensor_id,temp_c"];
    const blips = { [wallAt(-3, 10, 40)]: 8.6, [wallAt(-3, 10, 45)]: 8.2, [wallAt(-1, 15, 5)]: 8.4 };
    const gapFrom = wallAt(-3, 13, 20), gapTo = wallAt(-3, 15, 55), ultDoor = Date.parse(wallAt(-4, 10, 15).replace(" ", "T") + ":00Z");
    const fail = end - 48 * 36e5, spikes = [[end - 26 * 36e5, 4.6], [end - 14 * 36e5, 5.4], [end - 3 * 36e5, 6.1]];
    let bump = 0, drift = 0;
    for (let ms = start, i = 0; ms <= end; ms += step, i++) {
      const w = wall(ms), h = +w.slice(11, 13) + +w.slice(14, 16) / 60, wd = new Date(w.slice(0, 10) + "T12:00:00Z").getUTCDay(), weekday = wd >= 1 && wd <= 5;
      // FR-01 pharmacy fridge: compressor sawtooth, door openings in clinic hours, two brief blips
      let v = 4.55 + 0.95 * (((i * 5) % 38) / 38 - 0.5) + gauss(0, 0.06);
      if (weekday && h >= 8 && h < 17.5 && rnd() < 1.3 / 12) bump += 0.8 + 1.5 * rnd();
      v += bump; bump *= 0.45; if (blips[w] !== undefined) v = blips[w];
      out.push(`${w},S-1001,${v.toFixed(2)}`);
      // FZ-01 −20 °C freezer: cycling, defrost three times a day, a 2 h 35 min sensor gap
      if (!(w > gapFrom && w < gapTo)) {
        let f = -21 + Math.sin(2 * Math.PI * (i * 5) / 55) + gauss(0, 0.12);
        for (const dh of [2, 10, 18]) { const m = (h - dh) * 60; if (m >= 0 && m < 30) f = -21 + 4.3 * Math.sin(Math.PI * m / 30); }
        out.push(`${w},S-1002,${f.toFixed(2)}`);
      }
      // ULT-01 −80 °C freezer: steady for five days, then warming with wider swings (failing compressor), still inside −90 to −60
      drift = (drift + gauss(0, 0.03)) * 0.98;
      const ff = Math.max(0, Math.min(1, (ms - fail) / (48 * 36e5))), amp = 0.35 + 1.5 * ff;
      let u = -79.6 + 8.4 * ff ** 1.4 + drift + amp * Math.sin(2 * Math.PI * (i * 5) / (46 - 18 * ff)) + gauss(0, 0.12 + 0.25 * ff);
      const kd = Math.round((Date.parse(w.replace(" ", "T") + ":00Z") - ultDoor) / step); if (kd >= 0 && kd < 8) u += 5.2 * Math.exp(-kd / 2.2);
      for (const [st, pk] of spikes) { const k = Math.round((ms - st) / step); if (k >= 0 && k < 6) u += pk * Math.exp(-k / 1.8); }
      out.push(`${w},S-1003,${u.toFixed(2)}`);
      // RT-01 IP storage room: daily cycle, HVAC on weekdays
      out.push(`${w},S-1004,${(20.6 + (weekday ? 1.6 : 2.4) * Math.sin(2 * Math.PI * (h - 9) / 24) + gauss(0, 0.07)).toFixed(2)}`);
    }
    return out.join("\n") + "\n";
  }

  // ---------------------------------------------------------------- build the store
  let ready = null; const store = { runs: {}, inputs: {}, done: {} };
  function build() {
    return Promise.all([realFetch("demo/dataset.json").then(r => r.json()), realFetch("demo/config.json").then(r => r.json()), realFetch("data/ratecard.json").then(r => r.json())]).then(([ds, cfgRaw, rc]) => {
      shift = T0 - Date.UTC(...ds.ref.split("-").map((x, i) => i === 1 ? x - 1 : +x)) / 864e5;
      const data = {}; for (const k of Object.keys(ds)) if (k !== "ref" && k !== "temps") data[k] = shiftDates(ds[k]);
      const cfg = JSON.parse(shiftDates(JSON.stringify(cfgRaw))), KD = window.KD, units = KD.unitMap(cfg.units), CM = { timestamp: "timestamp", sensor_id: "sensor_id", temp_c: "temp_c" };
      const P = k => KD.parseCSV(data[k]).rows;
      const run = (agent, t, status, summary, open, files, trigger) => { if (t > NOW) return; store.runs[`${agent}-${iso(t).replace(/[-:TZ]/g, "").slice(0, 14)}`] = { agent, at: iso(t), trigger: trigger || "schedule", status, summary, open: open || 0, files: files || [] }; };
      const input = (slot, name, t, csv) => { const c = csv || data[slot]; store.inputs[slot] = { csv: c, name, fileId: "demo-" + slot, modifiedTime: iso(t - 4 * 6e4), fetchedAt: iso(t + 40e3), rows: KD.parseCSV(c).rows.length }; };
      // temperatures: the monitoring system exports every hour at :05; K4 reads it at :07
      const tmpS = slots("tmp", NOW - 7 * 864e5, NOW), lastT = tmpS[tmpS.length - 1];
      data.temps = genTemps(lastT - 2 * 6e4);
      const temps = KD.parseCSV(data.temps).rows, blocks = {};
      const tmpSummary = t => { const key = Math.floor(t / (6 * 36e5)); if (blocks[key]) return blocks[key];
        const hi = wall(t - 2 * 6e4), lo = wall(t - 2 * 6e4 - 7 * 864e5), rows = temps.filter(r => r.timestamp > lo && r.timestamp <= hi); if (!rows.length) return null;
        const r = KD.processSensor(rows, units, CM, false, cfg.thresholds), cal = KD.calibration(units, hi.slice(0, 10), 30);
        const exc = r.excursions.filter(e => e.classification === "EXCURSION"), ab = r.anomalies || [], days = [...new Set(r.daily.map(d => d.date))].sort();
        return blocks[key] = { status: exc.length || ab.length || r.gaps.length ? "flags" : "ok", open: exc.length + ab.length + r.gaps.length + cal.length,
          summary: [exc.length ? `${plural(exc.length, "excursion")} (${exc.map(e => `${e.unit} ${e.minutes} min`).join(", ")})` : "no excursions", ab.length ? `${plural(ab.length, "unit")} running abnormally (${ab.map(a => `${a.unit} ${a.shift_c > 0 ? "+" : ""}${a.shift_c.toFixed(1)} °C`).join(", ")})` : "", r.gaps.length ? plural(r.gaps.length, "data gap") : "", cal.length ? plural(cal.length, "calibration") + " due" : ""].filter(Boolean).join(" · ") + ` — readings ${days[0]} to ${days[days.length - 1]}` }; };
      const missed = atT(-3, 14, 7), late1 = atT(-2, 8, 7), late2 = atT(-2, 9, 7);
      for (const t of tmpS) {
        if (t === missed) continue;
        if (t === late1 || t === late2) { run("tmp", t + 31e3, "waiting", "No new readings since 07:05 — the monitoring system's hourly export is late", 0); continue; }
        const s = tmpSummary(t); run("tmp", t + 29e3 + (t % 7) * 1e3, s ? s.status : "ok", s ? s.summary : "no excursions", s ? s.open : 0, [`sensor-export_${wall(t - 2 * 6e4).replace(/[ :]/g, "").slice(0, 12)}.csv`]);
      }
      input("temps", `sensor-export_${wall(lastT - 2 * 6e4).slice(0, 10)}_${wall(lastT - 2 * 6e4).slice(11, 13)}00.csv`, lastT, data.temps);
      // payments: Mondays, plus the coordinator's fresh export under an hour ago
      const from = NOW - 14 * 864e5, paySum = asOfMs => { const day = isoOf(dayKey(ptParts(asOfMs))), V = P("visits").filter(v => v.visit_date <= day), Pm = P("payments").filter(x => x.date_paid <= day);
        const r = KD.reconcile(P("schedule"), V, Pm, cfg.thresholds, { "KDX-301": true, "KDX-118": true }, day), over = r.actions.filter(a => a.code === "OVERDUE").length;
        return { status: r.actions.some(a => a.severity === "action") ? "flags" : "ok", summary: `${usd0(r.owed)} owed to participants · ${over} overdue · ${usd0(r.lateTotal)} late to bill the sponsor`, open: 5 }; };
      const mondays = slots("pay", from, NOW), payFiles = ["KDX stipend tracker - Schedule.csv", "KDX stipend tracker - Visits.csv", "KDX stipend tracker - Payments.csv"];
      mondays.forEach((t, i) => {
        if (i === mondays.length - 1) { run("pay", t + 63e3, "waiting", "Waiting for: the Visits file — save the tracker tabs as CSV into KD-PAY payments", 0, [payFiles[0], payFiles[2]]);
          const re = t + 128 * 6e4, s = paySum(re); run("pay", re, s.status, s.summary, s.open, payFiles, "manual"); }
        else { const s = paySum(t); run("pay", t + 70e3, s.status, s.summary, s.open, payFiles); } });
      const rP = NOW - 52 * 6e4; { const s = paySum(rP); run("pay", rP, s.status, s.summary, s.open, payFiles, "manual"); ["schedule", "visits", "payments"].forEach((k, j) => input(k, payFiles[j], rP - 60e3)); }
      // source documents: protocol amendment 2 last week, a revised worksheet list this morning
      // source documents: KDX-118's pack was checked last week and is complete; KDX-301 amendment 2 arrived after it, and a revised worksheet list this morning
      const soaOf = st => P("soa").filter(r => r.study_id === st), manOf = st => P("manifest").filter(r => !r.study_id || r.study_id === st);
      const covOf = st => { const c = KD.checkCoverage(soaOf(st), manOf(st), cfg.moduleMap); c.unm = new Set(soaOf(st).filter(r => r.procedure_code === "UNMAPPED").map(r => r.procedure_protocol_text)).size; return c; };
      const c301 = covOf("KDX-301"), c118 = covOf("KDX-118");
      const srcS = slots("src", from, NOW), qT = srcS[1], pT = srcS[Math.max(2, srcS.length - 5)], mT = NOW - 105 * 6e4;
      for (const t of srcS) {
        if (t === qT) run("src", t + 3 * 6e4, c118.gaps.length ? "flags" : "ok", `KDX-118: ${c118.covered} of ${c118.total} procedure-visits covered · ${c118.gaps.length} missing · ${plural((c118.extras || []).length, "worksheet item")} not in the protocol`, c118.gaps.length, ["KDX-118 Protocol v2.0.pdf", "KDX-118 source pack manifest v1.csv"]);
        else if (t === pT) run("src", t + 4 * 6e4, c301.unm ? "flags" : "ok", `KDX-301 schedule read: ${soaOf("KDX-301").length} procedure-visits · ${c301.unm} without a standard section · waiting for its worksheet list to check coverage`, c301.unm, ["KDX-301 Protocol v3.0 (Amendment 2).pdf"]);
        else run("src", t + 41e3, "idle", t < qT ? "No protocol in the inbox yet — put the protocol or amendment in KD-SRC source documents" : "No new protocol or worksheet list in the inbox", 0); }
      run("src", mT, "flags", `KDX-301: ${c301.covered} of ${c301.total} procedure-visits covered · ${c301.gaps.length} missing · ${c301.unm} without a standard section; KDX-118: ${c118.covered} of ${c118.total} procedure-visits covered`, 2, ["KDX-301 source pack manifest v2.csv"], "manual");
      input("soa", "Protocols: KDX-301 v3.0 (Amendment 2), KDX-118 v2.0", pT || atT(-6, 9, 17)); input("manifest", "Worksheet lists: KDX-301 v2, KDX-118 v1", mT);
      // budgets: v1 was a scanned PDF K4 couldn't read; v2 arrived today
      const b = KD.compareBudget(soaOf("KDX-301"), P("lines"), P("terms"), rc, cfg.budget, 24), p1 = b.asks.filter(a => a.priority === "P1").length, gap = b.perPt.sponsor - b.perPt.cost;
      const b2 = NOW - 170 * 6e4, budS = slots("bud", from, b2), b1 = budS[budS.length - 1];
      for (const t of slots("bud", from, NOW)) {
        if (t === b1) run("bud", t + 3 * 6e4, "error", "Couldn't read the budget lines in KDX-301 Sponsor Budget v1.pdf — check it's the sponsor's budget", 0, ["KDX-301 Sponsor Budget v1.pdf"]);
        else run("bud", t + 38e3, "idle", t < (b1 || 0) ? "No sponsor budget in the inbox" : "No new budget in the inbox", 0); }
      run("bud", b2, "flags", `${gap < 0 ? `Offer ${usd0(gap)} below cost per participant` : "Offer covers cost per participant"} · ${plural(p1, "must-have change")}`, 1, ["KDX-301 Sponsor Budget v2.xlsx", "KDX-301 CTA payment terms.pdf"], "manual");
      input("lines", "KDX-301 Sponsor Budget v2.xlsx", b2); input("terms", "KDX-301 CTA payment terms.pdf", b2);
      // the team's ticks
      const tid = (...p) => p.join("_").replace(/[^A-Za-z0-9_.:@+~-]/g, "-").slice(0, 190);
      const done = (id, by, t, title, agent) => { if (t <= NOW) store.done[id] = { by, at: iso(t), title, agent }; };
      const gp = KD.processSensor(temps, units, CM, false, cfg.thresholds).gaps[0];
      if (gp) done(tid("tmp", "gap", gp.unit, gp.from_), "u-destrey", atT(-2, 9, 12), "FZ-01 sensor gap (gateway restarted)", "tmp");
      done("hist-init-fr01", "u-destrey", atT(-6, 9, 5), "Initial the FR-01 log", "tmp");
      if (mondays.length) done("hist-pay", "u-denise", mondays[mondays.length - 1] + 3.2 * 36e5, "Pay 2 participants", "pay");
      done("hist-bud118", "u-dawn", atT(-11, 16, 5), "Reply to the KDX-118 budget", "bud");
      done("hist-src-q", "u-denise", atT(-2, 10, 32), "Questions for the sponsor's monitor", "src");
      done("hist-monitor", "u-dawn", NOW - 4.2 * 36e5, "Reply to the KDX-118 monitor about a visit window", "src");
    });
  }
  // ---------------------------------------------------------------- the page's database and people, in memory
  const L = {};
  const snap = c => ({ docs: Object.entries(store[c]).map(([id, d]) => ({ id, data: () => d })).sort((a, b) => (b.data().at || "").localeCompare(a.data().at || "")) });
  const fire = c => (L[c] || []).forEach(cb => cb(snap(c)));
  const coll = c => { const q = { orderBy: () => q, limit: () => q, onSnapshot: (cb, err) => { (L[c] = L[c] || []).push(cb); (ready = ready || build()).then(() => cb(snap(c)), e => { console.error(e); if (err) err(e); }); return () => { }; },
    doc: id => ({ set: async d => { store[c][id] = d; fire(c); }, delete: async () => { delete store[c][id]; fire(c); } }) }; return q; };
  const db = Object.freeze({ collection: coll });
  const NAMES = { "u-denise": "Denise", "u-destrey": "Destrey", "u-dawn": "Dawn", "demo-you": "Kate" };
  const user = Object.freeze({ id: async () => "demo-you", profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: NAMES[i] || "A team member" }])) });
  window.K4_DEMO_CLAUDE = { use: async n => {
    if (n === "db") return db; if (n === "user") return user;
    const real = window.claude; if (!real || !real.use || !["sample", "downloads"].includes(n)) return null;
    try { return await real.use(n); } catch (e) { return null; } } };
  // ---------------------------------------------------------------- prototype touches: a version label, and Drive links that explain themselves
  function note(msg) { const t = document.getElementById("toast"); if (!t) return; t.innerHTML = ""; const s = document.createElement("span"); s.className = "tm"; s.textContent = msg; t.append(s); t.dataset.tid = ""; t.hidden = false; clearTimeout(note.h); note.h = setTimeout(() => t.hidden = true, 5000); }
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('a[href^="https://drive.google.com"]'); if (!a) return; e.preventDefault(); e.stopPropagation(); note("Opens the Kordata Site Ops folder in Google Drive once Drive is connected."); }, true);
  document.addEventListener("DOMContentLoaded", () => { const b = document.createElement("div"); b.className = "demo-bar"; b.setAttribute("role", "note");
    b.innerHTML = "<b>v0.1</b><span>Working prototype</span>"; document.body.prepend(b); });
})();
