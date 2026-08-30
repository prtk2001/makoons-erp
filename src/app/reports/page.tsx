import { prisma } from "@/lib/db";
import {
  MONTHS,
  computeFeeStatus,
  concessionFor,
  currentAcademicMonth,
  expenseAmountFor,
  getCurrentSession,
  monthsDueSoFar,
  serviceDues,
} from "@/lib/utils";
import { ReportsClient } from "@/components/reports-client";

export const metadata = {
  title: "Reports | Makoons ERP",
  description: "Monthly collection, dues, attendance and profit & loss",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = getCurrentSession();
  const due = monthsDueSoFar();
  const sessionStartYear = parseInt(session.slice(0, 4), 10);

  const [students, expenses, kitOrders, staff, salaryRecords, studentAttendance, staffAttendance] =
    await Promise.all([
      prisma.student.findMany({
        where: { session },
        select: {
          id: true, name: true, class: true, contact: true, parentName: true,
          isActive: true, monthlyFee: true, annualFee: true, annualFeePaid: true,
          feeWaiver: true, waiverType: true, waiverValue: true, waiverScope: true,
          payments: { select: { feeType: true, month: true, amount: true, date: true } },
          transportInfo: { select: { monthlyFee: true, startDate: true, route: true, waiverType: true, waiverValue: true, payments: { select: { month: true, amountReceived: true } } } },
          cctvInfo: { select: { monthlyRate: true, installDate: true, waiverType: true, waiverValue: true, payments: { select: { month: true, amountReceived: true } } } },
          dayCareInfo: { select: { monthlyRate: true, waiverType: true, waiverValue: true, payments: { select: { month: true, amountReceived: true } } } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.expense.findMany({ where: { session }, include: { monthly: true } }),
      prisma.kitOrder.findMany({ where: { session } }),
      prisma.staff.findMany({ select: { id: true, name: true, role: true, salary: true, isActive: true } }),
      prisma.staffAttendance.findMany({ where: { session }, select: { month: true, salaryPaid: true, advancePaid: true } }),
      prisma.studentAttendance.groupBy({ by: ["studentId", "status"], where: { session }, _count: { _all: true } }),
      prisma.staffDailyAttendance.groupBy({ by: ["staffId", "status"], where: { session }, _count: { _all: true } }),
    ]);

  const active = students.filter((s) => s.isActive);

  // ---- per-student dues: tuition and each service --------------------------
  const dues = active.map((s) => {
    const fee = computeFeeStatus(s);
    const transport = s.transportInfo
      ? serviceDues({ monthlyFee: s.transportInfo.monthlyFee, startDate: s.transportInfo.startDate, payments: s.transportInfo.payments, waiverType: s.transportInfo.waiverType, waiverValue: s.transportInfo.waiverValue })
      : null;
    const cctv = s.cctvInfo
      ? serviceDues({ monthlyFee: s.cctvInfo.monthlyRate, startDate: s.cctvInfo.installDate, payments: s.cctvInfo.payments, waiverType: s.cctvInfo.waiverType, waiverValue: s.cctvInfo.waiverValue })
      : null;
    const dayCare = s.dayCareInfo
      ? serviceDues({ monthlyFee: s.dayCareInfo.monthlyRate, startDate: null, payments: s.dayCareInfo.payments, waiverType: s.dayCareInfo.waiverType, waiverValue: s.dayCareInfo.waiverValue })
      : null;

    return {
      id: s.id,
      name: s.name,
      class: s.class,
      parentName: s.parentName,
      contact: s.contact,
      concessionLabel: fee.concession.label,
      tuition: {
        perMonth: fee.concession.effectiveMonthlyFee,
        unpaidMonths: fee.unpaidMonths,
        annualPending: fee.annualPending,
        pending: fee.pendingAmount,
      },
      transport: transport && {
        perMonth: transport.effectiveFee, route: s.transportInfo!.route,
        unpaidMonths: transport.unpaidMonths, pending: transport.pending,
      },
      cctv: cctv && { perMonth: cctv.effectiveFee, unpaidMonths: cctv.unpaidMonths, pending: cctv.pending },
      dayCare: dayCare && { perMonth: dayCare.effectiveFee, unpaidMonths: dayCare.unpaidMonths, pending: dayCare.pending },
      totalPending:
        fee.pendingAmount + (transport?.pending ?? 0) + (cctv?.pending ?? 0) + (dayCare?.pending ?? 0),
    };
  });

  // ---- month by month -------------------------------------------------------
  const monthly = MONTHS.map((month) => {
    const isDue = due.includes(month);

    const tuitionCollected = students.reduce(
      (a, s) => a + s.payments.filter((p) => p.feeType === "monthly" && p.month === month).reduce((b, p) => b + p.amount, 0), 0);
    const otherCollected = students.reduce(
      (a, s) => a + s.payments.filter((p) => p.feeType !== "monthly" && bucketMonth(p.date, sessionStartYear) === month).reduce((b, p) => b + p.amount, 0), 0);
    const transport = students.reduce(
      (a, s) => a + (s.transportInfo?.payments.filter((p) => p.month === month).reduce((b, p) => b + p.amountReceived, 0) ?? 0), 0);
    const cctv = students.reduce(
      (a, s) => a + (s.cctvInfo?.payments.filter((p) => p.month === month).reduce((b, p) => b + p.amountReceived, 0) ?? 0), 0);
    const dayCare = students.reduce(
      (a, s) => a + (s.dayCareInfo?.payments.filter((p) => p.month === month).reduce((b, p) => b + p.amountReceived, 0) ?? 0), 0);

    const expected = isDue ? active.reduce((a, s) => a + concessionFor(s).effectiveMonthlyFee, 0) : 0;

    // What is still owed for this specific month, split by category.
    const owed = isDue
      ? dues.reduce(
          (acc, d) => ({
            tuition: acc.tuition + (d.tuition.unpaidMonths.includes(month) ? d.tuition.perMonth : 0),
            transport: acc.transport + (d.transport?.unpaidMonths.includes(month) ? d.transport.perMonth : 0),
            cctv: acc.cctv + (d.cctv?.unpaidMonths.includes(month) ? d.cctv.perMonth : 0),
            dayCare: acc.dayCare + (d.dayCare?.unpaidMonths.includes(month) ? d.dayCare.perMonth : 0),
            students: acc.students + (
              d.tuition.unpaidMonths.includes(month) ||
              d.transport?.unpaidMonths.includes(month) ||
              d.cctv?.unpaidMonths.includes(month) ||
              d.dayCare?.unpaidMonths.includes(month) ? 1 : 0),
          }),
          { tuition: 0, transport: 0, cctv: 0, dayCare: 0, students: 0 }
        )
      : { tuition: 0, transport: 0, cctv: 0, dayCare: 0, students: 0 };

    // Kits are bought in bulk; the spend lands in the month of the order.
    const kitSpend = kitOrders
      .filter((k) => bucketMonth(k.date, sessionStartYear) === month)
      .reduce((a, k) => a + k.quantity * k.unitCost, 0);
    const spend = isDue
      ? expenses.reduce((a, e) => a + expenseAmountFor(e, month), 0) + kitSpend
      : 0;
    const income = tuitionCollected + otherCollected + transport + cctv + dayCare;

    return {
      month, isDue, tuitionCollected, otherCollected, transport, cctv, dayCare, income, expected,
      pending: owed.tuition + owed.transport + owed.cctv + owed.dayCare,
      owed,
      expenses: spend,
      net: income - spend,
    };
  });

  // ---- attendance -----------------------------------------------------------
  const attByStudent = new Map<number, { present: number; absent: number; late: number }>();
  for (const r of studentAttendance) {
    const e = attByStudent.get(r.studentId) ?? { present: 0, absent: 0, late: 0 };
    if (r.status === "present") e.present += r._count._all;
    if (r.status === "absent") e.absent += r._count._all;
    if (r.status === "late") e.late += r._count._all;
    attByStudent.set(r.studentId, e);
  }
  const byId = new Map(students.map((s) => [s.id, s]));
  const attendance = Array.from(attByStudent.entries())
    .map(([id, c]) => {
      const s = byId.get(id);
      const marked = c.present + c.absent + c.late;
      return {
        id, name: s?.name ?? `#${id}`, class: s?.class ?? "-",
        present: c.present, absent: c.absent, late: c.late, marked,
        rate: marked ? Math.round(((c.present + c.late) / marked) * 100) : 0,
      };
    })
    .sort((a, b) => a.rate - b.rate);

  const attendanceByClass: Record<string, { present: number; absent: number; late: number; students: number }> = {};
  for (const s of active) {
    const c = attByStudent.get(s.id);
    const e = attendanceByClass[s.class] ?? { present: 0, absent: 0, late: 0, students: 0 };
    e.students += 1;
    if (c) { e.present += c.present; e.absent += c.absent; e.late += c.late; }
    attendanceByClass[s.class] = e;
  }

  const staffAtt = staff
    .map((st) => {
      const rows = staffAttendance.filter((r) => r.staffId === st.id);
      const pick = (k: string) => rows.filter((r) => r.status === k).reduce((a, r) => a + r._count._all, 0);
      const present = pick("present"), late = pick("late"), absent = pick("absent");
      const marked = present + late + absent;
      return {
        id: st.id, name: st.name, role: st.role, isActive: st.isActive,
        present, absent, late, marked,
        rate: marked ? Math.round(((present + late) / marked) * 100) : 0,
      };
    })
    .filter((s) => s.marked > 0 || s.isActive)
    .sort((a, b) => a.rate - b.rate);

  // ---- totals ---------------------------------------------------------------
  const salaryPaid = salaryRecords.reduce((a, r) => a + r.salaryPaid + r.advancePaid, 0);
  const totals = {
    collected: monthly.reduce((a, m) => a + m.income, 0),
    expenses: monthly.reduce((a, m) => a + m.expenses, 0),
    outstanding: dues.reduce((a, d) => a + d.totalPending, 0),
    tuitionOutstanding: dues.reduce((a, d) => a + d.tuition.pending, 0),
    transportOutstanding: dues.reduce((a, d) => a + (d.transport?.pending ?? 0), 0),
    cctvOutstanding: dues.reduce((a, d) => a + (d.cctv?.pending ?? 0), 0),
    dayCareOutstanding: dues.reduce((a, d) => a + (d.dayCare?.pending ?? 0), 0),
    activeStudents: active.length,
    leftStudents: students.length - active.length,
    activeStaff: staff.filter((s) => s.isActive).length,
    monthlySalaryBill: staff.filter((s) => s.isActive).reduce((a, s) => a + s.salary, 0),
    salaryPaid,
    kitCost: kitOrders.reduce((a, k) => a + k.quantity * k.unitCost, 0),
    kitsOrdered: kitOrders.reduce((a, k) => a + k.quantity, 0),
    onTransport: active.filter((s) => s.transportInfo).length,
    onCctv: active.filter((s) => s.cctvInfo).length,
    onDayCare: active.filter((s) => s.dayCareInfo).length,
  };

  return (
    <ReportsClient
      monthly={monthly}
      dues={dues.filter((d) => d.totalPending > 0).sort((a, b) => b.totalPending - a.totalPending)}
      totals={{ ...totals, net: totals.collected - totals.expenses }}
      currentMonth={currentAcademicMonth()}
      expenses={expenses.map((e) => ({
        id: e.id, type: e.type, category: e.category, amount: e.amount,
        actualAmount: e.actualAmount, month: e.month,
        monthly: e.monthly.map((m) => ({ month: m.month, amount: m.amount })),
      }))}
      attendance={attendance}
      attendanceByClass={attendanceByClass}
      staffAttendance={staffAtt}
    />
  );
}

/**
 * Place a dated receipt into a session month. Receipts outside the session
 * window and receipts with no usable date are booked to April, so every rupee
 * appears exactly once in the monthly breakdown.
 */
function bucketMonth(date: string | null, startYear: number): string {
  if (!date) return "April";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "April";
  const start = new Date(startYear, 3, 1);
  const end = new Date(startYear + 1, 2, 31, 23, 59, 59);
  if (d < start || d > end) return "April";
  return MONTHS[(d.getMonth() + 9) % 12];
}
