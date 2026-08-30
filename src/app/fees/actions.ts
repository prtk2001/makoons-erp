"use server"

import { prisma } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { getCurrentSession } from "@/lib/utils"

export async function getStudentFeeStatus(studentId: number) {
  return await prisma.student.findUnique({
    where: { id: studentId },
    include: { payments: true }
  })
}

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
