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

/**
 * Change a student's route, fee or start date in place.
 * Previously the only way to change a van fee was to remove the student and
 * re-add them, which cascade-deleted every payment they had made.
 */
/**
 * Concession fields shared by the three services. `none` clears the discount.
 */
function readServiceConcession(formData: FormData) {
  const waiverType = (formData.get("waiverType") as string) || "none"
  const raw = parseFloat(formData.get("waiverValue") as string)
  let waiverValue = Number.isFinite(raw) && raw > 0 ? raw : 0
  if (waiverType === "percent") waiverValue = Math.min(waiverValue, 100)
  const active = waiverType !== "none" && waiverValue > 0
  return {
    waiverType: active ? waiverType : "none",
    waiverValue: active ? waiverValue : 0,
    waiverNote: active ? ((formData.get("waiverNote") as string) || null) : null,
  }
}

export async function updateTransport(id: number, formData: FormData) {
  const route = (formData.get("route") as string) || null
  const monthlyFee = parseFloat(formData.get("monthlyFee") as string)
  const startDate = (formData.get("startDate") as string) || null

  await prisma.transportStudent.update({
    where: { id },
    data: {
      route,
      monthlyFee: Number.isFinite(monthlyFee) ? monthlyFee : undefined,
      startDate,
      ...readServiceConcession(formData),
    },
  })

  revalidatePath("/transport")
  revalidatePath("/fees")
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}
