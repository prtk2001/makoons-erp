import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const paymentId = parseInt(params.id);

  if (isNaN(paymentId)) {
    return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
  }

  // Transport, CCTV and day care live in their own tables but are collected at
  // the same desk, so ?service= lets them print the same receipt.
  const service = request.nextUrl.searchParams.get("service");

  let payment:
    | { id: number; receiptNo: string | null; date: string | null; feeType: string;
        month: string | null; amount: number; session: string; student: { name: string; parentName: string; class: string; contact: string | null } }
    | null = null;

  if (service === "transport" || service === "cctv" || service === "dayCare") {
    const row =
      service === "transport"
        ? await prisma.transportPayment.findUnique({
            where: { id: paymentId },
            include: { transportStudent: { include: { student: true } } },
          })
        : service === "cctv"
        ? await prisma.cCTVPayment.findUnique({
            where: { id: paymentId },
            include: { cctvStudent: { include: { student: true } } },
          })
        : await prisma.dayCarePayment.findUnique({
            where: { id: paymentId },
            include: { dayCareStudent: { include: { student: true } } },
          });

    if (row) {
      const student =
        "transportStudent" in row ? row.transportStudent.student
        : "cctvStudent" in row ? row.cctvStudent.student
        : row.dayCareStudent.student;
      payment = {
        id: row.id,
        receiptNo: row.receiptNo ?? null,
        date: row.date ?? null,
        feeType: service,
        month: row.month,
        amount: row.amountReceived,
        session: row.session,
        student,
      };
    }
  } else {
    payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { student: true },
    });
  }

  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const feeTypeLabels: Record<string, string> = {
    registration: "Registration Fee",
    annual: "Annual Fee",
    monthly: "Monthly Tuition Fee",
    summer_uniform: "Summer Uniform",
    winter_uniform: "Winter Uniform",
    transport: "Transport (Van) Fee",
    cctv: "CCTV Charges",
    dayCare: "Day Care Fee",
  };

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Fee Receipt - ${payment.receiptNo || payment.id}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', sans-serif; padding: 20px; background: #f8f9fa; }
    .receipt { max-width: 600px; margin: 0 auto; background: white; border: 2px solid #2563eb; border-radius: 12px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: white; padding: 24px; text-align: center; }
    .header h1 { font-size: 28px; margin-bottom: 4px; }
    .header p { font-size: 14px; opacity: 0.9; }
    .receipt-no { background: #eff6ff; padding: 12px 24px; display: flex; justify-content: space-between; border-bottom: 1px solid #dbeafe; }
    .receipt-no span { font-size: 14px; color: #1e40af; font-weight: 600; }
    .body { padding: 24px; }
    .student-info { margin-bottom: 20px; }
    .student-info h3 { font-size: 13px; text-transform: uppercase; color: #6b7280; margin-bottom: 12px; letter-spacing: 0.5px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .info-item label { display: block; font-size: 12px; color: #9ca3af; margin-bottom: 2px; }
    .info-item span { font-size: 14px; color: #111827; font-weight: 500; }
    .divider { height: 1px; background: #e5e7eb; margin: 20px 0; }
    .payment-details h3 { font-size: 13px; text-transform: uppercase; color: #6b7280; margin-bottom: 12px; letter-spacing: 0.5px; }
    .payment-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e5e7eb; }
    .payment-row:last-child { border-bottom: none; }
    .payment-row .label { color: #4b5563; font-size: 14px; }
    .payment-row .value { color: #111827; font-weight: 600; font-size: 14px; }
    .total-row { display: flex; justify-content: space-between; padding: 16px; background: #f0fdf4; border-radius: 8px; margin-top: 16px; }
    .total-row .label { color: #166534; font-size: 16px; font-weight: 700; }
    .total-row .value { color: #166534; font-size: 20px; font-weight: 700; }
    .footer { padding: 20px 24px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center; }
    .signature { text-align: right; }
    .signature .line { width: 150px; border-top: 1px solid #9ca3af; margin-bottom: 4px; margin-left: auto; }
    .signature p { font-size: 12px; color: #6b7280; }
    .print-btn { position: fixed; bottom: 20px; right: 20px; background: #2563eb; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
    .print-btn:hover { background: #1d4ed8; }
    @media print {
      body { padding: 0; background: white; }
      .print-btn { display: none; }
      .receipt { border: 1px solid #000; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <h1>🎓 Makoons School</h1>
      <p>Fee Receipt</p>
    </div>
    <div class="receipt-no">
      <span>Receipt No: ${payment.receiptNo || `#${payment.id}`}</span>
      <span>Date: ${payment.date}</span>
    </div>
    <div class="body">
      <div class="student-info">
        <h3>Student Information</h3>
        <div class="info-grid">
          <div class="info-item">
            <label>Student Name</label>
            <span>${payment.student.name}</span>
          </div>
          <div class="info-item">
            <label>Parent/Guardian</label>
            <span>${payment.student.parentName}</span>
          </div>
          <div class="info-item">
            <label>Class</label>
            <span>${payment.student.class}</span>
          </div>
          <div class="info-item">
            <label>Session</label>
            <span>${payment.session}</span>
          </div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="payment-details">
        <h3>Payment Details</h3>
        <div class="payment-row">
          <span class="label">Fee Type</span>
          <span class="value">${feeTypeLabels[payment.feeType] || payment.feeType}</span>
        </div>
        ${payment.month ? `
        <div class="payment-row">
          <span class="label">Month</span>
          <span class="value">${payment.month}</span>
        </div>
        ` : ""}
        <div class="total-row">
          <span class="label">Amount Paid</span>
          <span class="value">₹${payment.amount.toLocaleString("en-IN")}</span>
        </div>
      </div>
    </div>
    <div class="footer">
      <p style="font-size: 12px; color: #9ca3af;">Thank you for the payment!</p>
      <div class="signature">
        <div class="line"></div>
        <p>Authorized Signature</p>
      </div>
    </div>
  </div>
  <button class="print-btn" onclick="window.print()">🖨️ Print Receipt</button>
</body>
</html>
  `;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html",
    },
  });
}
