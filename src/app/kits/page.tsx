import { prisma } from "@/lib/db";
import { CLASSES, getCurrentSession } from "@/lib/utils";
import { KitsClient } from "@/components/kits-client";

export const metadata = {
  title: "Kits | Makoons ERP",
  description: "Kit purchases, sales and margin per class",
};

export const dynamic = "force-dynamic";

export default async function KitsPage() {
  const session = getCurrentSession();

  const [students, orders, classFees] = await Promise.all([
    prisma.student.findMany({
      where: { session, isActive: true },
      select: { class: true, annualFee: true, annualFeePaid: true },
    }),
    prisma.kitOrder.findMany({ where: { session }, orderBy: { date: "desc" } }),
    prisma.classFee.findMany({ where: { session } }),
  ]);

  const feeOf = new Map(classFees.map((f) => [f.class, f]));

  const perClass = CLASSES.map((className) => {
    const inClass = students.filter((s) => s.class === className);
    // A kit is sold once the student has paid towards the annual charge.
    const sold = inClass.filter((s) => s.annualFeePaid > 0);
    const classOrders = orders.filter((o) => o.class === className);

    const ordered = classOrders.reduce((a, o) => a + o.quantity, 0);
    const cost = classOrders.reduce((a, o) => a + o.quantity * o.unitCost, 0);
    const revenue = sold.reduce((a, s) => a + s.annualFeePaid, 0);
    // What is still owed on the annual charge by students in this class.
    const outstanding = inClass.reduce((a, s) => a + Math.max(0, s.annualFee - s.annualFeePaid), 0);

    return {
      class: className,
      students: inClass.length,
      kitPrice: feeOf.get(className)?.kitPrice ?? 0,
      monthlyFee: feeOf.get(className)?.monthlyFee ?? 0,
      ordered,
      sold: sold.length,
      inStock: ordered - sold.length,
      cost,
      revenue,
      outstanding,
      margin: revenue - cost,
      avgUnitCost: ordered ? Math.round((cost / ordered) * 100) / 100 : 0,
    };
  });

  // Orders not tied to one class still count towards spend.
  const unassigned = orders.filter((o) => !o.class);
  const unassignedCost = unassigned.reduce((a, o) => a + o.quantity * o.unitCost, 0);
  const unassignedQty = unassigned.reduce((a, o) => a + o.quantity, 0);

  return (
    <KitsClient
      perClass={perClass}
      orders={orders.map((o) => ({
        id: o.id,
        class: o.class,
        quantity: o.quantity,
        unitCost: o.unitCost,
        date: o.date,
        supplier: o.supplier,
        note: o.note,
      }))}
      totals={{
        ordered: perClass.reduce((a, c) => a + c.ordered, 0) + unassignedQty,
        sold: perClass.reduce((a, c) => a + c.sold, 0),
        cost: perClass.reduce((a, c) => a + c.cost, 0) + unassignedCost,
        revenue: perClass.reduce((a, c) => a + c.revenue, 0),
        outstanding: perClass.reduce((a, c) => a + c.outstanding, 0),
        unassignedQty,
        unassignedCost,
      }}
    />
  );
}
