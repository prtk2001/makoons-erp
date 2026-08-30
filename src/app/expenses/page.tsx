import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import ExpensesClient from "@/components/expenses-client";
import { ExpenseMonthlyGrid } from "@/components/expense-monthly-grid";

export const metadata = {
  title: "Expenses | Makoons ERP",
  description: "Manage your expenses",
};

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const expenses = await prisma.expense.findMany({
    where: { session: getCurrentSession() },
    include: { monthly: true },
    orderBy: { id: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Expenses</h1>
        <p className="text-muted-foreground">
          Fixed expenses recur every month; one-time expenses are counted once.
          See <a href="/reports" className="underline">Reports</a> for the month-by-month view.
        </p>
      </div>
      <ExpenseMonthlyGrid
        expenses={expenses.map((e) => ({
          id: e.id,
          type: e.type,
          category: e.category,
          amount: e.amount,
          actualAmount: e.actualAmount,
          month: e.month,
          monthly: e.monthly.map((m) => ({ month: m.month, amount: m.amount })),
        }))}
      />
      <ExpensesClient initialExpenses={expenses} />
    </div>
  );
}
