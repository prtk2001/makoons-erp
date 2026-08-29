"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLASSES } from "@/lib/utils";
import { deleteStudent, updateStudent } from "@/app/students/actions";
import { Student } from "@prisma/client";

export function StudentDetailActions({ student }: { student: Student }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [showWaiverNote, setShowWaiverNote] = useState(student.feeWaiver);
  const router = useRouter();

  async function onEditSubmit(formData: FormData) {
    await updateStudent(student.id, formData);
    setIsEditOpen(false);
  }

  async function onDelete() {
    await deleteStudent(student.id);
    setIsDeleteOpen(false);
    router.push("/students");
  }

  return (
    <div className="flex gap-2">
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Edit className="h-4 w-4 mr-2" /> Edit
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Student</DialogTitle>
            <DialogDescription>
              Update the details of the student.
            </DialogDescription>
          </DialogHeader>
          <form action={onEditSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Student Name *</Label>
                <Input id="name" name="name" required defaultValue={student.name} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="parentName">Parent Name *</Label>
                <Input id="parentName" name="parentName" required defaultValue={student.parentName} />
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dob">Date of Birth</Label>
                <Input id="dob" name="dob" type="date" defaultValue={student.dob || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact">Contact Number</Label>
                <Input id="contact" name="contact" defaultValue={student.contact || ""} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" name="address" defaultValue={student.address || ""} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="class">Class *</Label>
                <Select name="class" required defaultValue={student.class}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CLASSES.map(cls => (
                      <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 flex flex-col justify-end">
                 <Label htmlFor="isActive" className="mb-3">Status</Label>
                 <div className="flex items-center gap-2">
                   <input type="checkbox" id="isActive" name="isActive" value="true" defaultChecked={student.isActive} />
                   <span>Active</span>
                 </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="annualFee">Annual Fee</Label>
                <Input id="annualFee" name="annualFee" type="number" defaultValue={student.annualFee} min="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="monthlyFee">Monthly Fee</Label>
                <Input id="monthlyFee" name="monthlyFee" type="number" defaultValue={student.monthlyFee} min="0" />
              </div>
            </div>

            {/* Fee Waiver Section */}
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="feeWaiver" 
                  name="feeWaiver" 
                  value="true" 
                  defaultChecked={student.feeWaiver}
                  onChange={(e) => setShowWaiverNote(e.target.checked)}
                />
                <Label htmlFor="feeWaiver" className="text-blue-800 font-medium cursor-pointer">
                  Fee Waiver / Concession
                </Label>
              </div>
              {showWaiverNote && (
                <div className="space-y-2">
                  <Label htmlFor="feeWaiverNote" className="text-sm text-blue-700">Waiver Note (reason)</Label>
                  <Input 
                    id="feeWaiverNote" 
                    name="feeWaiverNote" 
                    placeholder="e.g. Staff child, 50% concession, Sibling discount" 
                    defaultValue={student.feeWaiverNote || ""}
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="submit" className="w-full sm:w-auto">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogTrigger asChild>
          <Button variant="destructive" size="sm">
            <Trash2 className="h-4 w-4 mr-2" /> Delete
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you absolutely sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete <strong>{student.name}</strong>&apos;s record and all associated payments.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} className="w-full sm:w-auto">Cancel</Button>
            <Button variant="destructive" onClick={onDelete} className="w-full sm:w-auto">Yes, delete student</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
