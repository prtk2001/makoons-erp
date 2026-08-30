"use server";

import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import { revalidatePath } from "next/cache";

/** Set the standard kit price and monthly fee for a class. */
export async function setClassFee(className: string, kitPrice: number, monthlyFee: number) {
  const session = getCurrentSession();

  await prisma.classFee.upsert({
    where: { class_session: { class: className, session } },
    create: {
      class: className,
      session,
      kitPrice: Number.isFinite(kitPrice) ? kitPrice : 0,
      monthlyFee: Number.isFinite(monthlyFee) ? monthlyFee : 0,
    },
    update: {
      kitPrice: Number.isFinite(kitPrice) ? kitPrice : 0,
      monthlyFee: Number.isFinite(monthlyFee) ? monthlyFee : 0,
    },
  });

  revalidatePath("/kits");
  revalidatePath("/students");
}

/** Record a purchase of kits. */
export async function addKitOrder(formData: FormData) {
  const quantity = parseInt(formData.get("quantity") as string, 10);
  const unitCost = parseFloat(formData.get("unitCost") as string);
  const className = ((formData.get("class") as string) || "").trim();

  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Enter how many kits were ordered");
  if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error("Enter the cost per kit");

  await prisma.kitOrder.create({
    data: {
      session: getCurrentSession(),
      class: className && className !== "All" ? className : null,
      quantity,
      unitCost,
      date: (formData.get("date") as string) || new Date().toISOString().split("T")[0],
      supplier: ((formData.get("supplier") as string) || "").trim() || null,
      note: ((formData.get("note") as string) || "").trim() || null,
    },
  });

  revalidatePath("/kits");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function deleteKitOrder(id: number) {
  await prisma.kitOrder.delete({ where: { id } });
  revalidatePath("/kits");
  revalidatePath("/reports");
  revalidatePath("/");
}

/**
 * Apply a class's standard kit price to every student in it who has not paid
 * anything towards their annual charge yet. Students who have already paid keep
 * whatever they were charged, so history is never rewritten.
 */
export async function applyClassKitPrice(className: string) {
  const session = getCurrentSession();
  const fee = await prisma.classFee.findUnique({
    where: { class_session: { class: className, session } },
  });
  if (!fee || fee.kitPrice <= 0) return { updated: 0, skipped: 0 };

  const inClass = await prisma.student.findMany({
    where: { session, class: className, isActive: true },
    select: { id: true, annualFeePaid: true },
  });

  const targets = inClass.filter((s) => s.annualFeePaid === 0).map((s) => s.id);
  if (targets.length) {
    await prisma.student.updateMany({
      where: { id: { in: targets } },
      data: { annualFee: fee.kitPrice },
    });
  }

  revalidatePath("/kits");
  revalidatePath("/students");
  revalidatePath("/reports");
  return { updated: targets.length, skipped: inClass.length - targets.length };
}
