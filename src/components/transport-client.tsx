"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatCurrency, MONTHS } from "@/lib/utils"
import { addToTransport, recordTransportPayment, removeFromTransport } from "@/app/transport/actions"
import { ServiceEditDialog } from "@/components/service-edit-dialog"
import { serviceConcession } from "@/lib/utils"

type Props = {
  transportStudents: any[]
  availableStudents: any[]
}

export function TransportClient({ transportStudents, availableStudents }: Props) {
  const [expandedId, setExpandedId] = useState<number | null>(null)
  
  // Add dialog state
  const [addStudentId, setAddStudentId] = useState<string>("")
  const [route, setRoute] = useState("")
  const [monthlyFee, setMonthlyFee] = useState("")
  const [startDate, setStartDate] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  
  // Payment form state
  const [payMonth, setPayMonth] = useState<string>(MONTHS[0])
  const [payAmount, setPayAmount] = useState("")
  const [payBalance, setPayBalance] = useState("0")
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0])
  const [isPaying, setIsPaying] = useState(false)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsAdding(true)
    const formData = new FormData()
    formData.append("studentId", addStudentId)
    formData.append("route", route)
    formData.append("monthlyFee", monthlyFee)
    formData.append("startDate", startDate)
    await addToTransport(formData)
    setIsAdding(false)
  }

  const handlePayment = async (e: React.FormEvent, tsId: number) => {
    e.preventDefault()
    setIsPaying(true)
    const formData = new FormData()
    formData.append("transportStudentId", tsId.toString())
    formData.append("month", payMonth)
    formData.append("amountReceived", payAmount)
    formData.append("balance", payBalance)
    formData.append("date", payDate)
    await recordTransportPayment(formData)
    setIsPaying(false)
    setPayAmount("")
    setPayBalance("0")
  }

  const handleRemove = async (id: number) => {
    if (confirm("Are you sure you want to remove this student from transport?")) {
      await removeFromTransport(id)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-xl font-semibold">Active Transport Students</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">Add Student to Transport</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add to Transport</DialogTitle>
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
                <Label>Route</Label>
                <Input required value={route} onChange={e => setRoute(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Monthly Fee</Label>
                <Input type="number" required value={monthlyFee} onChange={e => setMonthlyFee(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <Button type="submit" disabled={isAdding} className="w-full">
                {isAdding ? "Adding..." : "Add"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-4">
        {transportStudents.map(ts => (
          <Card key={ts.id} className="overflow-hidden">
            <div 
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => setExpandedId(expandedId === ts.id ? null : ts.id)}
            >
              <div>
                <div className="font-semibold text-lg">{ts.student.name}</div>
                <div className="text-sm text-muted-foreground">
                  Parent: {ts.student.parentName} | Class: {ts.student.class} | Route: {ts.route}
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                <div className="text-left sm:text-right">
                  {serviceConcession({ monthlyFee: ts.monthlyFee, waiverType: ts.waiverType, waiverValue: ts.waiverValue }).active ? (
                    <>
                      <div className="font-bold text-primary-600">
                        <span className="line-through text-slate-400 font-normal mr-1">{formatCurrency(ts.monthlyFee)}</span>
                        {formatCurrency(serviceConcession({ monthlyFee: ts.monthlyFee, waiverType: ts.waiverType, waiverValue: ts.waiverValue }).effectiveFee)}
                      </div>
                      <div className="text-xs text-blue-700">
                        {serviceConcession({ monthlyFee: ts.monthlyFee, waiverType: ts.waiverType, waiverValue: ts.waiverValue }).label}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-bold text-primary-600">{formatCurrency(ts.monthlyFee)}</div>
                      <div className="text-xs text-muted-foreground">per month</div>
                    </>
                  )}
                </div>
                <span onClick={(e) => e.stopPropagation()}>
                  <ServiceEditDialog
                    kind="transport"
                    id={ts.id}
                    studentName={ts.student.name}
                    monthlyFee={ts.monthlyFee}
                    route={ts.route}
                    startDate={ts.startDate}
                    waiverType={ts.waiverType}
                    waiverValue={ts.waiverValue}
                    waiverNote={ts.waiverNote}
                  />
                </span>
                <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleRemove(ts.id); }}>
                  Remove
                </Button>
              </div>
            </div>

            {expandedId === ts.id && (
              <div className="border-t bg-slate-50 p-4">
                <h4 className="font-medium mb-3">Monthly Payments (Apr - Mar)</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 mb-6">
                  {MONTHS.map(m => {
                    const payment = ts.payments.find((p: any) => p.month === m)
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
                  <form onSubmit={(e) => handlePayment(e, ts.id)} className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-3">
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
                    <div className="w-full sm:w-40">
                      <Label className="mb-1 block text-xs">Date</Label>
                      <Input type="date" required value={payDate} onChange={e => setPayDate(e.target.value)} />
                    </div>
                    <Button type="submit" disabled={isPaying} className="w-full sm:w-auto">Record</Button>
                  </form>
                </div>
              </div>
            )}
          </Card>
        ))}

        {transportStudents.length === 0 && (
          <div className="text-center p-8 text-muted-foreground border rounded bg-slate-50">
            No students currently enrolled in transport.
          </div>
        )}
      </div>
    </div>
  )
}
