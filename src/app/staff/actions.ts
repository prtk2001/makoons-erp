"use server";

import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export async function addStaff(data: any) {
  await prisma.staff.create({
    data: {
      name: data.name,
      role: data.role,
      salary: data.salary,
      perDayRate: data.perDayRate,
      contact: data.contact || null,
      joinDate: data.joinDate || null,
    }
  });
  revalidatePath("/staff");
}

export async function updateStaff(id: number, data: any) {
  await prisma.staff.update({
    where: { id },
    data: {
      name: data.name,
      role: data.role,
      salary: data.salary,
      perDayRate: data.perDayRate,
      contact: data.contact || null,
      joinDate: data.joinDate || null,
    }
  });
  revalidatePath("/staff");
}

export async function deleteStaff(id: number) {
  await prisma.staff.delete({ where: { id } });
  revalidatePath("/staff");
}

export async function recordAttendance(data: any) {
  const existing = await prisma.staffAttendance.findFirst({
    where: {
      staffId: data.staffId,
      month: data.month,
      session: data.session || "2026-27"
    }
  });

  if (existing) {
    await prisma.staffAttendance.update({
      where: { id: existing.id },
      data: {
        daysPresent: data.daysPresent,
        totalDays: data.totalDays,
        salaryPaid: data.salaryPaid,
        advancePaid: data.advancePaid,
      }
    });
  } else {
    await prisma.staffAttendance.create({
      data: {
        staffId: data.staffId,
        month: data.month,
        session: data.session || "2026-27",
        daysPresent: data.daysPresent,
        totalDays: data.totalDays,
        salaryPaid: data.salaryPaid,
        advancePaid: data.advancePaid,
      }
    });
  }
  revalidatePath("/staff");
}

/** Mark a teacher or staff member as having left. Salary history is kept. */
export async function markStaffLeft(id: number, leftDate: string, leftReason: string) {
  await prisma.staff.update({
    where: { id },
    data: {
      isActive: false,
      leftDate: leftDate || new Date().toISOString().split("T")[0],
      leftReason: leftReason || null,
    },
  });
  revalidatePath("/staff");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function reactivateStaff(id: number) {
  await prisma.staff.update({
    where: { id },
    data: { isActive: true, leftDate: null, leftReason: null },
  });
  revalidatePath("/staff");
  revalidatePath("/reports");
  revalidatePath("/");
}

/**
 * Raise a staff member's salary by a percentage from a given month.
 * The change is recorded so past months keep the figure they were paid on.
 */
export async function raiseSalary(
  staffId: number,
  percentage: number,
  fromMonth: string,
  note?: string
) {
  const staff = await prisma.staff.findUnique({ where: { id: staffId } });
  if (!staff) throw new Error("Staff not found");

  const oldSalary = staff.salary;
  const factor = 1 + percentage / 100;
  const newSalary = Math.round(oldSalary * factor * 100) / 100;
  // Scale the per-day rate by the same factor rather than recomputing it from
  // a 30-day month — some staff are on a different divisor.
  const newPerDay = Math.round(staff.perDayRate * factor * 100) / 100;

  await prisma.$transaction([
    prisma.salaryChange.create({
      data: {
        staffId,
        fromMonth,
        oldSalary,
        newSalary,
        percentage,
        note: note || null,
        session: getCurrentSession(),
      },
    }),
    prisma.staff.update({
      where: { id: staffId },
      data: { salary: newSalary, perDayRate: newPerDay },
    }),
  ]);

  revalidatePath("/staff");
  revalidatePath("/reports");
  revalidatePath("/");
  return { oldSalary, newSalary };
}

/** Undo a salary revision, putting the previous figure back. */
export async function undoSalaryChange(changeId: number) {
  const change = await prisma.salaryChange.findUnique({ where: { id: changeId } });
  if (!change) return;
  const staff = await prisma.staff.findUnique({ where: { id: change.staffId } });
  if (!staff) return;

  // Reverse the same factor the raise applied, so the original per-day rate
  // comes back even when it was not simply salary / 30.
  const ratio = change.newSalary ? change.oldSalary / change.newSalary : 1;

  await prisma.$transaction([
    prisma.staff.update({
      where: { id: change.staffId },
      data: {
        salary: change.oldSalary,
        perDayRate: Math.round(staff.perDayRate * ratio * 100) / 100,
      },
    }),
    prisma.salaryChange.delete({ where: { id: changeId } }),
  ]);

  revalidatePath("/staff");
  revalidatePath("/reports");
}
