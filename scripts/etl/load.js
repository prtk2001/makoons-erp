#!/usr/bin/env node
/**
 * Load scripts/etl/dataset.json into Postgres.
 *
 *   node scripts/etl/load.js            # dry run, prints what it would do
 *   node scripts/etl/load.js --commit   # actually writes (wipes + rebuilds)
 *
 * Rebuilds students, payments, transport, CCTV, day care and expenses from the workbooks.
 * Staff and StaffAttendance are left untouched.
 */
const fs = require('fs');
const { newClient } = require('../lib/pgconn');

const COMMIT = process.argv.includes('--commit');
const data = JSON.parse(fs.readFileSync('scripts/etl/dataset.json', 'utf8'));
const SESSION = data.session;

// Match a transport/CCTV row to an imported student by canonical name.
const norm = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
const ALIAS = {
  wanya: 'wanyachahar', myrasingh: 'mayrasingh', gauri: 'gauriyadav',
  mokshika: 'mokshikasingh', atharv: 'atharv', krishiv: 'krishivgupta',
  gaurikkulsreshtha: 'gaurikkulshrestha', shivaaydixit: 'shivaydixit',
  jiyanshkumar: 'jiyansh', ritrikandolia: 'ritrikaindolia', vayuagrawal: 'vayuagarwal',
  prathvik: 'prithvikdhama', chitransh: 'chitranshupadhyay', kartik: 'kartikpratapsingh',
};
const key = (n) => { const k = norm(n); return ALIAS[k] || k; };

async function main() {
  const c = await newClient();
  await c.connect();

  // --- schema additions (idempotent) -----------------------------------------
  const ddl = [
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "rollNumber" TEXT`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "leftDate" TEXT`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "leftReason" TEXT`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "reviewNote" TEXT`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "waiverType" TEXT NOT NULL DEFAULT 'none'`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "waiverValue" DOUBLE PRECISION NOT NULL DEFAULT 0`,
    `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "waiverScope" TEXT NOT NULL DEFAULT 'monthly'`,
    `ALTER TABLE "Staff" ADD COLUMN IF NOT EXISTS "contact" TEXT`,
    `ALTER TABLE "Staff" ADD COLUMN IF NOT EXISTS "joinDate" TEXT`,
    `ALTER TABLE "Staff" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "Staff" ADD COLUMN IF NOT EXISTS "leftDate" TEXT`,
    `ALTER TABLE "Staff" ADD COLUMN IF NOT EXISTS "leftReason" TEXT`,
    `CREATE TABLE IF NOT EXISTS "StudentAttendance" (
       "id" SERIAL PRIMARY KEY,
       "studentId" INTEGER NOT NULL REFERENCES "Student"("id") ON DELETE CASCADE,
       "date" TEXT NOT NULL, "status" TEXT NOT NULL, "note" TEXT,
       "session" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "StudentAttendance_studentId_date_key"
       ON "StudentAttendance"("studentId","date")`,
    `CREATE INDEX IF NOT EXISTS "StudentAttendance_date_idx" ON "StudentAttendance"("date")`,
  ];

  if (!COMMIT) {
    console.log('DRY RUN — nothing will be written. Re-run with --commit to apply.\n');
    console.log(`schema statements: ${ddl.length}`);
    console.log(`students:   ${data.students.length}`);
    console.log(`payments:   ${data.payments.length}`);
    console.log(`transport:  ${data.transport.length}`);
    console.log(`cctv:       ${data.cctv.length}`);
    console.log(`expenses:   ${data.expenses.length} fixed + ${data.campaigns.length} one-time`);
    const cur = await c.query('SELECT count(*)::int n FROM "Student"');
    console.log(`\nwould DELETE ${cur.rows[0].n} existing students (and their payments) for session ${SESSION}`);
    await c.end();
    return;
  }

  console.log('applying schema changes...');
  for (const q of ddl) await c.query(q);

  await c.query('BEGIN');
  try {
    console.log('clearing session data...');
    for (const t of ['StudentAttendance','TransportPayment','TransportStudent','CCTVPayment',
                     'CCTVStudent','DayCarePayment','DayCareStudent','Payment','Student'])
      await c.query(`DELETE FROM "${t}"`);
    await c.query(`DELETE FROM "Expense" WHERE "session" = $1`, [SESSION]);

    // --- students -------------------------------------------------------------
    const idOf = new Map();
    for (const s of data.students) {
      const r = await c.query(
        `INSERT INTO "Student"
           ("name","parentName","dob","registrationDate","contact","address","class","session",
            "rollNumber","isActive","registrationFee","annualFee","annualFeePaid","monthlyFee",
            "feeWaiver","reviewNote","createdAt","updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10,$11,$12,$13,false,$14,NOW(),NOW())
         RETURNING id`,
        [s.name, s.parentName || '', s.dob, s.registrationDate, s.contact, s.address,
         s.class, s.session, s.rollNumber, s.registrationFee, s.annualFee,
         s.annualFeePaid, s.monthlyFee, s.reviewNote]);
      idOf.set(key(s.name), r.rows[0].id);
    }
    console.log(`inserted ${idOf.size} students`);

    // --- payments -------------------------------------------------------------
    let np = 0;
    for (const p of data.payments) {
      const sid = idOf.get(key(p._s));
      if (!sid) throw new Error(`payment references unknown student ${p._s}`);
      await c.query(
        `INSERT INTO "Payment" ("studentId","receiptNo","date","feeType","month","amount","session","createdAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
        [sid, p.receiptNo, p.date || '', p.feeType, p.month, p.amount, p.session]);
      np++;
    }
    console.log(`inserted ${np} payments`);

    // --- transport ------------------------------------------------------------
    let nt = 0, ntp = 0, unmatchedT = [];
    for (const t of data.transport) {
      const sid = idOf.get(key(t.name));
      if (!sid) { unmatchedT.push(t.name); continue; }
      const r = await c.query(
        `INSERT INTO "TransportStudent" ("studentId","route","monthlyFee","startDate")
         VALUES ($1,NULL,$2,$3) RETURNING id`, [sid, t.monthlyFee, t.startDate]);
      nt++;
      for (const [m, v] of Object.entries(t.months)) {
        await c.query(
          `INSERT INTO "TransportPayment"
             ("transportStudentId","month","amountReceived","balance","session","createdAt")
           VALUES ($1,$2,$3,$4,$5,NOW())`, [r.rows[0].id, m, v.received, v.balance, SESSION]);
        ntp++;
      }
    }
    console.log(`inserted ${nt} transport students, ${ntp} transport payments`);
    if (unmatchedT.length) console.log(`  unmatched transport rows (left school?): ${unmatchedT.join(', ')}`);

    // --- cctv -----------------------------------------------------------------
    let nc = 0, ncp = 0, unmatchedC = [];
    for (const t of data.cctv) {
      const sid = idOf.get(key(t.name));
      if (!sid) { unmatchedC.push(t.name); continue; }
      const r = await c.query(
        `INSERT INTO "CCTVStudent" ("studentId","installDate","monthlyRate")
         VALUES ($1,$2,$3) RETURNING id`, [sid, t.installDate, t.monthlyRate]);
      nc++;
      for (const [m, v] of Object.entries(t.months)) {
        await c.query(
          `INSERT INTO "CCTVPayment" ("cctvStudentId","month","amountReceived","balance","session","createdAt")
           VALUES ($1,$2,$3,$4,$5,NOW())`, [r.rows[0].id, m, v.received, v.balance, SESSION]);
        ncp++;
      }
    }
    console.log(`inserted ${nc} CCTV students, ${ncp} CCTV payments`);
    if (unmatchedC.length) console.log(`  unmatched CCTV rows: ${unmatchedC.join(', ')}`);

    // --- expenses -------------------------------------------------------------
    let ne = 0;
    for (const e of data.expenses) {
      await c.query(
        `INSERT INTO "Expense" ("type","category","description","amount","actualAmount","month","session","createdAt","updatedAt")
         VALUES ('fixed',$1,NULL,$2,$3,NULL,$4,NOW(),NOW())`,
        [e.category, e.amount, e.actualAmount, SESSION]); ne++;
    }
    for (const e of data.campaigns) {
      await c.query(
        `INSERT INTO "Expense" ("type","category","description","amount","actualAmount","month","session","createdAt","updatedAt")
         VALUES ('one_time',$1,'Advertising / publicity campaign',$2,$2,NULL,$3,NOW(),NOW())`,
        [e.category, e.amount, SESSION]); ne++;
    }
    console.log(`inserted ${ne} expenses`);

    await c.query('COMMIT');
    console.log('\nCOMMITTED');
  } catch (e) {
    await c.query('ROLLBACK');
    console.error('ROLLED BACK:', e.message);
    process.exitCode = 1;
  }
  await c.end();
}
main();
