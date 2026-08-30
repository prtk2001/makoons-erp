import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CreditCard } from "lucide-react";
import { prisma } from "@/lib/db";
import { attendanceRate, computeFeeStatus, formatCurrency, formatDate, serviceDues } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ReviewNoteBanner, StudentDetailActions } from "@/components/student-detail-client";
import { PaymentRowActions } from "@/components/payment-row-actions";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({ params }: { params: { id: string } }) {
  const studentId = parseInt(params.id, 10);
  if (isNaN(studentId)) {
    notFound();
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      transportInfo: { include: { payments: true } },
      cctvInfo: { include: { payments: true } },
      dayCareInfo: { include: { payments: true } },
      attendance: { orderBy: { date: "desc" } },
    }
  });

  if (!student) {
    notFound();
  }

  const totalPayments = student.payments.reduce((acc, curr) => acc + curr.amount, 0);
  const fee = computeFeeStatus(student);

  // Services are billed monthly and separately from tuition.
  const services = [
    student.transportInfo && {
      name: "Transport",
      rate: student.transportInfo.monthlyFee,
      route: student.transportInfo.route,
      ...serviceDues({
        monthlyFee: student.transportInfo.monthlyFee,
        startDate: student.transportInfo.startDate,
        payments: student.transportInfo.payments,
        waiverType: student.transportInfo.waiverType,
        waiverValue: student.transportInfo.waiverValue,
      }),
    },
    student.cctvInfo && {
      name: "CCTV",
      rate: student.cctvInfo.monthlyRate,
      route: null,
      ...serviceDues({
        monthlyFee: student.cctvInfo.monthlyRate,
        startDate: student.cctvInfo.installDate,
        payments: student.cctvInfo.payments,
        waiverType: student.cctvInfo.waiverType,
        waiverValue: student.cctvInfo.waiverValue,
      }),
    },
    student.dayCareInfo && {
      name: "Day Care",
      rate: student.dayCareInfo.monthlyRate,
      route: null,
      ...serviceDues({
        monthlyFee: student.dayCareInfo.monthlyRate,
        startDate: null,
        payments: student.dayCareInfo.payments,
        waiverType: student.dayCareInfo.waiverType,
        waiverValue: student.dayCareInfo.waiverValue,
      }),
    },
  ].filter(Boolean) as {
    name: string; rate: number; route: string | null;
    monthsDue: string[]; unpaidMonths: string[]; expected: number;
    collected: number; pending: number; totalReceived: number;
    concession: { active: boolean; discount: number; effectiveFee: number; label: string | null };
    effectiveFee: number;
  }[];

  // Attendance, so a parent's question can be answered from this page.
  const attCounts = student.attendance.reduce(
    (a, r) => ({
      present: a.present + (r.status === "present" ? 1 : 0),
      absent: a.absent + (r.status === "absent" ? 1 : 0),
      late: a.late + (r.status === "late" ? 1 : 0),
    }),
    { present: 0, absent: 0, late: 0 }
  );
  const attRate = attendanceRate(attCounts);

  const servicesPending = services.reduce((a, s) => a + s.pending, 0);
  const totalOwed = fee.pendingAmount + servicesPending;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild className="shrink-0">
            <Link href="/students">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl md:text-3xl font-bold tracking-tight truncate">{student.name}</h1>
              <Badge variant={student.isActive ? "success" : "secondary"}>
                {student.isActive ? "Active" : "Left school"}
              </Badge>
              {fee.concession.label && (
                <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                  {fee.concession.label}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Session: {student.session} • Class: {student.class}
              {student.rollNumber ? ` • Roll ${student.rollNumber}` : ""}
            </p>
            {!student.isActive && (
              <p className="text-sm text-slate-600 mt-1">
                Left on {formatDate(student.leftDate)}
                {student.leftReason ? ` — ${student.leftReason}` : ""}
              </p>
            )}
          </div>
        </div>

        {student.reviewNote && (
          <ReviewNoteBanner studentId={student.id} note={student.reviewNote} />
        )}
        {/* Action buttons - stack on mobile */}
        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
          <StudentDetailActions student={student} />
          <Button asChild size="sm">
            <Link href={`/fees?student=${student.id}`}>
              <CreditCard className="h-4 w-4 mr-2" /> Record Payment
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Student Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 text-sm">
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
                <p className="text-muted-foreground font-medium">Joined School</p>
                <p>{formatDate(student.joinDate)}</p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Registration Date</p>
                <p>{formatDate(student.registrationDate)}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-muted-foreground font-medium">Address</p>
                <p>{student.address || "-"}</p>
              </div>
              {student.feeWaiver && student.feeWaiverNote && (
                <div className="sm:col-span-2">
                  <p className="text-muted-foreground font-medium">Concession Reason</p>
                  <p className="text-blue-700">{student.feeWaiverNote}</p>
                </div>
              )}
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
                <p className="text-muted-foreground font-medium">Monthly Fee</p>
                {fee.concession.monthlyDiscount > 0 ? (
                  <p>
                    <span className="line-through text-muted-foreground">{formatCurrency(student.monthlyFee)}</span>{" "}
                    <span className="font-medium">{formatCurrency(fee.concession.effectiveMonthlyFee)}</span>
                  </p>
                ) : (
                  <p>{formatCurrency(student.monthlyFee)}</p>
                )}
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Annual Fee Total</p>
                {fee.concession.annualDiscount > 0 ? (
                  <p>
                    <span className="line-through text-muted-foreground">{formatCurrency(student.annualFee)}</span>{" "}
                    <span className="font-medium">{formatCurrency(fee.concession.effectiveAnnualFee)}</span>
                  </p>
                ) : (
                  <p>{formatCurrency(student.annualFee)}</p>
                )}
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Annual Fee Paid</p>
                <p className={student.annualFeePaid >= fee.concession.effectiveAnnualFee ? "text-emerald-600 font-medium" : "text-amber-600 font-medium"}>
                  {formatCurrency(student.annualFeePaid)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Months Unpaid</p>
                <p className={fee.unpaidMonths.length ? "text-amber-600 font-medium" : "text-emerald-600 font-medium"}>
                  {fee.unpaidMonths.length
                    ? `${fee.unpaidMonths.length} — ${fee.unpaidMonths.map((m) => m.slice(0, 3)).join(", ")}`
                    : "None"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground font-medium">Total Outstanding</p>
                <p className={fee.pendingAmount ? "text-amber-600 font-bold" : "text-emerald-600 font-bold"}>
                  {formatCurrency(fee.pendingAmount)}
                  {fee.discountGiven > 0 && (
                    <span className="ml-1 text-xs font-normal text-blue-700">
                      (after {formatCurrency(fee.discountGiven)} concession)
                    </span>
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {services.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Services</CardTitle>
            <CardDescription>
              Transport, CCTV and day care are billed monthly, separately from tuition.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[560px]">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Service</th>
                    <th className="px-4 py-2 font-medium">Monthly rate</th>
                    <th className="px-4 py-2 font-medium">Months billed</th>
                    <th className="px-4 py-2 font-medium">Received</th>
                    <th className="px-4 py-2 font-medium text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {services.map((sv) => (
                    <tr key={sv.name}>
                      <td className="px-4 py-2 font-medium">
                        {sv.name}
                        {sv.route && <span className="ml-2 text-xs text-muted-foreground">{sv.route}</span>}
                      </td>
                      <td className="px-4 py-2">
                        {sv.concession.active ? (
                          <>
                            <span className="line-through text-muted-foreground">{formatCurrency(sv.rate)}</span>{" "}
                            <span className="font-medium">{formatCurrency(sv.effectiveFee)}</span>
                            <div className="text-xs text-blue-700">{sv.concession.label}</div>
                          </>
                        ) : formatCurrency(sv.rate)}
                      </td>
                      <td className="px-4 py-2">
                        {sv.monthsDue.length}
                        {sv.unpaidMonths.length > 0 && (
                          <span className="ml-2 text-xs text-amber-700">
                            unpaid: {sv.unpaidMonths.map((m) => m.slice(0, 3)).join(", ")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-emerald-600">{formatCurrency(sv.totalReceived)}</td>
                      <td className={`px-4 py-2 text-right font-medium ${sv.pending ? "text-amber-700" : "text-emerald-600"}`}>
                        {formatCurrency(sv.pending)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-muted/50 font-medium">
                  <tr>
                    <td className="px-4 py-2" colSpan={4}>Tuition {formatCurrency(fee.pendingAmount)} + services {formatCurrency(servicesPending)}</td>
                    <td className="px-4 py-2 text-right">
                      <span className={totalOwed ? "text-amber-700" : "text-emerald-600"}>
                        {formatCurrency(totalOwed)} due
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {student.attendance.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Attendance</CardTitle>
            <CardDescription>
              {attRate}% present across {attCounts.present + attCounts.absent + attCounts.late} days marked
              this session.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border bg-white p-3 text-center">
                <div className="text-xl font-bold text-emerald-600">{attCounts.present}</div>
                <div className="text-xs text-gray-600">Present</div>
              </div>
              <div className="rounded-lg border bg-white p-3 text-center">
                <div className="text-xl font-bold text-rose-600">{attCounts.absent}</div>
                <div className="text-xs text-gray-600">Absent</div>
              </div>
              <div className="rounded-lg border bg-white p-3 text-center">
                <div className="text-xl font-bold text-amber-600">{attCounts.late}</div>
                <div className="text-xs text-gray-600">Late</div>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-2">Most recent days</p>
              <div className="flex flex-wrap gap-1.5">
                {student.attendance.slice(0, 40).map((r) => (
                  <span
                    key={r.id}
                    title={`${r.date} — ${r.status}`}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      r.status === "present" ? "bg-emerald-100 text-emerald-700"
                      : r.status === "absent" ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-700"}`}
                  >
                    {r.date.slice(5)}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
          <CardDescription>All fee collections recorded for this student.</CardDescription>
        </CardHeader>
        <CardContent>
          {student.payments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No payments recorded yet.</p>
          ) : (
            <>
              {/* Mobile card view */}
              <div className="space-y-3 md:hidden">
                {student.payments.map((payment) => (
                  <div key={payment.id} className="rounded-lg border bg-gray-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{payment.feeType.replace('_', ' ')}</span>
                      <span className="font-semibold text-emerald-600">{formatCurrency(payment.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{formatDate(payment.date)} {payment.month ? `• ${payment.month}` : ''}</span>
                      <span>Receipt: {payment.receiptNo || "-"}</span>
                    </div>
                    <a
                      href={`/api/receipt/${payment.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-800 bg-primary-50 px-2 py-1 rounded border border-primary-200"
                    >
                      🖨️ Print Receipt
                    </a>
                    <span className="ml-1">
                      <PaymentRowActions
                        payment={{
                          id: payment.id,
                          feeType: payment.feeType,
                          month: payment.month,
                          amount: payment.amount,
                          date: payment.date,
                          receiptNo: payment.receiptNo,
                        }}
                      />
                    </span>
                  </div>
                ))}
              </div>

              {/* Desktop table view */}
              <div className="hidden md:block border rounded-lg overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Receipt #</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Month</th>
                      <th className="px-4 py-3 font-medium text-right">Amount</th>
                      <th className="px-4 py-3 font-medium text-center">Receipt</th>
                      <th className="px-4 py-3 font-medium text-right">Correct</th>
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
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <PaymentRowActions
                            payment={{
                              id: payment.id,
                              feeType: payment.feeType,
                              month: payment.month,
                              amount: payment.amount,
                              date: payment.date,
                              receiptNo: payment.receiptNo,
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
