import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import * as xlsx from "xlsx";
import { MONTHS, formatCurrency } from "@/lib/utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const className = searchParams.get("class");

  try {
    let data: any[] = [];
    let filename = "export.xlsx";

    if (type === "fee_summary") {
      const students = await prisma.student.findMany({
        include: { payments: true }
      });
      data = students.map(s => {
        const row: any = {
          "Student Name": s.name,
          "Class": s.class,
          "Annual Fee": s.annualFee,
          "Monthly Fee": s.monthlyFee,
        };
        MONTHS.forEach(m => {
          const mPayment = s.payments.filter(p => p.month === m && p.feeType === "monthly");
          const sum = mPayment.reduce((acc, p) => acc + p.amount, 0);
          row[m] = sum > 0 ? sum : 0;
        });
        return row;
      });
      filename = "Fee_Summary.xlsx";

    } else if (type === "student_details") {
      const students = await prisma.student.findMany({
        where: className ? { class: className } : undefined,
      });
      data = students.map(s => ({
        "Name": s.name,
        "Parent Name": s.parentName,
        "DOB": s.dob,
        "Class": s.class,
        "Contact": s.contact,
        "Address": s.address,
        "Registration Date": s.registrationDate,
        "Reg Fee": s.registrationFee,
        "Annual Fee": s.annualFee,
        "Monthly Fee": s.monthlyFee,
      }));
      filename = `Students_${className || "All"}.xlsx`;

    } else if (type === "transport") {
      const transport = await prisma.transportStudent.findMany({
        include: { student: true, payments: true }
      });
      data = transport.map(t => {
        const row: any = {
          "Student Name": t.student.name,
          "Class": t.student.class,
          "Route": t.route,
          "Monthly Fee": t.monthlyFee,
        };
        MONTHS.forEach(m => {
          const mPayment = t.payments.filter(p => p.month === m);
          const sum = mPayment.reduce((acc, p) => acc + p.amountReceived, 0);
          row[m] = sum > 0 ? sum : 0;
        });
        return row;
      });
      filename = "Transport_Summary.xlsx";

    } else if (type === "expenses") {
      const expenses = await prisma.expense.findMany({
        orderBy: { id: "desc" }
      });
      data = expenses.map(e => ({
        "Type": e.type === "fixed" ? "Fixed Monthly" : "One-Time",
        "Category": e.category,
        "Description": e.description || "",
        "Amount": e.amount,
        "Actual Amount": e.actualAmount || "",
        "Month": e.month || "",
        "Session": e.session,
      }));
      filename = "Expenses.xlsx";

    } else if (type === "staff") {
      const staffList = await prisma.staff.findMany({
        include: { attendance: true }
      });
      data = staffList.map(s => {
        const row: any = {
          "Name": s.name,
          "Role": s.role,
          "Base Salary": s.salary,
          "Per Day Rate": s.perDayRate,
        };
        MONTHS.forEach(m => {
          const att = s.attendance.find(a => a.month === m);
          if (att) {
            row[`${m} Present`] = att.daysPresent;
            row[`${m} Paid`] = att.salaryPaid;
          } else {
            row[`${m} Present`] = 0;
            row[`${m} Paid`] = 0;
          }
        });
        return row;
      });
      filename = "Staff_Salary.xlsx";

    } else if (type === "payments") {
      // Every receipt, so the fee ledger can be reconciled outside the app.
      const payments = await prisma.payment.findMany({
        include: { student: { select: { name: true, class: true } } },
        orderBy: [{ date: "desc" }, { id: "desc" }],
      });
      data = payments.map(p => ({
        "Receipt No": p.receiptNo,
        "Date": p.date,
        "Student": p.student.name,
        "Class": p.student.class,
        "Fee Type": p.feeType,
        "Month": p.month ?? "",
        "Amount": p.amount,
      }));
      filename = "Payments.xlsx";

    } else if (type === "services") {
      const [cctv, dayCare] = await Promise.all([
        prisma.cCTVStudent.findMany({ include: { student: true, payments: true } }),
        prisma.dayCareStudent.findMany({ include: { student: true, payments: true } }),
      ]);
      data = [
        ...cctv.map(c => ({
          "Service": "CCTV",
          "Student": c.student.name,
          "Class": c.student.class,
          "Monthly Rate": c.monthlyRate,
          "Start Date": c.installDate ?? "",
          "Total Received": c.payments.reduce((a, p) => a + p.amountReceived, 0),
          "Enrolled": c.student.isActive ? "Yes" : "Left",
        })),
        ...dayCare.map(d => ({
          "Service": "Day Care",
          "Student": d.student.name,
          "Class": d.student.class,
          "Monthly Rate": d.monthlyRate,
          "Start Date": "",
          "Total Received": d.payments.reduce((a, p) => a + p.amountReceived, 0),
          "Enrolled": d.student.isActive ? "Yes" : "Left",
        })),
      ];
      filename = "Services.xlsx";

    } else if (type === "attendance") {
      const rows = await prisma.studentAttendance.findMany({
        include: { student: { select: { name: true, class: true } } },
        orderBy: [{ date: "desc" }],
      });
      data = rows.map(r => ({
        "Date": r.date,
        "Student": r.student.name,
        "Class": r.student.class,
        "Status": r.status,
      }));
      filename = "Attendance.xlsx";

    } else if (type === "staff_attendance") {
      const rows = await prisma.staffDailyAttendance.findMany({
        include: { staff: { select: { name: true, role: true } } },
        orderBy: [{ date: "desc" }],
      });
      data = rows.map(r => ({
        "Date": r.date,
        "Staff": r.staff.name,
        "Role": r.staff.role,
        "Status": r.status,
      }));
      filename = "Staff_Attendance.xlsx";

    } else if (type === "directory") {
      const students = await prisma.student.findMany({
        orderBy: { name: "asc" }
      });
      data = students.map(s => ({
        "Student Name": s.name,
        "Class": s.class,
        "Parent Name": s.parentName,
        "Contact Number": s.contact,
        "Address": s.address,
      }));
      filename = "Student_Directory.xlsx";
    }

    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");
    
    const excelBuffer = xlsx.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });

  } catch (error) {
    console.error("Export error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
