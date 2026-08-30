"use client";

import { useMemo, useState } from "react";
import { addStaff, updateStaff, deleteStaff, recordAttendance, markStaffLeft, reactivateStaff, raiseSalary, undoSalaryChange } from "@/app/staff/actions";
import { formatCurrency, MONTHS, currentAcademicMonth } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PlusCircle, Trash2, ChevronDown, ChevronRight, UserPlus, UserMinus, UserCheck, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function StaffClient({ initialStaff }: { initialStaff: any[] }) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isStaffOpen, setIsStaffOpen] = useState(false);
  const [isAttOpen, setIsAttOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<"active" | "left" | "All">("active");
  const [leaving, setLeaving] = useState<any>(null);
  const [raising, setRaising] = useState<any>(null);

  const [staffForm, setStaffForm] = useState({
    name: "",
    role: "",
    salary: "",
    perDayRate: "",
    contact: "",
    joinDate: "",
  });

  const visibleStaff = useMemo(
    () =>
      initialStaff.filter((s: any) =>
        statusFilter === "All" ? true : statusFilter === "active" ? s.isActive : !s.isActive
      ),
    [initialStaff, statusFilter]
  );
  const leftCount = initialStaff.filter((s: any) => !s.isActive).length;
  const activeSalaryBill = initialStaff
    .filter((s: any) => s.isActive)
    .reduce((a: number, s: any) => a + s.salary, 0);

  const [attForm, setAttForm] = useState<{
    month: string;
    daysPresent: string;
    totalDays: string;
    salaryPaid: string;
    advancePaid: string;
  }>({
    month: MONTHS[new Date().getMonth()] || "April",
    daysPresent: "",
    totalDays: "30",
    salaryPaid: "",
    advancePaid: "0",
  });

  const handleSalaryChange = (val: string) => {
    const salary = parseFloat(val) || 0;
    setStaffForm({
      ...staffForm,
      salary: val,
      perDayRate: (salary / 30).toFixed(2),
    });
  };

  const handleAttDaysChange = (val: string, total: string) => {
    const days = parseFloat(val) || 0;
    const tDays = parseFloat(total) || 30;
    const baseSalary = selectedStaff?.salary || 0;
    const calcSalary = (baseSalary / tDays) * days;
    setAttForm({
      ...attForm,
      daysPresent: val,
      totalDays: total,
      salaryPaid: calcSalary.toFixed(2),
    });
  };

  async function handleStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    await addStaff({
      name: staffForm.name,
      role: staffForm.role,
      salary: parseFloat(staffForm.salary) || 0,
      perDayRate: parseFloat(staffForm.perDayRate) || 0,
      contact: staffForm.contact,
      joinDate: staffForm.joinDate,
    });
    setIsStaffOpen(false);
    setStaffForm({ name: "", role: "", salary: "", perDayRate: "", contact: "", joinDate: "" });
    router.refresh();
  }

  async function handleAttSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStaff) return;
    await recordAttendance({
      staffId: selectedStaff.id,
      month: attForm.month,
      daysPresent: parseFloat(attForm.daysPresent) || 0,
      totalDays: parseFloat(attForm.totalDays) || 30,
      salaryPaid: parseFloat(attForm.salaryPaid) || 0,
      advancePaid: parseFloat(attForm.advancePaid) || 0,
    });
    setIsAttOpen(false);
  }

  async function handleDelete(id: number) {
    if (confirm("Delete this staff member?")) {
      await deleteStaff(id);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-[190px]">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Currently working</SelectItem>
                <SelectItem value="left">Left ({leftCount})</SelectItem>
                <SelectItem value="All">All staff</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-sm text-muted-foreground hidden sm:block">
            Monthly salary bill: <span className="font-medium">{formatCurrency(activeSalaryBill)}</span>
          </p>
        </div>
        <Dialog open={isStaffOpen} onOpenChange={setIsStaffOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">
              <UserPlus className="w-4 h-4 mr-2" /> Add Staff
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Staff Member</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Input required value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} placeholder="Teacher, Driver, Maid..." />
              </div>
              <div className="space-y-2">
                <Label>Monthly Salary</Label>
                <Input type="number" required value={staffForm.salary} onChange={(e) => handleSalaryChange(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Per Day Rate (Auto-calculated)</Label>
                <Input type="number" step="0.01" value={staffForm.perDayRate} onChange={(e) => setStaffForm({ ...staffForm, perDayRate: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contact</Label>
                  <Input value={staffForm.contact} onChange={(e) => setStaffForm({ ...staffForm, contact: e.target.value })} placeholder="9876543210" />
                </div>
                <div className="space-y-2">
                  <Label>Joining Date</Label>
                  <Input type="date" value={staffForm.joinDate} onChange={(e) => setStaffForm({ ...staffForm, joinDate: e.target.value })} />
                </div>
              </div>
              <Button type="submit" className="w-full">Save Staff</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {visibleStaff.map((staff: any) => (
          <Card key={staff.id} className="overflow-hidden">
            <div 
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => setExpandedId(expandedId === staff.id ? null : staff.id)}
            >
              <div className="flex items-center gap-4">
                {expandedId === staff.id ? <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />}
                <div>
                  <h3 className="font-semibold text-lg">
                    {staff.name}
                    {!staff.isActive && (
                      <span className="ml-2 align-middle rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">
                        Left{staff.leftDate ? ` ${staff.leftDate}` : ""}
                      </span>
                    )}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {staff.role}
                    {staff.contact ? ` • ${staff.contact}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
                <div className="text-left sm:text-right">
                  <p className="font-medium">{formatCurrency(staff.salary)}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(staff.perDayRate)}/day</p>
                </div>
                {staff.isActive && (
                  <Button variant="ghost" size="icon" title="Raise salary"
                    onClick={(e) => { e.stopPropagation(); setRaising(staff); }}>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </Button>
                )}
                {staff.isActive ? (
                  <Button variant="ghost" size="icon" title="Mark as left"
                    onClick={(e) => { e.stopPropagation(); setLeaving(staff); }}>
                    <UserMinus className="w-4 h-4 text-slate-500" />
                  </Button>
                ) : (
                  <Button variant="ghost" size="icon" title="Mark as rejoined"
                    onClick={async (e) => { e.stopPropagation(); await reactivateStaff(staff.id); router.refresh(); }}>
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(staff.id); }}>
                  <Trash2 className="w-4 h-4 text-red-500" />
                </Button>
              </div>
            </div>

            {expandedId === staff.id && (
              <div className="border-t bg-slate-50 p-4">
                {staff.salaryChanges?.length > 0 && (
                  <div className="mb-4 rounded-md border bg-white p-3">
                    <h4 className="font-semibold text-sm mb-2">Salary history</h4>
                    <ul className="space-y-1 text-sm">
                      {staff.salaryChanges.map((c: any) => (
                        <li key={c.id} className="flex items-center justify-between">
                          <span>
                            From <span className="font-medium">{c.fromMonth}</span>:{" "}
                            {formatCurrency(c.oldSalary)} → {formatCurrency(c.newSalary)}
                            {c.percentage != null && (
                              <span className="ml-1 text-emerald-700">(+{c.percentage}%)</span>
                            )}
                            {c.note && <span className="ml-2 text-muted-foreground">{c.note}</span>}
                          </span>
                          <Button variant="ghost" size="sm"
                            onClick={async () => { await undoSalaryChange(c.id); router.refresh(); }}>
                            Undo
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                  <h4 className="font-semibold">Attendance & Salary Details</h4>
                  <Dialog open={isAttOpen} onOpenChange={(open) => {
                    if (open) setSelectedStaff(staff);
                    setIsAttOpen(open);
                  }}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="w-full sm:w-auto">
                        <PlusCircle className="w-4 h-4 mr-2" /> Record Month
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Record Attendance for {selectedStaff?.name}</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleAttSubmit} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Month</Label>
                          <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={attForm.month} onChange={(e) => setAttForm({ ...attForm, month: e.target.value })}>
                            {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Total Working Days</Label>
                            <Input type="number" required value={attForm.totalDays} onChange={(e) => handleAttDaysChange(attForm.daysPresent, e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <Label>Days Present</Label>
                            <Input type="number" step="0.5" required value={attForm.daysPresent} onChange={(e) => handleAttDaysChange(e.target.value, attForm.totalDays)} />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Calculated Salary</Label>
                            <Input type="number" required value={attForm.salaryPaid} onChange={(e) => setAttForm({ ...attForm, salaryPaid: e.target.value })} />
                          </div>
                          <div className="space-y-2">
                            <Label>Advance Paid</Label>
                            <Input type="number" required value={attForm.advancePaid} onChange={(e) => setAttForm({ ...attForm, advancePaid: e.target.value })} />
                          </div>
                        </div>
                        <Button type="submit" className="w-full">Save Record</Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>

                {/* Mobile Card View */}
                <div className="space-y-3 md:hidden">
                  {staff.attendance.map((att: any) => (
                    <div key={att.id} className="rounded-lg border bg-white p-4 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-base">{att.month}</span>
                        <span className="text-sm text-emerald-600 font-semibold">{formatCurrency(att.salaryPaid)}</span>
                      </div>
                      <div className="flex justify-between text-sm pt-2 border-t">
                        <span className="text-muted-foreground">Days Present / Total:</span>
                        <span className="font-medium">{att.daysPresent} / {att.totalDays}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Advance Paid:</span>
                        <span className="text-amber-600 font-medium">{formatCurrency(att.advancePaid)}</span>
                      </div>
                    </div>
                  ))}
                  {staff.attendance.length === 0 && (
                    <div className="py-4 text-center text-muted-foreground text-sm">No attendance records found.</div>
                  )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left">
                        <th className="py-2">Month</th>
                        <th className="py-2">Days Present</th>
                        <th className="py-2">Total Days</th>
                        <th className="py-2">Salary Paid</th>
                        <th className="py-2">Advance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.attendance.map((att: any) => (
                        <tr key={att.id} className="border-b border-slate-100">
                          <td className="py-2 font-medium">{att.month}</td>
                          <td className="py-2">{att.daysPresent}</td>
                          <td className="py-2">{att.totalDays}</td>
                          <td className="py-2 text-emerald-600 font-medium">{formatCurrency(att.salaryPaid)}</td>
                          <td className="py-2 text-amber-600">{formatCurrency(att.advancePaid)}</td>
                        </tr>
                      ))}
                      {staff.attendance.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-muted-foreground text-sm">No attendance records found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        ))}
        {visibleStaff.length === 0 && (
          <div className="text-center py-12 text-muted-foreground border rounded-lg bg-slate-50">
            {statusFilter === "left"
              ? "No staff have been marked as left."
              : "No staff members found. Add one to get started."}
          </div>
        )}
      </div>

      {/* Raise salary */}
      <Dialog open={!!raising} onOpenChange={(o) => !o && setRaising(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Raise {raising?.name}&apos;s salary</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget as HTMLFormElement);
              const pct = parseFloat(fd.get("percentage") as string);
              if (!Number.isFinite(pct)) return;
              await raiseSalary(raising.id, pct, fd.get("fromMonth") as string, fd.get("note") as string);
              setRaising(null);
              router.refresh();
            }}
            className="space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              Current salary {raising && formatCurrency(raising.salary)}. Past months keep the
              figure they were paid on; the change is recorded and can be undone.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Increase (%)</Label>
                <Input name="percentage" type="number" step="0.5" defaultValue="10" required />
              </div>
              <div className="space-y-2">
                <Label>From month</Label>
                <Select name="fromMonth" defaultValue={currentAcademicMonth()}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Note (optional)</Label>
              <Input name="note" placeholder="Annual increment, promotion..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRaising(null)}>Cancel</Button>
              <Button type="submit">Apply raise</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark staff as left */}
      <Dialog open={!!leaving} onOpenChange={(open) => !open && setLeaving(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Mark {leaving?.name} as left</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget as HTMLFormElement);
              await markStaffLeft(
                leaving.id,
                fd.get("leftDate") as string,
                fd.get("leftReason") as string
              );
              setLeaving(null);
              router.refresh();
            }}
            className="space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              They stop counting towards the monthly salary bill. Attendance and salary
              history is kept, and you can mark them as rejoined later.
            </p>
            <div className="space-y-2">
              <Label>Date of leaving</Label>
              <Input type="date" name="leftDate" defaultValue={new Date().toISOString().split("T")[0]} />
            </div>
            <div className="space-y-2">
              <Label>Reason (optional)</Label>
              <Input name="leftReason" placeholder="Resigned, contract ended, ..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLeaving(null)}>Cancel</Button>
              <Button type="submit">Mark as left</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
