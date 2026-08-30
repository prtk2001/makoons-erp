import { prisma } from "@/lib/db"
import { getCurrentSession } from "@/lib/utils"
import { TransportClient } from "@/components/transport-client"

export const dynamic = "force-dynamic"

export default async function TransportPage() {
  const session = getCurrentSession()
  
  // Only students still at the school — otherwise this count disagrees with
  // the dashboard and Reports, which both exclude students who have left.
  const transportStudents = await prisma.transportStudent.findMany({
    where: { student: { isActive: true, session } },
    include: {
      student: true,
      payments: {
        where: { session }
      }
    },
    orderBy: { student: { name: 'asc' } }
  })

  const availableStudents = await prisma.student.findMany({
    where: { 
      session,
      isActive: true,
      transportInfo: null
    },
    orderBy: { name: 'asc' }
  })

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Transport Management</h1>
        <p className="text-muted-foreground mt-2">
          Manage transport routes, fees, and monthly payments for students.
        </p>
        <p className="mt-2 text-sm">
          <span className="font-semibold text-slate-900">{transportStudents.length}</span>
          <span className="text-muted-foreground"> students currently using the van</span>
        </p>
      </div>
      
      <TransportClient 
        transportStudents={transportStudents} 
        availableStudents={availableStudents} 
      />
    </div>
  )
}
