# Fee data import — `Fee details/` → Postgres

Rebuilds students, payments, transport, CCTV and expenses for session 2026-27
from the workbooks in `Fee details/`.

```bash
python3 scripts/etl/extract.py     # workbooks  -> scripts/etl/dataset.json
python3 scripts/etl/verify.py      # check dataset.json against the workbooks
node    scripts/etl/load.js        # dry run — prints what it would write
node    scripts/etl/load.js --commit
node    scripts/etl/verify_db.js   # check the database against dataset.json
```

`load.js --commit` **deletes and rebuilds** Student, Payment, Transport\*, CCTV\*,
DayCare\* and the session's Expense rows in one transaction. Staff and
StaffAttendance are left alone. Take a backup first (see `backups/`).

## Sources and which one wins

| File | Holds | Authority |
|---|---|---|
| `students details <CLASS>.xls` | per-receipt ledger: receipt no, date, registration, annual, month-by-month tuition, uniforms | **Money — authoritative** |
| `Fee details 2026-27.xls` → `Fee summary` | one row per student rolling up the above | Roster and monthly fee only; its totals lag the ledgers |
| `Fee details 2026-27.xls` → `Transport summary`, `CCTV`, `Fixed monthly expenditures` | transport/CCTV dues, expense budget | Authoritative for those |
| `STUDENTS DATA.xls` | nominal roll: roll number, DOB, contact, address | **Personal details — authoritative** |

Two copies of the summary workbook exist. `Fee details 2026-27.xls` (27 Aug) is
newer than `Fee details 2026-27 (version 2).xls` (6 Aug) and is the one used;
the older copy is ignored. `students details PG(AutoRecovered).xls` is a
recovery duplicate of the PG file and is likewise ignored.

## Ledger sheet layout

Each student is a block: a name row, a header row (`Receipt Number` in column A),
receipt rows, then a `Total` row. Column indices:

```
0 receipt   1 date    2 registration   3 annual fee   4 annual paid
5 annual balance      6 monthly fee
7,8,9    Jan,Feb,Mar  (pre-session leftovers, ignored)
10..21   April..March of the session
22 tuition received   23 summer uniform   24 winter uniform
25 fees received      26 fees balance
```

Dates are Excel serials on the 1899-12-30 epoch.

## Reconciliation result

89 of 98 students matched exactly across the summary and the ledgers. Every one
of the 9 conflicts resolved in favour of the ledger, which carries receipt
numbers and dates:

| Student | Summary | Ledger (used) |
|---|---|---|
| Abhimanyu | no registration fee | ₹500 on receipt 433 |
| Akshat Jain | April ₹1,200 | ₹1,200 + ₹100 top-up on receipt 569 |
| Mohil | annual ₹250 | ₹250 + ₹2,750 on receipt 595 |
| Nishiv Kushwah | 2 months, negative balance | Apr–Jun on receipt 400 |
| Priyanshu | 13,900 tuition | full year on receipt 582 |
| Sarthak Dubey | nothing paid | ₹500 + ₹6,500 on receipt 525 |
| Shyam Chauhan | corrupted row (`15`s) | ₹7,200 annual, July ₹300 |
| Yuvansh Sharma | Apr–Jun | Apr–Dec on receipt 588 |
| Anantveer Rathor | no tuition | April ₹1,000 on receipt 397 |

## Rows deliberately excluded

- **Blank template blocks** carrying stray uniform amounts (₹1,075 / ₹770 /
  ₹1,200) with no name, receipt or date — 7 blocks across the PG and Jr KG
  files. Not attributable to any student.
- **A superseded duplicate** of Yuvansh Sharma in the Jr KG file (header row
  160). The later block at row 675 restates receipts 409 and 448 with corrected
  amounts and adds receipt 588; `SKIP_BLOCKS` drops the stale one.
- **An empty Himani Dagur block** in the Nursery file. The nominal roll and her
  receipts both place her in Jr KG.

## Flagged for manual review

Written to `Student.reviewNote` and surfaced in the UI:

- **Atharv Chahar** — nominal roll says Play Group; the fee ledger and summary
  say Nursery. Imported as Nursery. His ₹1,200 monthly fee is the Play Group
  rate, so this is worth settling.
- **Anantveer Rathor** — the summary lists him under Toddler but his ledger sits
  in the Play Group file. Imported as Toddler. Not on the nominal roll.
- **Advik Mishra** — only in the fee summary, all zeros. No ledger, not on the roll.
- **Samarth Tyagi** — only an empty Play Group ledger block. Not on the roll or
  in the summary.

## Other things worth knowing

- Eight students carry no DOB/contact/address because they are absent from the
  nominal roll: Dhruv, Garvik Parashar, Nishiv Kushwah, Panvith Chahar,
  Prithvik Dhama, Anantveer Rathor, Advik Mishra, Samarth Tyagi.
- Aanya Sharma's receipt 393 is dated **2025-04-01** in the source, a year before
  the session. Likely a typo for 2026. The Reports page books pre-session
  receipts into April so the money is not lost.
- `Sheet1` and `Sheet2` of the summary workbook are **last session's** van
  rosters — they list students under their previous class and include roughly 25
  names no longer enrolled. Not imported.
- The `DAY CARE` sheet is headed "SESSION 2025-26" with 2025 dates. Not imported.
- Name spellings differ between sheets. `ALIAS` in `extract.py` maps the variants
  onto one canonical name; add to it if new spellings appear.
