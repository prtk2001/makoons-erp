import { DashboardCharts } from "@/components/dashboard-charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { CLASSES, formatCurrency, formatDate, getCurrentSession } from "@/lib/utils";
import { AlertCircle, IndianRupee, TrendingDown, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = getCurrentSession();

  // Fetch stats
  const totalStudents = await prisma.student.count({ where: { isActive: true, session } });
  
  const payments = await prisma.payment.aggregate({
    _sum: { amount: true },
    where: { session }
  });
  const feesCollected = payments._sum.amount || 0;

  const expenses = await prisma.expense.aggregate({
    _sum: { amount: true },
    where: { session }
  });
  const monthlyExpenses = expenses._sum.amount || 0;

  const students = await prisma.student.findMany({
    where: { isActive: true, session },
    select: { annualFee: true, annualFeePaid: true }
  });
  const feesPending = students.reduce((acc, curr) => acc + Math.max(0, curr.annualFee - curr.annualFeePaid), 0);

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
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: { student: { select: { name: true } } }
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Welcome to Makoons 🏫</h1>
        <p className="text-muted-foreground">Session: {session}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <Users className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStudents}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fees Collected</CardTitle>
            <IndianRupee className="h-4 w-4 text-primary-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(feesCollected)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fees Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(feesPending)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(monthlyExpenses)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DashboardCharts data={chartData} />
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Recent Payments</CardTitle>
            <CardDescription>Latest 10 transactions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentPayments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No recent payments found.</p>
              ) : (
                recentPayments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{payment.student.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {payment.feeType} • {formatDate(payment.date)}
                      </p>
                    </div>
                    <div className="font-medium text-emerald-600">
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
