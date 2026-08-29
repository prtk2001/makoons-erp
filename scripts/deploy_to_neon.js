const sqlite3 = require('sqlite3').verbose();
const { Client } = require('pg');

const pgClient = new Client({
  host: '52.72.123.251',
  port: 5432,
  user: 'neondb_owner',
  password: 'npg_IqCM6TW8hQtH',
  database: 'neondb',
  ssl: {
    rejectUnauthorized: false,
    servername: 'ep-billowing-snow-aqi58n3k-pooler.c-8.us-east-1.aws.neon.tech'
  }
});

const sqliteDb = new sqlite3.Database('prisma/dev.db');

const getSqliteRows = (sql) => new Promise((resolve, reject) => {
  sqliteDb.all(sql, [], (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

async function main() {
  console.log('Connecting to Neon PostgreSQL database...');
  await pgClient.connect();
  console.log('Connected to Neon PostgreSQL successfully!\n');

  console.log('Creating database schema (tables & constraints)...');

  await pgClient.query(`
    DROP TABLE IF EXISTS "StaffAttendance" CASCADE;
    DROP TABLE IF EXISTS "Staff" CASCADE;
    DROP TABLE IF EXISTS "Expense" CASCADE;
    DROP TABLE IF EXISTS "DayCarePayment" CASCADE;
    DROP TABLE IF EXISTS "DayCareStudent" CASCADE;
    DROP TABLE IF EXISTS "CCTVPayment" CASCADE;
    DROP TABLE IF EXISTS "CCTVStudent" CASCADE;
    DROP TABLE IF EXISTS "TransportPayment" CASCADE;
    DROP TABLE IF EXISTS "TransportStudent" CASCADE;
    DROP TABLE IF EXISTS "Payment" CASCADE;
    DROP TABLE IF EXISTS "Student" CASCADE;
    DROP TABLE IF EXISTS "Settings" CASCADE;

    CREATE TABLE "Settings" (
      "id" SERIAL PRIMARY KEY,
      "currentSession" TEXT NOT NULL DEFAULT '2026-27',
      "schoolName" TEXT NOT NULL DEFAULT 'Makoons',
      "sessionStart" TEXT NOT NULL DEFAULT 'April',
      "sessionEnd" TEXT NOT NULL DEFAULT 'March'
    );

    CREATE TABLE "Student" (
      "id" SERIAL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "parentName" TEXT NOT NULL,
      "dob" TEXT,
      "registrationDate" TEXT,
      "contact" TEXT,
      "address" TEXT,
      "class" TEXT NOT NULL,
      "session" TEXT NOT NULL,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "registrationFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "annualFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "annualFeePaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "monthlyFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE "Payment" (
      "id" SERIAL PRIMARY KEY,
      "studentId" INTEGER NOT NULL,
      "receiptNo" TEXT,
      "date" TEXT NOT NULL,
      "feeType" TEXT NOT NULL,
      "month" TEXT,
      "amount" DOUBLE PRECISION NOT NULL,
      "session" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "TransportStudent" (
      "id" SERIAL PRIMARY KEY,
      "studentId" INTEGER NOT NULL UNIQUE,
      "route" TEXT,
      "monthlyFee" DOUBLE PRECISION NOT NULL,
      "startDate" TEXT,
      CONSTRAINT "TransportStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "TransportPayment" (
      "id" SERIAL PRIMARY KEY,
      "transportStudentId" INTEGER NOT NULL,
      "month" TEXT NOT NULL,
      "amountReceived" DOUBLE PRECISION NOT NULL,
      "balance" DOUBLE PRECISION NOT NULL,
      "session" TEXT NOT NULL,
      "receiptNo" TEXT,
      "date" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "TransportPayment_transportStudentId_fkey" FOREIGN KEY ("transportStudentId") REFERENCES "TransportStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "CCTVStudent" (
      "id" SERIAL PRIMARY KEY,
      "studentId" INTEGER NOT NULL UNIQUE,
      "installDate" TEXT,
      "monthlyRate" DOUBLE PRECISION NOT NULL,
      CONSTRAINT "CCTVStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "CCTVPayment" (
      "id" SERIAL PRIMARY KEY,
      "cctvStudentId" INTEGER NOT NULL,
      "month" TEXT NOT NULL,
      "amountReceived" DOUBLE PRECISION NOT NULL,
      "balance" DOUBLE PRECISION NOT NULL,
      "session" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "CCTVPayment_cctvStudentId_fkey" FOREIGN KEY ("cctvStudentId") REFERENCES "CCTVStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "DayCareStudent" (
      "id" SERIAL PRIMARY KEY,
      "studentId" INTEGER NOT NULL UNIQUE,
      "monthlyRate" DOUBLE PRECISION NOT NULL,
      CONSTRAINT "DayCareStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "DayCarePayment" (
      "id" SERIAL PRIMARY KEY,
      "dayCareStudentId" INTEGER NOT NULL,
      "month" TEXT NOT NULL,
      "amountReceived" DOUBLE PRECISION NOT NULL,
      "balance" DOUBLE PRECISION NOT NULL,
      "session" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "DayCarePayment_dayCareStudentId_fkey" FOREIGN KEY ("dayCareStudentId") REFERENCES "DayCareStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE TABLE "Expense" (
      "id" SERIAL PRIMARY KEY,
      "type" TEXT NOT NULL,
      "category" TEXT NOT NULL,
      "description" TEXT,
      "amount" DOUBLE PRECISION NOT NULL,
      "actualAmount" DOUBLE PRECISION,
      "month" TEXT,
      "session" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE "Staff" (
      "id" SERIAL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "role" TEXT NOT NULL,
      "salary" DOUBLE PRECISION NOT NULL,
      "perDayRate" DOUBLE PRECISION NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE "StaffAttendance" (
      "id" SERIAL PRIMARY KEY,
      "staffId" INTEGER NOT NULL,
      "month" TEXT NOT NULL,
      "daysPresent" INTEGER NOT NULL,
      "totalDays" INTEGER NOT NULL,
      "salaryPaid" DOUBLE PRECISION NOT NULL,
      "advancePaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "session" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "StaffAttendance_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);
  console.log('Schema created successfully!\n');

  console.log('Fast batch migrating data into Neon PostgreSQL...');
  await pgClient.query('BEGIN');

  // 1. Settings
  const settings = await getSqliteRows('SELECT * FROM Settings');
  for (const s of settings) {
    await pgClient.query(
      `INSERT INTO "Settings" (id, "currentSession", "schoolName", "sessionStart", "sessionEnd") VALUES ($1, $2, $3, $4, $5)`,
      [s.id, s.currentSession, s.schoolName, s.sessionStart, s.sessionEnd]
    );
  }
  console.log(`✓ Migrated ${settings.length} settings record`);

  // 2. Students (Batch insert)
  const students = await getSqliteRows('SELECT * FROM Student');
  if (students.length > 0) {
    const values = [];
    const placeholders = [];
    let pIdx = 1;
    for (const st of students) {
      placeholders.push(`($${pIdx}, $${pIdx+1}, $${pIdx+2}, $${pIdx+3}, $${pIdx+4}, $${pIdx+5}, $${pIdx+6}, $${pIdx+7}, $${pIdx+8}, $${pIdx+9}, $${pIdx+10}, $${pIdx+11}, $${pIdx+12}, $${pIdx+13}, to_timestamp($${pIdx+14} / 1000.0), to_timestamp($${pIdx+15} / 1000.0))`);
      values.push(st.id, st.name, st.parentName || '', st.dob, st.registrationDate, st.contact, st.address, st.class, st.session, Boolean(st.isActive), st.registrationFee || 0, st.annualFee || 0, st.annualFeePaid || 0, st.monthlyFee || 0, st.createdAt, st.updatedAt);
      pIdx += 16;
    }
    await pgClient.query(`
      INSERT INTO "Student" (id, name, "parentName", dob, "registrationDate", contact, address, class, session, "isActive", "registrationFee", "annualFee", "annualFeePaid", "monthlyFee", "createdAt", "updatedAt")
      VALUES ${placeholders.join(', ')}
    `, values);
  }
  console.log(`✓ Migrated ${students.length} clean students`);

  // 3. Payments (Batch insert in chunks of 50)
  const payments = await getSqliteRows('SELECT * FROM Payment');
  const chunkSize = 50;
  for (let i = 0; i < payments.length; i += chunkSize) {
    const chunk = payments.slice(i, i + chunkSize);
    const values = [];
    const placeholders = [];
    let pIdx = 1;
    for (const p of chunk) {
      placeholders.push(`($${pIdx}, $${pIdx+1}, $${pIdx+2}, $${pIdx+3}, $${pIdx+4}, $${pIdx+5}, $${pIdx+6}, $${pIdx+7}, to_timestamp($${pIdx+8} / 1000.0))`);
      values.push(p.id, p.studentId, p.receiptNo, p.date, p.feeType, p.month, p.amount, p.session, p.createdAt);
      pIdx += 9;
    }
    await pgClient.query(`
      INSERT INTO "Payment" (id, "studentId", "receiptNo", date, "feeType", month, amount, session, "createdAt")
      VALUES ${placeholders.join(', ')}
    `, values);
  }
  console.log(`✓ Migrated ${payments.length} payment records`);

  // 4. Transport Students & Payments
  const transportStudents = await getSqliteRows('SELECT * FROM TransportStudent');
  for (const ts of transportStudents) {
    await pgClient.query(
      `INSERT INTO "TransportStudent" (id, "studentId", route, "monthlyFee", "startDate")
       VALUES ($1, $2, $3, $4, $5)`,
      [ts.id, ts.studentId, ts.route, ts.monthlyFee, ts.startDate]
    );
  }
  console.log(`✓ Migrated ${transportStudents.length} transport students`);

  const transportPayments = await getSqliteRows('SELECT * FROM TransportPayment');
  for (let i = 0; i < transportPayments.length; i += chunkSize) {
    const chunk = transportPayments.slice(i, i + chunkSize);
    const values = [];
    const placeholders = [];
    let pIdx = 1;
    for (const tp of chunk) {
      placeholders.push(`($${pIdx}, $${pIdx+1}, $${pIdx+2}, $${pIdx+3}, $${pIdx+4}, $${pIdx+5}, $${pIdx+6}, $${pIdx+7}, to_timestamp($${pIdx+8} / 1000.0))`);
      values.push(tp.id, tp.transportStudentId, tp.month, tp.amountReceived, tp.balance, tp.session, tp.receiptNo, tp.date, tp.createdAt);
      pIdx += 9;
    }
    await pgClient.query(`
      INSERT INTO "TransportPayment" (id, "transportStudentId", month, "amountReceived", balance, session, "receiptNo", date, "createdAt")
      VALUES ${placeholders.join(', ')}
    `, values);
  }
  console.log(`✓ Migrated ${transportPayments.length} transport payments`);

  // 5. CCTV Students & Payments
  const cctvStudents = await getSqliteRows('SELECT * FROM CCTVStudent');
  for (const c of cctvStudents) {
    await pgClient.query(
      `INSERT INTO "CCTVStudent" (id, "studentId", "installDate", "monthlyRate")
       VALUES ($1, $2, $3, $4)`,
      [c.id, c.studentId, c.installDate, c.monthlyRate]
    );
  }
  console.log(`✓ Migrated ${cctvStudents.length} CCTV students`);

  const cctvPayments = await getSqliteRows('SELECT * FROM CCTVPayment');
  for (const cp of cctvPayments) {
    await pgClient.query(
      `INSERT INTO "CCTVPayment" (id, "cctvStudentId", month, "amountReceived", balance, session, "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7 / 1000.0))`,
      [cp.id, cp.cctvStudentId, cp.month, cp.amountReceived, cp.balance, cp.session, cp.createdAt]
    );
  }
  console.log(`✓ Migrated ${cctvPayments.length} CCTV payments`);

  // 6. Day Care Students & Payments
  const dcStudents = await getSqliteRows('SELECT * FROM DayCareStudent');
  for (const d of dcStudents) {
    await pgClient.query(
      `INSERT INTO "DayCareStudent" (id, "studentId", "monthlyRate")
       VALUES ($1, $2, $3)`,
      [d.id, d.studentId, d.monthlyRate]
    );
  }
  console.log(`✓ Migrated ${dcStudents.length} Day Care students`);

  const dcPayments = await getSqliteRows('SELECT * FROM DayCarePayment');
  for (const dp of dcPayments) {
    await pgClient.query(
      `INSERT INTO "DayCarePayment" (id, "dayCareStudentId", month, "amountReceived", balance, session, "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7 / 1000.0))`,
      [dp.id, dp.dayCareStudentId, dp.month, dp.amountReceived, dp.balance, dp.session, dp.createdAt]
    );
  }
  console.log(`✓ Migrated ${dcPayments.length} Day Care payments`);

  // 7. Expenses
  const expenses = await getSqliteRows('SELECT * FROM Expense');
  for (const e of expenses) {
    await pgClient.query(
      `INSERT INTO "Expense" (id, type, category, description, amount, "actualAmount", month, session, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, to_timestamp($9 / 1000.0), to_timestamp($10 / 1000.0))`,
      [e.id, e.type, e.category, e.description, e.amount, e.actualAmount, e.month, e.session, e.createdAt, e.updatedAt]
    );
  }
  console.log(`✓ Migrated ${expenses.length} expense entries`);

  // 8. Staff & Attendance
  const staff = await getSqliteRows('SELECT * FROM Staff');
  for (const stf of staff) {
    await pgClient.query(
      `INSERT INTO "Staff" (id, name, role, salary, "perDayRate", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), to_timestamp($7 / 1000.0))`,
      [stf.id, stf.name, stf.role, stf.salary, stf.perDayRate, stf.createdAt, stf.updatedAt]
    );
  }
  console.log(`✓ Migrated ${staff.length} staff members`);

  const attendance = await getSqliteRows('SELECT * FROM StaffAttendance');
  for (const att of attendance) {
    await pgClient.query(
      `INSERT INTO "StaffAttendance" (id, "staffId", month, "daysPresent", "totalDays", "salaryPaid", "advancePaid", session, "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, to_timestamp($9 / 1000.0))`,
      [att.id, att.staffId, att.month, att.daysPresent, att.totalDays, att.salaryPaid, att.advancePaid, att.session, att.createdAt]
    );
  }
  console.log(`✓ Migrated ${attendance.length} attendance records`);

  // Update sequences
  await pgClient.query(`
    SELECT setval(pg_get_serial_sequence('"Settings"', 'id'), COALESCE(MAX(id), 1)) FROM "Settings";
    SELECT setval(pg_get_serial_sequence('"Student"', 'id'), COALESCE(MAX(id), 1)) FROM "Student";
    SELECT setval(pg_get_serial_sequence('"Payment"', 'id'), COALESCE(MAX(id), 1)) FROM "Payment";
    SELECT setval(pg_get_serial_sequence('"TransportStudent"', 'id'), COALESCE(MAX(id), 1)) FROM "TransportStudent";
    SELECT setval(pg_get_serial_sequence('"TransportPayment"', 'id'), COALESCE(MAX(id), 1)) FROM "TransportPayment";
    SELECT setval(pg_get_serial_sequence('"CCTVStudent"', 'id'), COALESCE(MAX(id), 1)) FROM "CCTVStudent";
    SELECT setval(pg_get_serial_sequence('"CCTVPayment"', 'id'), COALESCE(MAX(id), 1)) FROM "CCTVPayment";
    SELECT setval(pg_get_serial_sequence('"DayCareStudent"', 'id'), COALESCE(MAX(id), 1)) FROM "DayCareStudent";
    SELECT setval(pg_get_serial_sequence('"DayCarePayment"', 'id'), COALESCE(MAX(id), 1)) FROM "DayCarePayment";
    SELECT setval(pg_get_serial_sequence('"Expense"', 'id'), COALESCE(MAX(id), 1)) FROM "Expense";
    SELECT setval(pg_get_serial_sequence('"Staff"', 'id'), COALESCE(MAX(id), 1)) FROM "Staff";
    SELECT setval(pg_get_serial_sequence('"StaffAttendance"', 'id'), COALESCE(MAX(id), 1)) FROM "StaffAttendance";
  `);
  console.log('✓ Auto-increment sequences synchronized');

  await pgClient.query('COMMIT');

  sqliteDb.close();
  await pgClient.end();
  console.log('\n🎉 ALL DATA SUCCESSFULLY DEPLOYED TO NEON POSTGRESQL CLOUD DATABASE!');
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
