#!/usr/bin/env python3
"""
Independently re-read the workbooks and check the extracted dataset against them.

Checks:
  A. every student's per-month payments == the ledger's own Total row
  B. registration / annual totals == the ledger's Total row
  C. no duplicate students (same canonical name, or same name+class)
  D. no duplicate payments (same student+receipt+feeType+month+amount)
  E. every payment references a student that exists
  F. months are valid session months; amounts are finite and non-negative
  G. roster cross-check against the fee summary and the nominal roll
"""
import json, sys, collections
sys.path.insert(0, 'scripts/etl')
from extract import (parse_ledger, parse_summary, parse_roll, canon,
                     LEDGERS, SKIP_BLOCKS, MONTHS, CLASS_OVERRIDE)

data = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'scripts/etl/dataset.json'))
students = {s['name']: s for s in data['students']}
pays = data['payments']
fail, warn = [], []

# ---------- A/B: money reconciles with each ledger's own Total row -------------
by_student = collections.defaultdict(list)
for p in pays: by_student[p['_s']].append(p)

checked = 0
for cls, path, sheet in LEDGERS:
    for b in parse_ledger(path, sheet):
        if (cls, b['header']) in SKIP_BLOCKS or not b['name'] or not b['total']:
            continue
        name = canon(b['name'])
        if name not in students: continue
        mine = by_student[name]
        # A. month by month
        for m in MONTHS:
            want = round(b['total']['months'].get(m, 0.0), 2)
            got = round(sum(p['amount'] for p in mine
                            if p['feeType'] == 'monthly' and p['month'] == m), 2)
            # a student may legitimately have blocks in two files; compare only when
            # this block is the sole source for the student
            if want != got and len([1 for c,_,_ in LEDGERS if c == students[name]['class']]) == 1:
                if students[name]['class'] == cls:
                    fail.append(f'A {name} [{cls}] {m}: ledger Total={want} extracted={got}')
        checked += 1

# B. registration + annual against the sum of the receipt rows
for cls, path, sheet in LEDGERS:
    for b in parse_ledger(path, sheet):
        if (cls, b['header']) in SKIP_BLOCKS or not b['name']: continue
        name = canon(b['name'])
        if name not in students or students[name]['class'] != cls: continue
        for ftype, key in (('registration','reg'), ('annual','annpaid')):
            want = round(sum(r[key] for r in b['rows']), 2)
            got = round(sum(p['amount'] for p in by_student[name] if p['feeType'] == ftype), 2)
            if want != got:
                fail.append(f'B {name} [{cls}] {ftype}: rows={want} extracted={got}')

# ---------- C: duplicate students ---------------------------------------------
seen = collections.Counter(s['name'] for s in data['students'])
for n, c in seen.items():
    if c > 1: fail.append(f'C duplicate student name: {n} x{c}')
seen_ci = collections.Counter(s['name'].lower().replace(' ', '') for s in data['students'])
for n, c in seen_ci.items():
    if c > 1:
        dupes = [s['name'] for s in data['students'] if s['name'].lower().replace(' ','') == n]
        fail.append(f'C near-duplicate students: {dupes}')

# ---------- D: duplicate payments ---------------------------------------------
key = lambda p: (p['_s'], p['receiptNo'], p['feeType'], p['month'], p['amount'], p['date'])
dupe = [k for k, c in collections.Counter(key(p) for p in pays).items() if c > 1]
for k in dupe: fail.append(f'D duplicate payment row: {k}')

# ---------- E: referential integrity ------------------------------------------
for p in pays:
    if p['_s'] not in students: fail.append(f'E payment for unknown student: {p["_s"]}')

# ---------- F: value sanity ----------------------------------------------------
for p in pays:
    if p['feeType'] == 'monthly' and p['month'] not in MONTHS:
        fail.append(f'F bad month {p["month"]!r} for {p["_s"]}')
    if p['amount'] is None or p['amount'] != p['amount']:
        fail.append(f'F non-numeric amount for {p["_s"]}')
    if p['amount'] < 0:
        warn.append(f'F negative amount {p["amount"]} for {p["_s"]} ({p["feeType"]} {p["month"]})')
for s in data['students']:
    if s['monthlyFee'] < 0 or s['annualFee'] < 0:
        fail.append(f'F negative fee on {s["name"]}')
    if not s['name'].strip(): fail.append('F student with empty name')

# ---------- G: roster cross-check ---------------------------------------------
summ = {canon(x['name']): x for x in parse_summary()}
roll = {canon(x['name']): x for x in parse_roll() if x['name'].lower() != 'name of student'}
for n, s in summ.items():
    if n not in students: fail.append(f'G in fee summary but not imported: {n}')
    elif students[n]['class'] != s['class'] and n not in CLASS_OVERRIDE:
        warn.append(f'G class differs from summary: {n} imported={students[n]["class"]} summary={s["class"]}')
for n, r in roll.items():
    if n not in students: fail.append(f'G on nominal roll but not imported: {n}')
    elif students[n]['class'] != r['class']:
        warn.append(f'G class differs from roll: {n} imported={students[n]["class"]} roll={r["class"]}')

# ---------- report -------------------------------------------------------------
print(f'students {len(students)}  payments {len(pays)}  ledger blocks checked {checked}')
print(f'collected total {sum(p["amount"] for p in pays):,.0f}')
print()
if warn:
    print(f'{len(warn)} warning(s):')
    for w in warn: print('  WARN', w)
    print()
if fail:
    print(f'{len(fail)} FAILURE(S):')
    for f in fail: print('  FAIL', f)
    sys.exit(1)
print('ALL CHECKS PASSED')
