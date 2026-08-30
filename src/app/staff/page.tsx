import { prisma } from "@/lib/db";
import StaffClient from "@/components/staff-client";

export const metadata = {
  title: "Staff & Salary | Makoons ERP",
  description: "Manage staff attendance and salary",
};

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const staff = await prisma.staff.findMany({
    include: {
      attendance: true,
      salaryChanges: { orderBy: { createdAt: "desc" } },
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }]
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Staff & Salary</h1>
        <p className="text-muted-foreground">
          Manage staff details, attendance, and salary payments.
        </p>
      </div>
      <StaffClient initialStaff={staff} />
    </div>
  );
}
