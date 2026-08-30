"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatCurrency, MONTHS } from "@/lib/utils"
import { addToCCTV, removeCCTV, recordCCTVPayment, addToDayCare, removeDayCare, recordDayCarePayment } from "@/app/services/actions"
import { ServiceEditDialog } from "@/components/service-edit-dialog"
import { serviceConcession } from "@/lib/utils"

type Props = {
  cctvStudents: any[]
  dayCareStudents: any[]
  availableCCTVStudents: any[]
  availableDayCareStudents: any[]
}

export function ServicesClient({ cctvStudents, dayCareStudents, availableCCTVStudents, availableDayCareStudents }: Props) {
  const [activeTab, setActiveTab] = useState<'cctv' | 'daycare'>('cctv')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  
  // Add state
  const [addStudentId, setAddStudentId] = useState<string>("")
  const [monthlyRate, setMonthlyRate] = useState("")
  const [installDate, setInstallDate] = useState("") // CCTV only
  const [isAdding, setIsAdding] = useState(false)
  
  // Payment form state
  const [payMonth, setPayMonth] = useState<string>(MONTHS[0])
  const [payAmount, setPayAmount] = useState("")
  const [payBalance, setPayBalance] = useState("0")
  const [isPaying, setIsPaying] = useState(false)

  const resetAddForm = () => {
    setAddStudentId("")
    setMonthlyRate("")
    setInstallDate("")
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsAdding(true)
    const formData = new FormData()
    formData.append("studentId", addStudentId)
    formData.append("monthlyRate", monthlyRate)
    
    if (activeTab === 'cctv') {
      formData.append("installDate", installDate)
      await addToCCTV(formData)
    } else {
      await addToDayCare(formData)
    }
    
    setIsAdding(false)
    resetAddForm()
  }

  const handlePayment = async (e: React.FormEvent, recordId: number) => {
    e.preventDefault()
    setIsPaying(true)
    const formData = new FormData()
    formData.append("month", payMonth)
    formData.append("amountReceived", payAmount)
    formData.append("balance", payBalance)
    
    if (activeTab === 'cctv') {
      formData.append("cctvStudentId", recordId.toString())
      await recordCCTVPayment(formData)
    } else {
      formData.append("dayCareStudentId", recordId.toString())
      await recordDayCarePayment(formData)
    }
    
    setIsPaying(false)
    setPayAmount("")
    setPayBalance("0")
  }

  const handleRemove = async (id: number) => {
    if (confirm(`Are you sure you want to remove this student from ${activeTab.toUpperCase()}?`)) {
      if (activeTab === 'cctv') await removeCCTV(id)
      else await removeDayCare(id)
    }
  }

  const students = activeTab === 'cctv' ? cctvStudents : dayCareStudents
  const availableStudents = activeTab === 'cctv' ? availableCCTVStudents : availableDayCareStudents

  return (
    <div className="space-y-6">
      <div className="flex space-x-2 border-b overflow-x-auto">
        <button
          onClick={() => { setActiveTab('cctv'); setExpandedId(null); resetAddForm(); }}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors ${activeTab === 'cctv' ? 'border-primary-600 text-primary-600' : 'border-transparent text-muted-foreground hover:text-slate-900'}`}
        >
          CCTV
        </button>
        <button
          onClick={() => { setActiveTab('daycare'); setExpandedId(null); resetAddForm(); }}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors ${activeTab === 'daycare' ? 'border-primary-600 text-primary-600' : 'border-transparent text-muted-foreground hover:text-slate-900'}`}
        >
          Day Care
        </button>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-xl font-semibold capitalize">{activeTab} Students</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">Add Student to {activeTab.toUpperCase()}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add to {activeTab.toUpperCase()}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2">
                <Label>Student</Label>
                <Select value={addStudentId} onValueChange={setAddStudentId}>
                  <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                  <SelectContent>
                    {availableStudents.map(s => (
                      <SelectItem key={s.id} value={s.id.toString()}>{s.name} ({s.class})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Monthly Rate</Label>
                <Input type="number" required value={monthlyRate} onChange={e => setMonthlyRate(e.target.value)} />
              </div>
              {activeTab === 'cctv' && (
                <div className="space-y-2">
                  <Label>Install Date</Label>
                  <Input type="date" value={installDate} onChange={e => setInstallDate(e.target.value)} />
                </div>
              )}
              <Button type="submit" disabled={isAdding} className="w-full">
                {isAdding ? "Adding..." : "Add"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-4">
        {students.map(record => (
          <Card key={record.id} className="overflow-hidden">
            <div 
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => setExpandedId(expandedId === record.id ? null : record.id)}
            >
              <div>
                <div className="font-semibold text-lg">{record.student.name}</div>
                <div className="text-sm text-muted-foreground">
                  Parent: {record.student.parentName} | Class: {record.student.class}
                  {activeTab === 'cctv' && ` | Installed: ${record.installDate || '-'}`}
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                <div className="text-left sm:text-right">
                  {(() => {
                    const c = serviceConcession({ monthlyFee: record.monthlyRate, waiverType: record.waiverType, waiverValue: record.waiverValue })
                    return c.active ? (
                      <>
                        <div className="font-bold text-primary-600">
                          <span className="line-through text-slate-400 font-normal mr-1">{formatCurrency(record.monthlyRate)}</span>
                          {formatCurrency(c.effectiveFee)}
                        </div>
                        <div className="text-xs text-blue-700">{c.label}</div>
                      </>
                    ) : (
                      <>
                        <div className="font-bold text-primary-600">{formatCurrency(record.monthlyRate)}</div>
                        <div className="text-xs text-muted-foreground">per month</div>
                      </>
                    )
                  })()}
                </div>
                <span onClick={(e) => e.stopPropagation()}>
                  <ServiceEditDialog
                    kind={activeTab === 'cctv' ? 'cctv' : 'dayCare'}
                    id={record.id}
                    studentName={record.student.name}
                    monthlyFee={record.monthlyRate}
                    startDate={record.installDate}
                    waiverType={record.waiverType}
                    waiverValue={record.waiverValue}
                    waiverNote={record.waiverNote}
                  />
                </span>
                <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleRemove(record.id); }}>
                  Remove
                </Button>
              </div>
            </div>

            {expandedId === record.id && (
              <div className="border-t bg-slate-50 p-4">
                <h4 className="font-medium mb-3">Monthly Payments (Apr - Mar)</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 mb-6">
                  {MONTHS.map(m => {
                    const payment = record.payments.find((p: any) => p.month === m)
                    const isPaid = !!payment
                    const hasBalance = payment && payment.balance > 0
                    
                    return (
                      <div key={m} className={`p-2 rounded border text-sm flex flex-col ${
                        isPaid && !hasBalance ? 'bg-emerald-100 border-emerald-200' :
                        hasBalance ? 'bg-amber-100 border-amber-200' :
                        'bg-white border-slate-200'
                      }`}>
                        <span className="font-medium">{m}</span>
                        {isPaid ? (
                          <>
                            <span className="text-xs text-slate-600">Recv: {formatCurrency(payment.amountReceived)}</span>
                            {hasBalance && <span className="text-xs text-red-600">Bal: {formatCurrency(payment.balance)}</span>}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Unpaid</span>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="bg-white p-4 rounded border">
                  <h4 className="font-medium mb-3">Record Payment</h4>
                  <form onSubmit={(e) => handlePayment(e, record.id)} className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-3">
                    <div className="w-full sm:w-32">
                      <Label className="mb-1 block text-xs">Month</Label>
                      <Select value={payMonth} onValueChange={setPayMonth}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-full sm:w-32">
                      <Label className="mb-1 block text-xs">Received</Label>
                      <Input type="number" required value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                    </div>
                    <div className="w-full sm:w-32">
                      <Label className="mb-1 block text-xs">Balance</Label>
                      <Input type="number" required value={payBalance} onChange={e => setPayBalance(e.target.value)} />
                    </div>
                    <Button type="submit" disabled={isPaying} className="w-full sm:w-auto">Record</Button>
                  </form>
                </div>
              </div>
            )}
          </Card>
        ))}

        {students.length === 0 && (
          <div className="text-center p-8 text-muted-foreground border rounded bg-slate-50">
            No students currently enrolled in {activeTab.toUpperCase()}.
          </div>
        )}
      </div>
    </div>
  )
}
