import { prisma } from "@/lib/db";
import {
  MONTHS,
  computeFeeStatus,
  concessionFor,
  currentAcademicMonth,
  getCurrentSession,
  monthsDueSoFar,
} from "@/lib/utils";
import { ReportsClient } from "@/components/reports-client";

export const metadata = {
  title: "Reports | Makoons ERP",
  description: "Monthly fee collection, pending dues and profit & loss",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = getCurrentSession();
  const due = monthsDueSoFar();
  const sessionStartYear = parseInt(session.slice(0, 4), 10);

  const [students, expenses, staff, transportPayments, cctvPayments] = await Promise.all([
    prisma.student.findMany({
      where: { session },
      select: {
        id: true,
        name: true,
        class: true,
        contact: true,
        parentName: true,
        isActive: true,
        monthlyFee: true,
        annualFee: true,
        annualFeePaid: true,
        feeWaiver: true,
        waiverType: true,
        waiverValue: true,
        waiverScope: true,
        payments: { select: { feeType: true, month: true, amount: true, date: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.expense.findMany({ where: { session } }),
    prisma.staff.findMany({ select: { salary: true, isActive: true } }),
    prisma.transportPayment.findMany({ where: { session }, select: { month: true, amountReceived: true } }),
    prisma.cCTVPayment.findMany({ where: { session }, select: { month: true, amountReceived: true } }),
  ]);

  const active = students.filter((s) => s.isActive);

  // ---- collection and dues, month by month ---------------------------------
  const monthly = MONTHS.map((month) => {
    const isDue = due.includes(month);

    const tuitionCollected = students.reduce(
      (a, s) =>
        a + s.payments.filter((p) => p.feeType === "monthly" && p.month === month)
                      .reduce((b, p) => b + p.amount, 0),
      0
    );
    // Registration, annual and uniform receipts are dated rather than month-tagged,
    // so they are placed by receipt date. Receipts dated before the session starts
    // (pre-admission payments) or with an unusable date fall into April so that no
    // money is lost from the breakdown.
    const otherCollected = students.reduce(
      (a, s) =>
        a + s.payments
              .filter((p) => p.feeType !== "monthly" && bucketMonth(p.date, sessionStartYear) === month)
              .reduce((b, p) => b + p.amount, 0),
      0
    );
    const transport = transportPayments
      .filter((p) => p.month === month)
      .reduce((a, p) => a + p.amountReceived, 0);
    const cctv = cctvPayments
      .filter((p) => p.month === month)
      .reduce((a, p) => a + p.amountReceived, 0);

    // Expected tuition = what enrolled students owe after any concession.
    const expected = isDue
      ? active.reduce((a, s) => a + concessionFor(s).effectiveMonthlyFee, 0)
      : 0;

    const fixed = expenses
      .filter((e) => e.type === "fixed")
      .reduce((a, e) => a + (e.actualAmount ?? e.amount), 0);
    // One-time expenses without a month are session-level; book them in April
    // so the yearly total is right and nothing is silently dropped.
    const oneTime = expenses
      .filter((e) => e.type !== "fixed" && (e.month ?? "April") === month)
      .reduce((a, e) => a + (e.actualAmount ?? e.amount), 0);

    const income = tuitionCollected + otherCollected + transport + cctv;
    const spend = isDue ? fixed + oneTime : 0;

    return {
      month,
      isDue,
      tuitionCollected,
      otherCollected,
      transport,
      cctv,
      income,
      expected,
      pending: Math.max(0, expected - tuitionCollected),
      fixedExpenses: isDue ? fixed : 0,
      oneTimeExpenses: isDue ? oneTime : 0,
      expenses: spend,
      net: income - spend,
    };
  });

  // ---- defaulters, with ageing ---------------------------------------------
  const defaulters = active
    .map((s) => {
      const fee = computeFeeStatus(s);
      return {
        id: s.id,
        name: s.name,
        class: s.class,
        parentName: s.parentName,
        contact: s.contact,
        monthlyFee: fee.concession.effectiveMonthlyFee,
        concessionLabel: fee.concession.label,
        unpaidMonths: fee.unpaidMonths,
        monthsOverdue: fee.monthsOverdue,
        annualPending: fee.annualPending,
        pendingAmount: fee.pendingAmount,
        status: fee.status,
      };
    })
    .filter((s) => s.status === "pending")
    .sort((a, b) => b.pendingAmount - a.pendingAmount);

  const ageing = {
    "1 month": defaulters.filter((d) => d.monthsOverdue === 1).length,
    "2 months": defaulters.filter((d) => d.monthsOverdue === 2).length,
    "3 months": defaulters.filter((d) => d.monthsOverdue === 3).length,
    "4+ months": defaulters.filter((d) => d.monthsOverdue >= 4).length,
  };

  // ---- session totals -------------------------------------------------------
  const totals = {
    collected: monthly.reduce((a, m) => a + m.income, 0),
    expenses: monthly.reduce((a, m) => a + m.expenses, 0),
    outstanding: defaulters.reduce((a, d) => a + d.pendingAmount, 0),
    activeStudents: active.length,
    leftStudents: students.length - active.length,
    activeStaff: staff.filter((s) => s.isActive).length,
    monthlySalaryBill: staff.filter((s) => s.isActive).reduce((a, s) => a + s.salary, 0),
  };

  return (
    <ReportsClient
      monthly={monthly}
      defaulters={defaulters}
      ageing={ageing}
      totals={{ ...totals, net: totals.collected - totals.expenses }}
      currentMonth={currentAcademicMonth()}
      expenses={expenses.map((e) => ({
        id: e.id,
        type: e.type,
        category: e.category,
        amount: e.amount,
        actualAmount: e.actualAmount,
        month: e.month,
      }))}
    />
  );
}

/**
 * Place a dated receipt into a session month.
 *
 * The session runs April of `startYear` to March of the next year. Receipts
 * outside that window (carried-over admissions, typos in the source sheets) and
 * receipts with no usable date are booked to April, so every rupee appears
 * exactly once in the monthly breakdown.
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
