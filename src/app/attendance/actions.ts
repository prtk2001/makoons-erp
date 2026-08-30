"use server";

import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export type AttendanceStatus = "present" | "absent" | "late" | "holiday";

/**
 * Save a whole day's register for one class in a single round trip.
 * Re-saving the same day overwrites the earlier marks.
 */
export async function saveAttendance(
  date: string,
  marks: { studentId: number; status: AttendanceStatus }[]
) {
  const session = getCurrentSession();

  await prisma.$transaction(
    marks.map((m) =>
      prisma.studentAttendance.upsert({
        where: { studentId_date: { studentId: m.studentId, date } },
        create: { studentId: m.studentId, date, status: m.status, session },
        update: { status: m.status },
      })
    )
  );

  revalidatePath("/attendance");
  return { saved: marks.length };
}

export async function clearAttendance(date: string, studentIds: number[]) {
  await prisma.studentAttendance.deleteMany({
    where: { date, studentId: { in: studentIds } },
  });
  revalidatePath("/attendance");
}


/** Save a day's staff register. Same shape as the student one. */
export async function saveStaffAttendance(
  date: string,
  marks: { staffId: number; status: AttendanceStatus | "leave" }[]
) {
  const session = getCurrentSession();

  await prisma.$transaction(
    marks.map((m) =>
      prisma.staffDailyAttendance.upsert({
        where: { staffId_date: { staffId: m.staffId, date } },
        create: { staffId: m.staffId, date, status: m.status, session },
        update: { status: m.status },
      })
    )
  );

  revalidatePath("/attendance");
  revalidatePath("/staff");
  return { saved: marks.length };
}

/**
 * Roll the daily staff marks for a month into the monthly salary record, so the
 * days-present figure the salary is calculated from comes from the register
 * rather than being typed in.
 */
export async function syncStaffMonthFromRegister(month: string) {
  const session = getCurrentSession();
  const MONTH_NUMBER: Record<string, number> = {
    April: 3, May: 4, June: 5, July: 6, August: 7, September: 8,
    October: 9, November: 10, December: 11, January: 0, February: 1, March: 2,
  };
  const monthIdx = MONTH_NUMBER[month];
  if (monthIdx === undefined) throw new Error("Unknown month");

  const rows = await prisma.staffDailyAttendance.findMany({ where: { session } });
  const inMonth = rows.filter((r) => {
    const d = new Date(r.date);
    return !Number.isNaN(d.getTime()) && d.getMonth() === monthIdx;
  });

  const byStaff = new Map<number, { present: number; marked: number }>();
  for (const r of inMonth) {
    const e = byStaff.get(r.staffId) ?? { present: 0, marked: 0 };
    e.marked += 1;
    if (r.status === "present" || r.status === "late") e.present += 1;
    byStaff.set(r.staffId, e);
  }

  let updated = 0;
  for (const [staffId, c] of Array.from(byStaff.entries())) {
    const staff = await prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff) continue;
    const totalDays = c.marked || 30;
    const salaryPaid = Math.round((staff.salary / totalDays) * c.present * 100) / 100;

    const existing = await prisma.staffAttendance.findFirst({
      where: { staffId, month, session },
    });
    if (existing) {
      await prisma.staffAttendance.update({
        where: { id: existing.id },
        data: { daysPresent: c.present, totalDays, salaryPaid },
      });
    } else {
      await prisma.staffAttendance.create({
        data: { staffId, month, session, daysPresent: c.present, totalDays, salaryPaid, advancePaid: 0 },
      });
    }
    updated++;
  }

  revalidatePath("/staff");
  revalidatePath("/attendance");
  return { updated, month };
}
