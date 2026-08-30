import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import ExpensesClient from "@/components/expenses-client";

export const metadata = {
  title: "Expenses | Makoons ERP",
  description: "Manage your expenses",
};

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const expenses = await prisma.expense.findMany({
    where: { session: getCurrentSession() },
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
      <ExpensesClient initialExpenses={expenses} />
    </div>
  );
}
