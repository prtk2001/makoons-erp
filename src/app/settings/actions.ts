"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function updateSettings(id: number | null | undefined, data: any) {
  if (id) {
    await prisma.settings.update({
      where: { id },
      data: {
        schoolName: data.schoolName,
        currentSession: data.currentSession,
        sessionStart: data.sessionStart,
        sessionEnd: data.sessionEnd,
      }
    });
  } else {
    await prisma.settings.create({
      data: {
        schoolName: data.schoolName,
        currentSession: data.currentSession,
        sessionStart: data.sessionStart,
        sessionEnd: data.sessionEnd,
      }
    });
  }
  revalidatePath("/settings");
  revalidatePath("/", "layout");
}

export async function resetDatabase() {
  // Be very careful here.
  // In a real app this should have more checks.
  await prisma.student.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.transportStudent.deleteMany();
  await prisma.transportPayment.deleteMany();
  await prisma.cCTVStudent.deleteMany();
  await prisma.cCTVPayment.deleteMany();
  await prisma.dayCareStudent.deleteMany();
  await prisma.dayCarePayment.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.staffAttendance.deleteMany();
  await prisma.staff.deleteMany();
  
  revalidatePath("/");
}
