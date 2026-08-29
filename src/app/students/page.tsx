import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/utils";
import { StudentListClient } from "@/components/student-list-client";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const session = getCurrentSession();
  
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
    }
  });

  return <StudentListClient students={students} />;
}
