import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import { AttendanceClient } from "@/components/attendance-client";

export const metadata = {
  title: "Attendance | Makoons ERP",
  description: "Daily student attendance register",
};

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: { date?: string; class?: string; who?: string };
}) {
  const session = getCurrentSession();
  const date = searchParams.date || new Date().toISOString().split("T")[0];

  const students = await prisma.student.findMany({
    where: { session, isActive: true },
    select: { id: true, name: true, class: true, parentName: true, rollNumber: true },
    orderBy: [{ class: "asc" }, { name: "asc" }],
  });

  const marks = await prisma.studentAttendance.findMany({
    where: { date },
    select: { studentId: true, status: true },
  });

  const staff = await prisma.staff.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });

  const staffMarks = await prisma.staffDailyAttendance.findMany({
    where: { date },
    select: { staffId: true, status: true },
  });

  // Last 30 register days, for the summary strip.
  const recent = await prisma.studentAttendance.groupBy({
    by: ["date", "status"],
    where: { session },
    _count: { _all: true },
    orderBy: { date: "desc" },
    take: 120,
  });

  return (
    <AttendanceClient
      date={date}
      initialClass={searchParams.class ?? "All"}
      students={students}
      marks={Object.fromEntries(marks.map((m) => [m.studentId, m.status]))}
      recent={recent.map((r) => ({ date: r.date, status: r.status, count: r._count._all }))}
      staff={staff}
      staffMarks={Object.fromEntries(staffMarks.map((m) => [m.staffId, m.status]))}
      initialTab={searchParams.who === "staff" ? "staff" : "students"}
    />
  );
}
