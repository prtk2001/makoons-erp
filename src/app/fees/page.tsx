import { prisma } from "@/lib/db"
import { getCurrentSession } from "@/lib/utils"
import { FeeCollectionClient } from "@/components/fee-collection-client"

export const dynamic = "force-dynamic"

export default async function FeesPage({
  searchParams,
}: {
  searchParams: { student?: string }
}) {
  const session = getCurrentSession()
  const requestedId = Number(searchParams.student)
  const initialStudentId = Number.isInteger(requestedId) ? requestedId : null
  
  // Fetch all active students in the current session
  const students = await prisma.student.findMany({
    where: { 
      session,
      isActive: true
    },
    include: {
      payments: { orderBy: { createdAt: 'asc' } },
      transportInfo: { include: { payments: true } },
      cctvInfo: { include: { payments: true } },
      dayCareInfo: { include: { payments: true } },
    },
    orderBy: [{ class: 'asc' }, { name: 'asc' }]
  })

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Fee Collection</h1>
        <p className="text-muted-foreground mt-1 md:mt-2 text-sm md:text-base">
          Manage student fees, record payments, and view monthly fee status.
        </p>
      </div>
      
      <FeeCollectionClient students={students} initialStudentId={initialStudentId} />
    </div>
  )
}
