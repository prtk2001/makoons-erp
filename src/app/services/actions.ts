"use server"

import { prisma } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { getCurrentSession } from "@/lib/utils"

// CCTV Actions
export async function addToCCTV(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const installDate = formData.get("installDate") as string
  const monthlyRate = parseFloat(formData.get("monthlyRate") as string)

  await prisma.cCTVStudent.create({
    data: {
      studentId,
      installDate,
      monthlyRate
    }
  })
  revalidatePath("/services")
}

export async function removeCCTV(id: number) {
  await prisma.cCTVStudent.delete({ where: { id } })
  revalidatePath("/services")
}

export async function recordCCTVPayment(formData: FormData) {
  const cctvStudentId = parseInt(formData.get("cctvStudentId") as string)
  const month = formData.get("month") as string
  const amountReceived = parseFloat(formData.get("amountReceived") as string)
  const balance = parseFloat(formData.get("balance") as string)
  const session = getCurrentSession()

  await prisma.cCTVPayment.create({
    data: {
      cctvStudentId,
      month,
      amountReceived,
      balance,
      session
    }
  })
  revalidatePath("/services")
}

// Day Care Actions
export async function addToDayCare(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const monthlyRate = parseFloat(formData.get("monthlyRate") as string)

  await prisma.dayCareStudent.create({
    data: {
      studentId,
      monthlyRate
    }
  })
  revalidatePath("/services")
}

export async function removeDayCare(id: number) {
  await prisma.dayCareStudent.delete({ where: { id } })
  revalidatePath("/services")
}

export async function recordDayCarePayment(formData: FormData) {
  const dayCareStudentId = parseInt(formData.get("dayCareStudentId") as string)
  const month = formData.get("month") as string
  const amountReceived = parseFloat(formData.get("amountReceived") as string)
  const balance = parseFloat(formData.get("balance") as string)
  const session = getCurrentSession()

  await prisma.dayCarePayment.create({
    data: {
      dayCareStudentId,
      month,
      amountReceived,
      balance,
      session
    }
  })
  revalidatePath("/services")
}
