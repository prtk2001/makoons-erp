"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Trash2, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CLASSES, formatCurrency } from "@/lib/utils";
import { addKitOrder, applyClassKitPrice, deleteKitOrder, setClassFee } from "@/app/kits/actions";

interface ClassRow {
  class: string; students: number; kitPrice: number; monthlyFee: number;
  ordered: number; sold: number; inStock: number;
  cost: number; revenue: number; outstanding: number; margin: number; avgUnitCost: number;
}

interface Order {
  id: number; class: string | null; quantity: number; unitCost: number;
  date: string; supplier: string | null; note: string | null;
}

interface Props {
  perClass: ClassRow[];
  orders: Order[];
  totals: {
    ordered: number; sold: number; cost: number; revenue: number;
    outstanding: number; unassignedQty: number; unassignedCost: number;
  };
}

export function KitsClient({ perClass, orders, totals }: Props) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editingFees, setEditingFees] = useState<ClassRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function onAddOrder(formData: FormData) {
    setBusy(true);
    await addKitOrder(formData);
    setBusy(false);
    setAdding(false);
    router.refresh();
  }

  async function onSaveFees(formData: FormData) {
    if (!editingFees) return;
    setBusy(true);
    await setClassFee(
      editingFees.class,
      parseFloat(formData.get("kitPrice") as string) || 0,
      parseFloat(formData.get("monthlyFee") as string) || 0
    );
    setBusy(false);
    setEditingFees(null);
    router.refresh();
  }

  const margin = totals.revenue - totals.cost;

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Kits</h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Kits bought from the supplier against kits issued to students. The annual charge
            is the kit price, so a kit counts as sold once a student pays towards it.
          </p>
        </div>
        <Dialog open={adding} onOpenChange={setAdding}>
          <DialogTrigger asChild>
            <Button size="sm" className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Record kit order
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[460px]">
            <DialogHeader>
              <DialogTitle>Record a kit order</DialogTitle>
              <DialogDescription>
                What you bought from the supplier. The total is counted as an expense in the
                month of the order date.
              </DialogDescription>
            </DialogHeader>
            <form action={onAddOrder} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Kits ordered *</Label>
                  <Input id="quantity" name="quantity" type="number" min="1" required placeholder="50" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unitCost">Cost per kit *</Label>
                  <Input id="unitCost" name="unitCost" type="number" min="0" step="0.01" required placeholder="1200" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="class">For class</Label>
                  <Select name="class" defaultValue="All">
                    <SelectTrigger id="class"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">Mixed / not class specific</SelectItem>
                      {CLASSES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date">Order date</Label>
                  <Input id="date" name="date" type="date" defaultValue={new Date().toISOString().split("T")[0]} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier">Supplier</Label>
                <Input id="supplier" name="supplier" placeholder="Optional" />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
                <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save order"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Kits bought" value={String(totals.ordered)} sub={formatCurrency(totals.cost)} tone="text-slate-900" />
        <Tile label="Kits issued" value={String(totals.sold)} sub={`${formatCurrency(totals.revenue)} collected`} tone="text-emerald-600" />
        <Tile label="In stock" value={String(totals.ordered - totals.sold)} sub="bought minus issued" tone="text-blue-600" />
        <Tile
          label={margin >= 0 ? "Margin" : "Shortfall"}
          value={formatCurrency(margin)}
          sub={`${formatCurrency(totals.outstanding)} still owed`}
          tone={margin >= 0 ? "text-emerald-600" : "text-rose-600"}
        />
      </div>

      {note && <p className="text-sm text-emerald-700">{note}</p>}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">By class</CardTitle>
          <CardDescription>
            Set the standard kit price for a class, then apply it to students who have not
            paid anything towards their annual charge yet. Anyone who has already paid keeps
            what they were charged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[860px]">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Class</th>
                  <th className="px-3 py-2 font-medium text-right">Kit price</th>
                  <th className="px-3 py-2 font-medium text-right">Students</th>
                  <th className="px-3 py-2 font-medium text-right">Bought</th>
                  <th className="px-3 py-2 font-medium text-right">Issued</th>
                  <th className="px-3 py-2 font-medium text-right">In stock</th>
                  <th className="px-3 py-2 font-medium text-right">Cost</th>
                  <th className="px-3 py-2 font-medium text-right">Collected</th>
                  <th className="px-3 py-2 font-medium text-right">Margin</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {perClass.map((c) => (
                  <tr key={c.class} className="hover:bg-muted/40">
                    <td className="px-3 py-2 font-medium">{c.class}</td>
                    <td className="px-3 py-2 text-right">
                      {c.kitPrice ? formatCurrency(c.kitPrice) : <span className="text-muted-foreground">not set</span>}
                    </td>
                    <td className="px-3 py-2 text-right">{c.students}</td>
                    <td className="px-3 py-2 text-right">{c.ordered || "-"}</td>
                    <td className="px-3 py-2 text-right">{c.sold || "-"}</td>
                    <td className={`px-3 py-2 text-right ${c.inStock < 0 ? "text-rose-600 font-medium" : ""}`}>
                      {c.ordered ? c.inStock : "-"}
                    </td>
                    <td className="px-3 py-2 text-right text-rose-600">{c.cost ? formatCurrency(c.cost) : "-"}</td>
                    <td className="px-3 py-2 text-right text-emerald-600">{c.revenue ? formatCurrency(c.revenue) : "-"}</td>
                    <td className={`px-3 py-2 text-right font-medium ${c.margin >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {c.ordered || c.revenue ? formatCurrency(c.margin) : "-"}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <Button variant="outline" size="sm" onClick={() => setEditingFees(c)}>Set price</Button>
                      {c.kitPrice > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Charge this price to students who have not paid yet"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            const r = await applyClassKitPrice(c.class);
                            setBusy(false);
                            setNote(`${c.class}: applied to ${r.updated} student${r.updated === 1 ? "" : "s"}` +
                              (r.skipped ? `, ${r.skipped} left alone because they have already paid.` : "."));
                            router.refresh();
                          }}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              {totals.unassignedQty > 0 && (
                <tfoot className="bg-muted/40 text-muted-foreground">
                  <tr>
                    <td className="px-3 py-2" colSpan={3}>Orders not tied to a class</td>
                    <td className="px-3 py-2 text-right">{totals.unassignedQty}</td>
                    <td className="px-3 py-2 text-right">-</td>
                    <td className="px-3 py-2 text-right">-</td>
                    <td className="px-3 py-2 text-right text-rose-600">{formatCurrency(totals.unassignedCost)}</td>
                    <td className="px-3 py-2" colSpan={3}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Kit orders</CardTitle></CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground text-sm">
              <Package className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No kit orders recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[620px]">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Class</th>
                    <th className="px-3 py-2 font-medium">Supplier</th>
                    <th className="px-3 py-2 font-medium text-right">Qty</th>
                    <th className="px-3 py-2 font-medium text-right">Cost each</th>
                    <th className="px-3 py-2 font-medium text-right">Total</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-muted/40">
                      <td className="px-3 py-2">{o.date}</td>
                      <td className="px-3 py-2">{o.class ?? <span className="text-muted-foreground">Mixed</span>}</td>
                      <td className="px-3 py-2">{o.supplier || "-"}</td>
                      <td className="px-3 py-2 text-right">{o.quantity}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(o.unitCost)}</td>
                      <td className="px-3 py-2 text-right font-medium">{formatCurrency(o.quantity * o.unitCost)}</td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost" size="sm" title="Delete this order"
                          onClick={async () => { setBusy(true); await deleteKitOrder(o.id); setBusy(false); router.refresh(); }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editingFees} onOpenChange={(o) => !o && setEditingFees(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Standard fees — {editingFees?.class}</DialogTitle>
            <DialogDescription>
              Used for new students in this class. Existing students are only changed when you
              press the tick, and then only if they have not paid anything yet.
            </DialogDescription>
          </DialogHeader>
          <form action={onSaveFees} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="kitPrice">Kit price (annual charge)</Label>
              <Input id="kitPrice" name="kitPrice" type="number" min="0" defaultValue={editingFees?.kitPrice || ""} placeholder="7800" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monthlyFee">Monthly tuition fee</Label>
              <Input id="monthlyFee" name="monthlyFee" type="number" min="0" defaultValue={editingFees?.monthlyFee || ""} placeholder="1300" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingFees(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: string }) {
  return (
    <div className="rounded-lg border bg-white p-3 md:p-4">
      <div className="text-xs md:text-sm text-gray-600">{label}</div>
      <div className={`text-xl md:text-2xl font-bold mt-1 ${tone}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}
