"use client"

import { useState, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatCurrency, formatDate, MONTHS, FEE_TYPES, CLASSES, concessionFor, serviceConcession } from "@/lib/utils"
import { recordPayment, receiptNoExists, recordServicePayment } from "@/app/fees/actions"

type StudentWithPayments = any // Type appropriately based on Prisma structure

export function FeeCollectionClient({
  students,
  initialStudentId = null,
}: {
  students: StudentWithPayments[]
  initialStudentId?: number | null
}) {
  // Arriving from a student page (/fees?student=<id>) opens that student straight away.
  const initialStudent = students.find((s) => s.id === initialStudentId) ?? null

  const [search, setSearch] = useState("")
  const [classFilter, setClassFilter] = useState(initialStudent ? initialStudent.class : "All")
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(
    initialStudent ? initialStudent.id : null
  )
  const [feeType, setFeeType] = useState<string>("monthly")
  const [amount, setAmount] = useState<string>(
    initialStudent ? String(concessionFor(initialStudent).effectiveMonthlyFee) : ""
  )
  const [month, setMonth] = useState<string>(MONTHS[0])
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [receiptNo, setReceiptNo] = useState("")
  const [setupRate, setSetupRate] = useState("")
  const [setupRoute, setSetupRoute] = useState("")
  const [receiptWarning, setReceiptWarning] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const filteredStudents = useMemo(() => {
    const inClass = classFilter === "All"
      ? students
      : students.filter(s => s.class === classFilter)
    if (!search.trim()) {
      // With a class picked, show the whole class; otherwise just a short preview.
      return classFilter === "All" ? inClass.slice(0, 5) : inClass
    }
    const lowerSearch = search.toLowerCase()
    return inClass.filter(s =>
      s.name.toLowerCase().includes(lowerSearch) ||
      s.parentName.toLowerCase().includes(lowerSearch) ||
      (s.contact ?? "").includes(lowerSearch)
    ).slice(0, 50)
  }, [search, students, classFilter])

  const student = students.find(s => s.id === selectedStudentId)
  // Concessions reduce what the student actually owes, so charge the net amount.
  const conc = student ? concessionFor(student) : null

  // Transport / CCTV / day care are billed separately, but collected at the same
  // desk — offer them as fee types when the student is enrolled in them.
  // All three are always offered. A student who is not on a service yet gets an
  // inline setup step, so a first van payment can be taken at the desk.
  const SERVICES = [
    { key: "transport", label: "Transport (Van)", info: student?.transportInfo, rateKey: "monthlyFee" },
    { key: "cctv", label: "CCTV", info: student?.cctvInfo, rateKey: "monthlyRate" },
    { key: "dayCare", label: "Day Care", info: student?.dayCareInfo, rateKey: "monthlyRate" },
  ] as { key: string; label: string; info: any; rateKey: string }[]

  // A service can carry its own concession, so charge the discounted rate.
  // sv.info is null until the student is enrolled, so never index into it blind.
  const rateOf = (sv: { info: any; rateKey: string }) =>
    serviceConcession({
      monthlyFee: sv.info?.[sv.rateKey] ?? 0,
      waiverType: sv.info?.waiverType,
      waiverValue: sv.info?.waiverValue,
    })

  const activeService = SERVICES.find(s => s.key === feeType)
  const needsSetup = !!activeService && !activeService.info
  const serviceRate = activeService?.info ? rateOf(activeService).effectiveFee : 0
  const servicePaidMonths = new Set<string>(
    (activeService?.info?.payments ?? [])
      .filter((p: any) => p.amountReceived >= serviceRate)
      .map((p: any) => p.month)
  )

  // Calculate grid state
  const monthlyPayments = useMemo(() => {
    if (!student) return []
    return student.payments.filter((p: any) => p.feeType === 'monthly')
  }, [student])

  const paidMonths = new Set(monthlyPayments.map((p: any) => p.month))

  const handleFeeTypeChange = (val: string) => {
    setFeeType(val)
    if (student) {
      const c = concessionFor(student)
      const sv = SERVICES.find(x => x.key === val)
      if (sv) setAmount(sv.info ? String(rateOf(sv).effectiveFee) : "")
      else if (val === 'registration') setAmount(student.registrationFee.toString())
      else if (val === 'annual') setAmount(Math.max(0, c.effectiveAnnualFee - student.annualFeePaid).toString())
      else if (val === 'monthly') setAmount(c.effectiveMonthlyFee.toString())
      else setAmount("")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!student) return
    setIsSubmitting(true)
    const formData = new FormData()
    formData.append("studentId", student.id.toString())
    formData.append("amount", amount)
    formData.append("date", date)
    formData.append("receiptNo", receiptNo)

    if (activeService) {
      formData.append("service", activeService.key)
      formData.append("month", month)
      if (needsSetup) {
        formData.append("monthlyFee", setupRate)
        formData.append("route", setupRoute)
        formData.append("startDate", date)
      }
      await recordServicePayment(formData)
    } else {
      formData.append("feeType", feeType)
      if (feeType === 'monthly') formData.append("month", month)
      await recordPayment(formData)
    }
    setIsSubmitting(false)
    setAmount("")
    setReceiptNo("")
    setReceiptWarning(null)
    setSetupRate("")
    setSetupRoute("")
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Select Student</CardTitle>
          <CardDescription>Filter by class, or search by student, parent or contact</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="sm:w-[180px]">
              <Select value={classFilter} onValueChange={(v) => { setClassFilter(v); setSelectedStudentId(null) }}>
                <SelectTrigger>
                  <SelectValue placeholder="Class" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Classes</SelectItem>
                  {CLASSES.map(cls => (
                    <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Show the list when searching, or when a class is picked — otherwise
              the class filter would select students you cannot see. */}
          {(search || classFilter !== "All") && (
            <div className="mt-4 border rounded-md divide-y overflow-hidden max-h-64 overflow-y-auto">
              {filteredStudents.map(s => (
                <div 
                  key={s.id} 
                  className={`p-3 cursor-pointer hover:bg-slate-50 transition-colors ${selectedStudentId === s.id ? 'bg-primary-50 border-l-4 border-primary-600' : ''}`}
                  onClick={() => setSelectedStudentId(s.id)}
                >
                  <div className="font-medium">{s.name}</div>
                  <div className="text-sm text-muted-foreground">{s.class} • Parent: {s.parentName}</div>
                </div>
              ))}
              {filteredStudents.length === 0 && (
                <div className="p-4 text-center text-muted-foreground">No students found</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {student && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-blue-800">Registration Fee</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(student.registrationFee)}</div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-indigo-800">Annual Fee</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(student.annualFeePaid)} / {formatCurrency(conc!.effectiveAnnualFee)}</div>
                {conc!.annualDiscount > 0 && (
                  <p className="text-xs text-blue-700 mt-1">after {formatCurrency(conc!.annualDiscount)} concession</p>
                )}
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-emerald-800">Monthly Fee</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(conc!.effectiveMonthlyFee)}</div>
                {conc!.monthlyDiscount > 0 && (
                  <p className="text-xs text-blue-700 mt-1">
                    {formatCurrency(student.monthlyFee)} less {conc!.label}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Monthly Fee Grid (Apr - Mar)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                {MONTHS.map(m => {
                  const isPaid = paidMonths.has(m)
                  return (
                    <div 
                      key={m} 
                      className={`p-3 rounded-lg border flex flex-col items-center justify-center gap-1 ${
                        isPaid ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <span className="text-sm font-medium">{m.substring(0, 3)}</span>
                      {isPaid ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Record Payment</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Fee Type</Label>
                    <Select value={feeType} onValueChange={handleFeeTypeChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {FEE_TYPES.map(t => (
                          <SelectItem key={t} value={t}>
                            {t.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </SelectItem>
                        ))}
                        {SERVICES.map(sv => (
                          <SelectItem key={sv.key} value={sv.key}>{sv.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {(feeType === 'monthly' || activeService) && (
                    <div className="space-y-2">
                      <Label>Month</Label>
                      <Select value={month} onValueChange={setMonth}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select month" />
                        </SelectTrigger>
                        <SelectContent>
                          {MONTHS.filter(m => !(activeService ? servicePaidMonths : paidMonths).has(m)).map(m => (
                            <SelectItem key={m} value={m}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Amount</Label>
                    <Input 
                      type="number" 
                      required 
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input 
                      type="date" 
                      required 
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Receipt No.</Label>
                    <Input
                      placeholder="From the printed receipt"
                      value={receiptNo}
                      onChange={(e) => { setReceiptNo(e.target.value); setReceiptWarning(null) }}
                      onBlur={async (e) => {
                        const v = e.target.value.trim()
                        setReceiptWarning(v && await receiptNoExists(v)
                          ? `Receipt ${v} is already recorded this session.`
                          : null)
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      Leave blank to generate one automatically.
                    </p>
                  </div>
                </div>

                {needsSetup && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                    <p className="text-sm text-amber-900">
                      <span className="font-medium">{student.name} is not on {activeService!.label} yet.</span>{" "}
                      Enter the monthly rate and this payment will add them and record it together.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Monthly rate *</Label>
                        <Input
                          type="number"
                          min="1"
                          required
                          value={setupRate}
                          onChange={(e) => { setSetupRate(e.target.value); if (!amount) setAmount(e.target.value) }}
                          placeholder={activeService!.key === "cctv" ? "200" : "800"}
                        />
                      </div>
                      {activeService!.key === "transport" && (
                        <div className="space-y-2">
                          <Label>Route</Label>
                          <Input
                            value={setupRoute}
                            onChange={(e) => setSetupRoute(e.target.value)}
                            placeholder="Optional"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {receiptWarning && (
                  <p className="text-sm text-amber-700 bg-amber-50 rounded-md px-3 py-2">
                    {receiptWarning}
                  </p>
                )}

                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Recording..." : "Record Payment"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Payments</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Mobile card view */}
              <div className="space-y-3 md:hidden">
                {student.payments.slice().reverse().map((p: any) => (
                  <div key={p.id} className="rounded-lg border bg-gray-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{p.feeType.replace('_', ' ')}</span>
                      <span className="font-semibold text-emerald-600">{formatCurrency(p.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{formatDate(p.date)} {p.month ? `• ${p.month}` : ''}</span>
                      <span>#{p.receiptNo || '-'}</span>
                    </div>
                    <a
                      href={`/api/receipt/${p.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 bg-primary-50 px-2 py-1 rounded border border-primary-200"
                    >
                      🖨️ Print
                    </a>
                  </div>
                ))}
                {student.payments.length === 0 && (
                  <div className="text-center py-6 text-muted-foreground">No payments recorded</div>
                )}
              </div>

              {/* Desktop table view */}
              <div className="hidden md:block border rounded-md overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-4 py-3">Receipt</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Month</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3 text-center">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {student.payments.slice().reverse().map((p: any) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-medium">{p.receiptNo}</td>
                        <td className="px-4 py-3">{formatDate(p.date)}</td>
                        <td className="px-4 py-3 capitalize">{p.feeType.replace('_', ' ')}</td>
                        <td className="px-4 py-3">{p.month || '-'}</td>
                        <td className="px-4 py-3 font-medium text-emerald-600">{formatCurrency(p.amount)}</td>
                        <td className="px-4 py-3 text-center">
                          <a
                            href={`/api/receipt/${p.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-800 bg-primary-50 px-2 py-1 rounded border border-primary-200 hover:bg-primary-100 transition-colors"
                          >
                            🖨️ Print
                          </a>
                        </td>
                      </tr>
                    ))}
                    {student.payments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                          No payments recorded
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
