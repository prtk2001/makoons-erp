"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";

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
import { WAIVER_TYPES, formatCurrency, serviceConcession } from "@/lib/utils";
import { updateTransport } from "@/app/transport/actions";
import { updateCCTV, updateDayCare } from "@/app/services/actions";

interface Props {
  kind: "transport" | "cctv" | "dayCare";
  id: number;
  studentName: string;
  monthlyFee: number;
  route?: string | null;
  startDate?: string | null;
  waiverType: string;
  waiverValue: number;
  waiverNote?: string | null;
}

const TITLES = {
  transport: "Transport",
  cctv: "CCTV",
  dayCare: "Day Care",
} as const;

/**
 * Edit a service enrolment in place — rate, dates and its own concession.
 * Changing a rate used to mean removing the student and re-adding them, which
 * cascade-deleted their payment history.
 */
export function ServiceEditDialog(props: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fee, setFee] = useState(String(props.monthlyFee));
  const [waiverType, setWaiverType] = useState(props.waiverType || "none");
  const [waiverValue, setWaiverValue] = useState(
    props.waiverValue ? String(props.waiverValue) : ""
  );
  const [busy, setBusy] = useState(false);

  const preview = serviceConcession({
    monthlyFee: parseFloat(fee) || 0,
    waiverType,
    waiverValue: parseFloat(waiverValue) || 0,
  });

  async function onSave(formData: FormData) {
    setBusy(true);
    if (props.kind === "transport") await updateTransport(props.id, formData);
    else if (props.kind === "cctv") await updateCCTV(props.id, formData);
    else await updateDayCare(props.id, formData);
    setBusy(false);
    setOpen(false);
    router.refresh();
  }

  const feeField = props.kind === "transport" ? "monthlyFee" : "monthlyRate";

  return (
    <>
      <Button variant="ghost" size="sm" title="Edit rate and concession" onClick={() => setOpen(true)}>
        <Pencil className="h-3.5 w-3.5" />
      </Button>

      <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              {TITLES[props.kind]} — {props.studentName}
            </DialogTitle>
            <DialogDescription>
              Changing the rate here keeps every payment already recorded.
            </DialogDescription>
          </DialogHeader>

          <form action={onSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fee">Monthly rate</Label>
                <Input
                  id="fee"
                  name={feeField}
                  type="number"
                  min="0"
                  required
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
              </div>
              {props.kind === "transport" && (
                <div className="space-y-2">
                  <Label htmlFor="route">Route</Label>
                  <Input id="route" name="route" defaultValue={props.route ?? ""} />
                </div>
              )}
              {props.kind === "cctv" && (
                <div className="space-y-2">
                  <Label htmlFor="installDate">Install date</Label>
                  <Input id="installDate" name="installDate" type="date" defaultValue={props.startDate ?? ""} />
                </div>
              )}
            </div>

            {props.kind === "transport" && (
              <div className="space-y-2">
                <Label htmlFor="startDate">Start date</Label>
                <Input id="startDate" name="startDate" type="date" defaultValue={props.startDate ?? ""} />
              </div>
            )}

            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
              <Label className="text-blue-800 font-medium">Concession on this service</Label>
              <div className="grid grid-cols-2 gap-3">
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
                      value={waiverValue}
                      onChange={(e) => setWaiverValue(e.target.value)}
                    />
                  </div>
                )}
              </div>
              {waiverType !== "none" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="waiverNote" className="text-sm text-blue-700">Reason</Label>
                    <Input id="waiverNote" name="waiverNote" defaultValue={props.waiverNote ?? ""}
                      placeholder="e.g. Sibling discount" />
                  </div>
                  {preview.active && (
                    <p className="text-sm text-blue-800 bg-blue-100/70 rounded-md px-3 py-2">
                      {formatCurrency(parseFloat(fee) || 0)} →{" "}
                      <span className="font-semibold">{formatCurrency(preview.effectiveFee)}</span> per month
                    </p>
                  )}
                </>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
