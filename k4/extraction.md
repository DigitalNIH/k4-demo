# K4 extraction rules (used by the scheduled source-document and budget checks)

Read the document text yourself and write CSV files exactly as below. Every row needs `quote`: text copied word for word from the document that shows the row is true. Then run `node k4-runner.js verify <document.txt> <file.csv>`; only the `.verified.csv` file it writes may be used. Never invent rows, amounts, codes or quotes. Never put participant names or personal details in any file.

## soa.csv — Schedule of Assessments (from a protocol)

Columns: `study_id,protocol_version,visit_code,visit_name,visit_day,window_days,procedure_protocol_text,procedure_code,condition,found_in,source_page,quote`

- One row per procedure per visit where the table (or its footnotes) marks it as done. Unscheduled and early-termination columns are visits too.
- `visit_code` and `visit_name`: the protocol's own labels. `window_days` as written (e.g. ±3).
- `procedure_protocol_text`: the protocol's wording. `procedure_code`: one of the codes in `data/config.json → moduleMap` (keys) when one clearly fits, otherwise `UNMAPPED`.
- `condition`: footnote conditions (e.g. "WOCBP only", "fasting"). `found_in`: soa_table | footnote | body_text.
- `study_id`: the protocol number or short study name on the title page.

## lines.csv — sponsor budget lines

Columns: `line_id,category,visit_code,item_text,code,amount_usd,basis,overhead_included,source_page,quote`

- `category`: procedure (paid per visit) · fee (not per visit) · overhead (a percentage line, amount as a fraction e.g. 0.15).
- `visit_code`: must match a `visit_code` in the soa.csv K4 already has. One procedure line per procedure per visit.
- `code`: a procedure code from `data/ratecard.json → procs` or a fee code from `fees`; `UNMAPPED` (then `item_text` = the protocol wording) or `VISIT-TOTAL` when only a visit total is given. Do not split a total yourself.
- `amount_usd`: number only; blank for "at cost". `overhead_included`: Y, N, or blank if unclear.

## terms.csv — contract payment terms

Columns: `term,value,quote`

Terms: holdback_pct, net_days, payment_frequency, overhead_pct, escalator_pct, study_duration_months, startup_refundable (yes/no), screen_fail_cap, unlisted_procedures_clause (yes/no), invoiceables_overhead (yes/no). If the document is silent on a term after reading all of it, write `0` or `no` with quote `not addressed`.
