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
