import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CreditCard } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StudentDetailActions } from "@/components/student-detail-client";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({ params }: { params: { id: string } }) {
  const studentId = parseInt(params.id, 10);
  if (isNaN(studentId)) {
    notFound();
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      payments: {
        orderBy: { createdAt: "desc" }
      }
    }
  });

  if (!student) {
    notFound();
  }

  const totalPayments = student.payments.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/students">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{student.name}</h1>
            <Badge variant={student.isActive ? "success" : "secondary"}>
              {student.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <p className="text-muted-foreground">Session: {student.session} • Class: {student.class}</p>
        </div>
        <StudentDetailActions student={student} />
        <Button asChild>
          <Link href={`/fees?student=${student.id}`}>
            <CreditCard className="h-4 w-4 mr-2" /> Record Payment
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Student Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-y-4 text-sm">
              <div>
                <p className="text-muted-foreground font-medium">Parent/Guardian</p>
                <p>{student.parentName}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Contact Number</p>
                <p>{student.contact || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Date of Birth</p>
                <p>{formatDate(student.dob)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Registration Date</p>
                <p>{formatDate(student.registrationDate)}</p>
              </div>
              <div className="col-span-2">
                <p className="text-muted-foreground font-medium">Address</p>
                <p>{student.address || "-"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fee Summary</CardTitle>
            <CardDescription>Total collected this session: {formatCurrency(totalPayments)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-y-4 text-sm">
              <div>
                <p className="text-muted-foreground font-medium">Registration Fee</p>
                <p>{formatCurrency(student.registrationFee)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Monthly Fee Base</p>
                <p>{formatCurrency(student.monthlyFee)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Annual Fee Total</p>
                <p>{formatCurrency(student.annualFee)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Annual Fee Paid</p>
                <p className={student.annualFeePaid >= student.annualFee ? "text-emerald-600 font-medium" : "text-amber-600 font-medium"}>
                  {formatCurrency(student.annualFeePaid)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
          <CardDescription>All fee collections recorded for this student.</CardDescription>
        </CardHeader>
        <CardContent>
          {student.payments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No payments recorded yet.</p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Receipt #</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Month</th>
                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                    <th className="px-4 py-3 font-medium text-center">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {student.payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-3 font-medium">{payment.receiptNo || "-"}</td>
                      <td className="px-4 py-3">{formatDate(payment.date)}</td>
                      <td className="px-4 py-3 capitalize">{payment.feeType.replace('_', ' ')}</td>
                      <td className="px-4 py-3">{payment.month || "-"}</td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-600">
                        {formatCurrency(payment.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <a
                          href={`/api/receipt/${payment.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-800 bg-primary-50 px-2 py-1 rounded border border-primary-200 hover:bg-primary-100 transition-colors"
                        >
                          🖨️ Print
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
