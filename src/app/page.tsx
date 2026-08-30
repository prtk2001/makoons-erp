import { DashboardCharts } from "@/components/dashboard-charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { CLASSES, computeFeeStatus, currentAcademicMonth, formatCurrency, formatDate, getCurrentSession } from "@/lib/utils";
import { AlertCircle, IndianRupee, TrendingDown, Users, UserMinus, Bus, Cctv, Baby, UserCog } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = getCurrentSession();

  // Fetch stats
  const [totalStudents, leftStudents, onTransport, onCctv, onDayCare, activeStaff] =
    await Promise.all([
      prisma.student.count({ where: { isActive: true, session } }),
      prisma.student.count({ where: { isActive: false, session } }),
      prisma.transportStudent.count({ where: { student: { isActive: true, session } } }),
      prisma.cCTVStudent.count({ where: { student: { isActive: true, session } } }),
      prisma.dayCareStudent.count({ where: { student: { isActive: true, session } } }),
      prisma.staff.count({ where: { isActive: true } }),
    ]);

  const payments = await prisma.payment.aggregate({
    _sum: { amount: true },
    where: { session }
  });
  const feesCollected = payments._sum.amount || 0;

  // Fixed expenses recur each month; one-time expenses are counted once.
  const allExpenses = await prisma.expense.findMany({ where: { session } });
  const monthlyExpenses = allExpenses
    .filter((e) => e.type === "fixed")
    .reduce((a, e) => a + (e.actualAmount ?? e.amount), 0);

  const students = await prisma.student.findMany({
    where: { isActive: true, session },
    select: {
      annualFee: true, annualFeePaid: true, monthlyFee: true,
      feeWaiver: true, waiverType: true, waiverValue: true, waiverScope: true,
      payments: { select: { feeType: true, month: true, amount: true } }
    }
  });

  // One source of truth for "pending" — the same helper the Students and
  // Reports pages use, so the numbers agree across the app.
  let feesPending = 0;
  let pendingFeeCount = 0;
  let waiverCount = 0;
  for (const s of students) {
    const fee = computeFeeStatus(s);
    feesPending += fee.pendingAmount;
    if (fee.status === "waiver") waiverCount++;
    else if (fee.status === "pending") pendingFeeCount++;
  }

  // Fetch chart data
  const studentsByClassRaw = await prisma.student.groupBy({
    by: ['class'],
    _count: { _all: true },
    where: { isActive: true, session }
  });

  const chartData = CLASSES.map((cls) => {
    const found = studentsByClassRaw.find((s) => s.class === cls);
    return {
      name: cls,
      count: found?._count._all || 0
    };
  });

  // Fetch recent payments
  const recentPayments = await prisma.payment.findMany({
    where: { session },
    // Order by receipt date — the whole spreadsheet import shares one createdAt.
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: 10,
    include: { student: { select: { name: true } } }
  });

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Welcome to Makoons 🏫</h1>
        <p className="text-muted-foreground">Session: {session} • {currentAcademicMonth()}</p>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 md:p-6">
            <CardTitle className="text-xs md:text-sm font-medium">Total Students</CardTitle>
            <Users className="h-4 w-4 text-emerald-600 hidden sm:block" />
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{totalStudents}</div>
            {leftStudents > 0 && (
              <p className="text-xs text-muted-foreground mt-1">{leftStudents} left this session</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 md:p-6">
            <CardTitle className="text-xs md:text-sm font-medium">Fees Collected</CardTitle>
            <IndianRupee className="h-4 w-4 text-primary-600 hidden sm:block" />
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{formatCurrency(feesCollected)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 md:p-6">
            <CardTitle className="text-xs md:text-sm font-medium">Fees Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-amber-600 hidden sm:block" />
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{formatCurrency(feesPending)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4 md:p-6">
            <CardTitle className="text-xs md:text-sm font-medium">Monthly Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-600 hidden sm:block" />
          </CardHeader>
          <CardContent className="p-4 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{formatCurrency(monthlyExpenses)}</div>
            <p className="text-xs text-muted-foreground mt-1">recurring, per month</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Status - Pending & Waiver counts */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
        <Link href="/reports" className="block">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 md:p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-amber-700 font-medium">Students with Pending Fees</p>
                <p className="text-2xl md:text-3xl font-bold text-amber-600 mt-1">{pendingFeeCount}</p>
              </div>
              <AlertCircle className="h-8 w-8 text-amber-300" />
            </div>
          </div>
        </Link>
        <Link href="/students" className="block">
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 md:p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-blue-700 font-medium">Fee Waiver Students</p>
                <p className="text-2xl md:text-3xl font-bold text-blue-600 mt-1">{waiverCount}</p>
              </div>
              <IndianRupee className="h-8 w-8 text-blue-300" />
            </div>
          </div>
        </Link>
        <Link href="/students" className="block col-span-2 lg:col-span-1">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 md:p-4 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-slate-700 font-medium">Students Who Left</p>
                <p className="text-2xl md:text-3xl font-bold text-slate-600 mt-1">{leftStudents}</p>
              </div>
              <UserMinus className="h-8 w-8 text-slate-300" />
            </div>
          </div>
        </Link>
      </div>

      {/* Service enrolment at a glance */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="/transport" className="rounded-lg border bg-white p-3 md:p-4 hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm text-gray-600">On Transport</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{onTransport}</p>
            </div>
            <Bus className="h-7 w-7 text-slate-300" />
          </div>
        </Link>
        <Link href="/services" className="rounded-lg border bg-white p-3 md:p-4 hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm text-gray-600">On CCTV</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{onCctv}</p>
            </div>
            <Cctv className="h-7 w-7 text-slate-300" />
          </div>
        </Link>
        <Link href="/services" className="rounded-lg border bg-white p-3 md:p-4 hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm text-gray-600">In Day Care</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{onDayCare}</p>
            </div>
            <Baby className="h-7 w-7 text-slate-300" />
          </div>
        </Link>
        <Link href="/staff" className="rounded-lg border bg-white p-3 md:p-4 hover:shadow-sm transition-shadow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm text-gray-600">Active Staff</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{activeStaff}</p>
            </div>
            <UserCog className="h-7 w-7 text-slate-300" />
          </div>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DashboardCharts data={chartData} />
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle className="text-base md:text-lg">Recent Payments</CardTitle>
            <CardDescription>Latest 10 transactions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentPayments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No recent payments found.</p>
              ) : (
                recentPayments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between">
                    <div className="space-y-1 min-w-0 flex-1">
                      <p className="text-sm font-medium leading-none truncate">{payment.student.name}</p>
                      <p className="text-xs md:text-sm text-muted-foreground">
                        {payment.feeType} • {formatDate(payment.date)}
                      </p>
                    </div>
                    <div className="font-medium text-emerald-600 text-sm ml-2 shrink-0">
                      +{formatCurrency(payment.amount)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
