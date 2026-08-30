"use server";

import { prisma } from "@/lib/db";
import { CLASS_PROGRESSION, getCurrentSession } from "@/lib/utils";
import { revalidatePath } from "next/cache";

/**
 * Read the concession fields off a form. `feeWaiver` stays true whenever a
 * concession is set, so existing "has a concession" filters keep working.
 */
function readConcession(formData: FormData) {
  const waiverType = (formData.get("waiverType") as string) || "none";
  const waiverScope = (formData.get("waiverScope") as string) || "monthly";
  const raw = parseFloat(formData.get("waiverValue") as string);
  let waiverValue = Number.isFinite(raw) && raw > 0 ? raw : 0;
  if (waiverType === "percent") waiverValue = Math.min(waiverValue, 100);

  const active = waiverType !== "none" && waiverValue > 0;
  return {
    feeWaiver: active,
    waiverType: active ? waiverType : "none",
    waiverValue: active ? waiverValue : 0,
    waiverScope: active ? waiverScope : "monthly",
    feeWaiverNote: active ? ((formData.get("feeWaiverNote") as string) || null) : null,
  };
}

export async function addStudent(formData: FormData) {
  const name = formData.get("name") as string;
  const parentName = formData.get("parentName") as string;
  const dob = formData.get("dob") as string;
  const contact = formData.get("contact") as string;
  const address = formData.get("address") as string;
  const studentClass = formData.get("class") as string;
  const joinDate = formData.get("joinDate") as string;
  const registrationFee = parseFloat(formData.get("registrationFee") as string) || 0;
  let annualFee = parseFloat(formData.get("annualFee") as string) || 0;
  let monthlyFee = parseFloat(formData.get("monthlyFee") as string) || 0;

  const session = getCurrentSession();

  // Fall back to the class's standard kit price and monthly fee when the form
  // was left at zero, so a new admission does not silently get charged nothing.
  if (!annualFee || !monthlyFee) {
    const std = await prisma.classFee.findUnique({
      where: { class_session: { class: studentClass, session } },
    });
    if (std) {
      if (!annualFee) annualFee = std.kitPrice;
      if (!monthlyFee) monthlyFee = std.monthlyFee;
    }
  }
  const registrationDate = new Date().toISOString();

  // Create student
  const student = await prisma.student.create({
    data: {
      name,
      parentName,
      dob: dob || null,
      contact: contact || null,
      address: address || null,
      class: studentClass,
      session,
      joinDate: joinDate || null,
      registrationDate,
      registrationFee,
      annualFee,
      monthlyFee,
      ...readConcession(formData),
    },
  });

  // If registration fee > 0, generate initial payment receipt
  if (registrationFee > 0) {
    // Determine max receipt No for session
    const latestPayment = await prisma.payment.findFirst({
      where: { session },
      orderBy: { id: "desc" }, // fallback if receipt no logic is complex
    });

    let nextNumber = 1;
    if (latestPayment && latestPayment.receiptNo) {
      const parts = latestPayment.receiptNo.split('-');
      if (parts.length > 1) {
        const numPart = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(numPart)) {
          nextNumber = numPart + 1;
        }
      }
    }
    const sessionPrefix = session.substring(2).replace("-", ""); // e.g. 2026-27 -> 2627
    const receiptNo = `${sessionPrefix}-${nextNumber.toString().padStart(3, '0')}`;

    await prisma.payment.create({
      data: {
        studentId: student.id,
        amount: registrationFee,
        feeType: "registration",
        date: registrationDate,
        session,
        receiptNo,
      }
    });
  }

  revalidatePath("/students");
  revalidatePath("/");
  return student;
}

export async function updateStudent(id: number, formData: FormData) {
  const name = formData.get("name") as string;
  const parentName = formData.get("parentName") as string;
  const dob = formData.get("dob") as string;
  const contact = formData.get("contact") as string;
  const address = formData.get("address") as string;
  const studentClass = formData.get("class") as string;
  const joinDate = formData.get("joinDate") as string;

  // Note: Fees should generally be updated through specific fee actions or adjusted carefully, but we'll allow it here.
  const annualFeeStr = formData.get("annualFee");
  const monthlyFeeStr = formData.get("monthlyFee");
  const isActive = formData.get("isActive") === "true";

  const dataToUpdate: any = {
    name,
    parentName,
    dob: dob || null,
    contact: contact || null,
    address: address || null,
    class: studentClass,
    joinDate: joinDate || null,
    isActive,
    ...readConcession(formData),
  };

  if (annualFeeStr) {
    dataToUpdate.annualFee = parseFloat(annualFeeStr as string) || 0;
  }
  if (monthlyFeeStr) {
    dataToUpdate.monthlyFee = parseFloat(monthlyFeeStr as string) || 0;
  }

  await prisma.student.update({
    where: { id },
    data: dataToUpdate,
  });

  revalidatePath("/students");
  revalidatePath(`/students/${id}`);
  revalidatePath("/fees");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function deleteStudent(id: number) {
  await prisma.student.delete({
    where: { id }
  });

  revalidatePath("/students");
  revalidatePath("/");
}

/** Mark a student as having left the school. Keeps their fee history intact. */
export async function markStudentLeft(id: number, leftDate: string, leftReason: string) {
  await prisma.student.update({
    where: { id },
    data: {
      isActive: false,
      leftDate: leftDate || new Date().toISOString().split("T")[0],
      leftReason: leftReason || null,
    },
  });

  revalidatePath("/transport");
  revalidatePath("/services");

  revalidatePath("/students");
  revalidatePath(`/students/${id}`);
  revalidatePath("/fees");
  revalidatePath("/reports");
  revalidatePath("/");
}

/** Undo a "left school" mark. */
export async function reactivateStudent(id: number) {
  await prisma.student.update({
    where: { id },
    data: { isActive: true, leftDate: null, leftReason: null },
  });

  revalidatePath("/students");
  revalidatePath(`/students/${id}`);
  revalidatePath("/fees");
  revalidatePath("/reports");
  revalidatePath("/");
}

/** Clear the import review flag once the record has been checked by hand. */
export async function clearReviewNote(id: number) {
  await prisma.student.update({ where: { id }, data: { reviewNote: null } });
  revalidatePath("/students");
  revalidatePath(`/students/${id}`);
}

/**
 * Preview an end-of-session promotion: who moves up, who graduates out of
 * Sr KG, and who stays put. Nothing is written.
 */
export async function previewPromotion() {
  const session = getCurrentSession();
  const students = await prisma.student.findMany({
    where: { session, isActive: true },
    select: { id: true, name: true, class: true },
    orderBy: [{ class: "asc" }, { name: "asc" }],
  });

  return students.map((s) => ({
    ...s,
    nextClass: CLASS_PROGRESSION[s.class] ?? null,
  }));
}

/**
 * Move students up a class for the coming session.
 *
 * Sr KG has nowhere to go, so those students are marked as left (graduated)
 * rather than being silently kept at the top class. Day Care stays where it is.
 * Fees are carried over unchanged and should be reviewed for the new session.
 */
export async function promoteStudents(studentIds: number[], graduateSrKg: boolean) {
  const students = await prisma.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, class: true },
  });

  let promoted = 0;
  let graduated = 0;

  for (const s of students) {
    const next = CLASS_PROGRESSION[s.class];
    if (next === undefined) continue;

    if (next === null) {
      if (!graduateSrKg) continue;
      await prisma.student.update({
        where: { id: s.id },
        data: {
          isActive: false,
          leftDate: new Date().toISOString().split("T")[0],
          leftReason: "Graduated",
        },
      });
      graduated++;
    } else if (next !== s.class) {
      await prisma.student.update({ where: { id: s.id }, data: { class: next } });
      promoted++;
    }
  }

  revalidatePath("/students");
  revalidatePath("/reports");
  revalidatePath("/");
  return { promoted, graduated };
}
