"use server";

import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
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
