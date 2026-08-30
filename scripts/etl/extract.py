#!/usr/bin/env python3
"""
Extract the Makoons 2026-27 dataset from the 'Fee details' workbooks into JSON.

Sources, in order of authority:
  1. students details <CLASS>.xls  - per-receipt fee ledger (authoritative for money)
  2. Fee details 2026-27.xls       - roll-up summary, transport/CCTV/expenses
  3. STUDENTS DATA.xls             - nominal roll (authoritative for DOB/contact/address)

Run:  python3 scripts/etl/extract.py [outfile.json]
"""
import xlrd, datetime, json, os, sys, collections

SESSION = '2026-27'
SRC = 'Fee details'
MONTHS = ['April','May','June','July','August','September',
          'October','November','December','January','February','March']

# ---- class-wise ledger layout -------------------------------------------------
# cols 7..21 are Jan,Feb,Mar (pre-session leftovers) then Apr..Mar of the session
MONTH_COLS = {10:'April',11:'May',12:'June',13:'July',14:'August',15:'September',
              16:'October',17:'November',18:'December',19:'January',20:'February',21:'March'}
C_RECEIPT,C_DATE,C_REG,C_ANN,C_ANNPAID,C_MFEE = 0,1,2,3,4,6
C_SUMMER,C_WINTER = 23,24

LEDGERS = [
    ('Play Group', f'{SRC}/students details PG.xls',      'PG fees'),
    ('Nursery',    f'{SRC}/students details Nursery.xls', 'Nursery fees'),
    ('Jr KG',      f'{SRC}/students details Jr KG.xls',   'Monthly fees Nursery'),
    ('Sr KG',      f'{SRC}/students details SR KG.xls',   'Monthly fees update'),
]

# Name variants -> canonical name. Built from a three-way diff of the roll,
# the fee summary and the class ledgers.
ALIAS = {
 'anantjeet rathor':'Anantveer Rathor',
 'mohd aatif':'Mohammad Aatif', 'rudradev chahar':'Rudra Dev Chahar',
 'mokshika':'Mokshika Singh', 'aarav':'Aarav Sharma',
 'keshavi bhardwaj':'Keshavi Upadhyay', 'prathvik':'Prithvik Dhama',
 'vayu agrawal':'Vayu Agarwal',
 'kartik':'Kartik Pratap Singh', 'naksha parasher':'Naksha Parashar',
 'gauri':'Gauri Yadav', 'yuvaan':'Yuvan', 'yuvaansh sharma':'Yuvansh Sharma',
 'mayra singh':'Mayra Singh', 'myra singh':'Mayra Singh',
 'hradyansh singh bhadauria':'Hradayansh Bhadauria',
 'hradayansh singh bhadauria':'Hradayansh Bhadauria',
 'chitransh':'Chitransh Upadhyay',
 'gaurik kulsreshtha':'Gaurik Kulshrestha', 'shivaay dixit':'Shivay Dixit',
 'raghav kasana':'Raghav Kasana', 'wanya':'Wanya Chahar',
 'ritrika ndolia':'Ritrika Indolia', 'anaya thakural':'Anaya Thakural',
 'jiyansh kumar':'Jiyansh', 'krishiv':'Krishiv Gupta',
}
# Superseded duplicate ledger blocks (sheet row of the header) to ignore.
SKIP_BLOCKS = {('Jr KG', 160)}          # stale first Yuvansh Sharma block
# Manual class decisions where sources disagree (see README in this dir).
CLASS_OVERRIDE = {'Anantveer Rathor':'Toddler'}
NEEDS_REVIEW = {
 'Atharv Chahar':'Nominal roll says Play Group; fee ledger and summary say Nursery. Imported as Nursery.',
 'Anantveer Rathor':'Fee summary says Toddler; his ledger sits in the Play Group file. Imported as Toddler.',
 'Advik Mishra':'Appears only in the fee summary with all-zero values; no ledger block and not on the nominal roll.',
 'Samarth Tyagi':'Appears only as an empty ledger block in the Play Group file; not on the nominal roll or summary.',
}

def canon(n):
    if not n: return None
    k = ' '.join(str(n).split()).lower()
    if k in ALIAS: return ALIAS[k]
    return ' '.join(w.capitalize() for w in ' '.join(str(n).split()).split())

def sv(sh, r, c):
    if r >= sh.nrows or c >= sh.ncols: return ''
    v = sh.cell_value(r, c)
    return v.strip() if isinstance(v, str) else v

def num(v):
    try: return float(v)
    except (TypeError, ValueError): return 0.0

def xdate(v):
    if v == '' or v is None: return None
    if isinstance(v, (int, float)) and v > 1000:
        try: return (datetime.datetime(1899,12,30)+datetime.timedelta(days=float(v))).strftime('%Y-%m-%d')
        except (OverflowError, ValueError): return None
    s = str(v).strip()
    for fmt in ('%d.%m.%Y','%d-%m-%Y','%Y-%m-%d','%d/%m/%Y'):
        try: return datetime.datetime.strptime(s, fmt).strftime('%Y-%m-%d')
        except ValueError: pass
    return s or None

def receipt_str(v):
    if v == '' or v is None: return None
    if isinstance(v, float) and v == int(v): return str(int(v))
    return str(v).strip() or None

# ---- 1. class-wise ledgers ----------------------------------------------------
BAD_NAME = {'total','receipt number','date','jan','feb','mar','apr','may','jun','july',
            'aug','august','sept','oct','nov','dec','a','tuition fees','monthly fees'}

def parse_ledger(path, sheet):
    """Yield one block per student: name + list of receipt rows + the Total row."""
    sh = xlrd.open_workbook(path).sheet_by_name(sheet)
    headers = [r for r in range(sh.nrows)
               if isinstance(sv(sh,r,0), str) and sv(sh,r,0).lower().startswith('receipt number')]
    blocks = []
    for i, h in enumerate(headers):
        end = headers[i+1] if i+1 < len(headers) else sh.nrows
        rows, total = [], None
        for r in range(h+2, end):
            c0 = sv(sh, r, 0)
            if isinstance(c0, str) and c0.lower().startswith('total'):
                total = {'mfee': num(sv(sh,r,C_MFEE)),
                         'months': {m: num(sv(sh,r,c)) for c,m in MONTH_COLS.items()}}
                continue
            rec = {'receipt': receipt_str(sv(sh,r,C_RECEIPT)), 'date': xdate(sv(sh,r,C_DATE)),
                   'reg': num(sv(sh,r,C_REG)), 'annual': num(sv(sh,r,C_ANN)),
                   'annpaid': num(sv(sh,r,C_ANNPAID)), 'mfee': num(sv(sh,r,C_MFEE)),
                   'months': {m: num(sv(sh,r,c)) for c,m in MONTH_COLS.items() if num(sv(sh,r,c))},
                   'summer': num(sv(sh,r,C_SUMMER)), 'winter': num(sv(sh,r,C_WINTER))}
            if any([rec['receipt'], rec['reg'], rec['annpaid'], rec['months'],
                    rec['summer'], rec['winter']]):
                rows.append(rec)
        # the student's name sits between the previous block's Total row and this header
        lo = headers[i-1] if i > 0 else -1
        name, cands = None, []
        for r in range(h-1, lo, -1):
            for c in range(sh.ncols):
                v = sv(sh, r, c)
                if isinstance(v, str) and len(v.strip()) > 2 and v.strip().lower() not in BAD_NAME:
                    cands.append(v.strip())
        if cands: name = max(cands, key=len)
        blocks.append({'name': name, 'header': h, 'rows': rows, 'total': total})
    return blocks

# ---- 2. fee summary -----------------------------------------------------------
SUMMARY_CLASS = {'todler':'Toddler','toddler':'Toddler','playgroup':'Play Group',
                 'play group':'Play Group','nursery':'Nursery','jr kg':'Jr KG',
                 'sr. kg':'Sr KG','sr kg':'Sr KG'}

def parse_summary(path=f'{SRC}/Fee details 2026-27.xls'):
    sh = xlrd.open_workbook(path).sheet_by_name('Fee summary')
    cur, out = None, []
    for r in range(5, sh.nrows):
        c1 = str(sv(sh, r, 1)).strip()
        if c1.lower() in SUMMARY_CLASS:
            cur = SUMMARY_CLASS[c1.lower()]; continue
        if not c1 or not cur: continue
        if c1.lower() in ('deduction','total amount','total'): continue
        out.append({'class': cur, 'name': c1, 'parent': str(sv(sh,r,2)).strip(),
                    'regDate': xdate(sv(sh,r,4)), 'contact': str(sv(sh,r,5)).strip(),
                    'monthlyFee': num(sv(sh,r,10))})
    return out

# ---- 3. nominal roll ----------------------------------------------------------
ROLL_CLASS = {'playgroup':'Play Group','play group':'Play Group','nursery':'Nursery',
              'jr kg':'Jr KG','jr. kg':'Jr KG','sr kg':'Sr KG','sr. kg':'Sr KG',
              'toddler':'Toddler','todler':'Toddler'}

def parse_roll(path=f'{SRC}/STUDENTS DATA.xls'):
    sh = xlrd.open_workbook(path).sheet_by_name('Sheet1')
    cur, out = None, []
    for r in range(4, sh.nrows):
        c1 = str(sv(sh, r, 1)).strip()
        if c1.lower() in ROLL_CLASS: cur = ROLL_CLASS[c1.lower()]; continue
        if not c1 or c1.lower() == 'name of student': continue
        def s(c):
            v = sv(sh, r, c)
            if isinstance(v, float) and v == int(v): v = int(v)
            return str(v).strip()
        out.append({'class': cur, 'name': c1, 'parent': s(2), 'roll': s(3),
                    'dob': xdate(sv(sh,r,4)) if s(4) else None,
                    'contact': s(5), 'address': s(6)})
    return out

# ---- 4. transport -------------------------------------------------------------
def parse_transport(path=f'{SRC}/Fee details 2026-27.xls'):
    sh = xlrd.open_workbook(path).sheet_by_name('Transport summary')
    out = []
    for r in range(5, sh.nrows):
        name = str(sv(sh, r, 2)).strip()
        if not name: continue
        months = {}
        for i, m in enumerate(MONTHS):
            recv, bal = num(sv(sh,r,7+2*i)), num(sv(sh,r,8+2*i))
            if recv or bal: months[m] = {'received': recv, 'balance': bal}
        out.append({'name': name, 'parent': str(sv(sh,r,3)).strip(),
                    'startDate': xdate(sv(sh,r,4)), 'monthlyFee': num(sv(sh,r,5)),
                    'months': months})
    return out

# ---- 5. CCTV ------------------------------------------------------------------
def parse_cctv(path=f'{SRC}/Fee details 2026-27.xls'):
    sh = xlrd.open_workbook(path).sheet_by_name('CCTV')
    out = []
    for r in range(7, sh.nrows):
        name = str(sv(sh, r, 1)).strip()
        if not name or name.lower().startswith('name of'): continue
        rate = num(sv(sh, r, 5))
        months = {}
        for i, m in enumerate(MONTHS):
            recv, bal = num(sv(sh,r,11+2*i)), num(sv(sh,r,12+2*i))
            if recv or bal: months[m] = {'received': recv, 'balance': bal}
        if not rate and not months: continue
        out.append({'name': name, 'parent': str(sv(sh,r,2)).strip(),
                    'installDate': xdate(sv(sh,r,4)), 'monthlyRate': rate, 'months': months})
    return out

# ---- 6. fixed monthly expenses ------------------------------------------------
def parse_expenses(path=f'{SRC}/Fee details 2026-27.xls'):
    sh = xlrd.open_workbook(path).sheet_by_name('Fixed monthly expenditures')
    out = []
    for r in range(3, sh.nrows):
        label = str(sv(sh, r, 1)).strip()
        if not label or label.lower().startswith('total'): continue
        budget, actual = num(sv(sh,r,2)), num(sv(sh,r,3))
        if not budget and not actual: continue
        out.append({'category': label, 'amount': budget, 'actualAmount': actual})
    return out

def parse_campaigns(path=f'{SRC}/Fee details 2026-27.xls'):
    """One-time advertising spend listed to the right of the fixed-expense table."""
    sh = xlrd.open_workbook(path).sheet_by_name('Fixed monthly expenditures')
    out = []
    for r in range(3, sh.nrows):
        label = str(sv(sh, r, 5)).strip()
        amt = num(sv(sh, r, 6))
        if label and amt and not label.lower().startswith('total'):
            out.append({'category': label, 'amount': amt})
    return out

# ---- assemble -----------------------------------------------------------------
def build():
    roll = {canon(x['name']): x for x in parse_roll()}
    summary = {canon(x['name']): x for x in parse_summary()}
    students, payments, warnings = {}, [], []

    for cls, path, sheet in LEDGERS:
        for b in parse_ledger(path, sheet):
            if (cls, b['header']) in SKIP_BLOCKS:
                warnings.append(f'skipped superseded duplicate block: {b["name"]} [{cls}] row {b["header"]}')
                continue
            name = canon(b['name'])
            if not name:
                if b['rows']:
                    warnings.append(f'unnamed ledger block with data in {cls} at row {b["header"]} '
                                    f'- stray uniform amounts, not attributable; skipped')
                continue
            if name in students:
                warnings.append(f'duplicate ledger block for {name} in {cls}; merged')
                # the block carrying receipts decides the class
                if b['rows'] and not students[name]['_hasRows']:
                    students[name]['class'] = cls
            st = students.setdefault(name, {
                'name': name, 'class': cls, 'session': SESSION, 'isActive': True,
                'registrationFee': 0.0, 'annualFee': 0.0, 'annualFeePaid': 0.0, 'monthlyFee': 0.0,
                '_hasRows': False,
            })
            st['_hasRows'] = st['_hasRows'] or bool(b['rows'])
            for row in b['rows']:
                st['registrationFee'] += row['reg']
                st['annualFee'] = max(st['annualFee'], row['annual'])
                st['annualFeePaid'] += row['annpaid']
                if row['mfee']: st['monthlyFee'] = row['mfee']
                base = {'receiptNo': row['receipt'], 'date': row['date'] or '', 'session': SESSION}
                if row['reg']:     payments.append({**base,'feeType':'registration','month':None,'amount':row['reg'],'_s':name})
                if row['annpaid']: payments.append({**base,'feeType':'annual','month':None,'amount':row['annpaid'],'_s':name})
                for m, amt in row['months'].items():
                    payments.append({**base,'feeType':'monthly','month':m,'amount':amt,'_s':name})
                if row['summer']:  payments.append({**base,'feeType':'summer_uniform','month':None,'amount':row['summer'],'_s':name})
                if row['winter']:  payments.append({**base,'feeType':'winter_uniform','month':None,'amount':row['winter'],'_s':name})
            if b['total'] and b['total']['mfee'] and not st['monthlyFee']:
                st['monthlyFee'] = b['total']['mfee']

    # students that exist only in the summary or only on the roll
    for name, s in summary.items():
        if name not in students:
            students[name] = {'name': name, 'class': s['class'], 'session': SESSION, 'isActive': True,
                              'registrationFee': 0.0, 'annualFee': 0.0, 'annualFeePaid': 0.0,
                              'monthlyFee': s['monthlyFee']}
    for name, r in roll.items():
        if name not in students:
            students[name] = {'name': name, 'class': r['class'], 'session': SESSION, 'isActive': True,
                              'registrationFee': 0.0, 'annualFee': 0.0, 'annualFeePaid': 0.0,
                              'monthlyFee': 0.0}

    # enrich + apply decisions
    for name, st in students.items():
        r, s = roll.get(name), summary.get(name)
        st['parentName'] = (r or {}).get('parent') or (s or {}).get('parent') or ''
        st['dob']        = (r or {}).get('dob')
        st['contact']    = (r or {}).get('contact') or (s or {}).get('contact') or None
        st['address']    = (r or {}).get('address') or None
        st['rollNumber'] = (r or {}).get('roll') or None
        st['registrationDate'] = (s or {}).get('regDate')
        if not st['monthlyFee'] and s: st['monthlyFee'] = s['monthlyFee']
        if name in CLASS_OVERRIDE: st['class'] = CLASS_OVERRIDE[name]
        st['reviewNote'] = NEEDS_REVIEW.get(name)
        st.pop('_hasRows', None)

    return {'session': SESSION,
            'students': sorted(students.values(), key=lambda x: (x['class'], x['name'])),
            'payments': payments,
            'transport': parse_transport(), 'cctv': parse_cctv(),
            'expenses': parse_expenses(), 'campaigns': parse_campaigns(),
            'warnings': warnings}

if __name__ == '__main__':
    data = build()
    out = sys.argv[1] if len(sys.argv) > 1 else 'scripts/etl/dataset.json'
    with open(out, 'w') as f: json.dump(data, f, indent=1)
    cnt = collections.Counter(s['class'] for s in data['students'])
    print(f'students {len(data["students"])}  {dict(cnt)}')
    print(f'payments {len(data["payments"])}  transport {len(data["transport"])}  '
          f'cctv {len(data["cctv"])}  expenses {len(data["expenses"])}  campaigns {len(data["campaigns"])}')
    pc = collections.Counter(p['feeType'] for p in data['payments'])
    print('payments by type:', dict(pc))
    print(f'total collected: {sum(p["amount"] for p in data["payments"]):,.0f}')
    for w in data['warnings']: print('  WARN:', w)
    print('wrote', out)
