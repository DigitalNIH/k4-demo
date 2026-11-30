{
"use strict";
// ================================================================ helpers
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const usd = (x, d = 2) => (x < 0 ? "−" : "") + "$" + Math.abs(+x || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const usd0 = x => usd(x, 0);
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + "s")}`;
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fmtDay = s => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); };
const SAMPLE_ASOF = "2026-11-25";

const A = {
  tmp: { id: "KD-TMP", hash: "temps", tab: "Temperatures", name: "Fridges and freezers", skill: "temps", owner: "coord",
    purpose: "K4 checks every fridge, freezer and storage room stayed at the right temperature, and writes the paperwork when one didn't.",
    when: "Check every morning", signoff: "coordinator initials daily; PI signs excursion reports",
    update: [] },
  pay: { id: "KD-PAY", hash: "stipends", tab: "Payments", name: "Participant payments", skill: "stipends", owner: "coord",
    purpose: "K4 checks every completed visit has been paid the right amount, on time, and billed back to the sponsor.",
    when: "Check every Monday", signoff: "study coordinator; Dawn approves payments over the limit",
    update: [] },
  src: { id: "KD-SRC", hash: "source", tab: "Source docs", name: "Source documents", skill: "source", owner: "crc",
    purpose: "K4 checks every procedure in a study's protocol has a place on the visit worksheets, and keeps the template library.",
    when: "When a new protocol or amendment arrives", signoff: "CRC lead checks; PI approves",
    update: [] },
  bud: { id: "KD-BUD", hash: "budget", tab: "Budgets", name: "Sponsor budgets", skill: "budget", owner: "dawn",
    purpose: "K4 checks a sponsor's budget against the protocol and what each visit costs Kordata, then drafts the reply.",
    when: "When a sponsor sends a budget", signoff: "Dawn decides every change and sends the reply",
    update: [] },
};
const ORDER = ["tmp", "pay", "src", "bud"];
const ROLES = { all: "Everyone", coord: "Coordinators", lab: "Lab & pharmacy", crc: "CRC lead", dawn: "Dawn" };
const ownsTask = (t, role) => role === "all" || [].concat(t.owner).includes(role);
const ownerText = t => [].concat(t.owner).map(o => ROLES[o]).join(" & ");
// what goes in each Drive folder — said the same way everywhere (start panel, tiles, agent pages, fix boxes)
const INBOX_WHAT = {
  tmp: "The temperature system's daily export (CSV).",
  pay: "Schedule, Visits and Payments tabs as CSV. Subject IDs only.",
  src: "The protocol or amendment (PDF or Word).",
  bud: "The sponsor's budget, plus contract terms if you have them." };
// made-up sample data is only ever shown as a clearly marked example: never mixed into real work
const OWN = { tmp: ["temps"], pay: ["schedule", "visits", "payments"], src: ["soa"], bud: ["lines"] };

// line icons (24px grid, drawn as strokes)
const IC = {   // line icons drawn to the brand book: one thin stroke, round joins, small circles as nodes
  tmp: '<path d="M8 6.5a3 3 0 0 1 6 0v7.1a4.6 4.6 0 1 1-6 0Z"/><path d="M11 9.2v6"/><circle cx="11" cy="17.1" r="1.9" fill="currentColor" stroke="none"/><path d="M17.5 6.5h3M17.5 10h3M17.5 13.5h2"/>',
  pay: '<circle cx="9.5" cy="7.3" r="3.6"/><path d="M2.8 20.6v-2.4a3.6 3.6 0 0 1 3.6-3.6h5"/><circle cx="17.4" cy="16.7" r="3.9"/><path d="M17.4 14.7v4"/>',
  src: '<path d="M6 3h8.5L19 7.5V21H6Z"/><path d="M14.5 3v4.5H19"/><circle cx="9.4" cy="12" r="1.1"/><path d="M12 12h4"/><circle cx="9.4" cy="16.4" r="1.1"/><path d="M12 16.4h4"/>',
  bud: '<circle cx="12" cy="4.6" r="1.5"/><path d="M12 6.1v14M8.5 20.1h7M4.5 8h15"/><path d="M4.5 8 2.4 13.4M4.5 8l2.1 5.4M19.5 8l-2.1 5.4M19.5 8l2.1 5.4"/><path d="M2 13.4h5a2.5 2.5 0 0 1-5 0ZM17 13.4h5a2.5 2.5 0 0 1-5 0Z"/>',
  home: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18.2" r="2.5"/><circle cx="19" cy="18.2" r="2.5"/><path d="M10.8 7.2 6.2 16M13.2 7.2l4.6 8.8M7.5 18.2h9"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  spark: '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z"/><path d="M4 7.4 12 12l8-4.6M12 12v9.2"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z"/>',
};
const svgI = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const ico = k => `<span class="ico k-${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></span>`;
const hex = ico;
const SLOTS = {
  src: [["soa", "Schedule of Assessments", ["visit_code", "visit_name", "procedure_code", "procedure_protocol_text"]],
        ["manifest", "Worksheet list (pack manifest)", ["visit_code", "module", "procedure_code"]]],
  pay: [["schedule", "Payment schedule", ["study_id", "visit_code", "stipend_usd", "partial_visit_usd", "travel_cap_usd"]],
        ["visits", "Visit log", ["study_id", "subject_id", "visit_code", "visit_date", "status"]],
        ["payments", "Payments", ["payment_id", "study_id", "subject_id", "visit_code", "payment_type", "amount_usd", "date_paid"]]],
  bud: [["soa", "Schedule of Assessments", ["visit_code", "visit_name", "procedure_code", "procedure_protocol_text"]],
        ["lines", "Sponsor budget lines", ["category", "visit_code", "item_text", "code", "amount_usd"]],
        ["terms", "Contract terms", ["term", "value"]]],
  tmp: [["temps", "Temperature readings", []]],
};
const SAMPLE_FILES = { soa: "soa.csv", manifest: "pack_manifest.csv", schedule: "schedule.csv", visits: "visits.csv", payments: "payments.csv", lines: "budget_lines.csv", terms: "cta_terms.csv", temps: "sensor-export.csv", manual: "manual-readings.csv" };

const S = { inp: {}, live: {}, runs: null, res: {}, sum: {}, dec: {}, done: {}, names: {}, role: "all", example: {}, localMsg: {},
  opts: { tmpMode: "sensor", fahrenheit: false, colmap: { timestamp: "timestamp", sensor_id: "sensor_id", temp_c: "temp_c" }, reimbursed: true, enrollment: 12, budFilter: "P1", unit: null, libSec: "All", openOnly: true },
  cap: { sample: null, db: null, user: null, dl: null } };
try { S.role = localStorage.getItem("kd_role") || "all"; S.done = JSON.parse(localStorage.getItem("kd_done") || "{}"); S.dec = JSON.parse(localStorage.getItem("kd_dec") || "{}"); } catch (e) { }
if (!ROLES[S.role]) S.role = "all";

// ================================================================ data
const getJSON = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
const getText = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.text(); });
async function loadSample(keys) {
  for (const k of keys) {
    const file = k === "temps" && S.opts.tmpMode === "manual" ? SAMPLE_FILES.manual : SAMPLE_FILES[k];
    S.inp[k] = { name: file + " (sample)", parsed: KD.parseCSV(await getText("data/demo/" + file)), sample: true };
  }
}
const isSample = k => SLOTS[k].every(([s]) => S.inp[s] && S.inp[s].sample);
const hasReal = k => OWN[k].every(s => S.inp[s] && !S.inp[s].sample);
const demoMode = () => S.runs === undefined;   // opened outside Kordata's account: the whole page is a demo
const showK = k => demoMode() || hasReal(k) || !!S.example[k];
const isLocal = k => AGENT_SLOTS[k].some(s => S.inp[s] && S.inp[s].local);
// ---------------------------------------------------------------- studies: Payments and Source docs can be looked at one study at a time
S.by = { pay: {}, src: {} };
try { S.study = JSON.parse(localStorage.getItem("kd_study") || "{}") || {}; } catch (e) { S.study = {}; }
function studyIds(k) {
  const rows = k === "pay" ? ["schedule", "visits", "payments"].flatMap(s => S.inp[s] ? S.inp[s].parsed.rows : []) : k === "src" && S.inp.soa ? S.inp.soa.parsed.rows : [];
  const ids = [...new Set(rows.map(r => String(r.study_id || "").trim()).filter(Boolean))], order = Object.keys((S.cfg && S.cfg.studies) || {});
  return ids.sort((a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99) || a.localeCompare(b));
}
const multi = k => (k === "pay" || k === "src") && studyIds(k).length > 1;
function curStudy(k) {   // "" means every study (Payments only; the coverage grid is always one protocol)
  if (!multi(k)) return "";
  const ids = studyIds(k), v = S.study[k];
  if (ids.includes(v)) return v;
  if (k === "pay") return "";
  return ids.find(st => S.by.src[st] && !S.by.src[st].error && S.by.src[st].gaps.length) || ids[0];
}
const resOf = (k, st = curStudy(k)) => (st && S.by[k] && S.by[k][st]) || S.res[k];
const asOfFor = k => isSample(k) ? SAMPLE_ASOF : todayISO();
function missingCols(slot) {
  const def = Object.values(SLOTS).flat().find(d => d[0] === slot); const inp = S.inp[slot];
  if (!def || !inp) return [];
  return def[2].filter(c => !inp.parsed.headers.includes(c));
}

// ================================================================ run agents
const budStudy = () => { const l = S.inp.lines && S.inp.lines.parsed.rows[0], s = S.inp.soa && S.inp.soa.parsed.rows[0]; return String((l && l.study_id) || (s && s.study_id) || ""); };
const budSoa = () => { const rows = S.inp.soa ? S.inp.soa.parsed.rows : [], st = budStudy(); return st ? rows.filter(r => !r.study_id || r.study_id === st) : rows; };
function run(k) {
  try {
    for (const [slot, label] of SLOTS[k]) {
      if (!S.inp[slot]) throw new Error(`Load the ${label.toLowerCase()} file.`);
      const miss = missingCols(slot); if (miss.length) throw new Error(`${label}: missing column(s) ${miss.join(", ")}.`);
    }
    const P = s => S.inp[s].parsed.rows;
    if (k === "pay") {
      for (const s of ["schedule", "visits", "payments"]) { const e = KD.phiCheck(S.inp[s].name, S.inp[s].parsed); if (e) throw new Error("Stopped — " + e + ". Re-export with subject IDs only; nothing was processed."); }
      const reimb = {}; for (const r of P("visits").concat(P("payments"))) reimb[r.study_id] = (S.cfg.studies[r.study_id] || {}).reimbursed ?? S.opts.reimbursed;
      if (!isSample("pay")) for (const s in reimb) reimb[s] = S.opts.reimbursed;
      S.res.pay = KD.reconcile(P("schedule"), P("visits"), P("payments"), S.cfg.thresholds, reimb, asOfFor("pay"));
      S.by.pay = {};
      if (multi("pay")) for (const st of studyIds("pay")) { const f = s => P(s).filter(r => r.study_id === st); S.by.pay[st] = KD.reconcile(f("schedule"), f("visits"), f("payments"), S.cfg.thresholds, reimb, asOfFor("pay")); }
    } else if (k === "tmp") {
      const units = KD.unitMap(S.cfg.units); const rows = P("temps");
      let r;
      if (S.opts.tmpMode === "manual") {
        const miss = ["date", "time", "unit_id", "current_c", "min_c", "max_c", "initials", "minmax_reset"].filter(c => !S.inp.temps.parsed.headers.includes(c));
        if (miss.length) throw new Error("Manual log: missing column(s) " + miss.join(", ") + ".");
        r = KD.processManual(rows, units);
      } else {
        const cm = S.opts.colmap; const miss = Object.values(cm).filter(c => !S.inp.temps.parsed.headers.includes(c));
        if (miss.length) throw new Error(`Column(s) not found: ${miss.join(", ")}. Set the column names under "Column names".`);
        r = KD.processSensor(rows, units, cm, S.opts.fahrenheit, S.cfg.thresholds);
      }
      r.cal = KD.calibration(units, asOfFor("tmp"), +S.cfg.thresholds.calibration_warning_days); r.units = units;
      S.res.tmp = r;
    } else if (k === "bud") {
      const st = budStudy(), enr = isSample("bud") ? +S.opts.enrollment : +((S.cfg.studies[st] || {}).enrollment) || +S.opts.enrollment || 0;
      S.res.bud = KD.compareBudget(budSoa(), P("lines"), P("terms"), S.rc, S.cfg.budget, enr); S.res.bud.study = st;
    } else if (k === "src") {
      const man = P("manifest"), ids = studyIds("src");
      const cov = (st, soa) => { const c = KD.checkCoverage(soa, st ? man.filter(r => !r.study_id || r.study_id === st) : man, S.cfg.moduleMap);
        c.unmapped = [...new Set(soa.filter(r => r.procedure_code === "UNMAPPED").map(r => r.procedure_protocol_text))]; c.study = st; c.version = (soa[0] || {}).protocol_version || ""; return c; };
      S.by.src = {};
      if (ids.length > 1) {
        for (const st of ids) S.by.src[st] = cov(st, P("soa").filter(r => r.study_id === st));
        const parts = ids.map(st => S.by.src[st]);
        S.res.src = { multi: true, total: parts.reduce((a, c) => a + c.total, 0), covered: parts.reduce((a, c) => a + c.covered, 0), gaps: parts.flatMap(c => c.gaps.map(g => ({ ...g, study: c.study }))),
          unmapped: [...new Set(parts.flatMap(c => c.unmapped))], extras: parts.flatMap(c => (c.extras || []).map(x => ({ ...x, study: c.study }))), studies: ids.map(st => ({ study: st, covered: S.by.src[st].covered, total: S.by.src[st].total, missing: S.by.src[st].gaps.length })) };
      } else S.res.src = cov(ids[0] || "", P("soa"));
    }
  } catch (e) { S.res[k] = { error: e.message || String(e) }; }
  S.sum[k] = summarize(k);
}
const runAll = () => ORDER.forEach(run);

function summarize(k, r = S.res[k]) {
  if (!r || r.error) return { title: "Needs input", big: "—", bigLabel: r ? r.error : "", hot: true, subs: [], open: 0, items: [] };
  if (k === "pay") {
    const n = c => r.actions.filter(a => a.code === c).length, open = r.actions.filter(a => a.severity === "action").length;
    const over = r.actions.filter(a => a.code === "OVERDUE"), fix = r.actions.filter(a => ["UNDERPAID", "OVERPAID", "DUPLICATE_PAYMENT"].includes(a.code)).length;
    const items = [];
    if (over.length) items.push({ text: `${plural(over.length, "payment")} overdue — ${usd0(over.reduce((a, x) => a + x.amount, 0))} to pay` });
    if (fix) items.push({ text: `${plural(fix, "payment")} to correct (under, over or duplicate)` });
    if (r.lateTotal) items.push({ text: `${usd0(r.lateTotal)} paid over ${S.cfg.thresholds.sponsor_invoice_lag_days} days ago, not yet invoiced to sponsor` });
    return { title: r.owed ? `${usd0(r.owed)} owed to participants, ${plural(over.length, "payment")} overdue` : "All participant payments are up to date",
      big: usd0(r.owed), bigLabel: "owed to participants", hot: over.length > 0, open, items,
      subs: [["Overdue", over.length], ["To invoice", usd0(r.toInvoiceTotal)], ["Need approval", n("APPROVAL_NEEDED")]] };
  }
  if (k === "tmp") {
    const real = r.excursions.filter(e => e.classification.startsWith("EXCURSION")), tr = r.excursions.length - real.length;
    const issues = r.daily.filter(d => /NO INITIALS|NOT RESET/.test(d.status)).length;
    const items = real.map(e => ({ text: `${e.unit} ${e.direction} range ${e.minutes !== null ? `for ${e.minutes} min ` : ""}on ${fmtDay(e.end)} — peak ${e.peak_c} °C, report draft ready`, hot: true }));
    r.gaps.forEach(g => items.push({ text: g.minutes ? `${g.unit}: no readings for ${g.minutes} min on ${fmtDay(g.from_)} — check sensor` : `${g.unit}: no reading recorded on ${fmtDay(g.from_)}` }));
    r.cal.forEach(c => items.push({ text: `${c.unit} probe calibration ${c.status === "OVERDUE" ? "overdue" : "due"} ${c.due ? fmtDay(c.due) : ""}` }));
    const e0 = real[0], ab = r.anomalies || [], a0 = ab[0];
    const abTitle = a => a.kind === "unstable" ? `${unitLabel(r, a.unit)} is swinging ${a.swing_ratio}× more than usual` : `${unitLabel(r, a.unit)} is running ${a.kind === "warming" ? "warm" : "cold"}: ${a.shift_c > 0 ? "up" : "down"} ${Math.abs(a.shift_c).toFixed(1)} °C in two days`;
    return { title: e0 ? `${e0.unit} went ${e0.direction} range${e0.minutes !== null ? ` for ${e0.minutes} min` : ""} on ${fmtDay(e0.end)}` : a0 ? abTitle(a0) : r.gaps.length ? `No excursions; ${plural(r.gaps.length, "data gap")} to check` : "All storage units stayed in range",
      big: String(real.length || ab.length), bigLabel: real.length ? (real.length === 1 ? "excursion" : "excursions") : ab.length ? (ab.length === 1 ? "unit running abnormally" : "units running abnormally") : "excursions", hot: real.length > 0 || ab.length > 0, open: real.length + ab.length + r.gaps.length + r.cal.length + issues, items,
      subs: real.length ? [["Abnormal units", ab.length], ["Data gaps", r.gaps.length], ["Calibration due", r.cal.length]] : [["Brief blips", tr], ["Data gaps", r.gaps.length], ["Calibration due", r.cal.length]] };
  }
  if (k === "bud") {
    const gap = r.perPt.sponsor - r.perPt.cost, p = x => r.asks.filter(a => a.priority === x);
    const value = r.asks.filter(a => a.priority !== "P3").reduce((a, x) => a + (x.study_total || 0), 0);
    const top = p("P1")[0];
    return { title: gap < 0 ? `Sponsor offer is ${usd0(-gap)} below Kordata's cost per participant` : `Sponsor offer covers cost; ${usd0(r.perPt.target - r.perPt.sponsor)} short of target per participant`,
      big: usd0(Math.abs(gap)), bigLabel: gap < 0 ? "below cost, per participant" : "above cost, per participant", hot: gap < 0, open: p("P1").length,
      items: [{ text: `${plural(p("P1").length, "P1 ask")} drafted${top ? ` — biggest: ${top.item} (${top.sponsor_offer})` : ""}`, hot: gap < 0 }],
      subs: [["P1 asks", p("P1").length], ["P2 asks", p("P2").length], ["Value of asks", usd0(value)]] };
  }
  const items = r.gaps.map(g => ({ text: `${g.visit}: ${g.procedure} has no place on the worksheet`, hot: true })).concat(r.unmapped.map(u => ({ text: `${u} needs a module — CRC review` })));
  const starters = S.cat.filter(c => c.status.startsWith("Starter")).length;
  const title = r.multi ? (r.gaps.length ? `${plural(r.gaps.length, "procedure-visit")} missing from worksheets in ${r.studies.filter(x => x.missing).map(x => x.study).join(" and ")}` : `Every study's source pack covers its protocol`)
    : r.gaps.length ? `${r.covered} of ${r.total} procedure-visits covered, ${r.gaps.length} missing` : "The source pack covers every procedure in the protocol";
  return { title,
    big: `${r.covered}/${r.total}`, bigLabel: "procedure-visits covered", hot: r.gaps.length > 0, open: r.gaps.length + r.unmapped.length, items,
    subs: [["Missing", r.gaps.length], ["Need CRC review", r.unmapped.length], ["Templates ready", `${starters} of ${S.cat.length}`]] };
}

// ================================================================ capabilities + live data
async function initCaps() {
  const C = window.K4_DEMO_CLAUDE || window.claude;   // the demo page supplies its own in-memory database
  if (!C || !C.use) { S.runs = undefined; softRoute(); return; }
  const [sample, db, user, dl] = await Promise.all(["sample", "db", "user", "downloads"].map(n => C.use(n).catch(() => null)));
  Object.assign(S.cap, { sample, db, user, dl });
  if (db) { subscribeDone(); subscribeRuns(); subscribeInputs(); } else S.runs = undefined;
  if (user) user.id().then(id => id && user.profiles([id]).then(ps => { const n = ps[id] && ps[id].name; if (n) { S.meName = String(n).trim().split(/\s+/)[0]; S.names[id] = String(n); softRoute(); } })).catch(() => { });
  route();
}
function subscribeRuns() {
  const t = setTimeout(() => { if (S.runs === null) { S.runsNote = "Can't reach K4's run log yet."; softRoute(); } }, 10000);
  S.cap.db.collection("runs").orderBy("at", "desc").limit(300).onSnapshot(snap => {
    clearTimeout(t); S.runsNote = ""; S.runs = snap.docs.map(d => ({ id: d.id, ...d.data() })); S.runsAt = Date.now(); softRoute();
  }, () => { clearTimeout(t); S.runs = undefined; S.runsNote = "K4's run log isn't available in this view."; softRoute(); });
}
const AGENT_SLOTS = { tmp: ["temps"], pay: ["schedule", "visits", "payments"], src: ["soa", "manifest"], bud: ["soa", "lines", "terms"] };
function subscribeInputs() {
  S.cap.db.collection("inputs").onSnapshot(snap => {
    const changed = new Set();
    snap.docs.forEach(d => { const v = d.data(); if (!v || typeof v.csv !== "string") return;
      const prev = S.live[d.id]; if (prev && prev.at === v.fetchedAt) return;
      S.live[d.id] = { name: String(v.name || d.id), parsed: KD.parseCSV(v.csv), sample: false, live: true, at: String(v.fetchedAt || ""), modified: String(v.modifiedTime || "") };
      if (!S.inp[d.id] || !S.inp[d.id].local) { S.inp[d.id] = S.live[d.id]; changed.add(d.id); } });
    if (!changed.size) return;
    if (changed.has("temps") && S.inp.temps.parsed.headers.includes("min_c")) S.opts.tmpMode = "manual";
    ORDER.forEach(k => { if (AGENT_SLOTS[k].some(s => changed.has(s))) run(k); });
    softRoute();
  }, () => { });
}

// ================================================================ schedules (cron) and health
const DRIVE = { root: "1FO8b93F93HGJoAHM9JVU7nwOXs6g1R2m", tmp: "1Qh_79JA-_P5fmd65maUDuvQHbcId0bLx", pay: "1MqTxzC5L6GBiaL21WVuuzNjsBHbM29tP", src: "1OobnXiPLbP4_JHE3y3EuVqLAnALY_bEa", bud: "1ekCuIekN4zl4FPG-zKXUYuuhaG81ahGv" };
const driveURL = id => `https://drive.google.com/drive/folders/${id}`;
const SCHED = {  // must match the scheduled tasks' cron (CRON_TZ=America/Los_Angeles)
  tmp: { cron: "47 5,11 * * *", label: "Daily · 05:47 & 11:47 PT", times: [[5, 47], [11, 47]], days: [0, 1, 2, 3, 4, 5, 6], inbox: "KD-TMP temperatures" },
  pay: { cron: "52 11 * * 1", label: "Mondays · 11:52 PT", times: [[11, 52]], days: [1], inbox: "KD-PAY payments" },
  src: { cron: "17 9 * * 1-5", label: "Weekdays · 09:17 PT", times: [[9, 17]], days: [1, 2, 3, 4, 5], inbox: "KD-SRC source documents" },
  bud: { cron: "23 9 * * 1-5", label: "Weekdays · 09:23 PT", times: [[9, 23]], days: [1, 2, 3, 4, 5], inbox: "KD-BUD budgets" },
};
if (window.K4_DEMO_SCHED) Object.keys(window.K4_DEMO_SCHED).forEach(k => Object.assign(SCHED[k], window.K4_DEMO_SCHED[k]));
const SCHED_SINCE = window.K4_DEMO ? Date.now() - 30 * 864e5 : Date.parse("2026-11-27T16:00:00Z");
const PTZ = "America/Los_Angeles", WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function ptParts(ms) {
  const o = {}; new Intl.DateTimeFormat("en-US", { timeZone: PTZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(new Date(ms)).forEach(p => o[p.type] = p.value);
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, wd: WD.indexOf(o.weekday) };
}
function ptToMs(y, m, d, h, mi) { let g = Date.UTC(y, m - 1, d, h, mi) + 8 * 36e5; for (let i = 0; i < 3; i++) { const p = ptParts(g); g -= Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Date.UTC(y, m - 1, d, h, mi); } return g; }
function occurrences(k, dir, count, from = Date.now()) {
  const s = SCHED[k], out = [];
  for (let i = 0; out.length < count && Math.abs(i) < 120; i += dir) {
    const p = ptParts(from + i * 864e5); if (!s.days.includes(p.wd)) continue;
    const ts = s.times.map(([h, mi]) => ptToMs(p.y, p.m, p.d, h, mi)).filter(t => dir > 0 ? t > from : t <= from).sort((a, b) => dir * (a - b));
    for (const t of ts) if (out.length < count) out.push(t);
  }
  return out;
}
function whenPT(ms) {
  const p = ptParts(ms), n = ptParts(Date.now()), hm = `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
  const dd = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(n.y, n.m - 1, n.d)) / 864e5);
  return (dd === 0 ? "Today" : dd === 1 ? "Tomorrow" : dd === -1 ? "Yesterday" : `${WD[p.wd]} ${p.d} ${new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}`) + ` ${hm} PT`;
}
function whenShort(ms) {
  const p = ptParts(ms), n = ptParts(Date.now()), hm = `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
  const dd = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(n.y, n.m - 1, n.d)) / 864e5);
  return (dd === 0 ? "Today" : dd === 1 ? "Tomorrow" : dd === -1 ? "Yesterday" : Math.abs(dd) < 7 ? WD[p.wd] : `${p.d} ${new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}`) + " " + hm;
}
function ago(iso) {
  const ms = Date.parse(iso); if (isNaN(ms)) return "";
  const s = (Date.now() - ms) / 1e3; if (s < 90) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago"; if (s < 172800) return "yesterday"; return Math.round(s / 86400) + " days ago";
}
const agentRuns = k => (S.runs || []).filter(r => r.agent === k);
// chip words describe K4's check, not the fridge/payment state ("Healthy" next to an excursion read as "fridges are fine")
const STATUS = { ok: ["Checked", "ok"], idle: ["Checked", "ok"], flags: ["Checked", "ok"], waiting: ["Needs a file", "wait"], error: ["Couldn't run", "err"], late: ["Missed a run", "late"], new: ["Not started", "new"], off: ["Sample data", "new"], loading: ["Loading", "new"] };
const hm = ms => { const p = ptParts(ms); return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`; };
function fmtIn(ms) {  // live countdown text, refreshed every 30 s by tick()
  const m = Math.round((ms - Date.now()) / 6e4); if (m <= 0) return "due now"; if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60), r = m % 60; return h < 12 ? `in ${h} h${r ? ` ${String(r).padStart(2, "0")} min` : ""}` : whenShort(ms);  // past 12 h a clock time reads better
}
const nextT = k => occurrences(k, 1, 1)[0];
const tAgo = iso => `<time data-ago="${esc(iso)}" datetime="${esc(iso)}">${esc(ago(iso))}</time>`;
const tIn = ms => `<time data-next="${ms}" datetime="${new Date(ms).toISOString()}" title="${esc(whenPT(ms))}">${esc(fmtIn(ms))}</time>`;
const FIX = {  // one short line: what a person does about a non-healthy check
  error: k => `Fix the file and put it back in the folder.`,
  waiting: k => `Add the new file to the folder.`,
  late: k => k === "tmp" ? `Check the temperature system's own screen today.` : `Nothing to fix — K4 tries again ${esc(hm(nextT(k)))}.` };
// runner messages, said the way a person would
function plainErr(s) {
  s = String(s || ""); let m = /^(.+?) is missing column\(s\): (.+)$/.exec(s);
  if (m) return `${m[1]} doesn't have the column K4 needs (${m[2]}). Check it's the right file.`;
  m = /^Missing the (\w+) file$/.exec(s); if (m) return `The ${m[1]} file is missing from the folder.`;
  return s;
}
function health(k) {
  if (S.runs === undefined) return { key: "off", note: S.runsNote || "Open the page from your Kordata account to see K4's live runs." };
  if (S.runs === null) return { key: "loading", note: "Loading K4's run log…" };
  const runs = agentRuns(k), last = runs[0], lastMs = last ? Date.parse(last.at) : 0;
  // any scheduled check since the last report that is 2 h overdue counts as missed (also when K4 has never reported)
  const missed = occurrences(k, -1, 6).filter(t => t > SCHED_SINCE && t > lastMs + 15 * 6e4 && Date.now() > t + 120 * 6e4).reverse();
  if (missed.length) return { key: "late", note: `K4 didn't report its ${missed.slice(-2).map(whenShort).join(" or ")} check.`, last, missed };
  if (!last) return { key: "new", note: `First check ${whenPT(nextT(k))}.` };
  const st = last.status in STATUS ? last.status : "ok";
  return { key: st, note: st === "error" ? plainErr(last.summary) : (last.summary || ""), last, found: st === "flags" };
}
const chip = (key, extra) => `<span class="st-chip s-${STATUS[key][1]}"><i></i>${esc(STATUS[key][0])}${extra ? ` <b>${esc(extra)}</b>` : ""}</span>`;
// run strip: the last 13 scheduled slots + the next one (dashed). Slots before K4 started are baseline ticks, not grey bars.
function bars(k, n = 14) {
  const occ = occurrences(k, -1, n - 1).reverse(), runs = agentRuns(k).filter(r => r.trigger === "schedule"), cnt = {};
  const cells = occ.map(t => {
    if (t < SCHED_SINCE) return `<span class="r-pre"></span>`;
    const r = runs.find(x => { const a = Date.parse(x.at); return a >= t - 15 * 6e4 && a <= t + 180 * 6e4; });
    const st = r && STATUS[r.status] ? STATUS[r.status] : STATUS.ok;
    const cls = !r ? (Date.now() < t + 120 * 6e4 ? "due" : "late") : st[1];
    const word = { ok: "Checked", wait: "Waiting for files", err: "Couldn't check", late: "Missed", due: "Due — report not in yet" }[cls];
    cnt[word] = (cnt[word] || 0) + 1;
    return `<span class="r-${cls}" data-tip="${esc(whenShort(t))} · ${esc(word)}${r && r.summary ? " — " + esc(r.summary.slice(0, 60)) : ""}"></span>`; });
  const nx = nextT(k);
  if (!Object.keys(cnt).length) return "";
  cells.push(`<span class="r-next" data-tip="Next: ${esc(whenShort(nx))}"></span>`);
  const said = Object.entries(cnt).map(([w, c]) => `${c} ${w.toLowerCase()}`).join(", ");
  return `<div class="strip" role="img" aria-label="${said ? `Last ${Object.values(cnt).reduce((a, b) => a + b, 0)} scheduled checks: ${esc(said)}.` : "No scheduled checks yet."} Next ${esc(whenPT(nx))}.">${cells.join("")}</div>`;
}
function dataLine(k) {
  const slots = AGENT_SLOTS[k].filter(s => S.inp[s]); if (!slots.length) return "No data yet";
  const i = S.inp[slots[0]];
  if (slots.some(s => S.inp[s].local)) return "Your file — this screen only";
  if (!demoMode() && !hasReal(k)) return "No file from the Drive folder yet";
  if (i.live) { const latest = slots.map(s => S.inp[s].at).filter(Boolean).sort().pop(); return `From the Drive inbox · updated ${ago(latest)}`; }
  return "Sample data (fictional)";
}
// one source of truth for the overall state: used by the rail chip, the phone top bar and the home hero
function sysSummary() {
  const soon = ORDER.map(k => [k, nextT(k)]).sort((a, b) => a[1] - b[1])[0];
  const base = { soonK: soon[0], soonT: soon[1] };
  if (S.runs === undefined) return { ...base, cls: "new", text: "Live status off", title: "K4's live status is off in this view", sub: S.runsNote || "Open this page from your Kordata account to see when K4 last checked each area." };
  if (S.runs === null) return { ...base, cls: "new", text: "Loading…", title: "Loading K4's checks…", sub: "" };
  const hs = Object.fromEntries(ORDER.map(k => [k, health(k)]));
  const bad = ORDER.filter(k => ["error", "late"].includes(hs[k].key)), wait = ORDER.filter(k => hs[k].key === "waiting"), fresh = ORDER.filter(k => hs[k].key === "new");
  const why = ks => ks.length === 1 ? esc(hs[ks[0]].note) : ks.map(k => `<b>${esc(A[k].tab)}:</b> ${esc(hs[k].note)}`).join(" · ");
  if (bad.length) { const late = bad.every(k => hs[k].key === "late");
    return { ...base, hs, bad, cls: late ? "late" : "err", text: `${plural(bad.length, "check")} need${bad.length === 1 ? "s" : ""} attention`,
      title: bad.length === 1 ? `${A[bad[0]].tab}: ${late ? "K4 missed a check" : "K4 couldn't check"}` : `${bad.length} checks need attention`,
      sub: why(bad) + (ORDER.length - bad.length ? ` <span class="mut">— the other ${ORDER.length - bad.length} checks ran normally.</span>` : "") }; }
  if (fresh.length === ORDER.length) return { ...base, hs, cls: "new", text: "Ready — first check soon", title: `K4 is set up. First check ${fmtIn(soon[1])}.`,
    sub: `${esc(A[soon[0]].name)} at ${esc(hm(soon[1]))} PT. K4 needs its first files — see what goes in each folder below.` };
  if (wait.length) return { ...base, hs, wait, cls: "wait", text: `${plural(wait.length, "check")} need${wait.length === 1 ? "s" : ""} a file`, title: wait.length === 1 ? `${A[wait[0]].tab}: waiting for files` : `${wait.length} checks waiting for files`, sub: why(wait) + ` <span class="mut">— everything else ran normally.</span>` };
  const last = (S.runs || [])[0];
  const found = ORDER.filter(k => hs[k].found), fr = fresh.length ? ` <span class="mut">${esc(fresh.map(k => A[k].tab).join(", "))}: first check still to come.</span>` : "";
  return { ...base, hs, cls: "ok", text: "All checks running", title: "All checks ran on time", sub: (last ? `Last check ${esc(ago(last.at))} (${esc(A[last.agent] ? A[last.agent].tab : "")}). ` : "") +
    (found.length ? `K4 found something in <b>${esc(found.map(k => A[k].tab).join(" and "))}</b> — it's on your list.` : "Nothing is broken.") + fr };
}

// ================================================================ routing + navigation
const keyOfHash = h => ORDER.find(k => A[k].hash === h);
function route() {
  const h = location.hash.slice(1); const k = keyOfHash(h);
  renderNav(k);
  const fk = focusKey();
  const keep = new Set([...document.querySelectorAll("#view details[data-keep][open]")].map(d => d.dataset.keep).concat(S.openKeep || [])); S.openKeep = null;
  if (S.lastRoute !== h) keep.clear(); S.lastRoute = h;
  $("#hero").innerHTML = k ? agentHero(k) : homeHero();
  $("#view").innerHTML = k ? agentView(k) : homeView();
  tidyTL();
  keep.forEach(id => { const d = document.querySelector(`#view details[data-keep="${CSS.escape(id)}"]`); if (d) d.open = true; });
  if (k) afterAgent(k);
  restoreFocus(fk);
  if (S.announce) { const l = $("#srlive"); if (l) l.textContent = S.announce; S.announce = ""; }
  k4Head(); if ($("#k4p") && $("#k4p").classList.contains("open") && !S.k4.msgs.length) renderK4();
}
// day labels that sit under the "Now" label are hidden, measured on screen so it holds at any width
function tidyTL() { const nb = document.querySelector(".track .now.nowtop b"); if (!nb) return; const a = nb.getBoundingClientRect(), line = nb.parentElement.getBoundingClientRect();
  document.querySelectorAll(".tl-days span").forEach(el => { el.style.visibility = ""; const r = el.getBoundingClientRect(); if (r.right > Math.min(a.left, line.left) - 6 && r.left < a.right + 6) el.style.visibility = "hidden"; }); }
window.addEventListener("resize", () => requestAnimationFrame(tidyTL));
const openCount = k => tasks().filter(t => t.k === k && !S.done[t.id] && !t.ex).length;
const SHORT = { tmp: "Temps", pay: "Payments", src: "Source", bud: "Budgets" };
function renderNav(active) {
  const allOpen = tasks().filter(t => !S.done[t.id] && !t.ex);
  const cnt = (n, hot) => n ? `<span class="cnt ${hot ? "hot" : ""}">${n}<span class="sr"> to do</span></span>` : "";
  $("#tabs").innerHTML = `<a href="#home" ${!active ? 'aria-current="page"' : ""}>${svgI("home")}<span class="long">Overview</span><span class="short">Today</span>${cnt(allOpen.length, allOpen.some(t => t.urgent))}</a>` +
    ORDER.map(k => { const h = health(k), n = openCount(k), hot = allOpen.some(t => t.k === k && t.urgent), warn = ["error", "late", "waiting"].includes(h.key);
      return `<a href="#${A[k].hash}" class="s-${STATUS[h.key][1]}" ${active === k ? 'aria-current="page"' : ""}>${svgI(k)}<span class="long">${esc(A[k].tab)}</span><span class="short">${esc(SHORT[k])}</span>${warn ? '<span class="dot"></span>' : ""}<span class="sr">, ${esc(STATUS[h.key][0])}</span>${cnt(n, hot)}</a>`; }).join("");
}
// ================================================================ the to-do list
const tid = (...p) => p.join("_").replace(/[^A-Za-z0-9_.:@+~-]/g, "-").slice(0, 190);
function visitName(code, st) {
  const rows = (S.inp.schedule ? S.inp.schedule.parsed.rows : []).concat(S.inp.soa ? S.inp.soa.parsed.rows : []);
  const r = (st && rows.find(x => x.visit_code === code && x.study_id === st && x.visit_name)) || rows.find(x => x.visit_code === code && x.visit_name); return r ? r.visit_name : code;
}
const UNIT_WORD = { refrigerator: "Fridge", "freezer_-20": "Freezer", "freezer_-80": "−80 °C freezer", room: "Storage room" };
const unitLabel = (r, id) => `${UNIT_WORD[(r.units[id] || {}).type] || "Unit"} ${id}`;
function tasks() {
  const T = [], th = S.cfg.thresholds;
  const payParts = multi("pay") ? studyIds("pay").map(st => [S.by.pay[st], st]) : [[S.res.pay, ""]];
  for (const [p, st] of payParts) if (p && !p.error && showK("pay")) {
    const n0 = T.length, sx = st ? ` (${st})` : "", vn = (x, code) => visitName(code, x.study || st);
    const pay = p.recon.filter(x => x.payment_status === "OVERDUE" || x.payment_status === "DUE");
    const over = pay.filter(x => x.payment_status === "OVERDUE");
    if (pay.length) T.push({ k: "pay", owner: "coord", urgent: over.length > 0, head: `Pay ${plural(pay.length, "participant")}`, meta: [usd0(pay.reduce((a, x) => a + x.balance, 0)), over.length ? `${over.length} overdue` : "due this week"], id: tid("pay", "now", ...pay.map(x => x.subject + x.visit)),
      title: `Pay ${plural(pay.length, "participant")}${sx} — ${usd0(pay.reduce((a, x) => a + x.balance, 0))} in total`,
      why: over.length ? `${over.length} overdue.` : `Due this week.`,
      list: pay.map(x => `${x.subject} · ${vn(x, x.visit)} · ${usd(x.balance)} · visit was ${x.days_since} days ago`),
      actions: [["Write today's payment list", "Write today's payment list for the coordinator: who to pay (subject ID), which visit, how much, and the total. Then one short line on recording each payment in the tracker."]] });
    const grp = (codes, mk) => { const a = p.actions.filter(x => codes.includes(x.code)); if (a.length) mk(a); };
    grp(["UNDERPAID", "OVERPAID", "DUPLICATE_PAYMENT"], a => { const keys = [...new Set(a.map(x => x.subject + "|" + x.visit))];
      T.push({ k: "pay", owner: "coord", head: `Fix ${plural(keys.length, "payment")}`, meta: ["under, over or double paid"], id: tid("pay", "fix", ...keys), title: `Fix ${plural(keys.length, "payment mistake")}${sx}`, why: "Paid amount doesn't match the consent form.",
        list: a.map(x => `${x.subject} · ${vn(x, x.visit)}: ${x.message}`), actions: [["Tell me how to fix them", "Explain in plain, numbered steps how the coordinator should fix each of these payment mistakes in the tracker."]] }); });
    grp(["PAID_NO_VISIT", "TRAVEL_OVER_CAP", "NO_SCHEDULE"], a => T.push({ k: "pay", owner: "coord", head: `Check ${plural(a.length, "payment")}`, meta: [a.some(x => x.code === "PAID_NO_VISIT") ? "no matching visit" : "", a.some(x => x.code === "TRAVEL_OVER_CAP") ? "travel over cap" : ""].filter(Boolean), id: tid("pay", "check", ...a.map(x => x.code + x.subject + x.visit)),
      title: `Check ${plural(a.length, "payment")} that ${a.length === 1 ? "doesn't" : "don't"} add up${sx}`, why: "No matching visit, or travel over the limit.",
      list: a.map(x => `${x.subject} · ${vn(x, x.visit)}: ${x.message}`), actions: [["Tell me what to check", "Explain in plain, numbered steps what the coordinator should check for each of these payments."]] }));
    grp(["INVOICE_LAG"], a => T.push({ k: "pay", owner: ["dawn", "coord"], more: "See what to bill", head: "Bill the sponsor", meta: [usd0(p.lateTotal), `paid over ${th.sponsor_invoice_lag_days} days ago`], id: tid("pay", "invoice", ...p.toInvoice.filter(x => x.late).map(x => x.payment_id)),
      title: `Bill the sponsor${sx} for ${usd0(p.lateTotal)} of participant payments`, why: `Paid over ${th.sponsor_invoice_lag_days} days ago, not billed yet.`,
      actions: [["Draft the invoice lines", "Draft the participant-payment lines for this month's sponsor invoice: one line per payment not yet invoiced (subject ID, visit, date paid, amount) and the total."]] }));
    grp(["APPROVAL_NEEDED"], a => T.push({ k: "pay", owner: "dawn", head: `Approve ${plural(a.length, "payment")}`, meta: [`over ${usd0(th.payment_individual_approval_limit_usd)}`], id: tid("pay", "approve", ...a.map(x => x.message)), title: `Approve ${plural(a.length, "payment")} over ${usd0(th.payment_individual_approval_limit_usd)}${sx}`,
      list: a.map(x => `${x.subject} · ${vn(x, x.visit)} · ${usd(x.amount)}`), actions: [["List them for me", "List the payments that need Dawn's approval with subject, visit, amount and why approval is needed."]] }));
    grp(["TAX_REVIEW"], a => T.push({ k: "pay", owner: "dawn", head: "Tax review", meta: [plural(a.length, "participant"), "for finance"], id: tid("pay", "tax", ...a.map(x => x.subject)), title: `Send ${plural(a.length, "participant")}${sx} to finance for tax review`,
      list: a.map(x => `${x.subject}: ${x.message}`), actions: [["Draft the email to finance", "Write a short email to Kordata finance listing the subjects whose payments this year reached the tax review threshold, with totals. Subject IDs only.", { kind: "email", to: "Kordata finance" }]] }));
    if (st) for (const x of T.slice(n0)) { x.study = st; x.id = x.id.replace(/^pay_/, `pay_${st}_`); }
  }

  const t = S.res.tmp;
  const clock = s => { const [h, m] = String(s).slice(11, 16).split(":").map(Number); return isNaN(h) ? "" : `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
  if (t && !t.error && showK("tmp")) {
    for (const e of t.excursions.filter(x => x.classification.startsWith("EXCURSION"))) {
      const lab = unitLabel(t, e.unit), warm = e.direction === "above";
      T.push({ k: "tmp", owner: ["coord", "lab"], urgent: true, more: "See the graph", unit: e.unit, head: `${lab} out of range`, meta: [e.minutes !== null ? `${e.minutes} min` : "", fmtDay(e.end), `peak ${e.peak_c} °C`].filter(Boolean), id: tid("tmp", "exc", e.unit, e.start, e.end),
        title: e.minutes !== null ? `${lab} was too ${warm ? "warm" : "cold"} for ${e.minutes} minutes · ${fmtDay(e.end)}, ${clock(e.start)}–${clock(e.end)}` : `${lab} went too ${warm ? "warm" : "cold"} before ${fmtDay(e.end)}`,
        why: `Peak ${e.peak_c} °C (allowed ${e.range.replace(" to ", "–")}). Quarantine the product first.`,
        actions: [["Draft the email to the sponsor", "Draft the email to the sponsor reporting this temperature excursion: the facts (unit, start and end time, duration, highest or lowest temperature, allowed range), that the product has been quarantined, and asking for their decision on the product. Leave blanks for the contact name, kit and lot numbers.", { kind: "email", to: (e.studies || []).map(st => (S.cfg.studies[st] || {}).sponsor_contact).filter(Boolean).join(", ") || "Sponsor study contact" }],
          ["Draft the excursion report", "Draft the narrative parts of the temperature excursion report and note to file (what happened, actions taken, likely cause to confirm, how to stop it happening again) using only the facts given. Leave blanks for anything not known."]] });
    }
    for (const a of (t.anomalies || [])) {
      const lab = unitLabel(t, a.unit), u = t.units[a.unit] || {}, svc = u.service || {};
      const to = svc.email ? `${svc.name || (u.make + " service")} <${svc.email}>` : `${u.make ? u.make + " " : ""}service team`;
      T.push({ k: "tmp", owner: ["coord", "lab"], urgent: true, more: "See the graph", unit: a.unit, head: `${lab} running ${a.kind === "warming" ? "warm" : a.kind === "cooling" ? "cold" : "unsteady"}`, meta: [a.kind === "unstable" ? `swings ${a.swing_ratio}× usual` : `${a.shift_c > 0 ? "+" : "−"}${Math.abs(a.shift_c).toFixed(1)} °C in 2 days`, "still in range"], id: tid("tmp", "abn", a.unit, a.since.slice(0, 10)),
        title: a.kind === "unstable" ? `${lab} readings look abnormal: swinging ${a.swing_ratio}× more than usual` : `${lab} is running ${a.kind === "warming" ? "warm" : "cold"}: ${a.shift_c > 0 ? "up" : "down"} ${Math.abs(a.shift_c).toFixed(1)} °C in two days`,
        why: `Still inside ${a.range}, but ${a.kind === "unstable" ? "far less steady than its normal pattern" : `averaging ${a.recent_c.toFixed(1)} °C against its usual ${a.baseline_c.toFixed(1)} °C, with wider swings`}. Possible compressor or door-seal fault${a.contents ? `; it holds ${a.contents}` : ""}.`,
        actions: [["Draft email to the manufacturer", `Draft a service request email to the manufacturer of this unit. Include: unit type, make, model and serial number if known; the location (Kordata clinical research site, Bakersfield CA); what the readings show (usual average, last-24-hour average, the change, how much wider the swings are, the highest reading and how close it is to the upper limit); that the unit still holds research material and is still in range; ask for an urgent engineer visit, likely causes, and whether to move the contents now. Polite, specific, short. Leave blanks for anything not in the data.`, { kind: "email", to }],
          ["Plan for a backup freezer", "Write a short plan for the coordinator if this unit has to be emptied: what to check first, where to move the contents, what to record, and who to tell."]] });
    }
    for (const g of t.gaps) {
      const lab = unitLabel(t, g.unit);
      if (g.minutes) T.push({ k: "tmp", owner: ["coord", "lab"], more: "See the graph", unit: g.unit, head: `${lab} sensor gap`, meta: [g.minutes >= 60 ? `${Math.floor(g.minutes / 60)} h ${g.minutes % 60} min` : `${g.minutes} min`, fmtDay(g.from_)], id: tid("tmp", "gap", g.unit, g.from_), title: `${lab} stopped sending readings for ${g.minutes >= 60 ? plural(Math.floor(g.minutes / 60), "hour") + (g.minutes % 60 ? " " + plural(g.minutes % 60, "minute") : "") : plural(g.minutes, "minute")} on ${fmtDay(g.from_)}`,
        why: "Check the sensor and the unit's min/max display.", actions: [["What should I check?", "Tell the coordinator, in 4 short numbered steps, what to check after this monitoring gap and what to record."]] });
      else T.push({ k: "tmp", owner: ["coord", "lab"], head: `${lab} reading missing`, meta: [fmtDay(g.from_)], id: tid("tmp", "miss", g.unit, g.from_), title: `No reading written down for ${lab} on ${fmtDay(g.from_)}`,
        why: "Don't backfill — write a note to file.", actions: [["Draft the note to file", "Draft a short note to file for this missing temperature reading: what was missed, why it can't be filled in now, what will stop it happening again."]] });
    }
    for (const d of t.daily.filter(x => /NO INITIALS/.test(x.status))) T.push({ k: "tmp", owner: ["coord", "lab"], head: `Initial the ${unitLabel(t, d.unit)} log`, meta: [fmtDay(d.date)], id: tid("tmp", "init", d.unit, d.date), title: `Initial the ${unitLabel(t, d.unit)} log for ${fmtDay(d.date)}`, why: "", actions: [] });
    for (const c of t.cal) T.push({ k: "tmp", owner: ["coord", "lab"], head: `Book ${unitLabel(t, c.unit)} calibration`, meta: [c.due ? (c.days < 0 ? `${-c.days} days overdue` : `due ${fmtDay(c.due)}`) : "no date on file"], id: tid("tmp", "cal", c.unit, c.due || "none"), title: `Book probe calibration for ${unitLabel(t, c.unit)}`,
      why: c.due ? (c.days < 0 ? `${Math.abs(c.days)} days overdue.` : `Due ${fmtDay(c.due)}.`) : "No calibration date on file.", actions: [] });
  }
  const srcParts = multi("src") ? studyIds("src").map(st => [S.by.src[st], st]) : [[S.res.src, ""]];
  for (const [s, st] of srcParts) if (s && !s.error && showK("src")) {
    const n0 = T.length, sx = st ? ` for ${st}` : "";
    if (s.gaps.length) T.push({ k: "src", owner: "crc", head: `Add ${plural(s.gaps.length, "procedure")} to worksheets`, meta: [[...new Set(s.gaps.map(g => visitName(g.visit, st)))].join(", ")], id: tid("src", "gap", ...s.gaps.map(g => g.visit + g.code)), title: `Add ${plural(s.gaps.length, "missing procedure")} to the visit worksheets${sx}`, more: "See the grid",
      why: "In the protocol, not on the worksheet.", list: s.gaps.map(g => `${visitName(g.visit, st)} (${g.visit}): ${g.procedure}`),
      actions: [["Tell me what to add", "Explain what the CRC needs to add to which visit worksheet for each missing procedure, and which fields the module needs."]] });
    if (s.unmapped.length) T.push({ k: "src", owner: "crc", head: `Place ${plural(s.unmapped.length, "procedure")} in the pack`, meta: ["no worksheet section yet"], id: tid("src", "unmapped", ...s.unmapped), title: `Decide where ${plural(s.unmapped.length, "procedure")} ${s.unmapped.length === 1 ? "goes" : "go"} in the source pack${sx}`,
      why: "No worksheet section yet.", list: s.unmapped, actions: [["Suggest where it should go", "For each of these procedures, suggest which worksheet module it should use (or a new one) and the fields to record."]] });
    if (st) for (const x of T.slice(n0)) { x.study = st; x.id = x.id.replace(/^src_/, `src_${st}_`); }
  }

  const b = S.res.bud;
  if (b && !b.error && showK("bud")) {
    const p1 = b.asks.filter(a => a.priority === "P1").length, gap = b.perPt.sponsor - b.perPt.cost;
    const study = b.study || "the study";
    if (p1 || gap < 0) T.push({ k: "bud", owner: "dawn", head: `Reply to the ${study} budget`, meta: [gap < 0 ? `${usd0(-gap)} below cost` : `${usd0(b.perPt.target - b.perPt.sponsor)} under target`, plural(p1, "must-have")], id: tid("bud", "reply", study, b.perPt.sponsor, p1), title: `Reply to the sponsor's budget for ${study}`, more: "See all asks",
      why: `${gap < 0 ? `Offer is ${usd0(-gap)} below our cost per participant.` : `Offer is ${usd0(b.perPt.target - b.perPt.sponsor)} short of target per participant.`} ${plural(p1, "must-have")}.`,
      list: b.asks.filter(a => a.priority === "P1").map(a => `${a.item}: ${a.sponsor_offer} → ${a.kordata_ask}`),
      actions: [["Draft the reply to the sponsor", "Draft Dawn's reply email to the sponsor with the counter-proposal: a short friendly opening, the P1 asks and then the P2 asks as simple lists (item, current offer, what we need, one-line reason from the cost), the payment terms to change, and an offer of a call. Never show Kordata's margin, overhead % or pay rates.", { kind: "email", to: (S.cfg.studies[study] || {}).sponsor_contact || `${study} sponsor contact` }],
        ["Summarise it for me", "Summarise this budget for Dawn in 5 short bullet points: the gap per participant, the three biggest asks, missing fees, and the payment terms to push back on."]] });
  }
  T.forEach(x => { x.ex = !demoMode() && !hasReal(x.k); if (x.ex) x.urgent = false; });  // examples never go in "Do today"
  return T.sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
}
// ================================================================ the week timeline (the picture)
function tlRange() {
  const w = window.innerWidth, days = w < 640 ? 3 : w < 1100 ? 5 : 8, now = ptParts(Date.now());
  const base = ptToMs(now.y, now.m, now.d, 12, 0), starts = [];
  for (let i = -(days - 2); i <= 2; i++) { const q = ptParts(base + i * 864e5); starts.push(ptToMs(q.y, q.m, q.d, 0, 0)); }
  return { from: starts[0], to: starts[starts.length - 1], starts: starts.slice(0, -1) };
}
function laneMarks(k, R) {
  const now = Date.now(), runs = agentRuns(k), out = []; let nextDone = false;
  for (const d of R.starts) {
    const p = ptParts(d + 3 * 36e5); if (!SCHED[k].days.includes(p.wd)) continue;
    for (const [h, mi] of SCHED[k].times) {
      const t = ptToMs(p.y, p.m, p.d, h, mi); if (t < R.from || t > R.to) continue;
      let cls, tip;
      if (t > now) { cls = "next"; tip = `${whenShort(t)}: ${nextDone ? "scheduled" : "next check"}`; nextDone = true; }
      else if (t < SCHED_SINCE) { cls = "pre"; tip = ""; }
      else { const win = SCHED[k].times.length > 4 ? 50 : 180, r = runs.find(x => { const a = Date.parse(x.at); return x.trigger === "schedule" && a >= t - 15 * 6e4 && a <= t + win * 6e4; });
        if (r) { cls = (STATUS[r.status] || STATUS.ok)[1]; tip = `${whenShort(t)}: ${(STATUS[r.status] || STATUS.ok)[0]}${r.summary ? ". " + (r.status === "error" ? plainErr(r.summary) : r.summary).slice(0, 80) : ""}`; }
        else if (now < t + 120 * 6e4) { cls = "due"; tip = `${whenShort(t)}: running now`; }
        else { cls = "late"; tip = `${whenShort(t)}: missed, no report`; } }
      out.push({ t, cls: SCHED[k].times.length > 4 ? cls + " tick" : cls, tip });
    }
  }
  const past = out.filter(m => m.t <= now && !/next|pre/.test(m.cls)).sort((a, b) => b.t - a.t)[0]; if (past) past.cls += " latest";
  for (const r of runs) { const a = Date.parse(r.at); if (r.trigger === "schedule" || a < R.from || a > R.to) continue;
    const st = (STATUS[r.status] || STATUS.ok); out.push({ t: a, cls: "man " + st[1], tip: `${whenShort(a)}: run by hand. ${st[0]}${r.summary ? ". " + (r.status === "error" ? plainErr(r.summary) : r.summary).slice(0, 70) : ""}` }); }
  return out;
}
function timeline(keys) {
  if (S.runs === undefined) return "";
  const R = tlRange(), span = R.to - R.from, pc = t => ((t - R.from) / span * 100).toFixed(3) + "%", now = Date.now(), today = ptParts(now);
  const dayLab = d => { const p = ptParts(d + 3 * 36e5), dd = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(today.y, today.m - 1, today.d)) / 864e5);
    return dd === 0 ? "Today" : dd === 1 ? "Tomorrow" : `${WD[p.wd]} ${p.d}`; };
  const grid = R.starts.map((d, i) => { const p = ptParts(d + 3 * 36e5), wk = p.wd === 0 || p.wd === 6;
    return `${i ? `<span class="grid" style="left:${pc(d)}"></span>` : ""}${wk ? `<span class="wkend" style="left:${pc(d)};width:${(864e5 / span * 100).toFixed(3)}%"></span>` : ""}`; }).join("");
  const head = `<div class="tl-head"><span></span><div class="tl-days">${R.starts.map(d => { const gap = (d - now) / span; return Math.abs(gap - 0.01) < 0.085 ? "" : `<span class="${dayLab(d) === "Today" ? "today" : ""}" style="left:${pc(d)}">${dayLab(d)}</span>`; }).join("")}</div><span class="lane-r">Next</span></div>`;
  const lanes = keys.map((k, i) => { const h = health(k), nx = nextT(k), cls = STATUS[h.key][1];
    const st = h.key === "new" ? "Not started" : h.key === "loading" ? "Loading" : `${STATUS[h.key][0]}${h.last && !["late"].includes(h.key) ? " " + ago(h.last.at) : ""}`;
    const marks = laneMarks(k, R).map(m => `<span class="mk ${m.cls}" style="left:${pc(m.t)}" ${m.tip ? `tabindex="0" data-tip="${esc(m.tip)}" aria-label="${esc(m.tip)}"` : 'aria-hidden="true"'}></span>`).join("");
    const nd = ptParts(nx), dd = Math.round((Date.UTC(nd.y, nd.m - 1, nd.d) - Date.UTC(today.y, today.m - 1, today.d)) / 864e5);
    return `<div class="lane"><a class="lane-l s-${cls}" href="#${A[k].hash}">${ico(k)}<span><b>${esc(SHORTNAME[k])}</b><small>${esc(st)}</small></span></a>
      <div class="track">${grid}${i === 0 ? `<span class="now nowtop" style="left:${pc(now)}"><b>Now ${hm(now)}</b></span>` : `<span class="now" style="left:${pc(now)}"></span>`}${marks}</div>
      <span class="lane-r"><b>${hm(nx)}</b>${dd === 0 ? "today" : dd === 1 ? "tomorrow" : WD[nd.wd]}</span></div>`; }).join("");
  return `<div class="tl" role="group" aria-label="K4's scheduled checks this week">${head}${lanes}
  <div class="tl-key" aria-hidden="true"><span style="--mc:var(--mint)"><i></i>Checked</span><span style="--mc:var(--cyan)"><i></i>Needs a file</span><span style="--mc:var(--pink)"><i></i>Couldn't run</span><span class="late"><i></i>Missed</span><span class="next"><i></i>Coming up</span><span class="man"><i></i>Run by hand</span></div></div>`;
}
// ================================================================ overview
S.prevH = {};
const SHORTNAME = { tmp: "Fridges & freezers", pay: "Payments", src: "Source documents", bud: "Budgets" };
function statusSentence() {
  const s = sysSummary();
  if (S.runs === undefined) return { cls: "new", html: "Sample data. Open K4 from your Kordata account to see live checks." };
  if (s.bad || s.wait) { const all = (s.bad || []).concat(s.wait || []), k = all[0], h = s.hs[k];
    return { cls: STATUS[h.key][1], html: `<a href="#${A[k].hash}">${esc(A[k].tab)}</a> ${esc(STATUS[h.key][0].toLowerCase())}. ${FIX[h.key](k)}${all.length > 1 ? ` ${all.slice(1).map(x => esc(A[x].tab)).join(" and ")} too.` : ""}` }; }
  if (ORDER.every(k => health(k).key === "new")) return { cls: "new", html: `All four checks are scheduled. First one ${tIn(s.soonT)}.` };
  return { cls: "ok", html: `All checks ran on time. Next: ${esc(A[s.soonK].tab)} ${tIn(s.soonT)}.` };
}
const figs = list => `<div class="figs">${list.map(([v, l, hot]) => `<div class="fig1 ${hot ? "hot" : ""}"><b>${v}</b><span>${esc(l)}</span></div>`).join("")}</div>`;
const greet = () => { const h = new Date().getHours(); return `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}${S.meName ? ", " + S.meName : ""}`; };
function lastUpdate() { const r = (S.runs || [])[0]; return r ? Date.parse(r.at) : 0; }
function ringFig() {  // radial countdown to the next check
  const s = sysSummary(), last = lastUpdate(), next = s.soonT, f = last && next > last ? Math.min(1, Math.max(0, (Date.now() - last) / (next - last))) : 0, C = 2 * Math.PI * 17;
  return `<div class="fig1 ring"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" class="rt"/><circle cx="20" cy="20" r="17" class="rp" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - f)).toFixed(2)}"/></svg><div><b>${tIn(next)}</b><span>Next: ${esc(A[s.soonK].tab)}</span></div></div>`;
}
function homeHero() {
  if (S.runs === null) return `<div class="hero"><div><span class="sk" style="width:min(420px,80vw);height:40px"></span><span class="sk" style="width:260px;margin-top:14px"></span></div></div>`;
  const mine = tasks().filter(t => ownsTask(t, S.role) && !t.ex), open = mine.filter(t => !S.done[t.id]), urgent = open.filter(t => t.urgent);
  const anyReal = demoMode() || ORDER.some(hasReal), st = statusSentence(), withData = demoMode() ? 4 : ORDER.filter(hasReal).length, last = lastUpdate();
  const lead = !anyReal ? "K4 is running and needs its first files." : urgent.length ? `${plural(urgent.length, "thing")} need${urgent.length === 1 ? "s" : ""} you today${open.length > urgent.length ? `, ${open.length - urgent.length} more this week` : ""}.` : open.length ? `${plural(open.length, "thing")} to do this week.` : "Everything is done. Nice work.";
  return `<div class="hero"><div><h1>${esc(greet())}</h1><p class="lead">${esc(lead)}</p>
    <p class="sub s-${st.cls}">${last && S.runs !== undefined ? `<span class="live"><span class="pulse" aria-hidden="true"></span>Live, updated ${tAgo(new Date(last).toISOString())}</span>` : ""}<span>${st.html}</span></p></div>
  ${figs([[open.length, "Open to-dos"], [urgent.length, "Due today", urgent.length > 0], [`${withData}<small style="font-size:.55em;opacity:.7">/4</small>`, "Checks with data"]]).replace("</div></div>", "</div>" + (S.runs ? ringFig() : "") + "</div>")}</div>
  ${timeline(ORDER)}`;
}
S.openT = {};
function taskCard(t, onAgent, grouped) {
  const d = S.done[t.id], ex = t.ex || (demoMode() && isSample(t.k)), act = t.actions[0], open = !!S.openT[t.id], meta = (t.meta || []).filter(Boolean);
  const detail = (t.why ? `<p class="why">${esc(t.why)}</p>` : "") + (t.list ? `<ul class="tlist">${t.list.slice(0, 6).map(x => `<li>${esc(x)}</li>`).join("")}${t.list.length > 6 ? `<li class="mut">${t.list.length - 6} more</li>` : ""}</ul>` : "")
    + `<div class="row2">${t.more ? `<button class="ghost" data-act="more" data-k="${t.k}" data-v="${esc(t.unit || "")}">${esc(t.more)}</button>` : ""}${t.actions.slice(1).map((a, i) => `<button class="ghost k4btn" data-act="draft" data-task="${esc(t.id)}" data-i="${i + 1}">${svgI(a[2] && a[2].kind === "email" ? "mail" : "spark")}${esc(a[0])}</button>`).join("")}</div>`;
  return `<article class="task ${onAgent ? "noico" : ""} ${t.urgent ? "urgent" : ""} ${d ? "isdone" : ""} ${ex ? "is-example" : ""} ${open ? "open" : ""}" data-tid="${esc(t.id)}">
  <button class="tick" data-act="done" data-task="${esc(t.id)}" aria-pressed="${d ? "true" : "false"}" aria-label="${d ? "Mark not done" : "Mark done"}: ${esc(t.title)}"><svg viewBox="0 0 24 24">${IC.check}</svg></button>
  ${onAgent ? "" : ico(t.k)}
  <div class="tmain"><h3 tabindex="-1" title="${esc(t.title)}">${ex ? '<span class="tag ex">Example</span>' : ""}${esc(t.head || t.title)}${t.urgent && !d && !grouped ? '<span class="tday">Today</span>' : ""}</h3>
    <p class="tfacts">${d ? `<span>Done by ${esc(S.names[d.by] || (d.by === "me" ? "you" : "a team member"))}, ${esc(whenShort(Date.parse(d.at)))}</span>` : (t.study && !(onAgent && curStudy(t.k)) ? `<span class="stag">${esc(t.study)}</span>` : "") + meta.map(m => `<span>${esc(m)}</span>`).join("")}</p></div>
  <div class="tact">${act && !d ? `<button class="k4btn ${t.urgent ? "go" : ""}" data-act="draft" data-task="${esc(t.id)}" data-i="0">${svgI(act[2] && act[2].kind === "email" ? "mail" : "spark")}<span>${esc(act[0])}</span></button>` : ""}<button class="tx" data-act="expand" data-task="${esc(t.id)}" aria-expanded="${open}" aria-label="${open ? "Hide" : "Show"} details"><svg class="i" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button></div>
  ${open ? `<div class="tdetail">${detail}</div>` : ""}
  </article>`;
}
function feedItems() {
  const items = [];
  // "nothing new" runs stay on the timeline and in run history, not in the feed
  const prevBy = {}, changes = [];
  [...(S.runs || [])].reverse().forEach(r => { const p = prevBy[r.agent]; if (r.status !== "idle" && (!p || p.summary !== r.summary || p.status !== r.status)) changes.push(r); if (r.status !== "idle") prevBy[r.agent] = r; });
  for (const r of changes.reverse().slice(0, 40)) items.push({ at: r.at, k: r.agent, cls: (STATUS[r.status] || STATUS.ok)[1], who: A[r.agent] ? A[r.agent].tab : "",
    text: r.status === "error" ? plainErr(r.summary) : r.summary || (STATUS[r.status] || STATUS.ok)[0] });
  for (const [id, d] of Object.entries(S.done)) if (d && d.at) items.push({ at: d.at, k: d.agent, cls: "done", who: S.names[d.by] || (d.by === "me" ? "You" : "A team member"),
    text: `ticked off “${d.title || "a task"}”` });
  const out = items.filter(i => i.at && A[i.k]).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
  const keys = out.map(i => i.at + "|" + i.text);
  if (!S.seen) { if (S.runs && S.runs.length) S.seen = new Set(keys); }
  else { out.forEach((i, n) => i.isNew = !S.seen.has(keys[n])); keys.forEach(x => S.seen.add(x));
    const fresh = out.filter(i => i.isNew && i.cls !== "done"); if (fresh.length) S.announce = fresh.map(i => `New from K4: ${i.who}, ${i.text}`).join(". "); }
  return out;
}
function feedPanel() {
  if (S.runs === undefined) return "";
  const it = S.runs === null ? [] : feedItems();
  return `<section class="panel"><div class="ph"><h2>Activity</h2></div>${it.length ? `<ol class="feed">${it.map(i => `<li class="${i.isNew ? "is-new" : ""}"><span class="fd ${i.cls === "done" ? "done" : "s-" + i.cls}"></span><span><b>${esc(i.who)}</b> <span class="ft">${esc(i.text)}</span></span><time data-ago="${esc(i.at)}">${esc(ago(i.at))}</time></li>`).join("")}</ol>` : `<p class="pb mut small">K4 posts here after each check.</p>`}</section>`;
}
// where each check's data comes from, and when it last arrived
const FILE_SLOTS = { tmp: ["temps"], pay: ["schedule", "visits", "payments"], src: ["soa", "manifest"], bud: ["lines", "terms"] };
function fileState(k) {
  const live = FILE_SLOTS[k].filter(s => S.live[s]).map(s => S.live[s]);
  if (live.length) { const latest = live.map(x => x.at).filter(Boolean).sort().pop(); return { got: true, text: live.map(x => x.name).join(", "), at: latest }; }
  return { got: false, text: INBOX_WHAT[k] };
}
function filesPanel(title) {
  const n = ORDER.filter(k => fileState(k).got).length;
  return `<section class="panel"><div class="ph"><h2>${esc(title)}</h2><span class="prog"><span class="bar"><i style="width:${n / 4 * 100}%"></i></span>${n} of 4</span></div><ul class="flist">${ORDER.map(k => { const f = fileState(k);
    return `<li>${ico(k)}<div><b>${esc(SHORTNAME[k])}</b><span title="${esc(f.text)}">${f.got ? `<span class="got${Date.now() - Date.parse(f.at) < 90 * 6e4 ? " fresh" : ""}">Received ${tAgo(f.at)}</span> ${esc(f.text)}` : esc(f.text)}</span></div>
    <a class="btn ${f.got ? "ghost" : "go"}" href="${driveURL(DRIVE[k])}" target="_blank" rel="noopener">${f.got ? "Folder" : "Add file"}${svgI("ext")}</a></li>`; }).join("")}</ul></section>`;
}
function homeView() {
  if (S.runs === null) return `<div class="wrap"><div class="cols"><section class="panel"><div class="pb">${[70, 55, 62].map(w => `<span class="sk" style="width:${w}%;margin:16px 0"></span>`).join("")}</div></section><aside class="side"></aside></div></div>`;
  const mine = tasks().filter(t => ownsTask(t, S.role));
  const open = mine.filter(t => !S.done[t.id]), done = mine.filter(t => S.done[t.id] && !t.ex);
  const real = open.filter(t => !t.ex), exs = open.filter(t => t.ex), anyReal = demoMode() || ORDER.some(hasReal);
  const urgent = real.filter(t => t.urgent), rest = real.filter(t => !t.urgent), missing = !demoMode() && ORDER.some(k => !hasReal(k));
  const seg = `<div class="seg" role="group" aria-label="Show to-dos for">${Object.entries(ROLES).map(([k, v]) => `<button data-act="role" data-v="${k}" aria-pressed="${S.role === k}">${v}</button>`).join("")}</div>`;
  const list = (urgent.length ? `<div class="grp-h">Today</div>${urgent.map(t => taskCard(t, false, true)).join("")}` : "") + (rest.length ? `<div class="grp-h">This week</div>${rest.map(t => taskCard(t)).join("")}` : "")
    + (exs.length ? `<div class="grp-h">Examples from a made-up study</div>${exs.map(t => taskCard(t)).join("")}` : "");
  const empty = anyReal ? `<p class="allclear">${svgI("check")}Nothing to do${S.role !== "all" ? " for " + esc(ROLES[S.role]) : ""}.</p>` : "";
  const todo = `<section class="panel"><div class="ph"><h2>To do<span>${real.length}</span></h2>${seg}</div>${list || empty}
    ${missing ? `<div class="pb" style="border-top:1px solid var(--line)"><button class="linkbtn" data-act="example" data-k="all">${ORDER.filter(k => !hasReal(k)).every(k => S.example[k]) ? "Hide example to-dos" : "Show example to-dos from a made-up study"}</button></div>` : ""}
    ${done.length ? `<details class="donebox" data-keep="done-home"><summary>Done (${done.length})</summary>${done.map(t => taskCard(t)).join("")}</details>` : ""}</section>`;
  const start = !anyReal ? filesPanel("Give K4 its first files") : "";
  return `<div class="wrap"><div class="cols"><div>${start}${start ? `<div style="height:20px"></div>` : ""}${todo}</div>
  <aside class="side">${anyReal && !demoMode() ? filesPanel("Files from Drive") : ""}${feedPanel()}</aside></div></div>`;
}
// ================================================================ check page
function runsTable(k) {
  const runs = agentRuns(k).slice(0, 12);
  if (S.runs === undefined) return `<p class="small mut">Run history shows when K4 is opened from your Kordata account.</p>`;
  if (!runs.length) return `<p class="small mut">No runs yet.</p>`;
  return `<div class="scroll"><table><thead><tr><th>When</th><th>Type</th><th>Result</th><th>What K4 found</th></tr></thead><tbody>${runs.map(r => { const st = r.status in STATUS ? r.status : "ok";
    return `<tr><td style="white-space:nowrap">${esc(whenPT(Date.parse(r.at)))}</td><td>${r.trigger === "schedule" ? "Scheduled" : "Manual"}</td><td><span class="badge s-${STATUS[st][1]}"><i></i>${esc(STATUS[st][0])}</span></td><td>${esc(r.status === "error" ? plainErr(r.summary) : r.summary || "")}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function studyBar(k) {
  if (!multi(k) || !showK(k)) return "";
  const cur = curStudy(k), open = tasks().filter(t => t.k === k && !S.done[t.id] && !t.ex), n = st => open.filter(t => !st || t.study === st).length;
  const opts = (k === "pay" ? [["", "All<em> studies</em>"]] : []).concat(studyIds(k).map(st => [st, esc(st)]));
  return `<div class="studies" role="group" aria-label="Study">${opts.map(([v, l]) => `<button data-act="study" data-k="${k}" data-v="${esc(v)}" aria-pressed="${cur === v}" title="${esc(v ? ((S.cfg.studies[v] || {}).sponsor || v) : "Every study")}">${l}${n(v) ? `<span>${n(v)}</span>` : ""}</button>`).join("")}</div>`;
}
function agentHero(k) {
  const h = health(k), show = showK(k), nx = nextT(k), cls = STATUS[h.key][1], cs = curStudy(k), sm = (cs ? summarize(k, resOf(k)) : S.sum[k]) || {};
  const title = !show ? "Waiting for the first file" : sm.title || A[k].name;
  const st = h.key === "off" ? "Sample data." : h.key === "new" ? `First check ${whenPT(nx)}.` : `${STATUS[h.key][0]}${h.last && h.key !== "late" ? " " + ago(h.last.at) : ""}. Next check ${whenPT(nx).replace(" PT", "")}.`;
  const f = show && sm.subs ? [[esc(sm.big), sm.bigLabel, sm.hot]].concat(sm.subs.slice(0, 3).map(([l, v]) => [esc(v), l, false])) : [[hm(nx), "Next check"], [esc(SCHED[k].label.split(" · ")[0]), "Schedule"]];
  return `<div class="hero"><div class="hero-id">${ico(k)}<div><h1>${esc(title)}</h1><p class="sub s-${cls}"><i></i><span>${esc(A[k].name)}: ${esc(st)}</span></p>${studyBar(k)}</div></div>${figs(f)}</div>${timeline([k])}`;
}
const FEATURE_T = { tmp: "Temperature trace", pay: "Payments by what to do", src: "Coverage: protocol procedures against visit worksheets", bud: "Sponsor offer against our cost, by visit" };
function agentView(k) {
  const r = resOf(k), h = health(k), show = showK(k), cs = curStudy(k); const ts = tasks().filter(t => t.k === k && (!cs || !t.study || t.study === cs));
  const open = ts.filter(t => !S.done[t.id]), done = ts.filter(t => S.done[t.id] && !t.ex), cls = STATUS[h.key][1];
  const folder = (label, c) => `<a class="btn ${c || "ghost"}" href="${driveURL(DRIVE[k])}" target="_blank" rel="noopener">${label}${svgI("ext")}</a>`;
  const alert = ["waiting", "error", "late"].includes(h.key) ? `<div class="alert s-${cls}">${svgI("alert")}<span><b>${esc(STATUS[h.key][0])}.</b> ${h.key === "error" ? esc(h.note) + " " : ""}${FIX[h.key](k)}</span>${h.key !== "late" ? folder("Open folder") : ""}</div>` : "";
  const preview = isLocal(k) ? `<div class="preview" role="status"><span><b>Preview of your own file.</b> Only you see this; K4 hasn't seen it.</span><button class="ghost" data-act="sample" data-k="${k}">Back to K4's data</button></div>` : "";
  const exTag = show && !hasReal(k) && !demoMode() ? '<span class="tag ex">Example</span>' : "";
  const feat = r && !r.error && (show || k === "src") ? `<section class="panel feature" id="feat"><div class="ph"><h2>${esc(FEATURE_T[k])}${k === "src" && r.study ? `<span class="fsub">${esc(r.study)}${r.version ? " · protocol " + esc(r.version) : ""}</span>` : k === "pay" && cs ? `<span class="fsub">${esc(cs)}</span>` : ""}${show ? exTag : '<span class="tag ex">Example</span>'}</h2>${k === "src" && r.gaps.length ? `<button class="chip" data-act="covmiss" aria-pressed="${!!S.opts.covMiss}">Only rows with gaps</button>` : ""}</div><div class="pb">${feature(k)}</div></section>` : "";
  const emptyP = `<section class="panel"><div class="empty">${ico(k)}<div><b>No file yet</b><p class="mut">${esc(INBOX_WHAT[k])} K4 picks it up at the next check, ${esc(whenPT(nextT(k)))}.</p></div><div class="row2" style="margin:0">${k === "src" ? "" : `<button class="ghost" data-act="example" data-k="${k}">Show an example</button>`}${folder("Add file", "go")}</div></div></section>`;
  const todo = `<section class="panel"><div class="ph"><h2>To do<span>${open.filter(t => !t.ex).length}</span></h2>${open.some(t => t.ex) ? `<button class="linkbtn" data-act="example" data-k="${k}">Hide examples</button>` : ""}</div>
    ${open.length ? open.map(t => taskCard(t, true)).join("") : `<p class="allclear">${svgI("check")}Nothing to do.</p>`}
    ${done.length ? `<details class="donebox" data-keep="done-${k}"><summary>Done (${done.length})</summary>${done.map(t => taskCard(t, true)).join("")}</details>` : ""}</section>`;
  const f = fileState(k);
  const side = `${helpBox(k)}<section class="panel"><div class="ph"><h2>Data</h2>${folder("Folder")}</div><div class="pb">
    <p style="margin:0">${f.got ? `<b>${esc(f.text)}</b><br><span class="mut small">Received ${esc(ago(f.at))} from the Drive folder</span>` : `<span class="mut">${esc(INBOX_WHAT[k])}</span>`}</p>
    ${show && r && !r.error ? dlRow(k) : ""}</div></section>`;
  return `<div class="wrap">${alert}${preview}${show && r && r.error ? `<div class="errbox" role="alert">${esc(r.error)}</div>` : ""}
  ${!show ? emptyP + (feat ? `<div style="height:20px"></div>${feat}` : "") : feat}
  ${show ? `<div class="cols">${todo}<aside class="side">${side}</aside></div>` : ""}
  <details class="more" data-keep="more-${k}"><summary>All data and run history</summary><div class="pb">
    ${show && r && !r.error ? tables(k) : ""}<h3 class="sub">Run history</h3>${runsTable(k)}
    <h3 class="sub">Check a file on this screen</h3>${dataBox(k)}</div></details></div>`;
}
const HELP = {
  tmp: [["Today's summary", "Write today's temperature summary for the coordinator: any excursion first, then data gaps, then calibration due. Short."], ["Excursion steps", "Explain, in short numbered steps for a coordinator, what to do when a fridge or freezer goes out of range."], ["Sponsor email", "Draft the email to the sponsor reporting the temperature excursion with the facts, that product is quarantined, and asking for their decision. Leave blanks for names and lot numbers."]],
  pay: [["This week's payments", "Write this week's message for the coordinator: who to pay now, what to fix, what to check, what to bill the sponsor. Short lists."], ["Invoice lines", "Draft the participant-payment lines for this month's sponsor invoice: one line per payment not yet invoiced and the total."], ["What do we owe?", "List what the coordinator needs to pay today: subject, visit, amount, and the total."]],
  src: [["What to fix first", "Tell the CRC lead, in order, what to check first in this source pack and why."], ["Questions for the monitor", "Draft the open questions for the sponsor's monitor (CRA) at the site initiation visit about source documents."], ["Which visits have gaps?", "List each visit that has a missing procedure, what's missing, and which worksheet section it belongs in."]],
  bud: [["Draft the reply", "Draft Dawn's reply email to the sponsor with the counter-proposal (P1 then P2 asks, payment terms, offer of a call). Never show Kordata's margin, overhead % or pay rates."], ["5-line summary", "Summarise this budget for Dawn in 5 short bullet points."], ["What could we give up?", "Which asks could Dawn trade away to win the must-haves? Short list with reasons."]],
};
const ASK_EG = { tmp: "Which units had gaps this week?", pay: "Who do we still need to pay?", src: "What's missing at Week 4?", bud: "Which asks are worth the most?" };
function helpBox(k) {
  if (!S.cap.sample) return "";
  return `<section class="panel"><div class="ph"><h2>Ask K4</h2></div><div class="pb"><form class="askrow" data-k="${k}"><input type="text" id="askIn" placeholder="${esc(ASK_EG[k])}" aria-label="Ask K4 about ${esc(A[k].name.toLowerCase())}"><button type="submit" class="go">Ask</button></form>
  <div class="helpbtns">${HELP[k].map(([l], i) => `<button class="chip" data-act="help" data-k="${k}" data-i="${i}">${esc(l)}</button>`).join("")}</div></div></section>`;
}
function dlRow(k) {
  const files = { pay: [["actions", "Action list"], ["recon", "Visit list"]], tmp: [["daily", "Daily log"], ["exc", "Excursions"]], bud: [["asks", "Changes to ask for"], ["lines", "Every line"]], src: [["matrix", "Coverage grid"]] }[k];
  return `<div class="row2">${files.map(([f, l]) => `<button class="ghost" data-act="dl" data-k="${k}" data-f="${f}">Download ${esc(l.toLowerCase())} (.csv)</button>`).join("")}</div><div id="saveMsg" class="note"></div>`;
}
function kpis(list) { return `<div class="kpis">${list.map(([l, v, hot]) => `<div class="kpi ${hot ? "hot" : ""}"><div class="fig-n">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join("")}</div>`; }
function dataBox(k) {
  const a = A[k];
  const slot = ([sl, label]) => { const i = S.inp[sl];
    return `<div class="slot"><div><b class="small">${esc(label)}</b><div class="fn mut">${i ? esc(i.name) + " · " + plural(i.parsed.rows.length, "row") : "not loaded"}</div></div><label class="btn">Choose<input type="file" accept=".csv,text/csv" data-slot="${sl}" data-k="${k}"></label></div>`; };
  const noClaude = S.cap.sample ? "" : "Reading pasted text isn't switched on in this view. Open the page from your Kordata account to use it.";
  let mid = "";
  if (k === "pay") mid = SLOTS.pay.map(slot).join("") + `<label class="small chk"><input type="checkbox" data-act="reimb" ${S.opts.reimbursed ? "checked" : ""}> The sponsor pays us back for participant payments</label>`;
  if (k === "tmp") mid = `<div class="row2"><button class="chip" data-act="mode" data-v="sensor" aria-pressed="${S.opts.tmpMode === "sensor"}">Monitoring system file</button><button class="chip" data-act="mode" data-v="manual" aria-pressed="${S.opts.tmpMode === "manual"}">Paper log</button></div>` + SLOTS.tmp.map(slot).join("") +
    (S.opts.tmpMode === "sensor" ? `<details><summary>My file's columns have different names</summary>${["timestamp", "sensor_id", "temp_c"].map(c => `<label class="small">${c === "temp_c" ? "Temperature" : c === "sensor_id" ? "Sensor ID" : "Time"} column<input type="text" data-col="${c}" value="${esc(S.opts.colmap[c])}"></label>`).join("")}<label class="small chk"><input type="checkbox" data-act="fahr" ${S.opts.fahrenheit ? "checked" : ""}> Readings are in °F</label><button class="ghost" data-act="rerun" style="margin-top:8px">Apply</button></details>` : "");
  if (k === "bud") mid = `<label class="small">Sponsor's budget<textarea id="pasteBud" placeholder="Paste the budget here"></textarea></label><label class="small">Payment terms from the contract (optional)<textarea id="pasteTerms" placeholder="Paste the payment terms here"></textarea></label>
    <div class="row2"><button class="go" data-act="extractBud" ${S.cap.sample ? "" : "disabled"}>Read budget</button></div><div id="extractMsg" class="note" role="status">${noClaude}</div>
    <details><summary>More options</summary><label class="small">Number of participants planned<input type="number" min="0" data-act="enroll" value="${esc(S.opts.enrollment)}"></label>${SLOTS.bud.map(slot).join("")}
    <div class="slot"><div><b class="small">Rate card (our costs)</b><div class="fn mut">${esc(S.rc.label)}</div></div><label class="btn">Choose .xlsx<input type="file" accept=".xlsx" data-ratecard="1"></label></div></details>`;
  if (k === "src") mid = `<label class="small">Schedule of Assessments<textarea id="pasteSoa" placeholder="Paste the table and its footnotes here"></textarea></label>
    <div class="row2"><button class="go" data-act="extractSoa" ${S.cap.sample ? "" : "disabled"}>Read protocol</button></div><div id="extractMsg" class="note" role="status">${noClaude}</div>${slot(SLOTS.src[1])}<details><summary>More options</summary>${slot(SLOTS.src[0])}</details>`;
  const m = S.localMsg[k];
  return `<div class="box" data-drop="${k}">${m ? `<p class="${m.bad ? "errbox" : "okbox"}" role="${m.bad ? "alert" : "status"}">${m.html}</p>` : ""}
  <p class="small mut" style="margin:0 0 10px">Only you see the result. K4 doesn't keep the file.</p>${mid}
  ${isLocal(k) ? `<div class="row2"><button class="ghost" data-act="sample" data-k="${k}">Back to K4's latest check</button></div>` : ""}</div>`;
}
// ================================================================ check bodies: the main visual (feature) and the reference tables
const feature = k => ({ pay: payFeature, tmp: tmpFeature, bud: budFeature, src: srcGrid })[k]();
const tables = k => ({ pay: payTables, tmp: tmpTables, bud: budTables, src: srcTables })[k]();
const GROUPS = [["Pay now", ["OVERDUE", "DUE"], true], ["Fix", ["UNDERPAID", "OVERPAID", "DUPLICATE_PAYMENT"]], ["Check", ["PAID_NO_VISIT", "TRAVEL_OVER_CAP", "NO_SCHEDULE"]],
  ["Bill the sponsor", ["INVOICE_LAG"]], ["Needs Dawn's approval", ["APPROVAL_NEEDED"]], ["Finance review", ["TAX_REVIEW"]]];
function payFeature() {
  const r = resOf("pay");
  const g = GROUPS.map(([t, codes, hot]) => { const it = r.actions.filter(a => codes.includes(a.code)); if (!it.length) return "";
    const sum = it.reduce((a, x) => a + (x.amount || 0), 0);
    return `<div class="grp ${hot && it.some(a => a.code === "OVERDUE") ? "hot" : ""}"><h3>${t}<span>${sum ? usd0(sum) : it.length}</span></h3><ul>${it.map(a => `<li>${a.amount !== null ? `<span class="amt">${usd(a.amount)}</span>` : ""}<b>${esc(a.subject || a.study)}</b>${a.visit ? ` <span class="mut">${esc(visitName(a.visit, a.study))}</span>` : ""}<br><span class="small mut">${esc(a.message)}</span></li>`).join("")}</ul></div>`; }).join("");
  return `<div class="groups" id="pgroups">${g || '<p class="mut">Nothing needs doing.</p>'}</div>`;
}
function payTables() {
  const r = resOf("pay"), rows = r.recon.filter(x => !S.opts.openOnly || !["PAID", "NOT_DUE"].includes(x.payment_status)), sc = multi("pay") && !curStudy("pay");
  return `<div class="sec" style="margin-top:0"><h2>Visits</h2><button class="chip" data-act="openonly" aria-pressed="${S.opts.openOnly}">Only visits needing action</button></div>
  <div class="scroll"><table><thead><tr>${sc ? "<th>Study</th>" : ""}<th>Subject</th><th>Visit</th><th>Date</th><th>Status</th><th class="n">Expected</th><th class="n">Paid</th><th class="n">Balance</th><th>Payment</th></tr></thead><tbody>
  ${rows.map(x => `<tr>${sc ? `<td>${esc(x.study)}</td>` : ""}<td>${esc(x.subject)}</td><td>${esc(visitName(x.visit, x.study))}</td><td style="white-space:nowrap">${esc(fmtDay(x.visit_date))}</td><td>${esc(x.visit_status)}</td><td class="n">${usd(x.expected)}</td><td class="n">${usd(x.paid)}</td><td class="n">${usd(x.balance)}</td><td class="st ${["OVERDUE", "UNDERPAID", "OVERPAID"].includes(x.payment_status) ? "hot" : ""}">${esc(x.payment_status.replace("_", " ").toLowerCase().replace(/^./, c => c.toUpperCase()))}</td></tr>`).join("") || '<tr><td colspan="9">No visits need action.</td></tr>'}
  </tbody></table></div>
  <div class="sec"><h2>Totals this year</h2><span class="small mut">Finance reviews anyone at ${usd0(S.cfg.thresholds.participant_annual_tax_flag_usd)} or more.</span></div>
  <div class="scroll"><table><thead><tr><th>Subject</th><th>Year</th><th class="n">Stipends</th><th class="n">Travel</th><th>Review</th></tr></thead><tbody>${r.subjects.map(x => `<tr><td>${esc(x.subject)}</td><td>${esc(x.year)}</td><td class="n">${usd(x.stipend)}</td><td class="n">${usd(x.travel)}</td><td class="st ${x.tax_review ? "hot" : ""}">${x.tax_review ? "Review" : ""}</td></tr>`).join("")}</tbody></table></div>`;
}
function tmpFeature() {
  const r = S.res.tmp; const real = r.excursions.filter(e => e.classification.startsWith("EXCURSION"));
  const unitIds = Object.keys(r.units), ab = r.anomalies || []; if (!S.opts.unit || !r.units[S.opts.unit]) S.opts.unit = (real[0] || ab[0] || r.gaps[0] || {}).unit || unitIds[0];
  const st = u => r.daily.filter(d => d.unit === u).map(d => d.status);
  const chip = u => { const s = st(u); const lab = s.some(x => x.startsWith("EXCURSION")) ? "excursion" : ab.some(a => a.unit === u) ? "abnormal" : s.some(x => /GAP|MISSING/.test(x)) ? "data gap" : s.length ? "in range" : "no data";
    return `<button class="chip" data-act="unit" data-v="${esc(u)}" aria-pressed="${S.opts.unit === u}">${esc(unitLabel(r, u))}: ${lab}</button>`; };
  if (S.opts.tmpMode !== "sensor") return dailyTable(r);
  return `<div class="unitbar">${unitIds.map(chip).join("")}</div><div class="fig" id="tfig"><svg id="tsvg" role="img" aria-label="Temperature trace for ${esc(S.opts.unit)}"></svg></div><p class="small mut" id="tcap" style="margin:8px 0 0"></p>`;
}
const dailyTable = r => `<div class="scroll"><table><thead><tr><th>Date</th><th>Unit</th><th>Range °C</th><th class="n">Min</th><th class="n">Max</th><th class="n">${S.opts.tmpMode === "manual" ? "Current" : "Mean"}</th><th class="n">Coverage</th><th>Status</th></tr></thead><tbody>
  ${r.daily.map(d => `<tr><td style="white-space:nowrap">${esc(fmtDay(d.date))}</td><td>${esc(d.unit)}</td><td>${esc(d.range)}</td><td class="n">${d.min ?? "—"}</td><td class="n">${d.max ?? "—"}</td><td class="n">${d.mean ?? "—"}</td><td class="n">${Math.round(d.coverage * 100)}%</td><td class="st ${/EXCURSION|MISSING|NO INITIALS/.test(d.status) ? "hot" : ""}">${esc(d.status.toLowerCase().replace(/^./, c => c.toUpperCase()))}</td></tr>`).join("")}</tbody></table></div>`;
function tmpTables() {
  const r = S.res.tmp;
  return `<div class="sec" style="margin-top:0"><h2>Daily log</h2><span class="small mut">The coordinator reviews and initials each day.</span></div>${dailyTable(r)}
  ${r.cal.length ? `<p class="small">Calibration: ${r.cal.map(c => `${esc(c.unit)} ${c.status === "OVERDUE" ? "overdue" : "due"} ${esc(c.due ? fmtDay(c.due) : "(no date on file)")}`).join("; ")}</p>` : ""}
  ${r.unknown.length ? `<p class="small">Sensors in the file but not set up as units: ${esc(r.unknown.join(", "))}</p>` : ""}
  <p class="note">The monitoring system's own alarms are the real-time alert. This log is for the daily review and paperwork.</p>`;
}
function budFeature() {
  const r = S.res.bud; const max = Math.max(...r.byVisit.map(v => Math.max(v.target, v.sponsor, v.cost)), 1);
  const vOrder = [...new Set(budSoa().map(x => x.visit_code))], vi = c => { const i = vOrder.indexOf(c); return i < 0 ? 99 : i; };
  const bars = [...r.byVisit].sort((a, b) => vi(a.visit) - vi(b.visit)).map(v => `<div class="b"><div><b>${esc(v.visit_name)}</b> <span class="mut small">${esc(v.visit)}</span></div>
    <div class="track"><i style="width:${(v.sponsor / max * 100).toFixed(1)}%"></i><u style="left:${(v.cost / max * 100).toFixed(1)}%"></u><s style="left:${(v.target / max * 100).toFixed(1)}%"></s></div>
    <div class="small n">${v.invoiceable ? '<span class="mut">billed per visit</span>' : `${usd0(v.sponsor)} <span class="${v.gap_cost < 0 ? "st hot" : "mut"}" style="margin-left:6px">${v.gap_cost < 0 ? usd0(v.gap_cost) : "covers cost"}</span>`}</div></div>`).join("");
  const f = S.opts.budFilter; const asks = r.asks.filter(a => f === "All" || a.priority === f);
  const sel = a => { const key = a.type + "|" + a.item; const v = S.dec[key] || "";
    return `<select data-dec="${esc(key)}" aria-label="Your call on ${esc(a.item)}"><option value="">Not decided</option>${[["keep", "Ask for it"], ["drop", "Let it go"], ["change", "Change the ask"]].map(([o, l]) => `<option value="${o}" ${v === o ? "selected" : ""}>${l}</option>`).join("")}</select>`; };
  const decided = r.asks.filter(a => S.dec[a.type + "|" + a.item]).length;
  return `<div class="bars">${bars}</div><div class="legend"><span>Sponsor offer</span><span class="c">Our full cost</span><span class="t">Our target</span></div>
  ${r.perPt.sponsor_unrated ? `<p class="small mut">Not counted: ${usd0(r.perPt.sponsor_unrated)} per participant for items we have no rate for yet.</p>` : ""}
  <div class="sec" id="asks"><h2>What to ask for <span class="mut" style="font-weight:400">${decided} of ${r.asks.length} decided</span></h2><div class="seg">${[["P1", "Must-have"], ["P2", "Should-have"], ["P3", "Nice to have"], ["All", "All"]].map(([p, l]) => `<button data-act="budf" data-v="${p}" aria-pressed="${f === p}">${l} ${p !== "All" ? r.asks.filter(a => a.priority === p).length : r.asks.length}</button>`).join("")}</div></div>
  <div class="scroll"><table><thead><tr><th>Item</th><th>Visits</th><th>Sponsor offers</th><th>We ask for</th><th class="n">Study value</th><th>Your call</th></tr></thead><tbody>
  ${asks.map(a => `<tr><td><b>${esc(a.item)}</b>${f === "All" ? ` <span class="tag ${a.priority === "P1" ? "s-err" : ""}">${{ P1: "Must-have", P2: "Should-have", P3: "Nice to have" }[a.priority]}</span>` : ""}</td><td>${esc(a.visits)}</td><td>${esc(a.sponsor_offer)}</td><td>${esc(a.kordata_ask)}</td><td class="n">${a.study_total !== null ? usd0(a.study_total) : ""}</td><td>${sel(a)}</td></tr>`).join("")}</tbody></table></div>`;
}
function budTables() {
  const r = S.res.bud;
  return `<div class="sec" style="margin-top:0"><h2>Per participant</h2></div><div class="scroll"><table><tbody>
  <tr><td>Sponsor offer</td><td class="n">${usd0(r.perPt.sponsor)}</td></tr><tr><td>Our full cost</td><td class="n">${usd0(r.perPt.cost)}</td></tr><tr><td>Our target</td><td class="n">${usd0(r.perPt.target)}</td></tr></tbody></table></div>
  ${r.extra.length ? `<p class="small">Sponsor lines not matched to the protocol: ${esc(r.extra.map(l => l.visit_code + " " + l.item_text).join("; "))}</p>` : ""}
  <p class="note">Costs come from the ${esc(S.rc.label)}. Load Kordata's own rate card to replace the placeholders.</p>`;
}
function srcGrid() {
  const r = resOf("src"); if (!r || r.error || !r.matrix) return "";
  const pct = r.total ? Math.round(r.covered / r.total * 100) : 100, miss = r.gaps.length, gapV = new Set(r.gaps.map(g => g.visit));
  const rows = r.matrix.filter(m => !S.opts.covMiss || Object.values(m.cells).includes("MISSING"));
  const cell = (v, c) => c === "OK" ? `<span class="cell ok" role="img" aria-label="${esc(v)}: on worksheet"></span>` : c === "MISSING" ? `<span class="cell miss" role="img" aria-label="${esc(v)}: missing, add to the ${esc(visitName(v, r.study))} worksheet"></span>`
    : c === "EXTRA" ? `<span class="cell extra" role="img" aria-label="${esc(v)}: on worksheet but not in protocol"></span>` : `<span class="cell na"></span><span class="sr">${esc(v)}: not needed</span>`;
  return `<div class="cov-sum" id="cov"><div class="cov-num"><b>${r.covered}<span class="mut" style="font-size:.55em"> / ${r.total}</span></b><span>procedure-visits have a place on the worksheets</span></div>
    <div class="cov-bar" role="img" aria-label="${pct}% covered"><i style="width:${pct}%"></i></div>
    ${miss ? `<span class="badge s-err"><i></i>${plural(miss, "gap")}</span>` : `<span class="badge s-ok"><i></i>Every procedure covered</span>`}</div>
  <div class="cov-legend" aria-hidden="true"><span><i class="cell ok"></i>On worksheet</span><span><i class="cell miss"></i>Missing</span><span><i class="cell extra"></i>On worksheet, not in protocol</span><span><i class="cell na"></i>Not needed</span></div>
  <div class="cov-wrap" tabindex="0" role="region" aria-label="Coverage grid, scrollable"><table class="cov"><thead><tr><th scope="col">Procedure</th>${r.visits.map(v => `<th scope="col" data-c="${esc(v)}" class="${gapV.has(v) ? "colmiss" : ""}"><b>${esc(v)}</b><span>${esc(visitName(v, r.study))}</span></th>`).join("")}</tr></thead><tbody>
  ${rows.map(m => `<tr class="${Object.values(m.cells).includes("MISSING") ? "hasmiss" : ""}"><th scope="row" title="${esc(m.code)} → ${esc(m.module)}">${esc(m.procedure)}</th>${r.visits.map(v => `<td data-c="${esc(v)}">${cell(v, m.cells[v])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function srcTables() {
  const secs = ["All", ...new Set(S.cat.map(c => c.section))];
  const cat = S.cat.filter(c => S.opts.libSec === "All" || c.section === S.opts.libSec);
  return `<div class="sec" style="margin-top:0"><h2>Template library</h2><div class="seg">${secs.map(s => `<button data-act="libsec" data-v="${esc(s)}" aria-pressed="${S.opts.libSec === s}">${esc(s[0].toUpperCase() + s.slice(1))}</button>`).join("")}</div></div>
  <div class="scroll"><table><thead><tr><th>ID</th><th>Document</th><th>Scope</th><th>Status</th><th></th></tr></thead><tbody>
  ${cat.map(c => `<tr><td style="white-space:nowrap">${esc(c.id)}</td><td><b>${esc(c.doc)}</b><br><span class="small mut">${esc(c.purpose)}</span></td><td>${esc(c.scope)}</td><td>${esc(c.status)}</td><td>${S.lib[c.id] ? `<button class="ghost" data-act="tpl" data-v="${esc(c.id)}">View</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
}

// ================================================================ after render
let ro = null;
function afterAgent(k) {
  const s = $("#tsvg");
  if (k === "tmp" && s && S.opts.tmpMode === "sensor" && S.res.tmp && !S.res.tmp.error) { if (ro) ro.disconnect(); ro = new ResizeObserver(() => drawTemp(s)); ro.observe(s); }
  const m = $("#msgs"); if (m) m.scrollTop = m.scrollHeight;
}
function drawTemp(svg) {
  const r = S.res.tmp, u = r.units[S.opts.unit], pts = (r.series[S.opts.unit] || []);
  const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  if (!pts.length) { svg.innerHTML = `<text x="20" y="40" fill="currentColor">No readings for ${esc(S.opts.unit)}</text>`; return; }
  const [lo, hi] = u.range_c; const L = W < 520 ? 44 : 56, R = 16, T = 30, B = 34;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0]; const vs = pts.map(p => p[1]);
  const span = Math.max(hi, ...vs) - Math.min(lo, ...vs); const pad = Math.max(span * 0.12, 0.5);
  const y0 = Math.min(lo, ...vs) - pad, y1 = Math.max(hi, ...vs) + pad;
  const X = t => L + (t - t0) / Math.max(t1 - t0, 1) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
  let path = "", prev = null; for (const [t, v] of pts) { path += (prev === null || t - prev > u.gap_threshold_min ? "M" : "L") + X(t).toFixed(1) + " " + Y(v).toFixed(1); prev = t; }
  const out = pts.filter(p => p[1] < lo || p[1] > hi).map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.4" fill="var(--acc)"/>`).join("");
  const toMin = s => { const m = s.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 6e4 : null; };
  const exc = r.excursions.filter(e => e.unit === S.opts.unit && e.classification === "EXCURSION").map(e => { const a = X(toMin(e.start)), b = X(toMin(e.end));
    const lab = W < 520 ? `${e.minutes} min, ${e.peak_c}°` : `Excursion ${e.minutes} min, peak ${e.peak_c} °C`, right = a > (L + W) / 2;
    return `<rect x="${a}" y="${T}" width="${Math.max(b - a, 3)}" height="${H - T - B}" fill="var(--acc)" opacity=".18"/><text x="${right ? b : a}" y="${T - 10}" text-anchor="${right ? "end" : "start"}" font-size="13" font-weight="700" fill="var(--acc-ink)">${esc(lab)}</text>`; }).join("");
  const abn = (r.anomalies || []).filter(a => a.unit === S.opts.unit).map(a => { const x0 = X(toMin(a.since)), x1 = X(toMin(a.until)), right = x0 > (L + W) / 2;
    return `<rect x="${x0}" y="${T}" width="${Math.max(x1 - x0, 3)}" height="${H - T - B}" fill="var(--violet)" opacity=".12"/><line x1="${x0}" x2="${x1}" y1="${Y(a.baseline_c)}" y2="${Y(a.baseline_c)}" stroke="var(--violet)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${right ? x1 : x0}" y="${T - 10}" text-anchor="${right ? "end" : "start"}" font-size="13" font-weight="700" fill="var(--late)">${esc(W < 520 ? `${a.shift_c > 0 ? "+" : ""}${a.shift_c} °C` : `Running ${a.kind === "warming" ? "warm" : a.kind === "cooling" ? "cold" : "unsteady"}: ${a.shift_c > 0 ? "+" : ""}${a.shift_c} °C vs usual (dashed)`)}</text>`; }).join("");
  const gaps = r.gaps.filter(g => g.unit === S.opts.unit && g.minutes).map(g => { const a = X(toMin(g.from_)), b = X(toMin(g.to));
    const right = a > (L + W) / 2;
    return `<rect x="${a}" y="${T}" width="${Math.max(b - a, 3)}" height="${H - T - B}" fill="none" stroke="var(--mut)" stroke-dasharray="4 3"/><text x="${right ? b : a}" y="${T - 10}" text-anchor="${right ? "end" : "start"}" font-size="13" fill="var(--mut)">No data ${g.minutes} min</text>`; }).join("");
  let ticks = ""; for (let d = Math.ceil(t0 / 1440) * 1440; d <= t1; d += 1440) { const x = X(d); ticks += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="var(--line)"/><text x="${x + 4}" y="${H - 12}" font-size="12" fill="var(--mut)">${fmtDay(new Date(d * 6e4).toISOString())}</text>`; }
  svg.innerHTML = `<rect x="${L}" y="${Y(hi)}" width="${W - L - R}" height="${Y(lo) - Y(hi)}" fill="var(--ok-tint)"/>${ticks}
    <line x1="${L}" x2="${W - R}" y1="${Y(hi)}" y2="${Y(hi)}" stroke="var(--mut)" stroke-dasharray="3 3"/><line x1="${L}" x2="${W - R}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="var(--mut)" stroke-dasharray="3 3"/>
    <text x="${L - 6}" y="${Y(hi) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${hi}°</text><text x="${L - 6}" y="${Y(lo) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${lo}°</text>
    ${exc}${abn}${gaps}<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="1.4"/>${out}`;
  $("#tcap").textContent = `${S.opts.unit} · ${u.type.replace(/_/g, " ")} · ${u.location} · allowed ${lo} to ${hi} °C (green band) · alarm delay ${u.alarm_delay_min} min`;
}

// ================================================================ events
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const act = b.dataset.act, k = b.dataset.k || keyOfHash(location.hash.slice(1)), v = b.dataset.v;
  if (act === "role") { S.role = v; try { localStorage.setItem("kd_role", v); } catch (err) { } route(); }
  else if (act === "draft") { const t = tasks().find(x => x.id === b.dataset.task); if (t) { const a = t.actions[+b.dataset.i]; draft(t.k, a[1], a[0], t, a[2]); } }
  else if (act === "help") { const h = HELP[k][+b.dataset.i]; draft(k, h[1], h[0]); }
  else if (act === "done") { if (b.dataset.close) { $("#dlg").close(); const c = document.querySelector(`.task[data-tid="${CSS.escape(b.dataset.task)}"] [data-act=done]`); if (c) completeTask(c); else { await toggleDone(b.dataset.task); toast("Done", b.dataset.task); } } else completeTask(b); }
  else if (act === "example") { const ks = k === "all" || b.dataset.k === "all" ? ORDER.filter(x => !hasReal(x)) : [b.dataset.k || k]; const on = !ks.every(x => S.example[x]); ks.forEach(x => S.example[x] = on); softRoute(true); }
  else if (act === "more") { const kk = b.dataset.k; if (kk === "tmp" && v) S.opts.unit = v; if (kk === "bud") S.opts.budFilter = "All";
    if (location.hash.slice(1) !== A[kk].hash) location.hash = A[kk].hash; else route();
    setTimeout(() => { const tgt = $(kk === "bud" ? "#asks" : "#feat"); if (tgt) tgt.scrollIntoView({ behavior: RM.matches ? "auto" : "smooth", block: "start" }); }, 80); }
  else if (act === "expand") { S.openT[b.dataset.task] = !S.openT[b.dataset.task]; softRoute(true); }
  else if (act === "covmiss") { S.opts.covMiss = !S.opts.covMiss; softRoute(true); }
  else if (act === "undo") undoLast();
  else if (act === "sample") { const slots = SLOTS[k].map(s => s[0]); await loadSample(slots.filter(s => !S.live[s])); slots.forEach(s => { if (S.live[s]) S.inp[s] = S.live[s]; }); delete S.localMsg[k]; if (k === "src" || k === "bud") { run("src"); run("bud"); } else run(k); route(); }
  else if (act === "mode") { S.opts.tmpMode = v; if (S.inp.temps && S.inp.temps.sample) await loadSample(["temps"]); run("tmp"); route(); }
  else if (act === "rerun") { document.querySelectorAll("[data-col]").forEach(i => S.opts.colmap[i.dataset.col] = i.value.trim()); run("tmp"); route(); }
  else if (act === "unit") { S.opts.unit = v; softRoute(true); }
  else if (act === "study") { S.study[k] = v || ""; try { localStorage.setItem("kd_study", JSON.stringify(S.study)); } catch (err) { } softRoute(true); k4Head(); }
  else if (act === "openonly") { S.opts.openOnly = !S.opts.openOnly; softRoute(true); }
  else if (act === "budf") { S.opts.budFilter = v; softRoute(true); }
  else if (act === "libsec") { S.opts.libSec = v; softRoute(true); }
  else if (act === "tpl") openTpl(v);
  else if (act === "dl") download(k, b.dataset.f, b);
  else if (act === "extractBud") extractBudget(b);
  else if (act === "extractSoa") extractSoa(b);
});
document.addEventListener("submit", e => { const f = e.target.closest("form.askrow"); if (!f) return; e.preventDefault(); const q = $("#askIn").value.trim(); if (q) draft(f.dataset.k, q, q.length > 80 ? q.slice(0, 78) + "…" : q); });
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.slot && t.files[0]) await takeFile(t.dataset.slot, t.files[0], t.dataset.k);
  else if (t.dataset.ratecard && t.files[0]) loadRateCard(t.files[0]);
  else if (t.dataset.act === "fahr") S.opts.fahrenheit = t.checked;
  else if (t.dataset.act === "rolesel") { S.role = t.value; try { localStorage.setItem("kd_role", t.value); } catch (err) { } softRoute(true); }
  else if (t.dataset.act === "reimb") { S.opts.reimbursed = t.checked; run("pay"); route(); }
  else if (t.dataset.act === "enroll") { S.opts.enrollment = +t.value || 0; run("bud"); route(); }
  else if (t.dataset.dec !== undefined) { S.dec[t.dataset.dec] = t.value; try { localStorage.setItem("kd_dec", JSON.stringify(S.dec)); } catch (err) { } }
});
document.addEventListener("toggle", e => { if (e.target.matches && e.target.matches("details.more") && e.target.open) afterAgent(keyOfHash(location.hash.slice(1))); }, true);
document.addEventListener("dragover", e => { const d = e.target.closest("[data-drop]"); if (d) { e.preventDefault(); d.classList.add("drop"); } else if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
document.addEventListener("dragleave", e => { const d = e.target.closest("[data-drop]"); if (d) d.classList.remove("drop"); });
document.addEventListener("drop", async e => {
  const d = e.target.closest("[data-drop]");
  if (!d) { if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); toast("Put files in the Drive folder — or use Details › Check a file."); } return; }
  e.preventDefault(); d.classList.remove("drop"); const k = d.dataset.drop, odd = [], msgs = [];
  for (const f of e.dataTransfer.files) { const slot = guessSlot(k, f.name); if (slot) { const r = await takeFile(slot, f, k, true); if (r) msgs.push(r); } else odd.push(f.name); }
  const bad = msgs.filter(m => m.bad);
  if (odd.length) bad.push({ bad: true, html: `K4 couldn't tell which file ${odd.map(n => `<b>${esc(n)}</b>`).join(", ")} ${odd.length === 1 ? "is" : "are"}. Use the <b>Choose</b> button next to the right one.` });
  S.localMsg[k] = bad.length ? { bad: true, html: bad.map(m => m.html).join("<br>") } : msgs[0] || S.localMsg[k];
  if (k === "src" || k === "bud") { run("src"); run("bud"); } else run(k); route();
});
function guessSlot(k, name) {
  const n = name.toLowerCase(), slots = SLOTS[k].map(s => s[0]);
  const hit = slots.find(s => n.includes({ soa: "soa", manifest: "manifest", schedule: "schedule", visits: "visit", payments: "payment", lines: "line", terms: "term", temps: "" }[s] || "\u0000"));
  return hit || (slots.length === 1 ? slots[0] : null);
}
// check a preview file before it replaces anything: a refused file never wipes K4's real results
async function takeFile(slot, file, k, quiet) {
  const parsed = KD.parseCSV(await file.text()), def = Object.values(SLOTS).flat().find(d => d[0] === slot);
  const miss = def ? def[2].filter(c => !parsed.headers.includes(c)) : [];
  let msg = null;
  if (miss.length) msg = { bad: true, html: `<b>${esc(file.name)}</b> is missing ${esc(miss.join(", "))}. Is it the ${esc(def[1].toLowerCase())} file?` };
  else if (k === "pay") { const e = KD.phiCheck(file.name, parsed);
    if (e) msg = { bad: true, html: `K4 didn't read <b>${esc(file.name)}</b>: ${esc(e.replace(/^[^:]*:\s*/, ""))}. Remove it, re-save as CSV and try again. Nothing was saved.` }; }
  if (!msg) {
    S.inp[slot] = { name: file.name, parsed, sample: false, local: true };
    if (slot === "temps" && parsed.headers.includes("min_c")) S.opts.tmpMode = "manual";
    msg = { html: `Showing <b>${esc(file.name)}</b> on your screen only.` };
  }
  if (quiet) return msg;
  S.localMsg[k] = msg; if (!msg.bad) { if (slot === "soa") { run("src"); run("bud"); } else run(k); }
  route(); if (!msg.bad) { const pv = $(".preview"); if (pv) pv.scrollIntoView({ behavior: RM.matches ? "auto" : "smooth", block: "center" }); }
}
async function loadRateCard(file) {
  try {
    if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; s.onload = ok; s.onerror = () => no(new Error("Could not load the spreadsheet reader.")); document.head.append(s); });
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const rows = n => { if (!wb.Sheets[n]) throw new Error(`The workbook has no "${n}" sheet.`); return XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: null }); };
    const procs = {}, fees = {};
    for (const r of rows("Procedures")) { if (!r.Code || String(r.Code).includes(" ")) continue; if (typeof r["Full cost ($)"] !== "number") throw new Error("The rate card has no stored values — open it in Excel, save, and load it again."); procs[r.Code] = { name: r.Procedure, full: r["Full cost ($)"], target: r["Target price ($)"] }; }
    for (const r of rows("Fees")) { const c = r["Fee code"]; if (!c || String(c).includes(" ")) continue; const p = r["Price incl. overhead ($)"]; fees[c] = { name: r.Fee, basis: r.Basis, price: typeof p === "number" ? p : null, must: String(r["Must-have? (Y/N)"] || "").toUpperCase() === "Y" }; }
    S.rc = { label: file.name, procs, fees }; run("bud"); route();
  } catch (err) { S.res.bud = { error: err.message }; S.sum.bud = summarize("bud"); route(); }
}

// ================================================================ K4 drafts (model call via the sample capability)
function context(k, st) {
  if (k === "all") return JSON.stringify(ORDER.map(x => { const h = health(x); return { check: A[x].name, status: STATUS[h.key][0], last_run: h.last ? { at: h.last.at, summary: h.last.summary } : null, next_check: whenPT(nextT(x)), has_data: showK(x), summary: showK(x) && S.sum[x] ? S.sum[x].title : null,
    by_study: showK(x) && multi(x) ? studyIds(x).map(id => ({ study: id, summary: S.by[x][id] && !S.by[x][id].error ? summarize(x, S.by[x][id]).title : null })) : undefined, open_todos: tasks().filter(t => t.k === x && !S.done[t.id] && !t.ex).map(t => t.title) }; }));
  if (st === undefined) st = curStudy(k);
  const r = resOf(k, st); if (!r || r.error) return "No results yet: " + (r ? r.error : "no data loaded.");
  const pick = { pay: () => ({ as_of: asOfFor("pay"), owed: r.owed, to_invoice: r.toInvoiceTotal, late_to_invoice: r.lateTotal, actions: r.actions, to_invoice_lines: r.toInvoice, annual_totals: r.subjects }),
    tmp: () => ({ mode: S.opts.tmpMode, abnormal_units: r.anomalies || [], excursions: r.excursions, gaps: r.gaps, calibration: r.cal, non_ok_days: r.daily.filter(d => d.status !== "IN RANGE"), units: Object.values(r.units).map(u => ({ unit: u.unit_id, type: u.type, location: u.location, range_c: u.range_c, studies: u.studies, contents: u.contents, make: u.make, model: u.model, serial: u.serial, installed: u.installed, service: u.service })) }),
    bud: () => ({ enrollment: r.enrollment, per_participant: r.perPt, sponsor_overhead: r.sponsorOH, by_visit: r.byVisit.map(v => ({ visit: v.visit, name: v.visit_name, sponsor: v.sponsor, cost: v.cost, target: v.target })), asks: r.asks.map(a => ({ ...a, dawn_decision: S.dec[a.type + "|" + a.item] || "" })), terms: r.terms, rate_card: S.rc.label }),
    src: () => ({ protocol_version: r.version, covered: r.covered, total: r.total, missing: r.gaps, unmapped: r.unmapped, extras: r.extras, catalogue: S.cat }) };
  const out = pick[k](); if (st) out.study = st; else if (multi(k)) out.studies = studyIds(k); else if (k === "bud" && r.study) out.study = r.study;
  return JSON.stringify(out);
}
const rulesFor = (k, st) => k === "all" ? `Your name is K4: Kordata's site operations agent for its clinical research site in Bakersfield, California. You run four scheduled checks (fridge and freezer temperatures, participant payments, source documents, sponsor budgets). If you refer to yourself, use the name K4. Answer the team member's question from the CURRENT STATUS below only; copy numbers exactly and never invent anything. Plain, short, friendly text; no markdown tables or headings. Drafts are drafts: never say anything was sent.\n\nCURRENT STATUS:\n${context("all")}` : `Your name is K4: Kordata's site operations agent for its clinical research site in Bakersfield, California. Right now you are working on "${A[k].name}" (internal code ${A[k].id})${st ? ` for study ${st}` : ""}. If you refer to yourself, use the name K4. Follow these agent instructions:\n\n${S.agents[A[k].skill]}\n\n` +
  `You are answering inside the Kordata site to-do page for a busy site team member. CURRENT RESULTS below were computed by the agent's script from ${isSample(k) ? "fictional sample data (study DEMO-001)" : "the team's own files"}. Copy numbers exactly; never recalculate or invent numbers, names, dates or benchmarks. If something isn't in the results, say so. Write plain, friendly text: short sentences, no jargon, no preamble, simple lists where useful, no markdown tables or headings. Drafts are drafts: never say anything was sent.\n\nCURRENT RESULTS:\n${context(k, st)}`;
async function extractBudget(btn) {
  const txt = $("#pasteBud").value.trim(), terms = $("#pasteTerms").value.trim(), msg = $("#extractMsg"); if (!txt) { msg.textContent = "Paste the budget text first."; return; }
  btn.disabled = true; msg.textContent = "K4 is reading the budget… this can take a minute.";
  const visits = [...new Map(budSoa().map(r => [r.visit_code, r.visit_name])).entries()].map(([c, n]) => `${c} = ${n}`).join("; ");
  const prompt = `Extract a clinical trial sponsor budget into JSON for Kordata's budget checker.\nReturn ONLY JSON: {"lines":[...],"terms":[...]}.\n` +
    `Each line: {"category":"procedure"|"fee"|"overhead","visit_code":"","item_text":"sponsor wording verbatim","code":"","amount_usd":number or null,"basis":"per visit|one-time|per occurrence|per month|pass-through at cost|percent","overhead_included":"Y"|"N"|"","quote":"exact text copied from the budget that shows this line"}.\n` +
    `Rules: one procedure line per procedure per visit. visit_code must be one of: ${visits}. code must be one of these procedure codes: ${Object.keys(S.rc.procs).join(", ")}; or a fee code: ${Object.keys(S.rc.fees).join(", ")}; or "UNMAPPED" (then item_text must be the protocol wording) or "VISIT-TOTAL" when only a visit total is given. Overhead as a fraction (0.15) with category "overhead". Never invent amounts; quotes must be copied exactly.\n` +
    `Each term: {"term":one of holdback_pct, net_days, payment_frequency, overhead_pct, escalator_pct, study_duration_months, startup_refundable, screen_fail_cap, unlisted_procedures_clause, invoiceables_overhead,"value":"","quote":"exact text, or not addressed"}.\n\nBUDGET TEXT:\n${txt.slice(0, 60000)}\n\nCONTRACT TERMS TEXT:\n${(terms || "(none given)").slice(0, 30000)}`;
  try {
    const out = await S.cap.sample.json(prompt, { cache: false });
    const lines = (Array.isArray(out.lines) ? out.lines : []).map(l => ({ line_id: "", category: String(l.category || ""), visit_code: String(l.visit_code || ""), item_text: String(l.item_text || ""), code: String(l.code || ""), amount_usd: l.amount_usd === null || l.amount_usd === undefined ? "" : String(l.amount_usd), basis: String(l.basis || ""), overhead_included: String(l.overhead_included || ""), quote: String(l.quote || "") }));
    const tm = (Array.isArray(out.terms) ? out.terms : []).map(t => ({ term: String(t.term || ""), value: String(t.value ?? ""), quote: String(t.quote || "") }));
    const vl = KD.verifyQuotes(txt, lines), vt = KD.verifyQuotes(txt + "\n" + terms, tm);
    lines.forEach((l, i) => l.line_id = "X" + (i + 1));
    S.inp.lines = { local: true, name: "Read by K4", parsed: { headers: Object.keys(lines[0] || { category: 1, visit_code: 1, item_text: 1, code: 1, amount_usd: 1 }), rows: vl.ok }, sample: false };
    if (vt.ok.length) S.inp.terms = { local: true, name: "Read by K4", parsed: { headers: ["term", "value", "quote"], rows: vt.ok }, sample: false };
    S.localMsg.bud = { bad: !vl.ok.length, html: `K4 read ${plural(vl.ok.length, "budget line")} and ${plural(vt.ok.length, "payment term")}${vl.bad.length ? `; ${vl.bad.length} dropped because the wording couldn't be found word for word` : ""}. <b>Check the lines before relying on them.</b>` };
    run("bud"); route();
  } catch (err) { msg.textContent = err.code === "invalid_json" ? "K4 couldn't read that — try pasting less at a time." : "Couldn't extract (" + (err.code || err.message) + ")."; btn.disabled = false; }
}
async function extractSoa(btn) {
  const txt = $("#pasteSoa").value.trim(), msg = $("#extractMsg"); if (!txt) { msg.textContent = "Paste the Schedule of Assessments first."; return; }
  btn.disabled = true; msg.textContent = "K4 is reading the protocol… this can take a minute.";
  const prompt = `Extract a clinical trial protocol's Schedule of Assessments into JSON. Return ONLY a JSON array, one object per procedure per visit where the procedure is performed:\n` +
    `{"visit_code":"protocol's visit label","visit_name":"","window_days":"","procedure_protocol_text":"procedure as named in the protocol","procedure_code":"","condition":"footnote condition or empty","quote":"exact text copied from the input that shows it"}.\n` +
    `procedure_code must be one of: ${Object.keys(S.cfg.moduleMap).join(", ")}; use UNMAPPED when none fits. Read footnotes; never infer procedures that aren't there; quotes must be copied exactly.\n\nPROTOCOL TEXT:\n${txt.slice(0, 80000)}`;
  try {
    const out = await S.cap.sample.json(prompt, { cache: false });
    const rows = (Array.isArray(out) ? out : []).map(r => ({ study_id: "", protocol_version: "", visit_code: String(r.visit_code || ""), visit_name: String(r.visit_name || r.visit_code || ""), visit_day: "", window_days: String(r.window_days || ""), procedure_protocol_text: String(r.procedure_protocol_text || ""), procedure_code: String(r.procedure_code || "UNMAPPED"), condition: String(r.condition || ""), found_in: "soa_table", source_page: "", quote: String(r.quote || "") }));
    const v = KD.verifyQuotes(txt, rows);
    S.inp.soa = { local: true, name: "Read by K4", parsed: { headers: Object.keys(rows[0] || {}), rows: v.ok }, sample: false };
    S.localMsg.src = { bad: !v.ok.length, html: `K4 read ${plural(v.ok.length, "procedure-visit")}${v.bad.length ? `; ${v.bad.length} dropped because the wording couldn't be found word for word` : ""}. The coverage grid above now uses this protocol — on your screen only.` };
    run("src"); run("bud"); route();
  } catch (err) { msg.textContent = err.code === "invalid_json" ? "K4 couldn't read that — try pasting less at a time." : "Couldn't extract (" + (err.code || err.message) + ")."; btn.disabled = false; }
}

// ================================================================ downloads
function csvFor(k, f) {
  const r = resOf(k); if (!r || r.error || (k === "src" && !r.matrix)) return null;
  if (k === "pay") return f === "actions" ? KD.toCSV(r.actions, ["severity", "code", "study", "subject", "visit", "amount", "message"]) : KD.toCSV(r.recon, ["study", "subject", "visit", "visit_date", "visit_status", "expected", "paid", "balance", "days_since", "payment_status", "payments"]);
  if (k === "tmp") return f === "daily" ? KD.toCSV(r.daily.map(d => ({ ...d, reviewed_by: "", review_date: "" })), ["date", "unit", "type", "range", "min", "max", "mean", "readings", "coverage", "status", "reviewed_by", "review_date"]) : KD.toCSV(r.excursions.map(e => ({ ...e, studies: e.studies.join(" ") })), ["unit", "classification", "start", "end", "minutes", "direction", "peak_c", "range", "studies", "contents"]);
  if (k === "bud") return f === "asks" ? KD.toCSV(r.asks.map(a => ({ ...a, dawn_decision: S.dec[a.type + "|" + a.item] || "" })), ["priority", "type", "item", "visits", "sponsor_offer", "kordata_ask", "per_participant", "study_total", "basis", "dawn_decision"]) : KD.toCSV(r.plines, ["visit", "code", "procedure", "condition", "sponsor", "cost", "target", "gap_cost", "status"]);
  return KD.toCSV(r.matrix.map(m => ({ procedure_code: m.code, procedure: m.procedure, module: m.module, ...m.cells })), ["procedure_code", "procedure", "module", ...r.visits]);
}
async function download(k, f, btn) {
  const data = csvFor(k, f); const msg = $("#saveMsg"); if (!data) return;
  const name = `${A[k].id}_${curStudy(k) ? curStudy(k) + "_" : ""}${f}_${isSample(k) ? "sample" : todayISO()}.csv`;
  if (S.cap.dl) { try { await S.cap.dl.save({ filename: name, data }); msg.textContent = "Saved " + name; return; } catch (e) { if (e.code === "declined") { msg.textContent = "Not saved."; return; } } }
  navigator.clipboard.writeText(data).then(() => msg.textContent = "Downloads aren't available here — the CSV was copied instead.", () => msg.textContent = "Downloads aren't available in this view.");
}

// ================================================================ delight: tick-off animation, undo toast, live clocks, grid crosshair
const RM = matchMedia("(prefers-reduced-motion: reduce)");
const CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.2 4.7-5"/></svg>';
async function completeTask(btn) {
  const id = btn.dataset.task, on = !S.done[id], card = btn.closest(".task"), t = tasks().find(x => x.id === id) || {};
  if (on && card) {
    // 1) the check draws in (CSS), 2) title strikes through, 3) card folds away, then the data changes
    btn.setAttribute("aria-pressed", "true"); card.classList.add("is-completing");
    const nxt = card.parentElement && [...card.parentElement.querySelectorAll(".task:not(.isdone)")].find(x => x !== card && x.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_PRECEDING);
    S.focusTid = nxt ? nxt.dataset.tid : null;
    if (!RM.matches) {
      await new Promise(r => setTimeout(r, 420));
      const h = card.offsetHeight;
      await card.animate([{ height: h + "px", opacity: 1, marginBottom: "12px" }, { height: "0px", opacity: 0, marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px", borderWidth: "0px" }],
        { duration: 260, easing: "cubic-bezier(.2,0,0,1)", fill: "forwards" }).finished.catch(() => { });
    }
  }
  await toggleDone(id);
  if (on) toast(`Done: ${t.title || "task"}`, id); else { S.focusTid = id; softRoute(true); }
}
let toastTimer = null;
function toast(msg, id) {
  const el = $("#toast"); if (!el) return;
  el.innerHTML = `<span class="tm">${id ? CHECK : ""}${esc(msg)}</span>${id ? '<button type="button" data-act="undo">Undo</button>' : ""}`;
  el.dataset.tid = id || ""; el.hidden = false; el.classList.remove("in"); void el.offsetWidth; el.classList.add("in");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 7000);
}
async function undoLast() {
  const el = $("#toast"), id = el && el.dataset.tid; if (!id) return;
  el.hidden = true; clearTimeout(toastTimer); S.focusTid = id; if (S.done[id]) await toggleDone(id);
}
document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "z" && !$("#toast").hidden && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); undoLast(); } });
// Live snapshots re-render #view several times a minute; without this, keyboard and screen-reader users lose their place each time.
function focusKey() {
  const a = document.activeElement; if (!a || a === document.body || !$("#view").contains(a)) return null;
  const card = a.closest("[data-tid]");
  return { tid: card ? card.dataset.tid : "", act: a.dataset.act || "", i: a.dataset.i || "", v: a.dataset.v || "", href: a.getAttribute("href") || "", h3: a.tagName === "H3" };
}
function restoreFocus(fk) {
  let el = null;
  if (S.focusTid) { el = document.querySelector(`.task[data-tid="${CSS.escape(S.focusTid)}"] h3`); S.focusTid = null; }
  else if (fk) {
    const scope = fk.tid ? document.querySelector(`.task[data-tid="${CSS.escape(fk.tid)}"]`) : $("#view");
    if (scope) el = fk.h3 ? scope.querySelector("h3") : fk.act ? scope.querySelector(`[data-act="${fk.act}"]${fk.i ? `[data-i="${fk.i}"]` : ""}${fk.v ? `[data-v="${CSS.escape(fk.v)}"]` : ""}`) : fk.href ? scope.querySelector(`a[href="${CSS.escape(fk.href)}"]`) : null;
  }
  if (el && el !== document.activeElement) el.focus({ preventScroll: true });
}
function tick() {
  document.querySelectorAll("[data-next]").forEach(e => { e.textContent = fmtIn(+e.dataset.next); });
  document.querySelectorAll("[data-ago]").forEach(e => { e.textContent = ago(e.dataset.ago); });
  if (ORDER.some(k => (S.nextSeen || {})[k] && nextT(k) !== S.nextSeen[k]) || Date.now() - (S.drawnAt || 0) > 5 * 6e4) { S.drawnAt = Date.now(); softRoute(); }  // a slot passed, or move the now line
  S.nextSeen = Object.fromEntries(ORDER.map(k => [k, nextT(k)]));
}
setInterval(tick, 30000);
document.addEventListener("pointerover", e => {
  const t = e.target.closest(".cov"); if (!t) return; const c = (e.target.closest("[data-c]") || {}).dataset?.c || "";
  if (t.dataset.hc === c) return; t.dataset.hc = c;
  t.querySelectorAll(".hc").forEach(x => x.classList.remove("hc")); if (c) t.querySelectorAll(`[data-c="${CSS.escape(c)}"]`).forEach(x => x.classList.add("hc"));
});
document.addEventListener("pointerleave", e => { if (e.target.closest && e.target.closest(".cov") === e.target) { e.target.dataset.hc = ""; e.target.querySelectorAll(".hc").forEach(x => x.classList.remove("hc")); } }, true);
// ================================================================ shared "Mark done"
const saveLocalDone = () => { try { localStorage.setItem("kd_done", JSON.stringify(S.done)); } catch (e) { } };
function localToggle(id, on) { const tk = tasks().find(x => x.id === id) || {}; if (on) S.done[id] = { by: "me", at: new Date().toISOString(), title: tk.title || "", agent: tk.k || "" }; else delete S.done[id]; saveLocalDone(); softRoute(true); }
async function toggleDone(id) {
  const on = !S.done[id];
  if (!S.cap.db || S.dbReadOnly) return localToggle(id, on);
  try {
    const ref = S.cap.db.collection("done").doc(id);
    if (on) { const uid = S.cap.user ? await S.cap.user.id() : ""; const tk = tasks().find(x => x.id === id) || {}; await ref.set({ by: uid || "", at: new Date().toISOString(), title: String(tk.title || ""), agent: String(tk.k || "") }); } else await ref.delete();
  } catch (e) { if (e && e.code === "invalid_argument") S.dbReadOnly = true; localToggle(id, on); }
}
function subscribeDone() {
  S.cap.db.collection("done").limit(500).onSnapshot(snap => { const d = {}; snap.docs.forEach(x => d[x.id] = x.data()); S.done = d; resolveNames(); softRoute(); }, () => { });
}
async function resolveNames() {
  if (!S.cap.user) return; const ids = [...new Set(Object.values(S.done).map(d => d.by).filter(x => x && x !== "me"))]; if (!ids.length) return;
  try { const ps = await S.cap.user.profiles(ids); let ch = false; for (const id of ids) { const n = (ps[id] && ps[id].name) || ""; if (S.names[id] !== n) { S.names[id] = n; ch = true; } } if (ch) softRoute(); } catch (e) { }
}
// re-render without wiping something the person is typing
function softRoute(force) {
  const a = document.activeElement;
  if (!force && a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type === "text"))) { S.pending = true; return; }
  const y = window.scrollY; route(); window.scrollTo(0, y);
}
document.addEventListener("focusout", () => { if (S.pending) { S.pending = false; setTimeout(() => softRoute(), 0); } });
// ================================================================ template viewer
function mdToHTML(md) {
  const L = md.split("\n"); let h = "", i = 0; const inl = s => esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>").replace(/`([^`]+)`/g, "<code>$1</code>");
  while (i < L.length) {
    const l = L[i];
    if (l.startsWith("|")) { const rows = []; while (i < L.length && L[i].startsWith("|")) { if (!/^\|\s*-/.test(L[i])) rows.push(L[i].trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim())); i++; }
      h += `<div class="scroll"><table><thead><tr>${rows[0].map(c => `<th>${inl(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${inl(c) || "&nbsp;"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; continue; }
    if (l.startsWith("# ")) h += `<h1>${inl(l.slice(2))}</h1>`; else if (l.startsWith("## ")) h += `<h2>${inl(l.slice(3))}</h2>`;
    else if (l.startsWith("- ")) h += `<p>• ${inl(l.slice(2))}</p>`; else if (l.trim()) h += `<p>${inl(l)}</p>`;
    i++;
  }
  return h;
}
function openTpl(id) {
  const c = S.cat.find(x => x.id === id); $("#dlgT").textContent = id + " · " + c.doc; if ($("#dlgF")) $("#dlgF").hidden = true; const body = $("#dlgB"); body.className = "db md"; body.innerHTML = mdToHTML(S.lib[id]);
  const copy = $("#dlgCopy"); copy.hidden = false; copy.textContent = "Copy"; $("#dlgStop").hidden = true;
  copy.onclick = () => navigator.clipboard.writeText(S.lib[id]).then(() => copy.textContent = "Copied", () => copy.textContent = "Select the text to copy");
  $("#dlg").showModal();
}
$("#dlgX").onclick = () => $("#dlg").close();
$("#dlgStop").onclick = () => { if (S.ctl) S.ctl.abort(); };
$("#dlg").addEventListener("close", () => { if (S.ctl) { S.ctl.abort(); S.ctl = null; } if (S.pending) { S.pending = false; softRoute(); } });
// ================================================================ ⌘K: ask K4 or jump to a check
S.cmdSel = 0;
function cmdItems(q) {
  const cur = keyOfHash(location.hash.slice(1)), ql = q.trim().toLowerCase(), out = [];
  if (ql && S.cap.sample) out.push({ g: "Ask", type: "ask", k: cur || "all", label: `Ask K4: “${q.trim()}”`, sub: cur ? A[cur].tab : "All checks", icon: "spark" });
  [["home", "Overview"], ...ORDER.map(k => [k, A[k].tab])].filter(([, l]) => !ql || l.toLowerCase().includes(ql)).forEach(([k, l]) => out.push({ g: "Go to", type: "nav", k, label: l, sub: k === "home" ? "" : STATUS[health(k).key][0], icon: k }));
  if (S.cap.sample) (cur ? [cur] : ORDER).forEach(k => HELP[k].forEach((h, i) => { if (!ql || h[0].toLowerCase().includes(ql) || A[k].tab.toLowerCase().includes(ql)) out.push({ g: "Drafts", type: "help", k, i, label: h[0], sub: A[k].tab, icon: "spark" }); }));
  return out.slice(0, 14);
}
function renderCmd() {
  const it = S.cmdItems = cmdItems($("#cmdIn").value); S.cmdSel = Math.min(S.cmdSel, Math.max(0, it.length - 1)); let g = "";
  $("#cmdList").innerHTML = it.map((x, n) => { const head = x.g !== g ? `<li class="chead" role="presentation">${esc(x.g)}</li>` : ""; g = x.g;
    return `${head}<li role="presentation"><button type="button" role="option" data-cmd="${n}" aria-selected="${n === S.cmdSel}">${x.icon === "spark" ? `<span class="ico k-k4">${svgI("spark")}</span>` : x.icon === "home" ? `<span class="ico k-home">${svgI("home")}</span>` : ico(x.k)}${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</button></li>`; }).join("") || '<li class="chead">No matches</li>';
}
function openCmd() { const d = $("#cmd"); if (d.open) return; $("#cmdIn").value = ""; S.cmdSel = 0; renderCmd(); d.showModal(); $("#cmdIn").focus(); }
function runCmd(n) {
  const x = (S.cmdItems || [])[n]; if (!x) return; const q = $("#cmdIn").value.trim(); $("#cmd").close();
  if (x.type === "nav") location.hash = x.k === "home" ? "home" : A[x.k].hash;
  else if (x.type === "help") draft(x.k, HELP[x.k][x.i][1], HELP[x.k][x.i][0]);
  else if (x.type === "ask") draft(x.k, q, q.length > 80 ? q.slice(0, 78) + "…" : q);
}
$("#askOpen").onclick = openCmd;
$("#cmdIn").addEventListener("input", () => { S.cmdSel = 0; renderCmd(); });
$("#cmdIn").addEventListener("keydown", e => {
  const n = (S.cmdItems || []).length;
  if (e.key === "ArrowDown") { e.preventDefault(); S.cmdSel = (S.cmdSel + 1) % Math.max(n, 1); renderCmd(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); S.cmdSel = (S.cmdSel - 1 + n) % Math.max(n, 1); renderCmd(); }
  else if (e.key === "Enter") { e.preventDefault(); runCmd(S.cmdSel); }
});
$("#cmdList").addEventListener("click", e => { const b = e.target.closest("[data-cmd]"); if (b) runCmd(+b.dataset.cmd); });
$("#cmd").addEventListener("click", e => { if (e.target === $("#cmd")) $("#cmd").close(); });
document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmd(); } });
// the timeline shows fewer days on narrow screens: redraw when the width bucket changes
let tlW = 0; window.addEventListener("resize", () => { const b = innerWidth < 640 ? 3 : innerWidth < 1100 ? 5 : 8; if (tlW && b !== tlW) softRoute(); tlW = b; });
tlW = innerWidth < 640 ? 3 : innerWidth < 1100 ? 5 : 8;
// ================================================================ K4: the assistant, one click away on every screen
S.k4 = { msgs: [], convo: [], busy: false, ctl: null };
IC.mail = '<rect x="3" y="5.5" width="18" height="13" rx="1.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>';
IC.send = '<path d="M12 19V5M5 12l7-7 7 7"/>';
IC.stop = '<rect x="7" y="7" width="10" height="10" rx="2"/>';
IC.copy = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>';
IC.plus = '<path d="M12 5v14M5 12h14"/>';
IC.x = '<path d="M18 6 6 18M6 6l12 12"/>';
const k4Ctx = () => keyOfHash(location.hash.slice(1)) || "all";
function k4Head() { const k = k4Ctx(), el = $("#k4ctx"); if (el) el.textContent = k === "all" ? "Knows all four checks" : `Looking at ${A[k].tab.toLowerCase()}${curStudy(k) ? " · " + curStudy(k) : ""}`;
  const n = tasks().filter(t => t.urgent && !S.done[t.id] && !t.ex).length, b = $("#k4n"); if (b) { b.hidden = !n; b.textContent = n; } }
function openK4(focus = true) { const p = $("#k4p"); if (!p) return; p.hidden = false; requestAnimationFrame(() => p.classList.add("open")); $("#k4orb").setAttribute("aria-expanded", "true"); document.body.classList.add("k4-open"); k4Head(); renderK4(); if (focus) setTimeout(() => $("#k4q").focus(), 180); }
function closeK4() { const p = $("#k4p"); p.classList.remove("open"); $("#k4orb").setAttribute("aria-expanded", "false"); document.body.classList.remove("k4-open"); setTimeout(() => { if (!p.classList.contains("open")) p.hidden = true; }, 260); $("#k4orb").focus(); }
async function draft(k, prompt, title, t, meta) { openK4(false); k4Ask({ k, prompt, title, task: t, meta: meta || {}, fresh: true }); }
function k4Suggestions() {
  const k = k4Ctx(), urgent = tasks().filter(t => !S.done[t.id] && !t.ex && (k === "all" || t.k === k)).sort((a, b) => b.urgent - a.urgent).slice(0, 2), out = [];
  urgent.forEach(t => { const a = t.actions[0]; if (a) out.push({ label: a[0], sub: t.title, icon: a[2] && a[2].kind === "email" ? "mail" : "spark", run: () => draft(t.k, a[1], a[0], t, a[2]) }); });
  if (k === "all") { out.push({ label: "What needs doing today?", sub: "A short list across all four checks", icon: "spark", run: () => draft("all", "What needs doing today? Give a short prioritised list across all checks, most urgent first, with who should do each.", "What needs doing today?") });
    out.push({ label: "Summarise the week for Dawn", sub: "Five lines she can read in a minute", icon: "spark", run: () => draft("all", "Summarise this week across all four checks for Dawn, the site director, in five short bullet points: what went wrong, what's fixed, what needs her.", "Summarise the week for Dawn") }); }
  else HELP[k].slice(0, 2).forEach(h => out.push({ label: h[0], sub: A[k].name, icon: "spark", run: () => draft(k, h[1], h[0]) }));
  return out;
}
const fmtK4 = t => { const lines = esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").split("\n"); let h = "", inL = false;
  for (const l of lines) { const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)/); if (m) { if (!inL) { h += "<ul>"; inL = true; } h += `<li>${m[1]}</li>`; continue; } if (inL) { h += "</ul>"; inL = false; } h += l.trim() ? `<p>${l}</p>` : ""; }
  return h + (inL ? "</ul>" : ""); };
function parseEmail(t) { const o = { to: "", subject: "", body: "" }; let r = String(t).replace(/^\s+/, "");
  const a = r.match(/^To:[ \t]*(.*)(\n|$)/i); if (a) { o.to = a[1].trim(); r = r.slice(a[0].length); }
  const b = r.match(/^Subject:[ \t]*(.*)(\n|$)/i); if (b) { o.subject = b[1].trim(); r = r.slice(b[0].length); }
  o.body = r.replace(/^\s*\n/, ""); return o; }
function k4Msg(m, i) {
  if (m.role === "you") return `<div class="k4m you"><p>${esc(m.text)}</p></div>`;
  const wait = m.busy && !m.text, cur = m.busy ? '<span class="caret"></span>' : "";
  let body;
  if (wait) body = `<div class="k4think"><span class="dots"><i></i><i></i><i></i></span>${esc(m.kind === "email" ? "Writing the email…" : "Reading today's checks…")}</div>`;
  else if (m.kind === "email") { const e = m.edit || parseEmail(m.text), mail = `mailto:${encodeURIComponent((e.to.match(/<([^>]+)>/) || [, e.to.includes("@") ? e.to : ""])[1])}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}`;
    body = `<div class="mail" data-mi="${i}"><div class="mail-h">${svgI("mail")}<b>Email draft</b><span class="tag">Not sent</span></div>
      <label class="mf"><span>To</span><input data-ef="to" value="${esc(e.to)}" ${m.busy ? "readonly" : ""} placeholder="Recipient"></label>
      <label class="mf"><span>Subject</span><input data-ef="subject" value="${esc(e.subject)}" ${m.busy ? "readonly" : ""}></label>
      <div class="mail-b">${m.busy ? `<div class="mail-pre">${esc(e.body)}${cur}</div>` : `<textarea data-ef="body" aria-label="Email body">${esc(e.body)}</textarea>`}</div>
      ${m.busy ? "" : `<div class="mail-a"><a class="btn k4go" href="${esc(mail)}" target="_blank" rel="noopener">${svgI("mail")}Open in email app</a><button data-k4="copy" data-mi="${i}">${svgI("copy")}Copy</button>${m.task && !S.done[m.task.id] && !m.task.ex ? `<button class="ghost" data-k4="done" data-mi="${i}">${svgI("check")}Mark to-do done</button>` : ""}</div>`}</div>`; }
  else body = `<div class="k4txt">${fmtK4(m.text)}${cur}</div>${m.busy ? "" : `<div class="k4tools"><button class="ghost" data-k4="copy" data-mi="${i}">${svgI("copy")}Copy</button>${m.task && !S.done[m.task.id] && !m.task.ex ? `<button class="ghost" data-k4="done" data-mi="${i}">${svgI("check")}Mark to-do done</button>` : ""}</div>`}`;
  const last = i === S.k4.msgs.length - 1 && !m.busy && !m.err;
  const chips = last ? (m.kind === "email" ? ["Make it shorter", "Make it more urgent", "Ask for a call back"] : ["Make it shorter", "Turn it into an email"]) : [];
  return `<div class="k4m k4"><span class="k4av" aria-hidden="true"></span><div class="k4c">${body}${chips.length ? `<div class="k4chips">${chips.map(c => `<button class="chip" data-k4f="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}</div></div>`;
}
function renderK4() {
  const b = $("#k4body"); if (!b) return;
  if (!S.k4.msgs.length) { const sg = S.k4.sugs = k4Suggestions();
    b.innerHTML = `<div class="k4hi"><span class="k4orb-lg" aria-hidden="true"></span><h3>Hi, I'm K4</h3><p>I've read today's checks: fridges and freezers, payments, source documents and budgets. Ask me anything, or start here.</p>
    <div class="k4sugs">${sg.map((s, i) => `<button data-k4s="${i}"><span class="ico k-k4">${svgI(s.icon)}</span><span><b>${esc(s.label)}</b><small>${esc(s.sub)}</small></span>${svgI("arrow")}</button>`).join("")}</div></div>`;
  } else b.innerHTML = S.k4.msgs.map(k4Msg).join("");
  b.querySelectorAll(".mail textarea").forEach(autoGrow);
  b.scrollTop = b.scrollHeight;
  const send = $("#k4send"); if (send) { send.innerHTML = svgI(S.k4.busy ? "stop" : "send"); send.setAttribute("aria-label", S.k4.busy ? "Stop" : "Send"); }
}
const autoGrow = el => { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight + 2, 420) + "px"; };
const EMAIL_FMT = to => `\n\nWrite it as an email ready to paste. Reply in exactly this format and nothing else:\nTo: ${to ? to : "<recipient>"}\nSubject: <subject line>\n\n<email body in plain text: greeting, short paragraphs, sign-off from the Kordata site team, Bakersfield. Put [square brackets] around anything someone must fill in.>`;
async function k4Ask(req) {
  if (S.k4.busy && S.k4.ctl) S.k4.ctl.abort();
  const k = req.k || k4Ctx(), last = [...S.k4.msgs].reverse().find(m => m.role === "k4" && !m.err);
  const email = (req.meta && req.meta.kind === "email") || req.toEmail || (!req.fresh && last && last.kind === "email" && req.followup);
  const to = (req.meta && req.meta.to) || (!req.fresh && last ? last.to : "") || "";
  S.k4.msgs.push({ role: "you", text: req.title || req.prompt });
  const m = { role: "k4", kind: email ? "email" : "text", text: "", k, task: req.task || (!req.fresh && last ? last.task : null), to, busy: true };
  S.k4.msgs.push(m); S.k4.busy = true; renderK4();
  if (!S.cap.sample) { Object.assign(m, { busy: false, err: true, kind: "text", text: "K4 can't write here. Open K4 from your Kordata account to use drafts and questions." }); S.k4.busy = false; renderK4(); return; }
  if (req.fresh || !S.k4.convo.length) {
    const task = req.task ? `\n\nTHE TASK THIS IS FOR:\n${req.task.title}\n${req.task.why || ""}\n${(req.task.list || []).join("\n")}` : "";
    const here = k !== "all" ? "" : (k4Ctx() !== "all" ? `\n\nTHE PAGE THEY ARE LOOKING AT (${A[k4Ctx()].name}):\n${context(k4Ctx())}` : "");
    S.k4.convo = [{ role: "user", content: rulesFor(k, k !== "all" && req.task && req.task.study ? req.task.study : undefined) + here + task + "\n\nREQUEST:\n" + req.prompt + (email ? EMAIL_FMT(to) : "\n\nReply in plain text: short paragraphs or simple lists starting with '- '. No headings, no tables.") }];
  } else S.k4.convo.push({ role: "user", content: req.prompt + (email ? "\n\nReply with the whole revised email in the same To/Subject format and nothing else." : "") });
  const ctl = S.k4.ctl = new AbortController();
  try {
    const { text, truncated } = await S.cap.sample(S.k4.convo.slice(), { cache: false, signal: ctl.signal, onText: ({ text }) => { if (S.k4.ctl !== ctl) return; m.text = text; renderK4(); } });
    if (S.k4.ctl !== ctl) return;
    m.text = text + (truncated ? "\n\n(Cut short. Ask for less at a time.)" : ""); S.k4.convo.push({ role: "assistant", content: text });
  } catch (err) {
    if (S.k4.ctl !== ctl) return;
    m.err = true; m.kind = "text"; m.text = (err.text ? err.text + "\n\n" : "") + ({ cancelled: "Stopped.", not_granted: "K4 isn't allowed to write in this view.", rate_limited: "Too many requests just now. Try again in a minute.", refused: "K4 can't help with that request.", session_expired: "Please sign in again." }[err.code] || "Something went wrong. Try again.");
    S.k4.convo.pop();
  }
  m.busy = false; S.k4.busy = false; renderK4();
  const lastEl = [...document.querySelectorAll("#k4body .k4m.k4")].pop(); if (lastEl && m.kind === "email") lastEl.scrollIntoView({ block: "start", behavior: RM.matches ? "auto" : "smooth" });
}
function k4Send(text) {
  const q = String(text || "").trim(); if (!q) return;
  const follow = S.k4.convo.length > 0;
  k4Ask({ k: follow ? undefined : "all", prompt: q, title: q, followup: follow, fresh: !follow, toEmail: /^turn it into an email/i.test(q) });
}
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-k4s],[data-k4],[data-k4f],#k4orb,#k4x,#k4new"); if (!t) return;
  if (t.id === "k4orb") { $("#k4p").classList.contains("open") ? closeK4() : openK4(); return; }
  if (t.id === "k4x") { closeK4(); return; }
  if (t.id === "k4new") { if (S.k4.ctl) S.k4.ctl.abort(); S.k4 = { msgs: [], convo: [], busy: false, ctl: null }; renderK4(); $("#k4q").focus(); return; }
  if (t.dataset.k4s !== undefined) { const s = (S.k4.sugs || [])[+t.dataset.k4s]; if (s) s.run(); return; }
  if (t.dataset.k4f) { k4Send(t.dataset.k4f); return; }
  const m = S.k4.msgs[+t.dataset.mi]; if (!m) return;
  if (t.dataset.k4 === "copy") { const e2 = m.kind === "email" ? (m.edit || parseEmail(m.text)) : null;
    const txt = e2 ? `To: ${e2.to}\nSubject: ${e2.subject}\n\n${e2.body}` : m.text;
    navigator.clipboard.writeText(txt).then(() => { t.lastChild.textContent = "Copied"; setTimeout(() => t.lastChild.textContent = "Copy", 1600); }, () => { t.lastChild.textContent = "Select the text to copy"; }); }
  else if (t.dataset.k4 === "done" && m.task) { const card = document.querySelector(`.task[data-tid="${CSS.escape(m.task.id)}"] [data-act=done]`); if (card) completeTask(card); else { await toggleDone(m.task.id); toast(`Done: ${m.task.title}`, m.task.id); } renderK4(); }
});
document.addEventListener("input", e => { const f = e.target.closest && e.target.closest("[data-ef]"); if (!f) return; const box = f.closest(".mail"), m = S.k4.msgs[+box.dataset.mi]; if (!m) return;
  m.edit = m.edit || parseEmail(m.text); m.edit[f.dataset.ef] = f.value; if (f.tagName === "TEXTAREA") autoGrow(f);
  const a = box.querySelector("a.k4go"); if (a) a.href = `mailto:${encodeURIComponent((m.edit.to.match(/<([^>]+)>/) || [, m.edit.to.includes("@") ? m.edit.to : ""])[1])}?subject=${encodeURIComponent(m.edit.subject)}&body=${encodeURIComponent(m.edit.body)}`; });
$("#k4form").addEventListener("submit", e => { e.preventDefault(); if (S.k4.busy) { if (S.k4.ctl) S.k4.ctl.abort(); return; } const q = $("#k4q"); k4Send(q.value); q.value = ""; autoGrow(q); });
$("#k4q").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#k4form").requestSubmit(); } });
$("#k4q").addEventListener("input", e => autoGrow(e.target));
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#k4p").classList.contains("open") && !$("#cmd").open && !$("#dlg").open) closeK4(); });
// ================================================================ boot
(async () => {
  try {
    [S.cfg, S.rc, S.cat, S.lib, S.agents] = await Promise.all(["config", "ratecard", "catalogue", "library", "agents"].map(n => getJSON(`data/${n}.json`)));
    S.opts.enrollment = (S.cfg.studies["DEMO-001"] || {}).enrollment || 12;
    await loadSample(["soa", "manifest", "schedule", "visits", "payments", "lines", "terms", "temps"]);
    runAll(); route();
  } catch (e) { $("#view").innerHTML = `<div class="wrap band"><div class="errbox">Couldn't load the agents' data (${esc(e.message)}). Reload the page.</div></div>`; }
  window.addEventListener("hashchange", route);
  initCaps();
})();
}
