"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { MONTHS, expenseAmountFor, formatCurrency, monthsDueSoFar } from "@/lib/utils";
import {
  applyExpenseIncrease,
  clearExpenseMonths,
  setExpenseMonth,
} from "@/app/expenses/actions";

interface ExpenseRow {
  id: number;
  type: string;
  category: string;
  amount: number;
  actualAmount: number | null;
  month: string | null;
  monthly: { month: string; amount: number }[];
}

export function ExpenseMonthlyGrid({ expenses }: { expenses: ExpenseRow[] }) {
  const router = useRouter();
  const fixed = useMemo(() => expenses.filter((e) => e.type === "fixed"), [expenses]);

  const [editing, setEditing] = useState<{ id: number; month: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [raising, setRaising] = useState<ExpenseRow | null>(null);
  const [busy, setBusy] = useState(false);

  const elapsed = monthsDueSoFar().length;

  async function commit(id: number, month: string, value: string) {
    const trimmed = value.trim();
    const parsed = trimmed === "" ? null : parseFloat(trimmed);
    setEditing(null);
    if (parsed !== null && Number.isNaN(parsed)) return;
    setBusy(true);
    await setExpenseMonth(id, month, parsed);
    setBusy(false);
    router.refresh();
  }

  async function onRaise(formData: FormData) {
    if (!raising) return;
    const pct = parseFloat(formData.get("percentage") as string);
    const from = formData.get("fromMonth") as string;
    if (!Number.isFinite(pct)) return;
    setBusy(true);
    await applyExpenseIncrease(raising.id, from, pct);
    setBusy(false);
    setRaising(null);
    router.refresh();
  }

  const monthTotal = (m: string) => fixed.reduce((a, e) => a + expenseAmountFor(e, m), 0);
  const yearTotal = MONTHS.reduce((a, m) => a + monthTotal(m), 0);
  const spentSoFar = MONTHS.slice(0, elapsed).reduce((a, m) => a + monthTotal(m), 0);

  if (fixed.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Month-by-month amounts</CardTitle>
        <CardDescription>
          Click any cell to record what was actually spent that month — electricity differs
          every month, so type the real figure in. Blank cells fall back to the default.
          <br />
          To put the rent up 10% from September, press{" "}
          <span className="font-medium">Raise %</span> on that row (far right of the table,
          scroll across on a narrow screen), enter 10 and pick September.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[980px]">
            <thead>
              <tr className="border-b text-left">
                <th className="py-2 pr-3 font-medium sticky left-0 bg-card">Expense</th>
                {MONTHS.map((m, i) => (
                  <th
                    key={m}
                    className={`py-2 px-1 text-right font-medium ${
                      i < elapsed ? "" : "text-muted-foreground/50"
                    }`}
                  >
                    {m.slice(0, 3)}
                  </th>
                ))}
                <th className="py-2 pl-2 text-right font-medium">Year</th>
                <th className="py-2 pl-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {fixed.map((e) => {
                const rowTotal = MONTHS.reduce((a, m) => a + expenseAmountFor(e, m), 0);
                return (
                  <tr key={e.id} className="hover:bg-muted/40">
                    <td className="py-1.5 pr-3 font-medium sticky left-0 bg-card whitespace-nowrap">
                      {e.category}
                    </td>
                    {MONTHS.map((m, i) => {
                      const value = expenseAmountFor(e, m);
                      const overridden = e.monthly.some((x) => x.month === m);
                      const isEditing = editing?.id === e.id && editing.month === m;
                      return (
                        <td key={m} className="py-1 px-1 text-right">
                          {isEditing ? (
                            <input
                              autoFocus
                              type="number"
                              className="w-20 rounded border border-primary-400 px-1 py-0.5 text-right"
                              defaultValue={overridden ? String(value) : ""}
                              placeholder={String(value)}
                              onBlur={(ev) => commit(e.id, m, ev.target.value)}
                              onKeyDown={(ev) => {
                                if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
                                if (ev.key === "Escape") setEditing(null);
                              }}
                            />
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setEditing({ id: e.id, month: m });
                                setDraft(String(value));
                              }}
                              title={overridden ? "Recorded for this month" : "Default amount"}
                              className={`w-20 rounded px-1 py-0.5 text-right tabular-nums hover:bg-primary-50 ${
                                overridden ? "font-medium text-slate-900" : "text-muted-foreground"
                              } ${i >= elapsed ? "opacity-60" : ""}`}
                            >
                              {value ? value.toLocaleString("en-IN") : "—"}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-1.5 pl-2 text-right font-medium tabular-nums">
                      {formatCurrency(rowTotal)}
                    </td>
                    <td className="py-1.5 pl-3 text-right whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        title="Increase this expense by a percentage from a chosen month"
                        onClick={() => setRaising(e)}
                      >
                        <TrendingUp className="mr-1.5 h-3.5 w-3.5" /> Raise %
                      </Button>
                      {e.monthly.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Clear the month-by-month figures and go back to the default"
                          onClick={async () => {
                            setBusy(true);
                            await clearExpenseMonths(e.id);
                            setBusy(false);
                            router.refresh();
                          }}
                        >
                          <RotateCcw className="h-4 w-4 text-slate-400" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t bg-muted/40 font-medium">
              <tr>
                <td className="py-2 pr-3 sticky left-0 bg-muted/40">Total</td>
                {MONTHS.map((m, i) => (
                  <td
                    key={m}
                    className={`py-2 px-1 text-right tabular-nums ${
                      i >= elapsed ? "text-muted-foreground/60" : ""
                    }`}
                  >
                    {Math.round(monthTotal(m) / 1000)}k
                  </td>
                ))}
                <td className="py-2 pl-2 text-right tabular-nums">{formatCurrency(yearTotal)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-3 text-sm text-muted-foreground">
          Spent so far this session ({elapsed} month{elapsed === 1 ? "" : "s"}):{" "}
          <span className="font-medium text-slate-900">{formatCurrency(spentSoFar)}</span> •
          full-year projection <span className="font-medium text-slate-900">{formatCurrency(yearTotal)}</span>
        </p>
      </CardContent>

      {/* Percentage increase */}
      <Dialog open={!!raising} onOpenChange={(o) => !o && setRaising(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Raise {raising?.category}</DialogTitle>
            <DialogDescription>
              Applies from the chosen month to the end of the session. The new figure is
              based on whatever was effective the month before, so repeated increases compound.
            </DialogDescription>
          </DialogHeader>
          <form action={onRaise} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="percentage">Increase (%)</Label>
              <Input id="percentage" name="percentage" type="number" step="0.5" defaultValue="10" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fromMonth">From month</Label>
              <Select name="fromMonth" defaultValue="September">
                <SelectTrigger id="fromMonth"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRaising(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>Apply increase</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
