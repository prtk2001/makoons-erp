"use server";

import { prisma } from "@/lib/db";
import { MONTHS, expenseAmountFor, getCurrentSession } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export async function addExpense(data: any) {
  await prisma.expense.create({
    data: {
      type: data.type,
      category: data.category,
      description: data.description,
      amount: data.amount,
      actualAmount: data.actualAmount,
      month: data.month,
      session: data.session || getCurrentSession()
    }
  });
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function updateExpense(id: number, data: any) {
  await prisma.expense.update({
    where: { id },
    data: {
      type: data.type,
      category: data.category,
      description: data.description,
      amount: data.amount,
      actualAmount: data.actualAmount,
      month: data.month,
    }
  });
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function deleteExpense(id: number) {
  await prisma.expense.delete({ where: { id } });
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
}


/** Set (or clear) the actual amount spent on one expense in one month. */
export async function setExpenseMonth(expenseId: number, month: string, amount: number | null) {
  const session = getCurrentSession();

  if (amount === null || Number.isNaN(amount)) {
    await prisma.expenseMonth.deleteMany({ where: { expenseId, month } });
  } else {
    await prisma.expenseMonth.upsert({
      where: { expenseId_month: { expenseId, month } },
      create: { expenseId, month, amount, session },
      update: { amount },
    });
  }

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
}

/**
 * Raise an expense by a percentage from a given month onwards — the rent going
 * up 10% in September, say. The base is whatever was effective the month
 * before, so repeated increases compound the way you would expect.
 */
export async function applyExpenseIncrease(
  expenseId: number,
  fromMonth: string,
  percentage: number
) {
  const session = getCurrentSession();
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    include: { monthly: true },
  });
  if (!expense) throw new Error("Expense not found");

  const startIdx = MONTHS.indexOf(fromMonth as (typeof MONTHS)[number]);
  if (startIdx < 0) throw new Error("Unknown month");

  const previous = startIdx === 0 ? null : MONTHS[startIdx - 1];
  const base = previous
    ? expenseAmountFor(expense, previous)
    : (expense.actualAmount ?? expense.amount);
  const raised = Math.round(base * (1 + percentage / 100) * 100) / 100;

  for (const month of MONTHS.slice(startIdx)) {
    await prisma.expenseMonth.upsert({
      where: { expenseId_month: { expenseId, month } },
      create: { expenseId, month, amount: raised, session },
      update: { amount: raised },
    });
  }

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
  return { base, raised, months: MONTHS.length - startIdx };
}

/** Drop every per-month override, back to the single default amount. */
export async function clearExpenseMonths(expenseId: number) {
  await prisma.expenseMonth.deleteMany({ where: { expenseId } });
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/");
}
