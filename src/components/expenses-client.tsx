"use client";

import { useState } from "react";
import { addExpense, updateExpense, deleteExpense } from "@/app/expenses/actions";
import { formatCurrency, MONTHS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Edit, Trash2 } from "lucide-react";

export default function ExpensesClient({ initialExpenses }: { initialExpenses: any[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<{
    type: string;
    category: string;
    description: string;
    amount: string;
    actualAmount: string;
    month: string;
  }>({
    type: "fixed",
    category: "",
    description: "",
    amount: "",
    actualAmount: "",
    month: MONTHS[new Date().getMonth()] || "April",
  });

  const fixedExpenses = initialExpenses.filter((e) => e.type === "fixed");
  const oneTimeExpenses = initialExpenses.filter((e) => e.type === "one_time");

  const totalFixed = fixedExpenses.reduce((sum, e) => sum + (e.actualAmount || e.amount || 0), 0);
  const totalOneTime = oneTimeExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const grandTotal = totalFixed + totalOneTime;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = {
      ...formData,
      amount: parseFloat(formData.amount) || 0,
      actualAmount: formData.type === "fixed" ? (parseFloat(formData.actualAmount) || 0) : null,
    };
    await addExpense(data);
    setIsOpen(false);
    setFormData({
      type: "fixed",
      category: "",
      description: "",
      amount: "",
      actualAmount: "",
      month: MONTHS[new Date().getMonth()],
    });
  }

  async function handleDelete(id: number) {
    if (confirm("Are you sure you want to delete this expense?")) {
      await deleteExpense(id);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Fixed Monthly</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{formatCurrency(totalFixed)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total One-Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{formatCurrency(totalOneTime)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Grand Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{formatCurrency(grandTotal)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-semibold">Expense Records</h2>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">
              <PlusCircle className="w-4 h-4 mr-2" /> Add Expense
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Expense</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={formData.type} onValueChange={(val) => setFormData({ ...formData, type: val })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed Monthly</SelectItem>
                    <SelectItem value="one_time">One-Time</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Input required value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} placeholder="e.g. Rent, Electricity" />
              </div>
              {formData.type === "one_time" && (
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Optional description" />
                </div>
              )}
              {formData.type === "fixed" && (
                <div className="space-y-2">
                  <Label>Month</Label>
                  <Select value={formData.month} onValueChange={(val) => setFormData({ ...formData, month: val })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select month" />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>{formData.type === "fixed" ? "Budgeted Amount" : "Amount"}</Label>
                <Input type="number" required value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} />
              </div>
              {formData.type === "fixed" && (
                <div className="space-y-2">
                  <Label>Actual Amount</Label>
                  <Input type="number" value={formData.actualAmount} onChange={(e) => setFormData({ ...formData, actualAmount: e.target.value })} />
                </div>
              )}
              <Button type="submit" className="w-full">Save Expense</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Fixed Monthly Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Mobile Card View */}
            <div className="space-y-3 md:hidden">
              {fixedExpenses.map((exp) => (
                <div key={exp.id} className="rounded-lg border bg-white p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold">{exp.category}</div>
                      <div className="text-sm text-muted-foreground">{exp.month}</div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(exp.id)}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                  <div className="flex justify-between text-sm pt-2 border-t">
                    <span className="text-muted-foreground">Budgeted:</span>
                    <span className="font-medium">{formatCurrency(exp.amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Actual:</span>
                    <span className="font-medium">{formatCurrency(exp.actualAmount || 0)}</span>
                  </div>
                </div>
              ))}
              {fixedExpenses.length === 0 && (
                <div className="py-4 text-center text-muted-foreground text-sm">No fixed expenses found.</div>
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">Category</th>
                    <th className="py-2">Month</th>
                    <th className="py-2">Budgeted</th>
                    <th className="py-2">Actual</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {fixedExpenses.map((exp) => (
                    <tr key={exp.id} className="border-b">
                      <td className="py-2">{exp.category}</td>
                      <td className="py-2">{exp.month}</td>
                      <td className="py-2">{formatCurrency(exp.amount)}</td>
                      <td className="py-2">{formatCurrency(exp.actualAmount || 0)}</td>
                      <td className="py-2 text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(exp.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {fixedExpenses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-muted-foreground">No fixed expenses found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>One-Time Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Mobile Card View */}
            <div className="space-y-3 md:hidden">
              {oneTimeExpenses.map((exp) => (
                <div key={exp.id} className="rounded-lg border bg-white p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold">{exp.category}</div>
                      {exp.description && (
                        <div className="text-sm text-muted-foreground">{exp.description}</div>
                      )}
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(exp.id)}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                  <div className="flex justify-between text-sm pt-2 border-t">
                    <span className="text-muted-foreground">Amount:</span>
                    <span className="font-medium">{formatCurrency(exp.amount)}</span>
                  </div>
                </div>
              ))}
              {oneTimeExpenses.length === 0 && (
                <div className="py-4 text-center text-muted-foreground text-sm">No one-time expenses found.</div>
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">Category</th>
                    <th className="py-2">Description</th>
                    <th className="py-2">Amount</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {oneTimeExpenses.map((exp) => (
                    <tr key={exp.id} className="border-b">
                      <td className="py-2">{exp.category}</td>
                      <td className="py-2 truncate max-w-[150px]">{exp.description || "-"}</td>
                      <td className="py-2">{formatCurrency(exp.amount)}</td>
                      <td className="py-2 text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(exp.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {oneTimeExpenses.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-muted-foreground">No one-time expenses found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
