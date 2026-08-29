"use server"

import { prisma } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { getCurrentSession } from "@/lib/utils"

export async function addToTransport(formData: FormData) {
  const studentId = parseInt(formData.get("studentId") as string)
  const route = formData.get("route") as string
  const monthlyFee = parseFloat(formData.get("monthlyFee") as string)
  const startDate = formData.get("startDate") as string

  await prisma.transportStudent.create({
    data: {
      studentId,
      route,
      monthlyFee,
      startDate
    }
  })

  revalidatePath("/transport")
}

export async function recordTransportPayment(formData: FormData) {
  const transportStudentId = parseInt(formData.get("transportStudentId") as string)
  const month = formData.get("month") as string
  const amountReceived = parseFloat(formData.get("amountReceived") as string)
  const balance = parseFloat(formData.get("balance") as string)
  const date = formData.get("date") as string
  const session = getCurrentSession()

  await prisma.transportPayment.create({
    data: {
      transportStudentId,
      month,
      amountReceived,
      balance,
      session,
      date
    }
  })

  revalidatePath("/transport")
}

export async function removeFromTransport(id: number) {
  await prisma.transportStudent.delete({
    where: { id }
  })
  revalidatePath("/transport")
}
