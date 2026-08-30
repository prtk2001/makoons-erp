"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MONTHS, formatCurrency } from "@/lib/utils";
import { deletePayment, deleteServicePayment, updatePayment } from "@/app/fees/actions";

export interface EditablePayment {
  id: number;
  feeType: string;
  month: string | null;
  amount: number;
  date: string | null;
  receiptNo: string | null;
  /** Set for transport / CCTV / day care rows, which are corrected by deletion. */
  service?: "transport" | "cctv" | "dayCare";
}

/**
 * Correct or remove one recorded payment. Service payments can only be deleted
 * and re-entered, because their balance is derived from the service rate.
 */
export function PaymentRowActions({ payment }: { payment: EditablePayment }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSave(formData: FormData) {
    setBusy(true);
    await updatePayment(payment.id, formData);
    setBusy(false);
    setEditing(false);
    router.refresh();
  }

  async function onDelete() {
    setBusy(true);
    if (payment.service) await deleteServicePayment(payment.service, payment.id);
    else await deletePayment(payment.id);
    setBusy(false);
    setConfirming(false);
    router.refresh();
  }

  return (
    <>
      {!payment.service && (
        <Button
          variant="ghost"
          size="sm"
          title="Correct this payment"
          onClick={() => setEditing(true)}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        title="Delete this payment"
        onClick={() => setConfirming(true)}
      >
        <Trash2 className="h-3.5 w-3.5 text-red-500" />
      </Button>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Correct payment</DialogTitle>
            <DialogDescription>
              {payment.feeType.replace("_", " ")} • currently {formatCurrency(payment.amount)}
              {payment.month ? ` for ${payment.month}` : ""}.
              {payment.feeType === "annual" &&
                " The annual-fee-paid total is adjusted by the difference."}
            </DialogDescription>
          </DialogHeader>
          <form action={onSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={payment.amount}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input id="date" name="date" type="date" defaultValue={payment.date ?? ""} />
              </div>
            </div>
            {payment.feeType === "monthly" && (
              <div className="space-y-2">
                <Label htmlFor="month">Month</Label>
                <Select name="month" defaultValue={payment.month ?? MONTHS[0]}>
                  <SelectTrigger id="month">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="receiptNo">Receipt No.</Label>
              <Input id="receiptNo" name="receiptNo" defaultValue={payment.receiptNo ?? ""} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save correction"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirming} onOpenChange={(o) => !o && setConfirming(false)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete this payment?</DialogTitle>
            <DialogDescription>
              {formatCurrency(payment.amount)} • {payment.feeType.replace("_", " ")}
              {payment.month ? ` • ${payment.month}` : ""}
              {payment.receiptNo ? ` • receipt ${payment.receiptNo}` : ""}. This cannot be
              undone, and the student&apos;s outstanding balance will go up accordingly.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={onDelete} disabled={busy}>
              {busy ? "Deleting..." : "Delete payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
