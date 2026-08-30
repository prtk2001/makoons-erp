"use server"

import { prisma } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { getCurrentSession } from "@/lib/utils"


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
export async function recordServicePayment(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const service = formData.get("service") as "transport" | "cctv" | "dayCare"
  const month = formData.get("month") as string
  const amountReceived = parseFloat(formData.get("amount") as string)
  const date = formData.get("date") as string
  const receiptNo = ((formData.get("receiptNo") as string) || "").trim() || null
  const session = getCurrentSession()

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { transportInfo: true, cctvInfo: true, dayCareInfo: true },
  })
  if (!student) throw new Error("Student not found")

  if (service === "transport") {
    if (!student.transportInfo) throw new Error("Student is not on transport")
    const rate = student.transportInfo.monthlyFee
    await prisma.transportPayment.create({
      data: {
        transportStudentId: student.transportInfo.id,
        month,
        amountReceived,
        balance: Math.max(0, rate - amountReceived),
        session,
        receiptNo,
        date,
      },
    })
  } else if (service === "cctv") {
    if (!student.cctvInfo) throw new Error("Student is not on CCTV")
    const rate = student.cctvInfo.monthlyRate
    await prisma.cCTVPayment.create({
      data: {
        cctvStudentId: student.cctvInfo.id,
        month,
        amountReceived,
        balance: Math.max(0, rate - amountReceived),
        session,
        receiptNo,
        date,
      },
    })
  } else {
    if (!student.dayCareInfo) throw new Error("Student is not in day care")
    const rate = student.dayCareInfo.monthlyRate
    await prisma.dayCarePayment.create({
      data: {
        dayCareStudentId: student.dayCareInfo.id,
        month,
        amountReceived,
        balance: Math.max(0, rate - amountReceived),
        session,
        receiptNo,
        date,
      },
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
