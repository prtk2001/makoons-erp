"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart, Bar, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  IndianRupee, TrendingDown, TrendingUp, AlertCircle, Download, ChevronRight, ChevronDown,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CLASSES, expenseAmountFor, formatCurrency } from "@/lib/utils";

interface Owed { tuition: number; transport: number; cctv: number; dayCare: number; students: number }

interface MonthRow {
  month: string; isDue: boolean;
  tuitionCollected: number; otherCollected: number;
  transport: number; cctv: number; dayCare: number;
  income: number; expected: number; pending: number;
  owed: Owed; expenses: number; net: number;
}

interface ServiceDue { perMonth: number; unpaidMonths: string[]; pending: number; route?: string | null }

interface Due {
  id: number; name: string; class: string; parentName: string; contact: string | null;
  concessionLabel: string | null;
  tuition: { perMonth: number; unpaidMonths: string[]; annualPending: number; pending: number };
  transport: ServiceDue | null;
  cctv: ServiceDue | null;
  dayCare: ServiceDue | null;
  totalPending: number;
}

interface AttRow {
  id: number; name: string; class: string;
  present: number; absent: number; late: number; marked: number; rate: number;
}

interface Props {
  monthly: MonthRow[];
  dues: Due[];
  totals: {
    collected: number; expenses: number; net: number; outstanding: number;
    tuitionOutstanding: number; transportOutstanding: number;
    cctvOutstanding: number; dayCareOutstanding: number;
    activeStudents: number; leftStudents: number; activeStaff: number;
    monthlySalaryBill: number; salaryPaid: number;
    kitCost: number; kitsOrdered: number;
    onTransport: number; onCctv: number; onDayCare: number;
  };
  currentMonth: string;
  expenses: {
    id: number; type: string; category: string; amount: number;
    actualAmount: number | null; month: string | null;
    monthly: { month: string; amount: number }[];
  }[];
  attendance: AttRow[];
  attendanceByClass: Record<string, { present: number; absent: number; late: number; students: number }>;
  staffAttendance: { id: number; name: string; role: string; isActive: boolean; present: number; absent: number; late: number; marked: number; rate: number }[];
}

type Tab = "monthly" | "dues" | "attendance" | "pnl";
type DueType = "all" | "tuition" | "transport" | "cctv" | "dayCare";

export function ReportsClient({
  monthly, dues, totals, currentMonth, expenses, attendance, attendanceByClass, staffAttendance,
}: Props) {
  const [tab, setTab] = useState<Tab>("monthly");
  const [classFilter, setClassFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState<DueType>("all");
  const [search, setSearch] = useState("");
  const [openMonth, setOpenMonth] = useState<string | null>(null);

  const thisMonth = monthly.find((m) => m.month === currentMonth);

  const amountFor = (d: Due, t: DueType) =>
    t === "tuition" ? d.tuition.pending
      : t === "transport" ? d.transport?.pending ?? 0
      : t === "cctv" ? d.cctv?.pending ?? 0
      : t === "dayCare" ? d.dayCare?.pending ?? 0
      : d.totalPending;

  const visibleDues = useMemo(() => {
    const q = search.toLowerCase();
    return dues
      .filter((d) => classFilter === "All" || d.class === classFilter)
      .filter((d) => amountFor(d, typeFilter) > 0)
      .filter((d) => !q || d.name.toLowerCase().includes(q) ||
        d.parentName.toLowerCase().includes(q) || (d.contact ?? "").includes(q))
      .sort((a, b) => amountFor(b, typeFilter) - amountFor(a, typeFilter));
  }, [dues, classFilter, typeFilter, search]);

  const visibleTotal = visibleDues.reduce((a, d) => a + amountFor(d, typeFilter), 0);

  const chartData = monthly.filter((m) => m.isDue).map((m) => ({
    month: m.month.slice(0, 3),
    Collected: m.income, Expenses: m.expenses, Pending: m.pending,
  }));

  /** Everyone who still owes something for one specific month. */
  const monthDetail = (month: string) =>
    dues
      .map((d) => ({
        d,
        tuition: d.tuition.unpaidMonths.includes(month) ? d.tuition.perMonth : 0,
        transport: d.transport?.unpaidMonths.includes(month) ? d.transport.perMonth : 0,
        cctv: d.cctv?.unpaidMonths.includes(month) ? d.cctv.perMonth : 0,
        dayCare: d.dayCare?.unpaidMonths.includes(month) ? d.dayCare.perMonth : 0,
      }))
      .map((r) => ({ ...r, total: r.tuition + r.transport + r.cctv + r.dayCare }))
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total);

  function downloadDues() {
    const header = ["Name", "Class", "Parent", "Contact", "Tuition due", "Transport due", "CCTV due", "Day care due", "Total due", "Unpaid months"];
    const rows = visibleDues.map((d) => [
      d.name, d.class, d.parentName, d.contact ?? "",
      String(d.tuition.pending), String(d.transport?.pending ?? 0),
      String(d.cctv?.pending ?? 0), String(d.dayCare?.pending ?? 0),
      String(d.totalPending), d.tuition.unpaidMonths.join(" "),
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `dues-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const overallAtt = attendance.reduce(
    (a, r) => ({ present: a.present + r.present, absent: a.absent + r.absent, late: a.late + r.late }),
    { present: 0, absent: 0, late: 0 }
  );
  const overallMarked = overallAtt.present + overallAtt.absent + overallAtt.late;
  const overallRate = overallMarked ? Math.round(((overallAtt.present + overallAtt.late) / overallMarked) * 100) : null;

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground mt-1 text-sm md:text-base">
          Month-wise collection, outstanding dues across all services, attendance and profit &amp; loss.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard label={`Collected in ${currentMonth}`} value={formatCurrency(thisMonth?.income ?? 0)}
          sub={`${formatCurrency(totals.collected)} this session`} icon={<IndianRupee className="h-4 w-4" />} tone="emerald" />
        <StatCard label={`Pending in ${currentMonth}`} value={formatCurrency(thisMonth?.pending ?? 0)}
          sub={`${thisMonth?.owed.students ?? 0} students behind`} icon={<AlertCircle className="h-4 w-4" />} tone="amber" />
        <StatCard label={`Expenses in ${currentMonth}`} value={formatCurrency(thisMonth?.expenses ?? 0)}
          sub={`${formatCurrency(totals.expenses)} this session`} icon={<TrendingDown className="h-4 w-4" />} tone="rose" />
        <StatCard label="Profit / loss" value={formatCurrency(totals.net)}
          sub={`${formatCurrency(totals.outstanding)} still owed`}
          icon={totals.net >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          tone={totals.net >= 0 ? "emerald" : "rose"} />
      </div>

      <div className="flex gap-1 border-b overflow-x-auto">
        {([
          ["monthly", "Monthly summary"],
          ["dues", `Outstanding (${dues.length})`],
          ["attendance", "Attendance"],
          ["pnl", "Profit & loss"],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`whitespace-nowrap px-3 md:px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === key ? "border-primary-600 text-primary-700"
                : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "monthly" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Collection vs expenses</CardTitle></CardHeader>
            <CardContent className="pl-2">
              <div className="h-[260px] md:h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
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

          <p className="text-sm text-muted-foreground">Click a month to see exactly what is outstanding.</p>

          <div className="border rounded-lg overflow-x-auto bg-card">
            <table className="w-full text-sm text-left min-w-[860px]">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Month</th>
                  <th className="px-4 py-3 font-medium text-right">Tuition</th>
                  <th className="px-4 py-3 font-medium text-right">Other fees</th>
                  <th className="px-4 py-3 font-medium text-right">Transport</th>
                  <th className="px-4 py-3 font-medium text-right">CCTV</th>
                  <th className="px-4 py-3 font-medium text-right">Day care</th>
                  <th className="px-4 py-3 font-medium text-right">Total in</th>
                  <th className="px-4 py-3 font-medium text-right">Pending</th>
                  <th className="px-4 py-3 font-medium text-right">Expenses</th>
                  <th className="px-4 py-3 font-medium text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {monthly.map((m) => {
                  const open = openMonth === m.month;
                  const detail = open ? monthDetail(m.month) : [];
                  return [
                    <tr key={m.month}
                      onClick={() => m.isDue && setOpenMonth(open ? null : m.month)}
                      className={`${m.isDue ? "cursor-pointer hover:bg-muted/50" : "text-muted-foreground/60"} ${
                        m.month === currentMonth ? "bg-primary-50/50" : ""}`}>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {m.isDue && (open
                          ? <ChevronDown className="inline h-3.5 w-3.5 mr-1" />
                          : <ChevronRight className="inline h-3.5 w-3.5 mr-1" />)}
                        {m.month}
                        {m.month === currentMonth && <span className="ml-2 text-xs text-primary-700">current</span>}
                      </td>
                      <td className="px-4 py-3 text-right">{formatCurrency(m.tuitionCollected)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(m.otherCollected)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(m.transport)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(m.cctv)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrency(m.dayCare)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatCurrency(m.income)}</td>
                      <td className="px-4 py-3 text-right text-amber-600">{m.pending ? formatCurrency(m.pending) : "-"}</td>
                      <td className="px-4 py-3 text-right text-rose-600">{m.expenses ? formatCurrency(m.expenses) : "-"}</td>
                      <td className={`px-4 py-3 text-right font-medium ${m.net >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        {m.isDue ? formatCurrency(m.net) : "-"}
                      </td>
                    </tr>,
                    open ? (
                      <tr key={`${m.month}-detail`} className="bg-slate-50">
                        <td colSpan={10} className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-3 text-sm mb-3">
                            <Chip label="Tuition" value={m.owed.tuition} />
                            <Chip label="Transport" value={m.owed.transport} />
                            <Chip label="CCTV" value={m.owed.cctv} />
                            <Chip label="Day care" value={m.owed.dayCare} />
                            <span className="font-medium">
                              {m.owed.students} student{m.owed.students === 1 ? "" : "s"} outstanding for {m.month}
                            </span>
                          </div>
                          {detail.length === 0 ? (
                            <p className="text-sm text-emerald-700">Everything collected for {m.month}.</p>
                          ) : (
                            <div className="max-h-72 overflow-y-auto border rounded-md bg-white">
                              <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-muted-foreground sticky top-0">
                                  <tr>
                                    <th className="px-3 py-2 text-left font-medium">Student</th>
                                    <th className="px-3 py-2 text-left font-medium">Class</th>
                                    <th className="px-3 py-2 text-right font-medium">Tuition</th>
                                    <th className="px-3 py-2 text-right font-medium">Transport</th>
                                    <th className="px-3 py-2 text-right font-medium">CCTV</th>
                                    <th className="px-3 py-2 text-right font-medium">Day care</th>
                                    <th className="px-3 py-2 text-right font-medium">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {detail.map((r) => (
                                    <tr key={r.d.id} className="hover:bg-muted/40">
                                      <td className="px-3 py-1.5">
                                        <Link href={`/students/${r.d.id}`} className="hover:underline">{r.d.name}</Link>
                                        {r.d.contact && <span className="ml-2 text-xs text-muted-foreground">{r.d.contact}</span>}
                                      </td>
                                      <td className="px-3 py-1.5">{r.d.class}</td>
                                      <td className="px-3 py-1.5 text-right">{r.tuition ? formatCurrency(r.tuition) : "-"}</td>
                                      <td className="px-3 py-1.5 text-right">{r.transport ? formatCurrency(r.transport) : "-"}</td>
                                      <td className="px-3 py-1.5 text-right">{r.cctv ? formatCurrency(r.cctv) : "-"}</td>
                                      <td className="px-3 py-1.5 text-right">{r.dayCare ? formatCurrency(r.dayCare) : "-"}</td>
                                      <td className="px-3 py-1.5 text-right font-medium text-amber-700">{formatCurrency(r.total)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </td>
                      </tr>
                    ) : null,
                  ];
                })}
              </tbody>
              <tfoot className="bg-muted/50 font-medium">
                <tr>
                  <td className="px-4 py-3">Session total</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(sum(monthly, "tuitionCollected"))}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(sum(monthly, "otherCollected"))}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(sum(monthly, "transport"))}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(sum(monthly, "cctv"))}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(sum(monthly, "dayCare"))}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(totals.collected)}</td>
                  <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(totals.outstanding)}</td>
                  <td className="px-4 py-3 text-right text-rose-600">{formatCurrency(totals.expenses)}</td>
                  <td className={`px-4 py-3 text-right ${totals.net >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {formatCurrency(totals.net)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {tab === "dues" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <DueTile label="Tuition" value={totals.tuitionOutstanding} active={typeFilter === "tuition"} onClick={() => setTypeFilter(typeFilter === "tuition" ? "all" : "tuition")} />
            <DueTile label="Transport" value={totals.transportOutstanding} active={typeFilter === "transport"} onClick={() => setTypeFilter(typeFilter === "transport" ? "all" : "transport")} />
            <DueTile label="CCTV" value={totals.cctvOutstanding} active={typeFilter === "cctv"} onClick={() => setTypeFilter(typeFilter === "cctv" ? "all" : "cctv")} />
            <DueTile label="Day care" value={totals.dayCareOutstanding} active={typeFilter === "dayCare"} onClick={() => setTypeFilter(typeFilter === "dayCare" ? "all" : "dayCare")} />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Input placeholder="Search name, parent or contact..." value={search}
              onChange={(e) => setSearch(e.target.value)} className="flex-1" />
            <div className="flex gap-2">
              <div className="flex-1 sm:w-[150px]">
                <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as DueType)}>
                  <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All dues</SelectItem>
                    <SelectItem value="tuition">Tuition only</SelectItem>
                    <SelectItem value="transport">Transport only</SelectItem>
                    <SelectItem value="cctv">CCTV only</SelectItem>
                    <SelectItem value="dayCare">Day care only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 sm:w-[150px]">
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger><SelectValue placeholder="Class" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Classes</SelectItem>
                    {CLASSES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={downloadDues} disabled={!visibleDues.length}>
                <Download className="mr-2 h-4 w-4" /> CSV
              </Button>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            {visibleDues.length} student{visibleDues.length === 1 ? "" : "s"} •{" "}
            <span className="font-medium text-amber-700">{formatCurrency(visibleTotal)}</span> outstanding
          </p>

          <div className="border rounded-lg overflow-x-auto bg-card">
            <table className="w-full text-sm text-left min-w-[820px]">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Class</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium text-right">Tuition</th>
                  <th className="px-4 py-3 font-medium text-right">Transport</th>
                  <th className="px-4 py-3 font-medium text-right">CCTV</th>
                  <th className="px-4 py-3 font-medium text-right">Day care</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleDues.length === 0 ? (
                  <tr><td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">Nothing outstanding.</td></tr>
                ) : visibleDues.map((d) => (
                  <tr key={d.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <div className="font-medium">{d.name}</div>
                      <div className="text-xs text-muted-foreground">{d.parentName}</div>
                      {d.concessionLabel && <div className="text-xs text-blue-700">{d.concessionLabel}</div>}
                    </td>
                    <td className="px-4 py-3">{d.class}</td>
                    <td className="px-4 py-3">{d.contact || "-"}</td>
                    <ServiceCell pending={d.tuition.pending} months={d.tuition.unpaidMonths} />
                    <ServiceCell pending={d.transport?.pending ?? 0} months={d.transport?.unpaidMonths ?? []} />
                    <ServiceCell pending={d.cctv?.pending ?? 0} months={d.cctv?.unpaidMonths ?? []} />
                    <ServiceCell pending={d.dayCare?.pending ?? 0} months={d.dayCare?.unpaidMonths ?? []} />
                    <td className="px-4 py-3 text-right font-medium text-amber-700">{formatCurrency(d.totalPending)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" asChild><Link href={`/students/${d.id}`}>View</Link></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="space-y-4">
          {attendance.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">
              No student attendance marked yet. Use the{" "}
              <Link href="/attendance" className="underline">Attendance</Link> page to start a register.
            </CardContent></Card>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Tile label="Overall attendance" value={overallRate === null ? "-" : `${overallRate}%`} tone="text-emerald-600" />
                <Tile label="Present marks" value={String(overallAtt.present)} tone="text-emerald-600" />
                <Tile label="Absent marks" value={String(overallAtt.absent)} tone="text-rose-600" />
                <Tile label="Late marks" value={String(overallAtt.late)} tone="text-amber-600" />
              </div>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">By class</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left min-w-[520px]">
                      <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                          <th className="px-4 py-2 font-medium">Class</th>
                          <th className="px-4 py-2 font-medium text-right">Students</th>
                          <th className="px-4 py-2 font-medium text-right">Present</th>
                          <th className="px-4 py-2 font-medium text-right">Absent</th>
                          <th className="px-4 py-2 font-medium text-right">Late</th>
                          <th className="px-4 py-2 font-medium text-right">Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {Object.entries(attendanceByClass).map(([cls, c]) => {
                          const marked = c.present + c.absent + c.late;
                          const rate = marked ? Math.round(((c.present + c.late) / marked) * 100) : null;
                          return (
                            <tr key={cls} className="hover:bg-muted/40">
                              <td className="px-4 py-2 font-medium">{cls}</td>
                              <td className="px-4 py-2 text-right">{c.students}</td>
                              <td className="px-4 py-2 text-right text-emerald-600">{c.present}</td>
                              <td className="px-4 py-2 text-right text-rose-600">{c.absent}</td>
                              <td className="px-4 py-2 text-right text-amber-600">{c.late}</td>
                              <td className="px-4 py-2 text-right font-medium">{rate === null ? "-" : `${rate}%`}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Lowest attendance</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left min-w-[520px]">
                      <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                          <th className="px-4 py-2 font-medium">Student</th>
                          <th className="px-4 py-2 font-medium">Class</th>
                          <th className="px-4 py-2 font-medium text-right">Days marked</th>
                          <th className="px-4 py-2 font-medium text-right">Absent</th>
                          <th className="px-4 py-2 font-medium text-right">Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {attendance.slice(0, 20).map((r) => (
                          <tr key={r.id} className="hover:bg-muted/40">
                            <td className="px-4 py-2">
                              <Link href={`/students/${r.id}`} className="hover:underline font-medium">{r.name}</Link>
                            </td>
                            <td className="px-4 py-2">{r.class}</td>
                            <td className="px-4 py-2 text-right">{r.marked}</td>
                            <td className="px-4 py-2 text-right text-rose-600">{r.absent}</td>
                            <td className={`px-4 py-2 text-right font-medium ${r.rate < 75 ? "text-rose-600" : r.rate < 90 ? "text-amber-600" : "text-emerald-600"}`}>
                              {r.rate}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Staff attendance</CardTitle></CardHeader>
            <CardContent>
              {staffAttendance.every((s) => s.marked === 0) ? (
                <p className="py-4 text-center text-muted-foreground text-sm">
                  No staff attendance marked yet. Use the Staff tab on the{" "}
                  <Link href="/attendance?who=staff" className="underline">Attendance</Link> page.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left min-w-[520px]">
                    <thead className="bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2 font-medium">Staff</th>
                        <th className="px-4 py-2 font-medium">Role</th>
                        <th className="px-4 py-2 font-medium text-right">Present</th>
                        <th className="px-4 py-2 font-medium text-right">Absent</th>
                        <th className="px-4 py-2 font-medium text-right">Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {staffAttendance.map((s) => (
                        <tr key={s.id} className="hover:bg-muted/40">
                          <td className="px-4 py-2 font-medium">
                            {s.name}
                            {!s.isActive && <span className="ml-2 text-xs text-muted-foreground">(left)</span>}
                          </td>
                          <td className="px-4 py-2">{s.role}</td>
                          <td className="px-4 py-2 text-right text-emerald-600">{s.present}</td>
                          <td className="px-4 py-2 text-right text-rose-600">{s.absent}</td>
                          <td className="px-4 py-2 text-right font-medium">{s.marked ? `${s.rate}%` : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "pnl" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Income (session to date)</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Line label="Tuition fees" value={sum(monthly, "tuitionCollected")} />
              <Line label="Registration, annual &amp; uniform" value={sum(monthly, "otherCollected")} />
              <Line label="Transport" value={sum(monthly, "transport")} />
              <Line label="CCTV" value={sum(monthly, "cctv")} />
              <Line label="Day care" value={sum(monthly, "dayCare")} />
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Total income</span><span className="text-emerald-600">{formatCurrency(totals.collected)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Expenses (session to date)</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {expenses.filter((e) => e.type === "fixed").map((e) => (
                <Line key={e.id} label={e.category}
                  value={monthly.filter((m) => m.isDue).reduce((a, m) => a + expenseAmountFor(e, m.month), 0)} muted />
              ))}
              {expenses.some((e) => e.type !== "fixed") && (
                <>
                  <div className="pt-2 text-xs uppercase tracking-wide text-muted-foreground">One-time</div>
                  {expenses.filter((e) => e.type !== "fixed").map((e) => (
                    <Line key={e.id} label={e.category} value={e.actualAmount ?? e.amount} muted />
                  ))}
                </>
              )}
              {totals.kitCost > 0 && (
                <>
                  <div className="pt-2 text-xs uppercase tracking-wide text-muted-foreground">Kits</div>
                  <Line label={`${totals.kitsOrdered} kits bought`} value={totals.kitCost} muted />
                </>
              )}
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Total expenses</span><span className="text-rose-600">{formatCurrency(totals.expenses)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Profit / loss, session to date</div>
                  <div className={`text-3xl font-bold ${totals.net >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {formatCurrency(totals.net)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {formatCurrency(totals.collected)} in − {formatCurrency(totals.expenses)} out
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">If everything owed were collected</div>
                  <div className={`text-2xl font-semibold ${totals.net + totals.outstanding >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {formatCurrency(totals.net + totals.outstanding)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {formatCurrency(totals.outstanding)} still outstanding
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-t pt-4 text-sm">
                <Fact label="Enrolled" value={`${totals.activeStudents}`} sub={`${totals.leftStudents} left`} />
                <Fact label="On transport" value={`${totals.onTransport}`} sub={`${formatCurrency(totals.transportOutstanding)} due`} />
                <Fact label="On CCTV" value={`${totals.onCctv}`} sub={`${formatCurrency(totals.cctvOutstanding)} due`} />
                <Fact label="On day care" value={`${totals.onDayCare}`} sub={`${formatCurrency(totals.dayCareOutstanding)} due`} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 border-t pt-4 text-sm">
                <Fact label="Active staff" value={`${totals.activeStaff}`} sub="currently working" />
                <Fact label="Monthly salary bill" value={formatCurrency(totals.monthlySalaryBill)} sub="at current salaries" />
                <Fact label="Salary paid so far" value={formatCurrency(totals.salaryPaid)} sub="including advances" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function sum(rows: MonthRow[], key: keyof MonthRow) {
  return rows.reduce((a, r) => a + (r[key] as number), 0);
}

function ServiceCell({ pending, months }: { pending: number; months: string[] }) {
  if (!pending) return <td className="px-4 py-3 text-right text-muted-foreground">-</td>;
  return (
    <td className="px-4 py-3 text-right">
      <div className="font-medium">{formatCurrency(pending)}</div>
      {months.length > 0 && (
        <div className="text-xs text-muted-foreground">
          {months.slice(0, 3).map((m) => m.slice(0, 3)).join(", ")}{months.length > 3 ? "…" : ""}
        </div>
      )}
    </td>
  );
}

function Chip({ label, value }: { label: string; value: number }) {
  if (!value) return null;
  return (
    <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-1 text-xs font-medium">
      {label} {formatCurrency(value)}
    </span>
  );
}

function DueTile({ label, value, active, onClick }: { label: string; value: number; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`rounded-lg border p-3 text-left transition-colors ${
        active ? "bg-amber-50 border-amber-300 ring-2 ring-amber-300" : "bg-white hover:bg-amber-50"}`}>
      <div className="text-lg md:text-xl font-bold text-amber-700">{formatCurrency(value)}</div>
      <div className="text-xs md:text-sm text-gray-600">{label} outstanding</div>
    </button>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border bg-white p-3 text-center">
      <div className={`text-xl md:text-2xl font-bold ${tone}`}>{value}</div>
      <div className="text-xs md:text-sm text-gray-600">{label}</div>
    </div>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-muted-foreground" : ""}`}>
      <span>{label}</span><span>{formatCurrency(value)}</span>
    </div>
  );
}

function StatCard({ label, value, sub, icon, tone }: {
  label: string; value: string; sub: string; icon: React.ReactNode;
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
        <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <span className={`rounded-md p-1.5 ${tones[tone]}`}>{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-xl md:text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}
