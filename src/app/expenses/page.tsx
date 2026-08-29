import { prisma } from "@/lib/db";
import ExpensesClient from "@/components/expenses-client";

export const metadata = {
  title: "Expenses | Makoons ERP",
  description: "Manage your expenses",
};

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const expenses = await prisma.expense.findMany({
    orderBy: { id: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Expenses</h1>
        <p className="text-muted-foreground">
          Manage your fixed monthly and one-time expenses.
        </p>
      </div>
      <ExpensesClient initialExpenses={expenses} />
    </div>
  );
}
