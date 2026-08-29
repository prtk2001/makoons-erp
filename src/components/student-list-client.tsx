"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Filter } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CLASSES, formatCurrency } from "@/lib/utils";
import { addStudent } from "@/app/students/actions";

interface StudentListItem {
  id: number;
  name: string;
  parentName: string;
  class: string;
  contact: string | null;
  isActive: boolean;
  feeWaiver: boolean;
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
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const router = useRouter();

  const filteredStudents = students.filter((student) => {
    const matchesSearch = student.name.toLowerCase().includes(search.toLowerCase()) || 
                          student.parentName.toLowerCase().includes(search.toLowerCase());
    const matchesClass = classFilter === "All" || student.class === classFilter;
    const matchesFee = feeFilter === "All" || student.feeStatus === feeFilter;
    return matchesSearch && matchesClass && matchesFee;
  });

  const pendingCount = students.filter(s => s.feeStatus === 'pending').length;
  const waiverCount = students.filter(s => s.feeStatus === 'waiver').length;
  const paidCount = students.filter(s => s.feeStatus === 'paid').length;

  async function onSubmit(formData: FormData) {
    await addStudent(formData);
    setIsDialogOpen(false);
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Students</h1>
        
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

              <DialogFooter>
                <Button type="submit" className="w-full sm:w-auto">Save Student</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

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
          onClick={() => setFeeFilter(feeFilter === 'waiver' ? 'All' : 'waiver')}
          className={`rounded-lg border p-2 md:p-3 text-center transition-colors ${feeFilter === 'waiver' ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-300' : 'bg-white border-gray-200 hover:bg-blue-50'}`}
        >
          <div className="text-lg md:text-2xl font-bold text-blue-600">{waiverCount}</div>
          <div className="text-xs md:text-sm text-gray-600">Fee Waiver</div>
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
            <Select value={feeFilter} onValueChange={setFeeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Fee Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="pending">Fee Pending</SelectItem>
                <SelectItem value="waiver">Fee Waiver</SelectItem>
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
                      {student.isActive ? "Active" : "Inactive"}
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
              <th className="px-4 py-3 font-medium">Fee Status</th>
              <th className="px-4 py-3 font-medium">Pending</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No students found.
                </td>
              </tr>
            ) : (
              filteredStudents.map((student, idx) => (
                <tr key={student.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3">{idx + 1}</td>
                  <td className="px-4 py-3 font-medium">{student.name}</td>
                  <td className="px-4 py-3">{student.parentName}</td>
                  <td className="px-4 py-3">{student.class}</td>
                  <td className="px-4 py-3">{student.contact || "-"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${feeStatusConfig[student.feeStatus].color}`}>
                      {feeStatusConfig[student.feeStatus].label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {student.feeStatus === 'pending' ? (
                      <span className="text-amber-600 font-medium">
                        {formatCurrency(student.pendingAmount)}
                        <span className="text-xs text-gray-400 ml-1">({student.unpaidMonths}m)</span>
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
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
    </div>
  );
}
