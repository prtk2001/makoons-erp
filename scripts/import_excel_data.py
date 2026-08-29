import xlrd
import sqlite3
import datetime
import os
import time
import re

DB_PATH = 'prisma/dev.db'
DATA_DIR = 'data'
SESSION = '2026-27'

def clean_str(val):
    if val is None:
        return ''
    s = str(val).strip()
    if s.endswith('.0') and s[:-2].isdigit():
        s = s[:-2]
    return s

def clean_contact(val):
    if val is None:
        return ''
    s = str(val).strip()
    if s.endswith('.0'):
        s = s[:-2]
    return s.strip()

def excel_date(val):
    if not val:
        return None
    if isinstance(val, (int, float)):
        try:
            dt = datetime.datetime(1899, 12, 30) + datetime.timedelta(days=float(val))
            return dt.strftime('%Y-%m-%d')
        except:
            return None
    val_str = str(val).strip()
    for fmt in ('%d.%m.%Y', '%d-%m-%Y', '%Y-%m-%d', '%d/%m/%Y'):
        try:
            dt = datetime.datetime.strptime(val_str, fmt)
            return dt.strftime('%Y-%m-%d')
        except:
            pass
    return val_str if val_str else None

def clean_float(val):
    if val is None or val == '':
        return 0.0
    try:
        return float(val)
    except:
        return 0.0

def normalize_name(n):
    if not n:
        return ''
    n = str(n).strip()
    if n.endswith('.0'):
        n = n[:-2]
    n = ' '.join(n.split())
    
    # Comprehensive normalization dictionary for variations found across sheets
    norm_map = {
        'vayu agrawal': 'Vayu Agarwal',
        'vayu agarwal': 'Vayu Agarwal',
        'gaurik kulsreshtha': 'Gaurik Kulshrestha',
        'gaurik kulshrestha': 'Gaurik Kulshrestha',
        'shivaay dixit': 'Shivay Dixit',
        'shivay dixit': 'Shivay Dixit',
        'yuvansh sharma': 'Yuvaansh Sharma',
        'yuvaansh sharma': 'Yuvaansh Sharma',
        'naksha parasher': 'Naksha Parashar',
        'naksha parashar': 'Naksha Parashar',
        'hradyansh singh bhadauria': 'Hradayansh Bhadauria',
        'hradayansh bhadauria': 'Hradayansh Bhadauria',
        'mohd aatif': 'Mohammad Aatif',
        'mohammad aatif': 'Mohammad Aatif',
        'rudradev chahar': 'Rudra Dev Chahar',
        'rudra dev chahar': 'Rudra Dev Chahar',
        'mayra singh': 'Myra Singh',
        'myra singh': 'Myra Singh',
        'mokshika': 'Mokshika Singh',
        'mokshika singh': 'Mokshika Singh',
        'chitransh': 'Chitransh Upadhyay',
        'chitransh upadhyay': 'Chitransh Upadhyay',
        'aditya singhtomar': 'Aditya Singh Tomar',
        'aditya singh tomar': 'Aditya Singh Tomar',
        'keshavi bhardwaj': 'Keshavi Upadhyay',
        'keshavi upadhyay': 'Keshavi Upadhyay',
        'mridul jindal': 'Abhimanyu Jindal',
        'abhimanyu': 'Abhimanyu Jindal',
        'tanush upadhyay': 'Tanush Upadhyay',
        'atharv': 'Atharv',
        'atharv chahar': 'Atharv Chahar',
        'kartik': 'Kartik Tomar',
        'kartik tomar': 'Kartik Tomar',
        'kartik pratap singh': 'Kartik Pratap Singh',
        'kartik sharma': 'Kartik Sharma',
        'rishank': 'Rishank',
        'jiyansh': 'Jiyansh Kumar',
        'jiyansh kumar': 'Jiyansh Kumar',
        'shantanu': 'Shantanu',
        'gauri': 'Gauri',
        'navya': 'Navya',
        'yuvan': 'Yuvan',
        'krishiv': 'Krishiv',
        'krishiv gupta': 'Krishiv Gupta',
        'prateek chaudhary': 'Prateek Chaudhary',
        'parthvi yadav': 'Parthvi Yadav',
        'vamika nauhwar': 'Vamika Nauhwar',
        'viraj tyagi': 'Viraj Tyagi',
        'princy kushwah': 'Princy Kushwah',
        'apurva kushwah': 'Apurva Kushwah',
        'sarthak dubey': 'Sarthak Dubey',
        'mohil': 'Mohil',
        'wanya chahar': 'Wanya Chahar',
        'aarvik chahar': 'Aarvik Chahar',
    }
    low = n.lower()
    return norm_map.get(low, n)

def is_valid_student_name(n):
    if not n:
        return False
    n_str = str(n).strip()
    if not n_str:
        return False
    try:
        float(n_str)
        return False
    except:
        pass
    if n_str in ['Name of student', 'PLAY GROUP', 'NURSERY', 'JR KG', 'SR KG', 'TODDLER', 'JR. KG', 'SR. KG', 'Todler', 'Playgroup', 'Total', 'Receipt', 'Deduction', 'Gupta']:
        return False
    if any(n_str.startswith(x) for x in ['Sr No', 'Receipt', 'Total', 'Monthly fees', 'Jan', 'Feb', 'Mar', 'Apr', 'May', '0.0']):
        return False
    if len(n_str) < 3:
        return False
    return True

def run_import():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    now_ts = int(time.time() * 1000)

    print("Clearing existing data...")
    cursor.execute("DELETE FROM Payment")
    cursor.execute("DELETE FROM TransportPayment")
    cursor.execute("DELETE FROM TransportStudent")
    cursor.execute("DELETE FROM CCTVPayment")
    cursor.execute("DELETE FROM CCTVStudent")
    cursor.execute("DELETE FROM DayCarePayment")
    cursor.execute("DELETE FROM DayCareStudent")
    cursor.execute("DELETE FROM Expense")
    cursor.execute("DELETE FROM StaffAttendance")
    cursor.execute("DELETE FROM Staff")
    cursor.execute("DELETE FROM Student")
    cursor.execute("DELETE FROM Settings")

    # 1. Initialize Settings
    cursor.execute("""
        INSERT INTO Settings (id, currentSession, schoolName, sessionStart, sessionEnd)
        VALUES (1, ?, 'Makoons', 'April', 'March')
    """, (SESSION,))

    students_map = {} # normalized_name.lower() -> student ID
    
    fee_file = os.path.join(DATA_DIR, 'Fee details 2026-27.xls')
    wb_master = xlrd.open_workbook(fee_file)

    # 2. First pass: Collect all student personal details from 'data of students'
    dir_details = {}
    if 'data of students' in wb_master.sheet_names():
        sh_dir = wb_master.sheet_by_name('data of students')
        for r in range(sh_dir.nrows):
            raw_n = str(sh_dir.cell_value(r, 1)).strip()
            if is_valid_student_name(raw_n):
                norm_n = normalize_name(raw_n)
                parent = clean_name_str(sh_dir.cell_value(r, 2))
                reg_dt = excel_date(sh_dir.cell_value(r, 3))
                dob_dt = excel_date(sh_dir.cell_value(r, 4))
                contact = clean_contact(sh_dir.cell_value(r, 5))
                address = clean_str(sh_dir.cell_value(r, 6))

                dir_details[norm_n.lower()] = {
                    'name': norm_n,
                    'parent': parent,
                    'reg_date': reg_dt,
                    'dob': dob_dt,
                    'contact': contact,
                    'address': address
                }

    # 3. Read Master 'Fee summary' to establish the definitive list of students by Class
    sh_fee = wb_master.sheet_by_name('Fee summary')
    cur_cls = 'Toddler'
    student_count = 0

    for r in range(sh_fee.nrows):
        row_txt = ' '.join(str(sh_fee.cell_value(r, c)) for c in range(sh_fee.ncols)).upper()
        if 'TODLER' in row_txt or 'TODDLER' in row_txt: cur_cls = 'Toddler'
        elif 'PLAYGROUP' in row_txt or 'PLAY GROUP' in row_txt: cur_cls = 'Play Group'
        elif 'NURSERY' in row_txt: cur_cls = 'Nursery'
        elif 'JR KG' in row_txt or 'JR. KG' in row_txt: cur_cls = 'Jr KG'
        elif 'SR. KG' in row_txt or 'SR KG' in row_txt or 'SENIOR' in row_txt: cur_cls = 'Sr KG'
        elif 'DEDUCTION' in row_txt: break

        raw_n = str(sh_fee.cell_value(r, 1)).strip()
        if is_valid_student_name(raw_n):
            norm_n = normalize_name(raw_n)
            key = norm_n.lower()

            if key not in students_map:
                # Merge with directory details if available
                details = dir_details.get(key, {})
                parent = details.get('parent') or clean_name_str(sh_fee.cell_value(r, 2))
                reg_dt = details.get('reg_date') or excel_date(sh_fee.cell_value(r, 4))
                dob_dt = details.get('dob')
                contact = details.get('contact') or clean_contact(sh_fee.cell_value(r, 5))
                address = details.get('address') or ''

                reg_fee = clean_float(sh_fee.cell_value(r, 6)) if sh_fee.ncols > 6 else 0.0
                ann_fee = clean_float(sh_fee.cell_value(r, 8)) if sh_fee.ncols > 8 else 0.0
                ann_paid = clean_float(sh_fee.cell_value(r, 7)) if sh_fee.ncols > 7 else 0.0

                cursor.execute("""
                    INSERT INTO Student (name, parentName, dob, registrationDate, contact, address, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 0, ?, ?)
                """, (norm_n, parent, dob_dt, reg_dt, contact, address, cur_cls, SESSION, reg_fee, ann_fee, ann_paid, now_ts, now_ts))

                sid = cursor.lastrowid
                students_map[key] = sid
                student_count += 1

    # Also add any students from 'data of students' who weren't in Fee summary
    for key, d in dir_details.items():
        if key not in students_map:
            cursor.execute("""
                INSERT INTO Student (name, parentName, dob, registrationDate, contact, address, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                VALUES (?, ?, ?, ?, ?, ?, 'Nursery', ?, 1, 0, 0, 0, 0, ?, ?)
            """, (d['name'], d['parent'], d['dob'], d['reg_date'], d['contact'], d['address'], SESSION, now_ts, now_ts))
            sid = cursor.lastrowid
            students_map[key] = sid
            student_count += 1

    print(f"Created {student_count} unique student records (deduplicated).")

    # 4. Import Individual Class Fee Ledgers & Payments
    class_files = [
        ('Play Group', 'students details PG.xls', 'PG fees'),
        ('Nursery', 'students details Nursery.xls', 'Nursery fees'),
        ('Jr KG', 'students details Jr KG.xls', 'Monthly fees Nursery'),
        ('Sr KG', 'students details SR KG.xls', 'Monthly fees update'),
    ]

    total_payments = 0

    for cls_name, fname, sname in class_files:
        fpath = os.path.join(DATA_DIR, fname)
        if not os.path.exists(fpath):
            continue
        wb_cls = xlrd.open_workbook(fpath)
        sh_cls = wb_cls.sheet_by_name(sname) if sname in wb_cls.sheet_names() else wb_cls.sheet_by_index(0)

        r = 0
        while r < sh_cls.nrows:
            # Check cells across c6..c10 for student name
            candidates = [
                str(sh_cls.cell_value(r, c)).strip()
                for c in (9, 10, 8, 6, 7) if sh_cls.ncols > c
            ]
            stud_raw = next((c for c in candidates if is_valid_student_name(c)), '')

            if stud_raw:
                norm_n = normalize_name(stud_raw)
                key = norm_n.lower()
                
                # Lookup student ID or find best match
                sid = students_map.get(key)
                if not sid:
                    for k, s_id in students_map.items():
                        if k == key or k.startswith(key + ' ') or key.startswith(k + ' '):
                            sid = s_id
                            break
                if not sid:
                    # Only create if it's genuinely a new valid student
                    cursor.execute("""
                        INSERT INTO Student (name, parentName, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                        VALUES (?, '', ?, ?, 1, 0, 0, 0, 0, ?, ?)
                    """, (norm_n, cls_name, SESSION, now_ts, now_ts))
                    sid = cursor.lastrowid
                    students_map[key] = sid

                # Parse fee rows
                reg_fee = 0.0
                ann_fee = 0.0
                ann_paid = 0.0
                monthly_rate = 0.0

                data_row = r + 2
                while data_row < min(r + 25, sh_cls.nrows):
                    r_first = clean_str(sh_cls.cell_value(data_row, 0))
                    if 'Total' in r_first:
                        if sh_cls.ncols > 2 and clean_float(sh_cls.cell_value(data_row, 2)) > 0:
                            reg_fee = clean_float(sh_cls.cell_value(data_row, 2))
                        if sh_cls.ncols > 3 and clean_float(sh_cls.cell_value(data_row, 3)) > 0:
                            ann_fee = clean_float(sh_cls.cell_value(data_row, 3))
                        if sh_cls.ncols > 4 and clean_float(sh_cls.cell_value(data_row, 4)) > 0:
                            ann_paid = clean_float(sh_cls.cell_value(data_row, 4))
                        if sh_cls.ncols > 6 and clean_float(sh_cls.cell_value(data_row, 6)) > 0:
                            monthly_rate = clean_float(sh_cls.cell_value(data_row, 6))
                        break

                    rcpt_no = clean_str(sh_cls.cell_value(data_row, 0))
                    dt_val = excel_date(sh_cls.cell_value(data_row, 1))

                    row_reg_fee = clean_float(sh_cls.cell_value(data_row, 2)) if sh_cls.ncols > 2 else 0.0
                    row_ann_fee = clean_float(sh_cls.cell_value(data_row, 3)) if sh_cls.ncols > 3 else 0.0
                    row_ann_paid = clean_float(sh_cls.cell_value(data_row, 4)) if sh_cls.ncols > 4 else 0.0
                    row_monthly_rate = clean_float(sh_cls.cell_value(data_row, 6)) if sh_cls.ncols > 6 else 0.0

                    if row_reg_fee > 0: reg_fee = row_reg_fee
                    if row_ann_fee > 0: ann_fee = row_ann_fee
                    if row_monthly_rate > 0: monthly_rate = row_monthly_rate

                    if rcpt_no and is_valid_receipt(rcpt_no) and dt_val:
                        if row_reg_fee > 0:
                            cursor.execute("""
                                INSERT INTO Payment (studentId, receiptNo, date, feeType, amount, session, createdAt)
                                VALUES (?, ?, ?, 'registration', ?, ?, ?)
                            """, (sid, rcpt_no, dt_val, row_reg_fee, SESSION, now_ts))
                            total_payments += 1

                        if row_ann_paid > 0:
                            cursor.execute("""
                                INSERT INTO Payment (studentId, receiptNo, date, feeType, amount, session, createdAt)
                                VALUES (?, ?, ?, 'annual', ?, ?, ?)
                            """, (sid, rcpt_no, dt_val, row_ann_paid, SESSION, now_ts))
                            total_payments += 1

                        month_cols = [
                            (10, 'April'), (11, 'May'), (12, 'June'), (13, 'July'),
                            (14, 'August'), (15, 'September'), (16, 'October'), (17, 'November'),
                            (18, 'December'), (19, 'January'), (20, 'February'), (21, 'March')
                        ]
                        for c_idx, m_name in month_cols:
                            if sh_cls.ncols > c_idx:
                                m_amt = clean_float(sh_cls.cell_value(data_row, c_idx))
                                if m_amt > 0:
                                    cursor.execute("""
                                        INSERT INTO Payment (studentId, receiptNo, date, feeType, month, amount, session, createdAt)
                                        VALUES (?, ?, ?, 'monthly', ?, ?, ?, ?)
                                    """, (sid, rcpt_no, dt_val, m_name, m_amt, SESSION, now_ts))
                                    total_payments += 1

                        if sh_cls.ncols > 23:
                            sum_u = clean_float(sh_cls.cell_value(data_row, 23))
                            if sum_u > 0:
                                cursor.execute("""
                                    INSERT INTO Payment (studentId, receiptNo, date, feeType, amount, session, createdAt)
                                    VALUES (?, ?, ?, 'summer_uniform', ?, ?, ?)
                                """, (sid, rcpt_no, dt_val, sum_u, SESSION, now_ts))
                                total_payments += 1
                        if sh_cls.ncols > 24:
                            win_u = clean_float(sh_cls.cell_value(data_row, 24))
                            if win_u > 0:
                                cursor.execute("""
                                    INSERT INTO Payment (studentId, receiptNo, date, feeType, amount, session, createdAt)
                                    VALUES (?, ?, ?, 'winter_uniform', ?, ?, ?)
                                """, (sid, rcpt_no, dt_val, win_u, SESSION, now_ts))
                                total_payments += 1

                    data_row += 1

                # Update student rate & annual amounts
                cursor.execute("""
                    UPDATE Student
                    SET registrationFee = max(registrationFee, ?),
                        annualFee = max(annualFee, ?),
                        annualFeePaid = max(annualFeePaid, ?),
                        monthlyFee = max(monthlyFee, ?)
                    WHERE id = ?
                """, (reg_fee, ann_fee, ann_paid, monthly_rate, sid))

                r = data_row
            r += 1

    print(f"Imported {total_payments} student payments.")

    # 5. Import Transport Data
    sh_tr = wb_master.sheet_by_name('Transport summary')
    routes_dict = {}
    if 'Sheet1' in wb_master.sheet_names():
        sh_s1 = wb_master.sheet_by_name('Sheet1')
        for r in range(sh_s1.nrows):
            s1_name = normalize_name(sh_s1.cell_value(r, 1))
            s1_route = clean_str(sh_s1.cell_value(r, 3))
            if s1_name and s1_route:
                routes_dict[s1_name.lower()] = s1_route

    tr_student_count = 0
    tr_payment_count = 0

    month_cols_tr = [
        ('April', 6, 7), ('May', 8, 9), ('June', 10, 11), ('July', 12, 13),
        ('August', 14, 15), ('September', 16, 17), ('October', 18, 19), ('November', 20, 21),
        ('December', 22, 23), ('January', 24, 25), ('February', 26, 27), ('March', 28, 29)
    ]

    for r in range(5, sh_tr.nrows):
        raw_n = clean_str(sh_tr.cell_value(r, 2))
        if not is_valid_student_name(raw_n):
            continue
        norm_n = normalize_name(raw_n)
        key = norm_n.lower()

        sid = students_map.get(key)
        if not sid:
            for k, s_id in students_map.items():
                if k == key or k.startswith(key + ' ') or key.startswith(k + ' '):
                    sid = s_id
                    break
        if not sid:
            cursor.execute("""
                INSERT INTO Student (name, parentName, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                VALUES (?, ?, 'Nursery', ?, 1, 0, 0, 0, 0, ?, ?)
            """, (norm_n, clean_name_str(sh_tr.cell_value(r, 3)), SESSION, now_ts, now_ts))
            sid = cursor.lastrowid
            students_map[key] = sid

        m_fee = clean_float(sh_tr.cell_value(r, 5))
        reg_dt = excel_date(sh_tr.cell_value(r, 4))
        route = routes_dict.get(key, 'Route 1')

        cursor.execute("SELECT id FROM TransportStudent WHERE studentId = ?", (sid,))
        existing_ts = cursor.fetchone()
        if existing_ts:
            ts_id = existing_ts[0]
        else:
            cursor.execute("""
                INSERT INTO TransportStudent (studentId, route, monthlyFee, startDate)
                VALUES (?, ?, ?, ?)
            """, (sid, route, m_fee, reg_dt))
            ts_id = cursor.lastrowid
            tr_student_count += 1

        for m_name, c_recv, c_bal in month_cols_tr:
            if sh_tr.ncols > c_bal:
                recv = clean_float(sh_tr.cell_value(r, c_recv))
                bal = clean_float(sh_tr.cell_value(r, c_bal))
                if recv > 0 or bal > 0:
                    cursor.execute("""
                        INSERT INTO TransportPayment (transportStudentId, month, amountReceived, balance, session, createdAt)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, (ts_id, m_name, recv, bal, SESSION, now_ts))
                    tr_payment_count += 1

    print(f"Imported {tr_student_count} transport students and {tr_payment_count} transport payments.")

    # 6. Import CCTV Data
    sh_cctv = wb_master.sheet_by_name('CCTV')
    cctv_student_count = 0
    cctv_payment_count = 0

    month_cols_cctv = [
        ('April', 10, 11), ('May', 12, 13), ('June', 14, 15), ('July', 16, 17),
        ('August', 18, 19), ('September', 20, 21), ('October', 22, 23), ('November', 24, 25),
        ('December', 26, 27), ('January', 28, 29), ('February', 30, 31), ('March', 32, 33)
    ]

    for r in range(6, sh_cctv.nrows):
        raw_n = clean_str(sh_cctv.cell_value(r, 1))
        if not is_valid_student_name(raw_n):
            continue
        norm_n = normalize_name(raw_n)
        key = norm_n.lower()

        sid = students_map.get(key)
        if not sid:
            for k, s_id in students_map.items():
                if k == key or k.startswith(key + ' ') or key.startswith(k + ' '):
                    sid = s_id
                    break
        if not sid:
            cursor.execute("""
                INSERT INTO Student (name, parentName, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                VALUES (?, ?, 'Nursery', ?, 1, 0, 0, 0, 0, ?, ?)
            """, (norm_n, clean_name_str(sh_cctv.cell_value(r, 2)), SESSION, now_ts, now_ts))
            sid = cursor.lastrowid
            students_map[key] = sid

        rate = clean_float(sh_cctv.cell_value(r, 5)) or 200.0
        install_dt = excel_date(sh_cctv.cell_value(r, 4))

        cursor.execute("SELECT id FROM CCTVStudent WHERE studentId = ?", (sid,))
        existing_cctv = cursor.fetchone()
        if existing_cctv:
            cctv_id = existing_cctv[0]
        else:
            cursor.execute("""
                INSERT INTO CCTVStudent (studentId, installDate, monthlyRate)
                VALUES (?, ?, ?)
            """, (sid, install_dt, rate))
            cctv_id = cursor.lastrowid
            cctv_student_count += 1

        for m_name, c_recv, c_bal in month_cols_cctv:
            if sh_cctv.ncols > c_bal:
                recv = clean_float(sh_cctv.cell_value(r, c_recv))
                bal = clean_float(sh_cctv.cell_value(r, c_bal))
                if recv > 0 or bal > 0 or (recv != 0):
                    cursor.execute("""
                        INSERT INTO CCTVPayment (cctvStudentId, month, amountReceived, balance, session, createdAt)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, (cctv_id, m_name, recv, bal, SESSION, now_ts))
                    cctv_payment_count += 1

    print(f"Imported {cctv_student_count} CCTV students and {cctv_payment_count} CCTV payments.")

    # 7. Import Day Care Data
    sh_dc = wb_master.sheet_by_name('DAY CARE')
    dc_student_count = 0
    dc_payment_count = 0

    for r in range(5, sh_dc.nrows):
        raw_n = clean_str(sh_dc.cell_value(r, 1))
        if not is_valid_student_name(raw_n):
            continue
        norm_n = normalize_name(raw_n)
        key = norm_n.lower()

        sid = students_map.get(key)
        if not sid:
            for k, s_id in students_map.items():
                if k == key or k.startswith(key + ' ') or key.startswith(k + ' '):
                    sid = s_id
                    break
        if not sid:
            cursor.execute("""
                INSERT INTO Student (name, parentName, class, session, isActive, registrationFee, annualFee, annualFeePaid, monthlyFee, createdAt, updatedAt)
                VALUES (?, ?, 'Play Group', ?, 1, 0, 0, 0, 0, ?, ?)
            """, (norm_n, clean_name_str(sh_dc.cell_value(r, 2)), SESSION, now_ts, now_ts))
            sid = cursor.lastrowid
            students_map[key] = sid

        cursor.execute("SELECT id FROM DayCareStudent WHERE studentId = ?", (sid,))
        existing_dc = cursor.fetchone()
        if existing_dc:
            dc_id = existing_dc[0]
        else:
            cursor.execute("""
                INSERT INTO DayCareStudent (studentId, monthlyRate)
                VALUES (?, 1500)
            """, (sid,))
            dc_id = cursor.lastrowid
            dc_student_count += 1

        for m_name, c_recv, c_bal in month_cols_cctv:
            if sh_dc.ncols > c_bal:
                recv = clean_float(sh_dc.cell_value(r, c_recv))
                bal = clean_float(sh_dc.cell_value(r, c_bal))
                if recv > 0 or bal > 0 or (recv != 0):
                    cursor.execute("""
                        INSERT INTO DayCarePayment (dayCareStudentId, month, amountReceived, balance, session, createdAt)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, (dc_id, m_name, recv, bal, SESSION, now_ts))
                    dc_payment_count += 1

    print(f"Imported {dc_student_count} Day Care students and {dc_payment_count} Day Care payments.")

    # 8. Import Expenses (Fixed and One-Time)
    sh_exp = wb_master.sheet_by_name('Fixed monthly expenditures')
    exp_count = 0

    for r in range(3, 10):
        cat = clean_str(sh_exp.cell_value(r, 1))
        amt = clean_float(sh_exp.cell_value(r, 2))
        act_amt = clean_float(sh_exp.cell_value(r, 3))
        if cat and (amt > 0 or act_amt > 0):
            cursor.execute("""
                INSERT INTO Expense (type, category, amount, actualAmount, month, session, createdAt, updatedAt)
                VALUES ('fixed', ?, ?, ?, 'October', ?, ?, ?)
            """, (cat, amt, act_amt, SESSION, now_ts, now_ts))
            exp_count += 1

    for r in range(3, 8):
        cat = clean_str(sh_exp.cell_value(r, 5))
        amt = clean_float(sh_exp.cell_value(r, 6))
        if cat and amt > 0 and cat != 'Total':
            cursor.execute("""
                INSERT INTO Expense (type, category, description, amount, session, createdAt, updatedAt)
                VALUES ('one_time', ?, 'Marketing / Infrastructure', ?, ?, ?, ?)
            """, (cat, amt, SESSION, now_ts, now_ts))
            exp_count += 1

    print(f"Imported {exp_count} expense entries.")

    # 9. Import Staff and Attendance (Rows 3-12 only of Sheet4 to avoid template duplicate)
    sh_staff = wb_master.sheet_by_name('Sheet4')
    staff_count = 0
    att_count = 0

    for r in range(3, 13):
        st_name = clean_name_str(sh_staff.cell_value(r, 1))
        role = clean_name_str(sh_staff.cell_value(r, 2))
        if not st_name and role:
            st_name = f"{role} {clean_str(sh_staff.cell_value(r, 0))}"
        if not st_name or st_name in ['Name of the staff', 'Total']:
            continue

        salary = clean_float(sh_staff.cell_value(r, 3))
        day_rate = clean_float(sh_staff.cell_value(r, 4))
        actual_paid = clean_float(sh_staff.cell_value(r, 5))

        if salary > 0:
            cursor.execute("""
                INSERT INTO Staff (name, role, salary, perDayRate, createdAt, updatedAt)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (st_name, role, salary, day_rate, now_ts, now_ts))
            staff_id = cursor.lastrowid
            staff_count += 1

            days_present = int(clean_float(sh_staff.cell_value(r, 38))) if sh_staff.ncols > 38 and clean_float(sh_staff.cell_value(r, 38)) > 0 else 31
            cursor.execute("""
                INSERT INTO StaffAttendance (staffId, month, daysPresent, totalDays, salaryPaid, advancePaid, session, createdAt)
                VALUES (?, 'October', ?, 31, ?, 0, ?, ?)
            """, (staff_id, days_present, actual_paid, SESSION, now_ts))
            att_count += 1

    print(f"Imported {staff_count} unique staff members and {att_count} attendance records.")

    conn.commit()
    conn.close()
    print("ALL CLEAN DEDUPLICATED DATA IMPORTED SUCCESSFULLY!")

def clean_name_str(val):
    if not val: return ''
    s = str(val).strip()
    if s.endswith('.0'): s = s[:-2]
    return ' '.join(s.split())

def is_valid_receipt(r_str):
    if not r_str: return False
    if r_str in ['Receipt Number', 'Receipt', 'Total', '0.0']: return False
    return True

if __name__ == '__main__':
    run_import()
