"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, UserMinus, UserCheck, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CLASSES, WAIVER_SCOPES, WAIVER_TYPES, formatCurrency } from "@/lib/utils";
import { addStudent, markStudentLeft, reactivateStudent } from "@/app/students/actions";
import { PromoteStudents } from "@/components/promote-students";

interface StudentListItem {
  id: number;
  name: string;
  parentName: string;
  class: string;
  contact: string | null;
  rollNumber: string | null;
  isActive: boolean;
  leftDate: string | null;
  leftReason: string | null;
  reviewNote: string | null;
  feeWaiver: boolean;
  concessionLabel: string | null;
  effectiveMonthlyFee: number;
  feeStatus: 'paid' | 'pending' | 'waiver';
  unpaidMonths: number;
  pendingAmount: number;
}

const feeStatusConfig = {
  paid: { label: "Paid", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  pending: { label: "Pending", color: "bg-amber-100 text-amber-700 border-amber-200" },
  waiver: { label: "Waiver", color: "bg-blue-100 text-blue-700 border-blue-200" },
};

export function StudentListClient({ students }: { students: StudentListItem[] }) {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("All");
  const [feeFilter, setFeeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"active" | "left" | "All">("active");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [leaving, setLeaving] = useState<StudentListItem | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [newWaiverType, setNewWaiverType] = useState("none");
  const router = useRouter();

  const filteredStudents = students.filter((student) => {
    const q = search.toLowerCase();
    const matchesSearch =
      student.name.toLowerCase().includes(q) ||
      student.parentName.toLowerCase().includes(q) ||
      (student.contact ?? "").includes(q) ||
      (student.rollNumber ?? "").toLowerCase().includes(q);
    const matchesClass = classFilter === "All" || student.class === classFilter;
    const matchesFee =
      feeFilter === "All" ||
      (feeFilter === "concession" ? student.feeWaiver : student.feeStatus === feeFilter);
    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "active" ? student.isActive : !student.isActive);
    return matchesSearch && matchesClass && matchesFee && matchesStatus;
  });

  // Counts are scoped to the current enrolment filter so the tiles agree with the list.
  const inScope = students.filter((s) =>
    statusFilter === "All" ? true : statusFilter === "active" ? s.isActive : !s.isActive
  );
  const pendingCount = inScope.filter(s => s.feeStatus === 'pending').length;
  const waiverCount = inScope.filter(s => s.feeStatus === 'waiver').length;
  // Anyone on a concession, full or partial.
  const concessionCount = inScope.filter(s => s.feeWaiver).length;
  const paidCount = inScope.filter(s => s.feeStatus === 'paid').length;
  const leftCount = students.filter(s => !s.isActive).length;
  const reviewCount = students.filter(s => s.reviewNote).length;

  async function onSubmit(formData: FormData) {
    await addStudent(formData);
    setIsDialogOpen(false);
    setNewWaiverType("none");
    router.refresh();
  }

  async function onConfirmLeft(formData: FormData) {
    if (!leaving) return;
    await markStudentLeft(
      leaving.id,
      formData.get("leftDate") as string,
      formData.get("leftReason") as string
    );
    setLeaving(null);
    router.refresh();
  }

  async function onReactivate(id: number) {
    setBusyId(id);
    await reactivateStudent(id);
    setBusyId(null);
    router.refresh();
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Students</h1>
        
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
        <PromoteStudents />
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Add Student
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Student</DialogTitle>
              <DialogDescription>
                Enter the details of the new student. Click save when you&apos;re done.
              </DialogDescription>
            </DialogHeader>
            <form action={onSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Student Name *</Label>
                  <Input id="name" name="name" required placeholder="John Doe" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="parentName">Parent Name *</Label>
                  <Input id="parentName" name="parentName" required placeholder="Jane Doe" />
                </div>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dob">Date of Birth</Label>
                  <Input id="dob" name="dob" type="date" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact Number</Label>
                  <Input id="contact" name="contact" placeholder="9876543210" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="joinDate">Joining Date</Label>
                  <Input
                    id="joinDate"
                    name="joinDate"
                    type="date"
                    defaultValue={new Date().toISOString().split("T")[0]}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input id="address" name="address" placeholder="123 Main St, City" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="class">Class *</Label>
                  <Select name="class" required defaultValue={CLASSES[0]}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Class" />
                    </SelectTrigger>
                    <SelectContent>
                      {CLASSES.map(cls => (
                        <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="registrationFee">Registration Fee</Label>
                  <Input id="registrationFee" name="registrationFee" type="number" defaultValue="0" min="0" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="annualFee">Annual Fee</Label>
                  <Input id="annualFee" name="annualFee" type="number" defaultValue="0" min="0" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monthlyFee">Monthly Fee</Label>
                  <Input id="monthlyFee" name="monthlyFee" type="number" defaultValue="0" min="0" />
                </div>
              </div>

              {/* Concession, so a sibling discount can be set at admission
                  rather than requiring a second edit afterwards. */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                <Label className="text-blue-800 font-medium">Fee Concession</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="newWaiverType" className="text-sm text-blue-700">Type</Label>
                    <Select name="waiverType" value={newWaiverType} onValueChange={setNewWaiverType}>
                      <SelectTrigger id="newWaiverType"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {WAIVER_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {newWaiverType !== "none" && (
                    <div className="space-y-2">
                      <Label htmlFor="waiverValue" className="text-sm text-blue-700">
                        {newWaiverType === "percent" ? "Percentage off" : "Amount off (₹)"}
                      </Label>
                      <Input id="waiverValue" name="waiverValue" type="number" min="0"
                        max={newWaiverType === "percent" ? 100 : undefined}
                        placeholder={newWaiverType === "percent" ? "30" : "500"} />
                    </div>
                  )}
                </div>
                {newWaiverType !== "none" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="waiverScope" className="text-sm text-blue-700">Applies to</Label>
                      <Select name="waiverScope" defaultValue="monthly">
                        <SelectTrigger id="waiverScope"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {WAIVER_SCOPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="feeWaiverNote" className="text-sm text-blue-700">Reason</Label>
                      <Input id="feeWaiverNote" name="feeWaiverNote" placeholder="e.g. Sibling discount" />
                    </div>
                  </>
                )}
              </div>

              <DialogFooter>
                <Button type="submit" className="w-full sm:w-auto">Save Student</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {reviewCount > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {reviewCount} student{reviewCount > 1 ? "s" : ""} imported with conflicting
            information across the fee sheets. Open the student to see the note and correct it.
          </span>
        </div>
      )}

      {/* Fee Status Summary Cards */}
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <button
          onClick={() => setFeeFilter(feeFilter === 'pending' ? 'All' : 'pending')}
          className={`rounded-lg border p-2 md:p-3 text-center transition-colors ${feeFilter === 'pending' ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-300' : 'bg-white border-gray-200 hover:bg-amber-50'}`}
        >
          <div className="text-lg md:text-2xl font-bold text-amber-600">{pendingCount}</div>
          <div className="text-xs md:text-sm text-gray-600">Fee Pending</div>
        </button>
        <button
          onClick={() => setFeeFilter(feeFilter === 'concession' ? 'All' : 'concession')}
          className={`rounded-lg border p-2 md:p-3 text-center transition-colors ${feeFilter === 'concession' ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-300' : 'bg-white border-gray-200 hover:bg-blue-50'}`}
        >
          <div className="text-lg md:text-2xl font-bold text-blue-600">{concessionCount}</div>
          <div className="text-xs md:text-sm text-gray-600">Concessions</div>
        </button>
        <button
          onClick={() => setFeeFilter(feeFilter === 'paid' ? 'All' : 'paid')}
          className={`rounded-lg border p-2 md:p-3 text-center transition-colors ${feeFilter === 'paid' ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-300' : 'bg-white border-gray-200 hover:bg-emerald-50'}`}
        >
          <div className="text-lg md:text-2xl font-bold text-emerald-600">{paidCount}</div>
          <div className="text-xs md:text-sm text-gray-600">Fully Paid</div>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search students..." 
            className="pl-8" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <div className="flex-1 sm:w-[160px]">
            <Select value={classFilter} onValueChange={setClassFilter}>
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
          <div className="flex-1 sm:w-[160px]">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger>
                <SelectValue placeholder="Enrolment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Currently enrolled</SelectItem>
                <SelectItem value="left">Left school ({leftCount})</SelectItem>
                <SelectItem value="All">All students</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 sm:w-[160px]">
            <Select value={feeFilter} onValueChange={setFeeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Fee Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="pending">Fee Pending</SelectItem>
                <SelectItem value="concession">On concession</SelectItem>
                <SelectItem value="paid">Fully Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Showing {filteredStudents.length} of {students.length} students
        {feeFilter !== 'All' && ` • Filtered: ${feeFilter}`}
      </p>

      {/* Mobile Card View */}
      <div className="space-y-3 md:hidden">
        {filteredStudents.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No students found.</div>
        ) : (
          filteredStudents.map((student) => (
            <Link key={student.id} href={`/students/${student.id}`} className="block">
              <div className="rounded-lg border bg-white p-4 space-y-2 hover:shadow-sm transition-shadow active:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{student.name}</p>
                    <p className="text-sm text-gray-500">{student.class} • {student.parentName}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={student.isActive ? "success" : "secondary"} className="text-xs">
                      {student.isActive ? "Active" : "Left"}
                    </Badge>
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${feeStatusConfig[student.feeStatus].color}`}>
                      {feeStatusConfig[student.feeStatus].label}
                    </span>
                  </div>
                </div>
                {student.feeStatus === 'pending' && (
                  <div className="flex items-center justify-between text-sm bg-amber-50 rounded-md px-3 py-1.5">
                    <span className="text-amber-700">{student.unpaidMonths} month{student.unpaidMonths > 1 ? 's' : ''} pending</span>
                    <span className="font-medium text-amber-700">{formatCurrency(student.pendingAmount)}</span>
                  </div>
                )}
                {student.concessionLabel && (
                  <p className="text-xs text-blue-700">🎓 {student.concessionLabel}</p>
                )}
                {!student.isActive && student.leftDate && (
                  <p className="text-xs text-gray-500">Left on {student.leftDate}{student.leftReason ? ` — ${student.leftReason}` : ""}</p>
                )}
                {student.reviewNote && (
                  <p className="text-xs text-amber-700">⚠ Needs review</p>
                )}
                {student.contact && (
                  <p className="text-xs text-gray-400">📞 {student.contact}</p>
                )}
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block border rounded-lg overflow-hidden bg-card">
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Parent Name</th>
              <th className="px-4 py-3 font-medium">Class</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Enrolment</th>
              <th className="px-4 py-3 font-medium">Fee Status</th>
              <th className="px-4 py-3 font-medium">Pending</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                  No students found.
                </td>
              </tr>
            ) : (
              filteredStudents.map((student, idx) => (
                <tr key={student.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3">{idx + 1}</td>
                  <td className="px-4 py-3 font-medium">
                    {student.name}
                    {student.reviewNote && (
                      <span title={student.reviewNote} className="ml-1.5 text-amber-600">⚠</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{student.parentName}</td>
                  <td className="px-4 py-3">{student.class}</td>
                  <td className="px-4 py-3">{student.contact || "-"}</td>
                  <td className="px-4 py-3">
                    {student.isActive ? (
                      <Badge variant="success" className="text-xs">Active</Badge>
                    ) : (
                      <span title={student.leftReason ?? undefined}>
                        <Badge variant="secondary" className="text-xs">
                          Left{student.leftDate ? ` ${student.leftDate}` : ""}
                        </Badge>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${feeStatusConfig[student.feeStatus].color}`}>
                      {feeStatusConfig[student.feeStatus].label}
                    </span>
                    {student.concessionLabel && (
                      <div className="mt-1 text-xs text-blue-700">{student.concessionLabel}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {student.feeStatus === 'pending' ? (
                      <span className="text-amber-600 font-medium">
                        {formatCurrency(student.pendingAmount)}
                        <span className="text-xs text-gray-400 ml-1">({student.unpaidMonths}m)</span>
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {student.isActive ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Mark as left the school"
                        onClick={() => setLeaving(student)}
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Re-enrol student"
                        disabled={busyId === student.id}
                        onClick={() => onReactivate(student.id)}
                      >
                        <UserCheck className="h-4 w-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/students/${student.id}`}>View</Link>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mark as left */}
      <Dialog open={!!leaving} onOpenChange={(open) => !open && setLeaving(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Mark {leaving?.name} as left</DialogTitle>
            <DialogDescription>
              The student stops counting towards enrolment and fee-pending totals.
              Their payment history is kept and you can re-enrol them at any time.
            </DialogDescription>
          </DialogHeader>
          <form action={onConfirmLeft} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="leftDate">Date of leaving</Label>
              <Input
                id="leftDate"
                name="leftDate"
                type="date"
                defaultValue={new Date().toISOString().split("T")[0]}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="leftReason">Reason (optional)</Label>
              <Input id="leftReason" name="leftReason" placeholder="Relocated, transferred, ..." />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLeaving(null)}>
                Cancel
              </Button>
              <Button type="submit">Mark as left</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
