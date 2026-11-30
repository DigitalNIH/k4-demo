/* Kordata site agents — [code] steps, ported 1:1 from the Python scripts in the repo
   (reconcile_stipends.py, process_temps.py, compare_budget.py, check_coverage.py, verify_quotes.py).
   Pure functions: no DOM. Runs in the browser (window.KD) and in Node for tests. */
(function (root) {
  "use strict";
  const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
  const num = x => { if (x === null || x === undefined) return null; const v = parseFloat(String(x).replace(/[$,]/g, "").trim()); return isNaN(v) ? null : v; };
  const money = x => r2(num(x) || 0);
  const norm = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
  const dayNum = s => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

  // ------------------------------------------------------------ CSV
  function parseCSV(text) {
    text = String(text).replace(/^﻿/, "");
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += c;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    const clean = rows.filter(r => r.some(v => v.trim() !== ""));
    if (!clean.length) return { headers: [], rows: [] };
    const headers = clean[0].map(h => h.trim());
    return { headers, rows: clean.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()]))) };
  }
  function toCSV(rows, headers) {
    headers = headers || (rows[0] ? Object.keys(rows[0]) : []);
    const esc = v => { v = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [headers.join(","), ...rows.map(r => headers.map(h => esc(r[h])).join(","))].join("\n");
  }

  // ------------------------------------------------------------ PHI guard (KD-PAY)
  const PHI_HEADERS = ["name", "first_name", "last_name", "full_name", "participant_name", "patient_name", "dob", "date_of_birth", "address", "street", "zip", "phone", "mobile", "email", "ssn", "social_security", "tin", "bank", "account_number", "card_number", "mrn"];
  const PHI_PATTERNS = [/\b\d{3}-\d{2}-\d{4}\b/, /[\w.+-]+@[\w-]+\.[\w.]+/, /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/];
  function phiCheck(name, parsed) {
    const bad = parsed.headers.map(h => h.toLowerCase()).filter(h => PHI_HEADERS.includes(h));
    if (bad.length) return `${name}: column(s) ${bad.join(", ")} look like personal data`;
    for (let i = 0; i < parsed.rows.length; i++)
      for (const v of Object.values(parsed.rows[i]))
        if (v && PHI_PATTERNS.some(p => p.test(v))) return `${name} row ${i + 2}: a value looks like an SSN, email or phone number`;
    return null;
  }

  // ------------------------------------------------------------ KD-PAY
  function reconcile(schedule, visits, payments, th, reimbursed, asOf) {
    const sched = new Map(schedule.map(r => [r.study_id + "|" + r.visit_code, r]));
    const overdueDays = +th.payment_overdue_days, limit = +th.payment_individual_approval_limit_usd,
      lag = +th.sponsor_invoice_lag_days, taxFlag = +th.participant_annual_tax_flag_usd;
    const asOfN = dayNum(asOf);
    const byVisit = new Map();
    for (const p of payments) { const k = [p.study_id, p.subject_id, p.visit_code, p.payment_type].join("|"); if (!byVisit.has(k)) byVisit.set(k, []); byVisit.get(k).push(p); }
    const actions = [], recon = [], visitKeys = new Set();
    const act = (severity, code, study, subject, visit, amount, message) => actions.push({ severity, code, study, subject, visit, amount, message });
    for (const v of visits) {
      const key = [v.study_id, v.subject_id, v.visit_code].join("|"); visitKeys.add(key);
      const s = sched.get(v.study_id + "|" + v.visit_code); const status = String(v.status).trim().toLowerCase();
      let expected;
      if (!s) { expected = 0; act("action", "NO_SCHEDULE", v.study_id, v.subject_id, v.visit_code, null, "Visit code not in the payment schedule — add it or correct the visit code"); }
      else if (status === "completed") expected = money(s.stipend_usd);
      else if (status === "partial") expected = money(s.partial_visit_usd);
      else expected = 0;
      const stip = byVisit.get(key + "|stipend") || [];
      const paid = r2(stip.reduce((a, p) => a + money(p.amount_usd), 0));
      const balance = r2(expected - paid); const age = asOfN - dayNum(v.visit_date);
      let ps;
      if (expected === 0 && paid === 0) ps = "NOT_DUE"; else if (balance === 0) ps = "PAID";
      else if (paid === 0) ps = age > overdueDays ? "OVERDUE" : "DUE"; else ps = balance > 0 ? "UNDERPAID" : "OVERPAID";
      recon.push({ study: v.study_id, subject: v.subject_id, visit: v.visit_code, visit_date: v.visit_date, visit_status: status, expected, paid, balance, days_since: age, payment_status: ps, payments: stip.map(p => p.payment_id).join(", ") });
      const f = x => "$" + Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const msg = { OVERDUE: `Unpaid ${age} days after visit (limit ${overdueDays}) — pay ${f(balance)}`, DUE: `Due — pay ${f(balance)} within ${overdueDays - age} day(s)`,
        UNDERPAID: `Paid ${f(paid)} of ${f(expected)} — pay the ${f(balance)} difference`, OVERPAID: `Paid ${f(paid)} against ${f(expected)} due — check and correct ${f(balance)}` }[ps];
      if (msg) act(["OVERDUE", "UNDERPAID", "OVERPAID"].includes(ps) ? "action" : "info", ps, v.study_id, v.subject_id, v.visit_code, Math.abs(balance), msg);
      if (stip.length > 1) act("action", "DUPLICATE_PAYMENT", v.study_id, v.subject_id, v.visit_code, paid, `${stip.length} stipend payments for one visit (${stip.map(p => p.payment_id).join(", ")})`);
      const travel = byVisit.get(key + "|travel") || []; const tPaid = travel.reduce((a, p) => a + money(p.amount_usd), 0);
      if (s && travel.length && tPaid > money(s.travel_cap_usd)) act("action", "TRAVEL_OVER_CAP", v.study_id, v.subject_id, v.visit_code, tPaid, `Travel $${tPaid.toFixed(2)} exceeds cap $${money(s.travel_cap_usd).toFixed(2)} — check receipts / sponsor approval`);
    }
    for (const p of payments) {
      if (!visitKeys.has([p.study_id, p.subject_id, p.visit_code].join("|"))) act("action", "PAID_NO_VISIT", p.study_id, p.subject_id, p.visit_code, money(p.amount_usd), `Payment ${p.payment_id} has no matching visit in the visit log`);
      if (money(p.amount_usd) > limit && !String(p.approved_by || "").trim()) act("action", "APPROVAL_NEEDED", p.study_id, p.subject_id, p.visit_code, money(p.amount_usd), `Payment ${p.payment_id} over $${limit} has no approver recorded`);
    }
    const toInvoice = payments.filter(p => reimbursed[p.study_id] && !String(p.sponsor_invoice || "").trim()).map(p => {
      const age = asOfN - dayNum(p.date_paid);
      return { study: p.study_id, payment_id: p.payment_id, subject: p.subject_id, visit: p.visit_code, type: p.payment_type, amount: money(p.amount_usd), date_paid: p.date_paid, days_uninvoiced: age, late: age > lag };
    });
    const late = toInvoice.filter(t => t.late);
    if (late.length) act("action", "INVOICE_LAG", [...new Set(late.map(t => t.study))].sort().join(", "), "", "", r2(late.reduce((a, t) => a + t.amount, 0)), `${late.length} payment(s) paid > ${lag} days ago not yet invoiced to sponsor`);
    const totals = new Map();
    for (const p of payments) {
      const k = [p.study_id, p.subject_id, p.date_paid.slice(0, 4)].join("|");
      if (!totals.has(k)) totals.set(k, { stipend: 0, travel: 0, other: 0 });
      const t = totals.get(k); t[["stipend", "travel"].includes(p.payment_type) ? p.payment_type : "other"] += money(p.amount_usd);
    }
    const subjects = [...totals.entries()].sort().map(([k, t]) => {
      const [study, subject, year] = k.split("|"); const flag = t.stipend + t.other >= taxFlag;
      if (flag) act("info", "TAX_REVIEW", study, subject, "", t.stipend + t.other, `${year} payments ≥ $${taxFlag.toLocaleString()}: finance to check tax reporting for this subject`);
      return { study, subject, year, stipend: r2(t.stipend), travel: r2(t.travel), other: r2(t.other), tax_review: flag };
    });
    const order = { action: 0, warning: 1, info: 2 };
    actions.sort((a, b) => (order[a.severity] - order[b.severity]) || a.code.localeCompare(b.code) || a.subject.localeCompare(b.subject));
    const owed = r2(recon.filter(r => r.balance > 0).reduce((a, r) => a + r.balance, 0));
    return { recon, actions, toInvoice, subjects, owed, toInvoiceTotal: r2(toInvoice.reduce((a, t) => a + t.amount, 0)), lateTotal: r2(late.reduce((a, t) => a + t.amount, 0)) };
  }

  // ------------------------------------------------------------ KD-TMP
  const tsRe = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/, usRe = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})(?: ?([AP]M))?$/i;
  function parseTs(s) {
    s = String(s).trim(); let m = s.match(tsRe);
    if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) / 6e4;
    m = s.match(usRe);
    if (m) { let h = +m[4]; if (m[6]) { h = h % 12 + (m[6].toUpperCase() === "PM" ? 12 : 0); } return Date.UTC(+m[3], m[1] - 1, +m[2], h, +m[5]) / 6e4; }
    throw new Error("Unrecognised timestamp: " + s);
  }
  // abnormal running: still inside the range, but the last 24 h drifted toward a limit or swung far more than the unit's
  // usual pattern (baseline = readings older than 48 h). Catches a failing compressor or door seal before it becomes an excursion.
  function anomalyCheck(unitId, u, pts, lo, hi, th, out) {
    if (!pts.length) return;
    const tEnd = pts[pts.length - 1][0], inR = p => p[1] >= lo && p[1] <= hi;   // out-of-range readings are excursions, handled above
    const recent = pts.filter(p => p[0] > tEnd - 1440 && inR(p)), base = pts.filter(p => p[0] <= tEnd - 2880 && inR(p));
    if (recent.length < 24 || base.length < 72) return;
    const W = a => a.reduce((x, p) => x + (p[2] || 1), 0), mean = a => a.reduce((x, p) => x + p[1] * (p[2] || 1), 0) / W(a);
    const sd = (a, m) => Math.sqrt(a.reduce((x, p) => x + (p[2] || 1) * (p[1] - m) ** 2, 0) / W(a));
    const bm = mean(base), rm = mean(recent), bs = Math.max(sd(base, bm), 0.05), rs = sd(recent, rm), w = hi - lo, shift = rm - bm, ratio = rs / bs;
    const rmax = Math.max(...recent.map(p => p[1])), rmin = Math.min(...recent.map(p => p[1]));
    const drift = Math.abs(shift) >= (+th.anomaly_shift_fraction || 0.15) * w, unstable = ratio >= (+th.anomaly_swing_ratio || 2.5) && rs >= 0.04 * w;
    if (!drift && !unstable) return;
    out.push({ unit: unitId, unit_type: u.type, kind: drift ? (shift > 0 ? "warming" : "cooling") : "unstable", baseline_c: r2(bm), recent_c: r2(rm), shift_c: r2(shift), swing_ratio: r2(ratio),
      recent_max_c: r2(rmax), recent_min_c: r2(rmin), headroom_c: r2(shift > 0 ? hi - rmax : rmin - lo), since: fmtTs(tEnd - 1440), until: fmtTs(tEnd), range: `${lo} to ${hi} °C`,
      studies: u.studies || [], contents: u.contents || "", make: u.make || "", model: u.model || "", serial: u.serial || "", service: u.service || null });
  }
  const fmtTs = min => new Date(min * 6e4).toISOString().slice(0, 16).replace("T", " ") + ":00";
  function unitMap(cfgUnits) {
    const d = cfgUnits.defaults || {}; const out = {};
    for (const u of cfgUnits.units) out[u.unit_id] = Object.assign({ expected_interval_min: d.expected_interval_min || 5, gap_threshold_min: d.gap_threshold_min || 30 }, u);
    return out;
  }
  function calibration(units, asOf, warnDays) {
    const out = [];
    for (const u of Object.values(units)) {
      if (!u.calibration_due) { out.push({ unit: u.unit_id, status: "NO_DATE", due: null, days: null }); continue; }
      const days = dayNum(u.calibration_due) - dayNum(asOf);
      if (days < 0) out.push({ unit: u.unit_id, status: "OVERDUE", due: u.calibration_due, days });
      else if (days <= warnDays) out.push({ unit: u.unit_id, status: "DUE_SOON", due: u.calibration_due, days });
    }
    return out;
  }
  function processSensor(rows, units, colmap, fahrenheit, th) {
    const bySensor = {}; for (const u of Object.values(units)) bySensor[u.sensor_id] = u;
    const series = {}, unknown = new Set();
    for (const r of rows) {
      const sid = String(r[colmap.sensor_id] || "").trim();
      if (!bySensor[sid]) { unknown.add(sid); continue; }
      let v = parseFloat(r[colmap.temp_c]); if (isNaN(v)) continue;
      // optional n / s columns: a compacted export where one row stands for n readings whose temperatures sum to s
      const w = parseFloat(r.n) > 0 ? parseFloat(r.n) : 1; let sm = r.s !== undefined && r.s !== "" && !isNaN(parseFloat(r.s)) ? parseFloat(r.s) : null;
      if (fahrenheit) { v = (v - 32) * 5 / 9; if (sm !== null) sm = (sm - 32 * w) * 5 / 9; }
      (series[bySensor[sid].unit_id] = series[bySensor[sid].unit_id] || []).push([parseTs(r[colmap.timestamp]), r2(v), w, sm === null ? r2(v) * w : sm]);
    }
    const daily = [], excursions = [], gaps = [], anomalies = [];
    for (const [unitId, pts] of Object.entries(series)) {
      const u = units[unitId]; const [lo, hi] = u.range_c; const step = u.expected_interval_min; pts.sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < pts.length; i++) if (pts[i][0] - pts[i - 1][0] > u.gap_threshold_min) gaps.push({ unit: unitId, from_: fmtTs(pts[i - 1][0]), to: fmtTs(pts[i][0]), minutes: pts[i][0] - pts[i - 1][0] });
      let run = [];
      const close = () => {
        if (!run.length) return;
        const start = run[0][0], end = run[run.length - 1][0] + step, mins = end - start, vals = run.map(x => x[1]);
        const high = vals.some(v => v > hi);
        excursions.push({ unit: unitId, unit_type: u.type, location: u.location, range: `${lo} to ${hi} °C`, start: fmtTs(start), end: fmtTs(end), minutes: mins,
          direction: high ? "above" : "below", peak_c: high ? Math.max(...vals) : Math.min(...vals), readings: run.length,
          classification: mins >= u.alarm_delay_min ? "EXCURSION" : "TRANSIENT", alarm_delay_min: u.alarm_delay_min, studies: u.studies || [], contents: u.contents || "" });
        run = [];
      };
      let prev = null;
      for (const [t, v] of pts) {
        if (prev !== null && t - prev > u.gap_threshold_min) close();
        if (v < lo || v > hi) run.push([t, v]); else close();
        prev = t;
      }
      close();
      if (!excursions.some(e => e.unit === unitId && e.classification === "EXCURSION" && parseTs(e.end) > pts[pts.length - 1][0] - 1440)) anomalyCheck(unitId, u, pts, lo, hi, th || {}, anomalies);
      const byDay = {};
      for (const [t, v, w, sm] of pts) { const d = fmtTs(t).slice(0, 10); (byDay[d] = byDay[d] || []).push([v, w, sm]); }
      const expected = Math.floor(1440 / step);
      for (const day of Object.keys(byDay).sort()) {
        const ent = byDay[day], vals = ent.map(x => x[0]), nW = ent.reduce((a, x) => a + x[1], 0), sW = ent.reduce((a, x) => a + x[2], 0);
        const dExc = excursions.filter(e => e.unit === unitId && e.start.slice(0, 10) === day);
        const dGap = gaps.filter(g => g.unit === unitId && g.from_.slice(0, 10) === day);
        const nExc = dExc.filter(e => e.classification === "EXCURSION").length;
        daily.push({ date: day, unit: unitId, type: u.type, range: `${lo} to ${hi}`, min: Math.min(...vals), max: Math.max(...vals), mean: r2(Math.round(sW * 100) / 100 / nW),
          readings: nW, coverage: Math.min(1, nW / expected), excursions: nExc, transients: dExc.length - nExc, gaps: dGap.length,
          status: nExc ? "EXCURSION" : dGap.length ? "DATA GAP" : dExc.length ? "TRANSIENT" : "IN RANGE" });
      }
    }
    const missing = Object.values(units).filter(u => !series[u.unit_id]).map(u => u.unit_id);
    return { daily, excursions, gaps, anomalies, unknown: [...unknown].filter(Boolean).sort(), missing, series };
  }
  function processManual(rows, units) {
    const byUnit = {}; for (const r of rows) (byUnit[r.unit_id] = byUnit[r.unit_id] || {})[r.date] = r;
    const dates = rows.map(r => r.date).sort(); const daily = [], excursions = [], gaps = [];
    for (let n = dayNum(dates[0]); n <= dayNum(dates[dates.length - 1]); n++) {
      const dt = new Date(n * 864e5); const wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
      const day = dt.toISOString().slice(0, 10);
      for (const [uid, u] of Object.entries(units)) {
        if (!byUnit[uid]) continue; const [lo, hi] = u.range_c; const r = byUnit[uid][day];
        if (!r) { gaps.push({ unit: uid, from_: day, to: day, minutes: null, note: "No reading recorded" }); daily.push({ date: day, unit: uid, type: u.type, range: `${lo} to ${hi}`, min: null, max: null, mean: null, readings: 0, coverage: 0, excursions: 0, transients: 0, gaps: 1, status: "MISSING READING" }); continue; }
        const mn = +r.min_c, mx = +r.max_c, cur = +r.current_c; const out = mn < lo || mx > hi || cur < lo || cur > hi; const highSide = mx > hi || cur > hi;
        if (out) excursions.push({ unit: uid, unit_type: u.type, location: u.location, range: `${lo} to ${hi} °C`, start: `${day} (since previous reading)`, end: `${day} ${r.time}`, minutes: null,
          direction: highSide ? "above" : "below", peak_c: highSide ? mx : mn, readings: 1, classification: "EXCURSION (duration unknown — manual min/max)", studies: u.studies || [], contents: u.contents || "" });
        let status = out ? "EXCURSION" : "IN RANGE";
        if (!String(r.initials || "").trim()) status += " · NO INITIALS";
        if (String(r.minmax_reset || "").toUpperCase() !== "Y") status += " · MIN/MAX NOT RESET";
        daily.push({ date: day, unit: uid, type: u.type, range: `${lo} to ${hi}`, min: mn, max: mx, mean: cur, readings: 1, coverage: 1, excursions: +out, transients: 0, gaps: 0, status });
      }
    }
    return { daily, excursions, gaps, unknown: [], missing: [], series: {} };
  }

  // ------------------------------------------------------------ KD-BUD
  const procKey = (visit, code, text) => visit + "|" + (code !== "UNMAPPED" ? code : "UNMAPPED:" + norm(text));
  function compareBudget(soa, lines, terms, rc, cfg, enrollment) {
    const term = Object.fromEntries(terms.map(t => [t.term, t.value]));
    const ohLine = lines.filter(l => l.category === "overhead");
    let sOH = ohLine.length ? num(ohLine[0].amount_usd) : (num(term.overhead_pct) || 0) / 100; if (sOH && sOH > 1) sOH /= 100; sOH = sOH || 0;
    const routineExcl = new Set(cfg.routine_visits_exclude), invoiceable = new Set(cfg.invoiceable_visits || []), materiality = +(cfg.materiality_usd || 0);
    const mult = l => String(l.overhead_included || "").toUpperCase() === "Y" ? 1 : 1 + sOH;
    const sp = new Map(), visitTotals = {};
    for (const l of lines) if (l.category === "procedure") {
      if (l.code === "VISIT-TOTAL") { visitTotals[l.visit_code] = (visitTotals[l.visit_code] || 0) + (num(l.amount_usd) || 0) * mult(l); continue; }
      const k = procKey(l.visit_code, l.code, l.item_text); if (!sp.has(k)) sp.set(k, []); sp.get(k).push((num(l.amount_usd) || 0) * mult(l));
    }
    const soaKeys = new Set(), plines = [];
    for (const r of soa) {
      const k = procKey(r.visit_code, r.procedure_code, r.procedure_protocol_text); soaKeys.add(k);
      const rate = rc.procs[r.procedure_code]; const sponsor = sp.has(k) ? r2(sp.get(k).reduce((a, b) => a + b, 0)) : null;
      let status, cost = null, target = null;
      if (!rate) status = "NO_RATE";
      else {
        cost = r2(rate.full); target = r2(rate.target);
        if (sponsor === null && visitTotals[r.visit_code] !== undefined) status = "IN_VISIT_TOTAL";
        else if (sponsor === null && invoiceable.has(r.visit_code)) status = "INVOICEABLE";
        else if (sponsor === null) status = "MISSING_PROCEDURE";
        else if (sponsor < cost - 0.005) status = "BELOW_COST";
        else if (sponsor < target - 0.005) status = "BELOW_TARGET"; else status = "OK";
      }
      plines.push({ visit: r.visit_code, visit_name: r.visit_name, code: r.procedure_code, procedure: r.procedure_protocol_text, condition: r.condition || "", sponsor, cost, target,
        gap_cost: sponsor === null || cost === null ? null : r2(sponsor - cost), status, routine: !routineExcl.has(r.visit_code) });
    }
    const extra = lines.filter(l => l.category === "procedure" && l.code !== "VISIT-TOTAL" && !soaKeys.has(procKey(l.visit_code, l.code, l.item_text)));
    const visits = [...new Set(plines.map(p => p.visit))];
    const byVisit = visits.map(v => {
      const ps = plines.filter(p => p.visit === v); const rated = ps.filter(p => p.cost !== null && p.status !== "INVOICEABLE");
      const s = r2(rated.reduce((a, p) => a + (p.sponsor || 0), 0) + (visitTotals[v] || 0)), c = r2(rated.reduce((a, p) => a + p.cost, 0)), t = r2(rated.reduce((a, p) => a + p.target, 0));
      return { visit: v, visit_name: ps[0].visit_name, sponsor: s, cost: c, target: t, gap_cost: r2(s - c), gap_target: r2(s - t),
        flags: ps.filter(p => !["OK", "INVOICEABLE", "IN_VISIT_TOTAL"].includes(p.status)).length, no_rate: ps.filter(p => p.status === "NO_RATE").length,
        sponsor_unrated: r2(ps.filter(p => p.status === "NO_RATE").reduce((a, p) => a + (p.sponsor || 0), 0)), routine: ps[0].routine, invoiceable: invoiceable.has(v) };
    });
    const perPt = {}; for (const k of ["sponsor", "cost", "target", "sponsor_unrated"]) perPt[k] = r2(byVisit.filter(v => v.routine).reduce((a, v) => a + v[k], 0));
    const sf = {}; for (const l of lines) if (l.category === "fee") (sf[l.code] = sf[l.code] || []).push(l);
    const fees = Object.entries(rc.fees).map(([code, f]) => {
      const got = sf[code] || []; const anyAmt = got.some(l => num(l.amount_usd)); const sAmt = got.length ? got.reduce((a, l) => a + (num(l.amount_usd) || 0), 0) : null;
      let status;
      if (!got.length) status = f.must ? "MISSING_MUST_HAVE_FEE" : "MISSING_OPTIONAL_FEE";
      else if (f.price === null || !anyAmt) status = "OK (at cost / linked)";
      else if (sAmt < f.price - 0.005) status = "FEE_BELOW_RATE"; else status = "OK";
      return { code, fee: f.name, basis: f.basis, site: f.price, must: f.must, sponsor: got.length && anyAmt ? sAmt : null, sponsor_text: got.map(l => l.item_text).join("; "), status };
    });
    const unknownFees = lines.filter(l => l.category === "fee" && !rc.fees[l.code]);
    const tc = cfg.terms, termRows = [];
    const tAdd = (name, value, ok, ask) => termRows.push({ term: name, value, status: ok ? "OK" : "TERM", ask: ok ? "" : ask });
    let v = num(term.holdback_pct); if (v !== null) tAdd("Holdback %", v, v <= tc.holdback_pct_max, `Holdback ≤ ${tc.holdback_pct_max}%, released at close-out`);
    v = num(term.net_days); if (v !== null) tAdd("Payment terms (days)", v, v <= tc.net_days_max, `Net ${tc.net_days_max} days or less`);
    if (term.payment_frequency) { const pf = tc.payment_frequency_preferred[0]; tAdd("Payment frequency", term.payment_frequency, term.payment_frequency.toLowerCase() === pf, pf[0].toUpperCase() + pf.slice(1) + " payment"); }
    tAdd("Overhead %", r2(sOH * 100), sOH * 100 >= tc.overhead_pct_min, `Overhead ${tc.overhead_pct_min}% (site's indirect rate)`);
    const dur = num(term.study_duration_months), esc = num(term.escalator_pct) || 0;
    if (dur !== null) tAdd("Annual escalator %", esc, !(dur > tc.escalator_required_if_months_over) || esc >= tc.escalator_pct_min, `${tc.escalator_pct_min}%+ annual increase (study runs ${dur} months)`);
    const lc = k => String(term[k] || "").toLowerCase();
    if (lc("startup_refundable")) tAdd("Start-up fee refundable?", lc("startup_refundable"), ["no", "non-refundable"].includes(lc("startup_refundable")), "Start-up fee non-refundable, paid at activation");
    if (term.screen_fail_cap) tAdd("Screen-failure cap", term.screen_fail_cap, !tc.screen_fail_cap_review, "Remove cap, or set it above the protocol's expected screen-fail rate");
    if (lc("unlisted_procedures_clause")) tAdd("Unlisted procedures clause", lc("unlisted_procedures_clause"), lc("unlisted_procedures_clause") === "yes", "Add: procedures required by the protocol but not listed are paid at the site's standard rate");
    if (lc("invoiceables_overhead")) tAdd("Overhead on invoiceables", lc("invoiceables_overhead"), lc("invoiceables_overhead") === "yes", "Overhead applies to invoiceable items as well as visits");
    const prio = {}; for (const [p, codes] of Object.entries(cfg.priorities)) for (const c of codes) prio[c] = p;
    const asks = [], grouped = new Map();
    for (const p of plines) if (["BELOW_COST", "BELOW_TARGET", "MISSING_PROCEDURE", "NO_RATE"].includes(p.status)) {
      const k = [p.status, p.code, p.code === "UNMAPPED" ? p.procedure : ""].join("|"); if (!grouped.has(k)) grouped.set(k, []); grouped.get(k).push(p);
    }
    const usd = x => "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const [k, ps] of grouped) {
      const [status, code, text] = k.split("|"); const name = text || (rc.procs[code] ? rc.procs[code].name : code); const visitsL = ps.map(p => p.visit).join(", ");
      const sVals = [...new Set(ps.filter(p => p.sponsor !== null).map(p => p.sponsor))].sort((a, b) => a - b);
      if (status === "NO_RATE") { asks.push({ priority: prio[status], type: status, item: name, visits: visitsL, sponsor_offer: sVals.length ? usd(sVals[0]) : "not in budget", kordata_ask: "price needed", per_participant: null, study_total: null, basis: "No Kordata rate — add to rate card (external vendor quote + staff time) before replying" }); continue; }
      const uplift = r2(ps.filter(p => p.routine).reduce((a, p) => a + p.target - (p.sponsor || 0), 0));
      const offer = !sVals.length ? "not in budget" : sVals.length === 1 ? usd(sVals[0]) : `${usd(sVals[0])}–${usd(sVals[sVals.length - 1])}`;
      const studyTotal = enrollment ? r2(uplift * enrollment) : null;
      const priority = status === "BELOW_TARGET" && studyTotal !== null && studyTotal < materiality ? "P3" : prio[status];
      asks.push({ priority, type: status, item: name, visits: visitsL, sponsor_offer: offer, kordata_ask: `${usd(ps[0].target)} per visit`, per_participant: uplift, study_total: studyTotal, basis: `Kordata full cost ${usd(ps[0].cost)}; target ${usd(ps[0].target)} (rate card)` });
    }
    for (const bv of byVisit) if (visitTotals[bv.visit] !== undefined && bv.sponsor < bv.target - 0.005) {
      const st = bv.sponsor < bv.cost - 0.005 ? "BELOW_COST" : "BELOW_TARGET"; const m = bv.routine ? enrollment : 0;
      asks.push({ priority: prio[st], type: st + " (visit total)", item: bv.visit_name + " visit total", visits: bv.visit, sponsor_offer: usd(bv.sponsor), kordata_ask: `${usd(bv.target)} per visit`,
        per_participant: r2(bv.target - bv.sponsor), study_total: m ? r2((bv.target - bv.sponsor) * m) : null, basis: "Sponsor paid a visit total with no breakdown — ask for an itemised budget" });
    }
    for (const f of fees) if (["MISSING_MUST_HAVE_FEE", "FEE_BELOW_RATE", "MISSING_OPTIONAL_FEE"].includes(f.status)) {
      const site = f.site === null ? "at cost" : f.code === "STIPEND-ADMIN" ? Math.round(f.site * 100) + "%" : usd(f.site);
      asks.push({ priority: prio[f.status], type: f.status, item: f.fee, visits: "", sponsor_offer: f.sponsor === null ? "not in budget" : usd(f.sponsor), kordata_ask: `${site} (${f.basis})`, per_participant: null,
        study_total: f.status === "FEE_BELOW_RATE" && f.sponsor !== null && f.site !== null ? r2(f.site - f.sponsor) : null, basis: "Kordata rate card fee" });
    }
    for (const t of termRows) if (t.status === "TERM") asks.push({ priority: prio.TERM, type: "TERM", item: t.term, visits: "", sponsor_offer: String(t.value), kordata_ask: t.ask, per_participant: null, study_total: null, basis: "Kordata standard terms" });
    const po = { P1: 0, P2: 1, P3: 2 };
    asks.sort((a, b) => (po[a.priority] - po[b.priority]) || ((b.study_total || b.per_participant || 0) - (a.study_total || a.per_participant || 0)));
    return { plines, byVisit, perPt, fees, terms: termRows, asks, extra, unknownFees, sponsorOH: sOH, enrollment };
  }

  // ------------------------------------------------------------ KD-SRC
  const BUDGET_ONLY = new Set(["CRC-VISIT", "EDC-ENTRY", "LAB-SHIP"]);
  function checkCoverage(soa, manifest, moduleMap) {
    const required = {}, placed = {};
    for (const r of soa) if (!BUDGET_ONLY.has(r.procedure_code)) (required[r.visit_code] = required[r.visit_code] || new Map()).set(r.procedure_code + "|" + r.procedure_protocol_text, [r.procedure_code, r.procedure_protocol_text]);
    for (const r of manifest) (placed[r.visit_code] = placed[r.visit_code] || new Set()).add(r.procedure_code);
    // visits in protocol order: by visit_day where the schedule gives one, the rest (unscheduled, early termination) after, as first listed
    const vday = {}; for (const r of soa) { const d = parseFloat(r.visit_day); if (!isNaN(d) && !(r.visit_code in vday)) vday[r.visit_code] = d; }
    const has = v => v in vday ? 0 : 1;
    const visits = [...new Set(soa.map(r => r.visit_code))].map((v, i) => [v, i]).sort((a, b) => has(a[0]) - has(b[0]) || (has(a[0]) ? 0 : vday[a[0]] - vday[b[0]]) || a[1] - b[1]).map(x => x[0]);
    const codes = []; const seen = new Set();
    for (const r of soa) { const k = r.procedure_code + "|" + r.procedure_protocol_text; if (!BUDGET_ONLY.has(r.procedure_code) && !seen.has(k)) { seen.add(k); codes.push([r.procedure_code, r.procedure_protocol_text]); } }
    const gaps = [], extras = [], unknown = new Set(), matrix = [];
    for (const [code, text] of codes) {
      const row = { code, procedure: text, module: moduleMap[code] || "UNKNOWN", cells: {} };
      if (!moduleMap[code]) unknown.add(code);
      for (const v of visits) {
        const need = required[v] && required[v].has(code + "|" + text), have = placed[v] && placed[v].has(code);
        row.cells[v] = need && have ? "OK" : need ? "MISSING" : have ? "EXTRA" : "";
        if (need && !have) gaps.push({ visit: v, code, procedure: text });
      }
      matrix.push(row);
    }
    for (const v of visits) { const req = new Set([...(required[v] || new Map()).values()].map(x => x[0])); for (const c of placed[v] || []) if (!req.has(c)) extras.push({ visit: v, code: c }); }
    const total = Object.values(required).reduce((a, m) => a + m.size, 0);
    return { visits, matrix, gaps, extras, unknown: [...unknown], total, covered: total - gaps.length };
  }

  // ------------------------------------------------------------ shared quote check
  const qnorm = s => String(s || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/ /g, " ").replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  function verifyQuotes(sourceText, rows, col) {
    col = col || "quote"; const text = qnorm(sourceText); const ok = [], bad = [];
    for (const r of rows) { const q = qnorm(r[col]); (q && (q === "not addressed" || text.includes(q)) ? ok : bad).push(r); }
    return { ok, bad };
  }

  const KD = { parseCSV, toCSV, phiCheck, reconcile, unitMap, calibration, processSensor, processManual, compareBudget, checkCoverage, verifyQuotes, r2, num, parseTs };
  if (typeof module !== "undefined" && module.exports) module.exports = KD; else root.KD = KD;
})(typeof globalThis !== "undefined" ? globalThis : this);
