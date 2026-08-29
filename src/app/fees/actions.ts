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
  
  const count = await prisma.payment.count({ where: { session } })
  const prefix = session.split('-').join('')
  const receiptNo = `${prefix}-${(count + 1).toString().padStart(3, '0')}`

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
}
