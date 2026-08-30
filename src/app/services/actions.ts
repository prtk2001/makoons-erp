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

/** Change a CCTV rate or install date in place, keeping payment history. */
export async function updateCCTV(id: number, formData: FormData) {
  const monthlyRate = parseFloat(formData.get("monthlyRate") as string)
  const installDate = (formData.get("installDate") as string) || null

  await prisma.cCTVStudent.update({
    where: { id },
    data: {
      monthlyRate: Number.isFinite(monthlyRate) ? monthlyRate : undefined,
      installDate,
      ...readServiceConcession(formData),
    },
  })

  revalidatePath("/services")
  revalidatePath("/fees")
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}

/** Change a day care rate in place, keeping payment history. */
export async function updateDayCare(id: number, formData: FormData) {
  const monthlyRate = parseFloat(formData.get("monthlyRate") as string)

  await prisma.dayCareStudent.update({
    where: { id },
    data: {
      monthlyRate: Number.isFinite(monthlyRate) ? monthlyRate : undefined,
      ...readServiceConcession(formData),
    },
  })

  revalidatePath("/services")
  revalidatePath("/fees")
  revalidatePath("/students")
  revalidatePath("/reports")
  revalidatePath("/")
}
