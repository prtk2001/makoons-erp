import { prisma } from "@/lib/db"
import { getCurrentSession } from "@/lib/utils"
import { ServicesClient } from "@/components/services-client"

export const dynamic = "force-dynamic"

export default async function ServicesPage() {
  const session = getCurrentSession()
  
  const cctvStudents = await prisma.cCTVStudent.findMany({
    where: { student: { isActive: true, session } },
    include: {
      student: true,
      payments: { where: { session } }
    },
    orderBy: { student: { name: 'asc' } }
  })

  const dayCareStudents = await prisma.dayCareStudent.findMany({
    where: { student: { isActive: true, session } },
    include: {
      student: true,
      payments: { where: { session } }
    },
    orderBy: { student: { name: 'asc' } }
  })

  const allActiveStudents = await prisma.student.findMany({
    where: { session, isActive: true },
    orderBy: { name: 'asc' }
  })

  const availableCCTVStudents = allActiveStudents.filter(s => !cctvStudents.some(c => c.studentId === s.id))
  const availableDayCareStudents = allActiveStudents.filter(s => !dayCareStudents.some(d => d.studentId === s.id))

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Services Management</h1>
        <p className="text-muted-foreground mt-2">
          Manage CCTV and Day Care enrollments and payments.
        </p>
        <p className="mt-2 text-sm">
          <span className="font-semibold text-slate-900">{cctvStudents.length}</span>
          <span className="text-muted-foreground"> on CCTV</span>
          <span className="text-muted-foreground"> • </span>
          <span className="font-semibold text-slate-900">{dayCareStudents.length}</span>
          <span className="text-muted-foreground"> in day care</span>
        </p>
      </div>
      
      <ServicesClient 
        cctvStudents={cctvStudents}
        dayCareStudents={dayCareStudents}
        availableCCTVStudents={availableCCTVStudents}
        availableDayCareStudents={availableDayCareStudents}
      />
    </div>
  )
}
