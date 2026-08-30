"use server";

import { prisma } from "@/lib/db";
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
