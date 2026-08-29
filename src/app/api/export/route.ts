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
