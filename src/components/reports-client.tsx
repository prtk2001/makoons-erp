"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { IndianRupee, TrendingDown, TrendingUp, AlertCircle, Download } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CLASSES, formatCurrency } from "@/lib/utils";

interface MonthRow {
  month: string;
  isDue: boolean;
  tuitionCollected: number;
  otherCollected: number;
  transport: number;
  cctv: number;
  income: number;
  expected: number;
  pending: number;
  fixedExpenses: number;
  oneTimeExpenses: number;
  expenses: number;
  net: number;
}

interface Defaulter {
  id: number;
  name: string;
  class: string;
  parentName: string;
  contact: string | null;
  monthlyFee: number;
  concessionLabel: string | null;
  unpaidMonths: string[];
  monthsOverdue: number;
  annualPending: number;
  pendingAmount: number;
}

interface Props {
  monthly: MonthRow[];
  defaulters: Defaulter[];
  ageing: Record<string, number>;
  totals: {
    collected: number;
    expenses: number;
    net: number;
    outstanding: number;
    activeStudents: number;
    leftStudents: number;
    activeStaff: number;
    monthlySalaryBill: number;
  };
  currentMonth: string;
  expenses: {
    id: number;
    type: string;
    category: string;
    amount: number;
    actualAmount: number | null;
    month: string | null;
  }[];
}

type Tab = "monthly" | "defaulters" | "pnl";

export function ReportsClient({
  monthly,
  defaulters,
  ageing,
  totals,
  currentMonth,
  expenses,
}: Props) {
  const [tab, setTab] = useState<Tab>("monthly");
  const [classFilter, setClassFilter] = useState("All");
  const [search, setSearch] = useState("");

  const thisMonth = monthly.find((m) => m.month === currentMonth);

  const visibleDefaulters = useMemo(
    () =>
      defaulters.filter((d) => {
        const q = search.toLowerCase();
        return (
          (classFilter === "All" || d.class === classFilter) &&
          (!q ||
            d.name.toLowerCase().includes(q) ||
            d.parentName.toLowerCase().includes(q) ||
            (d.contact ?? "").includes(q))
        );
      }),
    [defaulters, classFilter, search]
  );

  const visibleOutstanding = visibleDefaulters.reduce((a, d) => a + d.pendingAmount, 0);

  const chartData = monthly
    .filter((m) => m.isDue)
    .map((m) => ({
      month: m.month.slice(0, 3),
      Collected: m.income,
      Expenses: m.expenses,
      Pending: m.pending,
    }));

  function downloadDefaulters() {
    const header = ["Name", "Class", "Parent", "Contact", "Months overdue", "Unpaid months", "Annual pending", "Total pending"];
    const rows = visibleDefaulters.map((d) => [
      d.name,
      d.class,
      d.parentName,
      d.contact ?? "",
      String(d.monthsOverdue),
      d.unpaidMonths.join(" "),
      String(d.annualPending),
      String(d.pendingAmount),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-defaulters-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground mt-1 text-sm md:text-base">
          Month-wise fee collection, outstanding dues and profit &amp; loss for the session.
        </p>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label={`Collected in ${currentMonth}`}
          value={formatCurrency(thisMonth?.income ?? 0)}
          sub={`${formatCurrency(totals.collected)} this session`}
          icon={<IndianRupee className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label={`Pending in ${currentMonth}`}
          value={formatCurrency(thisMonth?.pending ?? 0)}
          sub={`${defaulters.length} student${defaulters.length === 1 ? "" : "s"} behind`}
          icon={<AlertCircle className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label={`Expenses in ${currentMonth}`}
          value={formatCurrency(thisMonth?.expenses ?? 0)}
          sub={`${formatCurrency(totals.expenses)} this session`}
          icon={<TrendingDown className="h-4 w-4" />}
          tone="rose"
        />
        <StatCard
          label="Total outstanding"
          value={formatCurrency(totals.outstanding)}
          sub={`${totals.activeStudents} enrolled • ${totals.leftStudents} left`}
          icon={totals.net >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b overflow-x-auto">
        {(
          [
            ["monthly", "Monthly summary"],
            ["defaulters", `Fee defaulters (${defaulters.length})`],
            ["pnl", "Profit & loss"],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`whitespace-nowrap px-3 md:px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === key
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "monthly" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Collection vs expenses</CardTitle>
            </CardHeader>
            <CardContent className="pl-2">
              {/* The container needs its own sized box; putting the height on
                  CardContent leaves recharts measuring a zero-height parent. */}
              <div className="h-[260px] md:h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  <Bar isAnimationActive={false} dataKey="Collected" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="Expenses" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="border rounded-lg overflow-x-auto bg-card">
            <table className="w-full text-sm text-left min-w-[760px]">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Month</th>
                  <th className="px-4 py-3 font-medium text-right">Tuition</th>
                  <th className="px-4 py-3 font-medium text-right">Other fees</th>
                  <th className="px-4 py-3 font-medium text-right">Transport</th>
                  <th className="px-4 py-3 font-medium text-right">CCTV</th>
                  <th className="px-4 py-3 font-medium text-right">Total in</th>
                  <th className="px-4 py-3 font-medium text-right">Pending</th>
                  <th className="px-4 py-3 font-medium text-right">Expenses</th>
                  <th className="px-4 py-3 font-medium text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {monthly.map((m) => (
                  <tr
                    key={m.month}
                    className={`hover:bg-muted/50 ${m.isDue ? "" : "text-muted-foreground/60"} ${
                      m.month === currentMonth ? "bg-primary-50/50" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium">
                      {m.month}
                      {m.month === currentMonth && (
                        <span className="ml-2 text-xs text-primary-700">current</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(m.tuitionCollected)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(m.otherCollected)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(m.transport)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(m.cctv)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(m.income)}</td>
                    <td className="px-4 py-3 text-right text-amber-600">
                      {m.pending ? formatCurrency(m.pending) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-600">
                      {m.expenses ? formatCurrency(m.expenses) : "-"}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-medium ${
                        m.net >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {m.isDue ? formatCurrency(m.net) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted/50 font-medium">
                <tr>
                  <td className="px-4 py-3">Session total</td>
                  <td className="px-4 py-3 text-right">
                    {formatCurrency(monthly.reduce((a, m) => a + m.tuitionCollected, 0))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatCurrency(monthly.reduce((a, m) => a + m.otherCollected, 0))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatCurrency(monthly.reduce((a, m) => a + m.transport, 0))}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatCurrency(monthly.reduce((a, m) => a + m.cctv, 0))}
                  </td>
                  <td className="px-4 py-3 text-right">{formatCurrency(totals.collected)}</td>
                  <td className="px-4 py-3 text-right text-amber-600">
                    {formatCurrency(monthly.reduce((a, m) => a + m.pending, 0))}
                  </td>
                  <td className="px-4 py-3 text-right text-rose-600">
                    {formatCurrency(totals.expenses)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right ${
                      totals.net >= 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {formatCurrency(totals.net)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {tab === "defaulters" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(ageing).map(([bucket, count]) => (
              <div key={bucket} className="rounded-lg border bg-white p-3 text-center">
                <div className="text-xl md:text-2xl font-bold text-amber-600">{count}</div>
                <div className="text-xs md:text-sm text-gray-600">{bucket} overdue</div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="Search name, parent or contact..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1"
            />
            <div className="flex gap-2">
              <div className="flex-1 sm:w-[170px]">
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Classes</SelectItem>
                    {CLASSES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={downloadDefaulters} disabled={!visibleDefaulters.length}>
                <Download className="mr-2 h-4 w-4" /> CSV
              </Button>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            {visibleDefaulters.length} student{visibleDefaulters.length === 1 ? "" : "s"} •{" "}
            <span className="font-medium text-amber-700">{formatCurrency(visibleOutstanding)}</span>{" "}
            outstanding
          </p>

          <div className="border rounded-lg overflow-x-auto bg-card">
            <table className="w-full text-sm text-left min-w-[720px]">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Unpaid months</th>
                  <th className="px-4 py-3 font-medium text-right">Annual due</th>
                  <th className="px-4 py-3 font-medium text-right">Total due</th>
                  <th className="px-4 py-3 font-medium text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleDefaulters.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      No pending fees. 🎉
                    </td>
                  </tr>
                ) : (
                  visibleDefaulters.map((d) => (
                    <tr key={d.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <div className="font-medium">{d.name}</div>
                        <div className="text-xs text-muted-foreground">{d.parentName}</div>
                        {d.concessionLabel && (
                          <div className="text-xs text-blue-700">{d.concessionLabel}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">{d.class}</td>
                      <td className="px-4 py-3">{d.contact || "-"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            d.monthsOverdue >= 4
                              ? "bg-rose-100 text-rose-700"
                              : d.monthsOverdue >= 2
                              ? "bg-amber-100 text-amber-700"
                              : "bg-yellow-50 text-yellow-700"
                          }`}
                        >
                          {d.monthsOverdue}m
                        </span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {d.unpaidMonths.slice(0, 4).map((m) => m.slice(0, 3)).join(", ")}
                          {d.unpaidMonths.length > 4 ? "…" : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {d.annualPending ? formatCurrency(d.annualPending) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-amber-700">
                        {formatCurrency(d.pendingAmount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/students/${d.id}`}>View</Link>
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "pnl" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Income (session to date)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Line label="Tuition fees" value={monthly.reduce((a, m) => a + m.tuitionCollected, 0)} />
              <Line
                label="Registration, annual & uniform"
                value={monthly.reduce((a, m) => a + m.otherCollected, 0)}
              />
              <Line label="Transport" value={monthly.reduce((a, m) => a + m.transport, 0)} />
              <Line label="CCTV" value={monthly.reduce((a, m) => a + m.cctv, 0)} />
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Total income</span>
                <span className="text-emerald-600">{formatCurrency(totals.collected)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Expenses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Fixed, per month
              </div>
              {expenses
                .filter((e) => e.type === "fixed")
                .map((e) => (
                  <Line key={e.id} label={e.category} value={e.actualAmount ?? e.amount} muted />
                ))}
              {expenses.some((e) => e.type !== "fixed") && (
                <>
                  <div className="pt-2 text-xs uppercase tracking-wide text-muted-foreground">
                    One-time
                  </div>
                  {expenses
                    .filter((e) => e.type !== "fixed")
                    .map((e) => (
                      <Line key={e.id} label={e.category} value={e.actualAmount ?? e.amount} muted />
                    ))}
                </>
              )}
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Total spent this session</span>
                <span className="text-rose-600">{formatCurrency(totals.expenses)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-muted-foreground">Net position, session to date</div>
                  <div
                    className={`text-3xl font-bold ${
                      totals.net >= 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {formatCurrency(totals.net)}
                  </div>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <div>
                    Outstanding fees not yet collected:{" "}
                    <span className="font-medium text-amber-700">
                      {formatCurrency(totals.outstanding)}
                    </span>
                  </div>
                  <div>
                    Active staff: {totals.activeStaff} • monthly salary bill{" "}
                    {formatCurrency(totals.monthlySalaryBill)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-muted-foreground" : ""}`}>
      <span>{label}</span>
      <span>{formatCurrency(value)}</span>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  tone: "emerald" | "amber" | "rose" | "blue";
}) {
  const tones = {
    emerald: "text-emerald-600 bg-emerald-50",
    amber: "text-amber-600 bg-amber-50",
    rose: "text-rose-600 bg-rose-50",
    blue: "text-blue-600 bg-blue-50",
  } as const;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
        <span className={`rounded-md p-1.5 ${tones[tone]}`}>{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-xl md:text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}
