"use client";

import { useState } from "react";
import { addStaff, updateStaff, deleteStaff, recordAttendance } from "@/app/staff/actions";
import { formatCurrency, MONTHS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PlusCircle, Trash2, ChevronDown, ChevronRight, UserPlus } from "lucide-react";

export default function StaffClient({ initialStaff }: { initialStaff: any[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isStaffOpen, setIsStaffOpen] = useState(false);
  const [isAttOpen, setIsAttOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<any>(null);

  const [staffForm, setStaffForm] = useState({
    name: "",
    role: "",
    salary: "",
    perDayRate: "",
  });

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
    });
    setIsStaffOpen(false);
    setStaffForm({ name: "", role: "", salary: "", perDayRate: "" });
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
      <div className="flex justify-end">
        <Dialog open={isStaffOpen} onOpenChange={setIsStaffOpen}>
          <DialogTrigger asChild>
            <Button>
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
              <Button type="submit" className="w-full">Save Staff</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {initialStaff.map((staff) => (
          <Card key={staff.id} className="overflow-hidden">
            <div 
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => setExpandedId(expandedId === staff.id ? null : staff.id)}
            >
              <div className="flex items-center gap-4">
                {expandedId === staff.id ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
                <div>
                  <h3 className="font-semibold text-lg">{staff.name}</h3>
                  <p className="text-sm text-muted-foreground">{staff.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <p className="font-medium">{formatCurrency(staff.salary)}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(staff.perDayRate)}/day</p>
                </div>
                <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDelete(staff.id); }}>
                  <Trash2 className="w-4 h-4 text-red-500" />
                </Button>
              </div>
            </div>

            {expandedId === staff.id && (
              <div className="border-t bg-slate-50 p-4">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="font-semibold">Attendance & Salary Details</h4>
                  <Dialog open={isAttOpen} onOpenChange={(open) => {
                    if (open) setSelectedStaff(staff);
                    setIsAttOpen(open);
                  }}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline">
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
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>Total Working Days</Label>
                            <Input type="number" required value={attForm.totalDays} onChange={(e) => handleAttDaysChange(attForm.daysPresent, e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <Label>Days Present</Label>
                            <Input type="number" step="0.5" required value={attForm.daysPresent} onChange={(e) => handleAttDaysChange(e.target.value, attForm.totalDays)} />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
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

                <div className="overflow-x-auto">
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
        {initialStaff.length === 0 && (
          <div className="text-center py-12 text-muted-foreground border rounded-lg bg-slate-50">
            No staff members found. Add one to get started.
          </div>
        )}
      </div>
    </div>
  );
}
