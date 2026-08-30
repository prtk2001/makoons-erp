import { prisma } from "@/lib/db";
import { computeFeeStatus, getCurrentSession } from "@/lib/utils";
import { StudentListClient } from "@/components/student-list-client";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const session = getCurrentSession();

  const students = await prisma.student.findMany({
    where: { session },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      parentName: true,
      class: true,
      contact: true,
      rollNumber: true,
      isActive: true,
      leftDate: true,
      leftReason: true,
      reviewNote: true,
      monthlyFee: true,
      annualFee: true,
      annualFeePaid: true,
      feeWaiver: true,
      feeWaiverNote: true,
      waiverType: true,
      waiverValue: true,
      waiverScope: true,
      payments: {
        select: { feeType: true, month: true, amount: true },
      },
    },
  });

  const studentsWithFeeStatus = students.map((student) => {
    const fee = computeFeeStatus(student);
    return {
      id: student.id,
      name: student.name,
      parentName: student.parentName,
      class: student.class,
      contact: student.contact,
      rollNumber: student.rollNumber,
      isActive: student.isActive,
      leftDate: student.leftDate,
      leftReason: student.leftReason,
      reviewNote: student.reviewNote,
      feeWaiver: student.feeWaiver,
      concessionLabel: fee.concession.label,
      effectiveMonthlyFee: fee.concession.effectiveMonthlyFee,
      feeStatus: fee.status,
      unpaidMonths: fee.unpaidMonths.length,
      pendingAmount: fee.pendingAmount,
    };
  });

  return <StudentListClient students={studentsWithFeeStatus} />;
}
