"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLASSES, WAIVER_SCOPES, WAIVER_TYPES, concessionFor, formatCurrency } from "@/lib/utils";
import { clearReviewNote, deleteStudent, updateStudent } from "@/app/students/actions";
import { Student } from "@prisma/client";

export function StudentDetailActions({ student }: { student: Student }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [waiverType, setWaiverType] = useState(
    student.feeWaiver && student.waiverType !== "none" ? student.waiverType : "none"
  );
  const [waiverValue, setWaiverValue] = useState(String(student.waiverValue || ""));
  const [waiverScope, setWaiverScope] = useState(student.waiverScope || "monthly");

  // Live preview of what the concession is worth, using the same maths as the app.
  const preview = concessionFor({
    monthlyFee: student.monthlyFee,
    annualFee: student.annualFee,
    feeWaiver: waiverType !== "none",
    waiverType,
    waiverValue: parseFloat(waiverValue) || 0,
    waiverScope,
  });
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
              <div className="space-y-2">
                <Label htmlFor="joinDate">Joining Date</Label>
                <Input id="joinDate" name="joinDate" type="date" defaultValue={student.joinDate || ""} />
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

            {/* Fee concession */}
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <Label className="text-blue-800 font-medium">Fee Concession</Label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="waiverType" className="text-sm text-blue-700">Type</Label>
                  <Select name="waiverType" value={waiverType} onValueChange={setWaiverType}>
                    <SelectTrigger id="waiverType"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {WAIVER_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {waiverType !== "none" && (
                  <div className="space-y-2">
                    <Label htmlFor="waiverValue" className="text-sm text-blue-700">
                      {waiverType === "percent" ? "Percentage off" : "Amount off (₹)"}
                    </Label>
                    <Input
                      id="waiverValue"
                      name="waiverValue"
                      type="number"
                      min="0"
                      max={waiverType === "percent" ? 100 : undefined}
                      step={waiverType === "percent" ? "1" : "10"}
                      value={waiverValue}
                      onChange={(e) => setWaiverValue(e.target.value)}
                      placeholder={waiverType === "percent" ? "30" : "500"}
                    />
                  </div>
                )}
              </div>

              {waiverType !== "none" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="waiverScope" className="text-sm text-blue-700">Applies to</Label>
                    <Select name="waiverScope" value={waiverScope} onValueChange={setWaiverScope}>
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
                    <Input
                      id="feeWaiverNote"
                      name="feeWaiverNote"
                      placeholder="e.g. Sibling discount, staff child"
                      defaultValue={student.feeWaiverNote || ""}
                    />
                  </div>

                  {preview.active && (
                    <p className="text-sm text-blue-800 bg-blue-100/70 rounded-md px-3 py-2">
                      Monthly fee {formatCurrency(student.monthlyFee)} →{" "}
                      <span className="font-semibold">{formatCurrency(preview.effectiveMonthlyFee)}</span>
                      {preview.annualDiscount > 0 && (
                        <>
                          {" • "}Annual {formatCurrency(student.annualFee)} →{" "}
                          <span className="font-semibold">{formatCurrency(preview.effectiveAnnualFee)}</span>
                        </>
                      )}
                    </p>
                  )}
                </>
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


/**
 * Import-time conflict notice. Dismissing it clears Student.reviewNote, so the
 * flag disappears from the list and the banner on the students page.
 */
export function ReviewNoteBanner({ studentId, note }: { studentId: number; note: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 flex items-start gap-3">
      <span className="flex-1">
        <span className="font-medium">Needs review:</span> {note}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await clearReviewNote(studentId);
          setBusy(false);
          router.refresh();
        }}
      >
        {busy ? "Clearing..." : "Mark as checked"}
      </Button>
    </div>
  );
}
