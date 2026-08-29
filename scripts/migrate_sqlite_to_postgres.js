const sqlite3 = require('sqlite3').verbose();
const { PrismaClient } = require('@prisma/client');

async function migrate() {
  const prisma = new PrismaClient();
  const db = new sqlite3.Database('prisma/dev.db');

  console.log('Connecting to PostgreSQL database and checking connection...');
  await prisma.$connect();
  console.log('Connected to PostgreSQL successfully!');

  // Helper to get all rows from sqlite table
  const getRows = (sql) => new Promise((resolve, reject) => {
    db.all(sql, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

  console.log('Clearing existing data in PostgreSQL...');
  await prisma.payment.deleteMany();
  await prisma.transportPayment.deleteMany();
  await prisma.transportStudent.deleteMany();
  await prisma.cCTVPayment.deleteMany();
  await prisma.cCTVStudent.deleteMany();
  await prisma.dayCarePayment.deleteMany();
  await prisma.dayCareStudent.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.staffAttendance.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.student.deleteMany();
  await prisma.settings.deleteMany();

  // 1. Settings
  const settingsRows = await getRows('SELECT * FROM Settings');
  for (const s of settingsRows) {
    await prisma.settings.create({
      data: {
        id: s.id,
        currentSession: s.currentSession,
        schoolName: s.schoolName,
        sessionStart: s.sessionStart,
        sessionEnd: s.sessionEnd
      }
    });
  }
  console.log(`Migrated ${settingsRows.length} settings.`);

  // 2. Students
  const studentRows = await getRows('SELECT * FROM Student');
  for (const st of studentRows) {
    await prisma.student.create({
      data: {
        id: st.id,
        name: st.name,
        parentName: st.parentName || '',
        dob: st.dob,
        registrationDate: st.registrationDate,
        contact: st.contact,
        address: st.address,
        class: st.class,
        session: st.session,
        isActive: Boolean(st.isActive),
        registrationFee: st.registrationFee || 0,
        annualFee: st.annualFee || 0,
        annualFeePaid: st.annualFeePaid || 0,
        monthlyFee: st.monthlyFee || 0,
        createdAt: new Date(st.createdAt),
        updatedAt: new Date(st.updatedAt)
      }
    });
  }
  console.log(`Migrated ${studentRows.length} students.`);

  // 3. Payments
  const paymentRows = await getRows('SELECT * FROM Payment');
  for (const p of paymentRows) {
    await prisma.payment.create({
      data: {
        id: p.id,
        studentId: p.studentId,
        receiptNo: p.receiptNo,
        date: p.date,
        feeType: p.feeType,
        month: p.month,
        amount: p.amount,
        session: p.session,
        createdAt: new Date(p.createdAt)
      }
    });
  }
  console.log(`Migrated ${paymentRows.length} payments.`);

  // 4. Transport Students & Payments
  const tsRows = await getRows('SELECT * FROM TransportStudent');
  for (const ts of tsRows) {
    await prisma.transportStudent.create({
      data: {
        id: ts.id,
        studentId: ts.studentId,
        route: ts.route,
        monthlyFee: ts.monthlyFee,
        startDate: ts.startDate
      }
    });
  }
  console.log(`Migrated ${tsRows.length} transport students.`);

  const tpRows = await getRows('SELECT * FROM TransportPayment');
  for (const tp of tpRows) {
    await prisma.transportPayment.create({
      data: {
        id: tp.id,
        transportStudentId: tp.transportStudentId,
        month: tp.month,
        amountReceived: tp.amountReceived,
        balance: tp.balance,
        session: tp.session,
        receiptNo: tp.receiptNo,
        date: tp.date,
        createdAt: new Date(tp.createdAt)
      }
    });
  }
  console.log(`Migrated ${tpRows.length} transport payments.`);

  // 5. CCTV
  const cctvRows = await getRows('SELECT * FROM CCTVStudent');
  for (const c of cctvRows) {
    await prisma.cCTVStudent.create({
      data: {
        id: c.id,
        studentId: c.studentId,
        installDate: c.installDate,
        monthlyRate: c.monthlyRate
      }
    });
  }
  console.log(`Migrated ${cctvRows.length} CCTV students.`);

  const cctvPayRows = await getRows('SELECT * FROM CCTVPayment');
  for (const cp of cctvPayRows) {
    await prisma.cCTVPayment.create({
      data: {
        id: cp.id,
        cctvStudentId: cp.cctvStudentId,
        month: cp.month,
        amountReceived: cp.amountReceived,
        balance: cp.balance,
        session: cp.session,
        createdAt: new Date(cp.createdAt)
      }
    });
  }
  console.log(`Migrated ${cctvPayRows.length} CCTV payments.`);

  // 6. Day Care
  const dcRows = await getRows('SELECT * FROM DayCareStudent');
  for (const d of dcRows) {
    await prisma.dayCareStudent.create({
      data: {
        id: d.id,
        studentId: d.studentId,
        monthlyRate: d.monthlyRate
      }
    });
  }
  console.log(`Migrated ${dcRows.length} Day Care students.`);

  const dcPayRows = await getRows('SELECT * FROM DayCarePayment');
  for (const dp of dcPayRows) {
    await prisma.dayCarePayment.create({
      data: {
        id: dp.id,
        dayCareStudentId: dp.dayCareStudentId,
        month: dp.month,
        amountReceived: dp.amountReceived,
        balance: dp.balance,
        session: dp.session,
        createdAt: new Date(dp.createdAt)
      }
    });
  }
  console.log(`Migrated ${dcPayRows.length} Day Care payments.`);

  // 7. Expenses
  const expRows = await getRows('SELECT * FROM Expense');
  for (const e of expRows) {
    await prisma.expense.create({
      data: {
        id: e.id,
        type: e.type,
        category: e.category,
        description: e.description,
        amount: e.amount,
        actualAmount: e.actualAmount,
        month: e.month,
        session: e.session,
        createdAt: new Date(e.createdAt),
        updatedAt: new Date(e.updatedAt)
      }
    });
  }
  console.log(`Migrated ${expRows.length} expenses.`);

  // 8. Staff & Attendance
  const staffRows = await getRows('SELECT * FROM Staff');
  for (const stf of staffRows) {
    await prisma.staff.create({
      data: {
        id: stf.id,
        name: stf.name,
        role: stf.role,
        salary: stf.salary,
        perDayRate: stf.perDayRate,
        createdAt: new Date(stf.createdAt),
        updatedAt: new Date(stf.updatedAt)
      }
    });
  }
  console.log(`Migrated ${staffRows.length} staff.`);

  const attRows = await getRows('SELECT * FROM StaffAttendance');
  for (const att of attRows) {
    await prisma.staffAttendance.create({
      data: {
        id: att.id,
        staffId: att.staffId,
        month: att.month,
        daysPresent: att.daysPresent,
        totalDays: att.totalDays,
        salaryPaid: att.salaryPaid,
        advancePaid: att.advancePaid,
        session: att.session,
        createdAt: new Date(att.createdAt)
      }
    });
  }
  console.log(`Migrated ${attRows.length} staff attendance records.`);

  db.close();
  await prisma.$disconnect();
  console.log('🎉 ALL DATA SUCCESSFULLY MIGRATED TO CLOUD POSTGRESQL!');
}

migrate().catch(e => {
  console.error('Migration failed:', e);
  process.exit(1);
});
