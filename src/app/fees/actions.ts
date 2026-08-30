"use server"

import { prisma } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { getCurrentSession, serviceConcession } from "@/lib/utils"


export async function recordPayment(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const feeType = formData.get("feeType") as string
  const month = formData.get("month") as string | null
  const amount = parseFloat(formData.get("amount") as string)
  const date = formData.get("date") as string
  const session = getCurrentSession()

  // Receipts are written by hand at the desk, so the number typed in wins.
  // Only fall back to a generated one when the field is left blank.
  const entered = ((formData.get("receiptNo") as string) || "").trim()
  let receiptNo = entered
  if (!receiptNo) {
    const count = await prisma.payment.count({ where: { session } })
    const prefix = session.split('-').join('')
    receiptNo = `${prefix}-${(count + 1).toString().padStart(3, '0')}`
  }

  await prisma.payment.create({
    data: {
      studentId,
      receiptNo,
      date,
      feeType,
      month: month || null,
      amount,
      session
    }
  })

  if (feeType === 'annual') {
    await prisma.student.update({
      where: { id: studentId },
      data: { annualFeePaid: { increment: amount } }
    })
  }

  revalidatePath("/fees")
  revalidatePath("/students")
  revalidatePath(`/students/${studentId}`)
  revalidatePath("/reports")
  revalidatePath("/")
}

/** Warn before reusing a receipt number that already exists this session. */
export async function receiptNoExists(receiptNo: string) {
  if (!receiptNo.trim()) return false
  const hit = await prisma.payment.findFirst({
    where: { session: getCurrentSession(), receiptNo: receiptNo.trim() },
    select: { id: true },
  })
  return !!hit
}

/**
 * Record a transport, CCTV or day care payment from the fee desk, so every
 * kind of collection for a student can be taken in one place.
 */
/**
 * Record a transport, CCTV or day care payment from the fee desk.
 *
 * Enrols the student in the service first if they are not on it yet, so a
 * parent paying their first van fee can be dealt with in one go instead of
 * being sent to the Transport page and back.
 */
export async function recordServicePayment(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const service = formData.get("service") as "transport" | "cctv" | "dayCare"
  const month = formData.get("month") as string
  const amountReceived = parseFloat(formData.get("amount") as string)
  const date = formData.get("date") as string
  const receiptNo = ((formData.get("receiptNo") as string) || "").trim() || null
  const session = getCurrentSession()

  // Only used when the student is not enrolled yet.
  const setupRate = parseFloat(formData.get("monthlyFee") as string)
  const setupRoute = ((formData.get("route") as string) || "").trim() || null
  const setupStart = ((formData.get("startDate") as string) || "").trim() || null

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { transportInfo: true, cctvInfo: true, dayCareInfo: true },
  })
  if (!student) throw new Error("Student not found")

  if (service === "transport") {
    let info = student.transportInfo
    if (!info) {
      if (!Number.isFinite(setupRate) || setupRate <= 0)
        throw new Error("Enter the monthly van fee to add this student to transport")
      info = await prisma.transportStudent.create({
        data: { studentId, route: setupRoute, monthlyFee: setupRate, startDate: setupStart ?? date },
      })
    }
    const rate = serviceConcession({
      monthlyFee: info.monthlyFee, waiverType: info.waiverType, waiverValue: info.waiverValue,
    }).effectiveFee
    await prisma.transportPayment.create({
      data: { transportStudentId: info.id, month, amountReceived,
              balance: Math.max(0, rate - amountReceived), session, receiptNo, date },
    })
  } else if (service === "cctv") {
    let info = student.cctvInfo
    if (!info) {
      if (!Number.isFinite(setupRate) || setupRate <= 0)
        throw new Error("Enter the monthly CCTV rate to add this student")
      info = await prisma.cCTVStudent.create({
        data: { studentId, monthlyRate: setupRate, installDate: setupStart ?? date },
      })
    }
    const rate = serviceConcession({
      monthlyFee: info.monthlyRate, waiverType: info.waiverType, waiverValue: info.waiverValue,
    }).effectiveFee
    await prisma.cCTVPayment.create({
      data: { cctvStudentId: info.id, month, amountReceived,
              balance: Math.max(0, rate - amountReceived), session, receiptNo, date },
    })
  } else {
    let info = student.dayCareInfo
    if (!info) {
      if (!Number.isFinite(setupRate) || setupRate <= 0)
        throw new Error("Enter the monthly day care rate to add this student")
      info = await prisma.dayCareStudent.create({
        data: { studentId, monthlyRate: setupRate },
      })
    }
    const rate = serviceConcession({
      monthlyFee: info.monthlyRate, waiverType: info.waiverType, waiverValue: info.waiverValue,
    }).effectiveFee
    await prisma.dayCarePayment.create({
      data: { dayCareStudentId: info.id, month, amountReceived,
              balance: Math.max(0, rate - amountReceived), session, receiptNo, date },
    })
  }

  revalidatePath("/fees")
  revalidatePath("/transport")
  revalidatePath("/services")
  revalidatePath("/reports")
  revalidatePath(`/students/${studentId}`)
  revalidatePath("/")
}

/**
 * Correct a recorded tuition payment. Cash desks mistype amounts and pick the
 * wrong month, and the only alternative was leaving the error in place.
 * Annual payments adjust Student.annualFeePaid by the difference.
 */
export async function updatePayment(id: number, formData: FormData) {
  const existing = await prisma.payment.findUnique({ where: { id } })
  if (!existing) throw new Error("Payment not found")

  const amount = parseFloat(formData.get("amount") as string)
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Invalid amount")
  const month = (formData.get("month") as string) || null
  const date = (formData.get("date") as string) || existing.date
  const receiptNo = ((formData.get("receiptNo") as string) || "").trim() || null

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id },
      data: {
        amount,
        month: existing.feeType === "monthly" ? month : null,
        date,
        receiptNo,
      },
    })
    if (existing.feeType === "annual" && amount !== existing.amount) {
      await tx.student.update({
        where: { id: existing.studentId },
        data: { annualFeePaid: { increment: amount - existing.amount } },
      })
    }
  })

  revalidatePath("/fees")
  revalidatePath(`/students/${existing.studentId}`)
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}

/** Delete a wrongly recorded tuition payment, reversing any annual-fee credit. */
export async function deletePayment(id: number) {
  const existing = await prisma.payment.findUnique({ where: { id } })
  if (!existing) return

  await prisma.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id } })
    if (existing.feeType === "annual") {
      await tx.student.update({
        where: { id: existing.studentId },
        data: { annualFeePaid: { decrement: existing.amount } },
      })
    }
  })

  revalidatePath("/fees")
  revalidatePath(`/students/${existing.studentId}`)
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}

/** Delete a wrongly recorded transport / CCTV / day care payment. */
export async function deleteServicePayment(
  service: "transport" | "cctv" | "dayCare",
  id: number
) {
  if (service === "transport") await prisma.transportPayment.delete({ where: { id } })
  else if (service === "cctv") await prisma.cCTVPayment.delete({ where: { id } })
  else await prisma.dayCarePayment.delete({ where: { id } })

  revalidatePath("/fees")
  revalidatePath("/transport")
  revalidatePath("/services")
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}
