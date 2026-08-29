import { prisma } from "@/lib/db";
import { getCurrentSession, MONTHS } from "@/lib/utils";
import { StudentListClient } from "@/components/student-list-client";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const session = getCurrentSession();
  
  // Figure out how many months should be paid by now
  const now = new Date();
  const currentMonthIdx = now.getMonth(); // 0=Jan
  // Map calendar month to academic month index (April=0, May=1, ..., March=11)
  const academicMonthMap: Record<number, number> = {
    3: 0, 4: 1, 5: 2, 6: 3, 7: 4, 8: 5,   // Apr-Sep
    9: 6, 10: 7, 11: 8, 0: 9, 1: 10, 2: 11  // Oct-Mar
  };
  const expectedMonthsPaid = (academicMonthMap[currentMonthIdx] ?? 0) + 1;
  const expectedMonths = MONTHS.slice(0, expectedMonthsPaid) as unknown as string[];

  const students = await prisma.student.findMany({
    where: { session },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      parentName: true,
      class: true,
      contact: true,
      isActive: true,
      monthlyFee: true,
      feeWaiver: true,
      feeWaiverNote: true,
      payments: {
        where: { feeType: 'monthly' },
        select: { month: true }
      }
    }
  });

  // Compute fee status for each student
  const studentsWithFeeStatus = students.map(student => {
    const paidMonths = new Set(student.payments.map(p => p.month));
    const unpaidMonths = expectedMonths.filter(m => !paidMonths.has(m));
    const pendingAmount = unpaidMonths.length * student.monthlyFee;
    
    let feeStatus: 'paid' | 'pending' | 'waiver' = 'paid';
    if (student.feeWaiver) {
      feeStatus = 'waiver';
    } else if (unpaidMonths.length > 0) {
      feeStatus = 'pending';
    }

    return {
      id: student.id,
      name: student.name,
      parentName: student.parentName,
      class: student.class,
      contact: student.contact,
      isActive: student.isActive,
      feeWaiver: student.feeWaiver,
      feeStatus,
      unpaidMonths: unpaidMonths.length,
      pendingAmount,
    };
  });

  return <StudentListClient students={studentsWithFeeStatus} />;
}
