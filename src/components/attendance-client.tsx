"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, Clock, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CLASSES, MONTHS, currentAcademicMonth } from "@/lib/utils";
import { saveAttendance, saveStaffAttendance, syncStaffMonthFromRegister, type AttendanceStatus } from "@/app/attendance/actions";

interface Student {
  id: number;
  name: string;
  class: string;
  parentName: string;
  rollNumber: string | null;
}

interface StaffMember {
  id: number;
  name: string;
  role: string;
}

interface Props {
  date: string;
  initialClass: string;
  students: Student[];
  marks: Record<number, string>;
  recent: { date: string; status: string; count: number }[];
  staff: StaffMember[];
  staffMarks: Record<number, string>;
  initialTab: "students" | "staff";
}

const OPTIONS: { value: AttendanceStatus; label: string; icon: React.ReactNode; on: string }[] = [
  { value: "present", label: "P", icon: <Check className="h-3.5 w-3.5" />, on: "bg-emerald-600 text-white border-emerald-600" },
  { value: "absent", label: "A", icon: <X className="h-3.5 w-3.5" />, on: "bg-rose-600 text-white border-rose-600" },
  { value: "late", label: "L", icon: <Clock className="h-3.5 w-3.5" />, on: "bg-amber-500 text-white border-amber-500" },
];

export function AttendanceClient({
  date,
  initialClass,
  students,
  marks,
  recent,
  staff,
  staffMarks,
  initialTab,
}: Props) {
  const router = useRouter();
  const [who, setWho] = useState<"students" | "staff">(initialTab);
  const [day, setDay] = useState(date);
  const [classFilter, setClassFilter] = useState(initialClass);
  const [state, setState] = useState<Record<number, AttendanceStatus>>(
    () => marks as Record<number, AttendanceStatus>
  );
  const [staffState, setStaffState] = useState<Record<number, AttendanceStatus>>(
    () => staffMarks as Record<number, AttendanceStatus>
  );
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [syncMonth, setSyncMonth] = useState(currentAcademicMonth());
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  const onStaff = who === "staff";

  const visible = useMemo(
    () => (classFilter === "All" ? students : students.filter((s) => s.class === classFilter)),
    [students, classFilter]
  );

  // One list, one state map — whichever register is on screen.
  const rows: { id: number; primary: string; secondary: string }[] = onStaff
    ? staff.map((s) => ({ id: s.id, primary: s.name, secondary: s.role }))
    : visible.map((s) => ({
        id: s.id,
        primary: s.name,
        secondary: s.class + (s.rollNumber ? ` • ${s.rollNumber}` : ""),
      }));
  const marksFor = onStaff ? staffState : state;
  const setMarks = onStaff ? setStaffState : setState;

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, unmarked: 0 };
    for (const s of rows) {
      const v = marksFor[s.id];
      if (v === "present") c.present++;
      else if (v === "absent") c.absent++;
      else if (v === "late") c.late++;
      else c.unmarked++;
    }
    return c;
  }, [rows, marksFor]);

  function go(nextDate: string, nextClass: string) {
    const p = new URLSearchParams();
    p.set("date", nextDate);
    if (nextClass !== "All") p.set("class", nextClass);
    router.push(`/attendance?${p.toString()}`);
  }

  function markAll(status: AttendanceStatus) {
    setMarks((prev) => {
      const next = { ...prev };
      for (const s of rows) next[s.id] = status;
      return next;
    });
  }

  async function onSave() {
    setSaving(true);
    if (onStaff) {
      await saveStaffAttendance(
        day,
        rows.filter((s) => staffState[s.id]).map((s) => ({ staffId: s.id, status: staffState[s.id] }))
      );
    } else {
      await saveAttendance(
        day,
        rows.filter((s) => state[s.id]).map((s) => ({ studentId: s.id, status: state[s.id] }))
      );
    }
    setSaving(false);
    setSavedAt(new Date().toLocaleTimeString("en-IN"));
    router.refresh();
  }

  async function onSyncSalary() {
    setSyncing(true);
    const res = await syncStaffMonthFromRegister(syncMonth);
    setSyncing(false);
    setSyncNote(
      res.updated
        ? `Days present for ${res.month} updated for ${res.updated} staff member${res.updated === 1 ? "" : "s"}.`
        : `No staff marks recorded for ${res.month} yet.`
    );
    router.refresh();
  }

  const recentDays = useMemo(() => {
    const byDate = new Map<string, { present: number; absent: number; late: number }>();
    for (const r of recent) {
      const e = byDate.get(r.date) ?? { present: 0, absent: 0, late: 0 };
      if (r.status === "present") e.present += r.count;
      if (r.status === "absent") e.absent += r.count;
      if (r.status === "late") e.late += r.count;
      byDate.set(r.date, e);
    }
    return Array.from(byDate.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
  }, [recent]);

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Attendance</h1>
        <p className="text-muted-foreground mt-1 text-sm md:text-base">
          Daily register for students and staff. Pick a date, mark the register, then save.
        </p>
      </div>

      <div className="flex gap-1 border-b">
        {(["students", "staff"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setWho(k)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px capitalize transition-colors ${
              who === k
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {k} ({k === "staff" ? staff.length : students.length})
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          type="date"
          value={day}
          onChange={(e) => {
            setDay(e.target.value);
            go(e.target.value, classFilter);
          }}
          className="sm:w-[190px]"
        />
        <div className={`sm:w-[190px] ${onStaff ? "hidden" : ""}`}>
          <Select
            value={classFilter}
            onValueChange={(v) => {
              setClassFilter(v);
              go(day, v);
            }}
          >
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
        <div className="flex gap-2 sm:ml-auto">
          <Button variant="outline" size="sm" onClick={() => markAll("present")}>
            All present
          </Button>
          <Button size="sm" onClick={onSave} disabled={saving || !rows.length}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Saving..." : "Save register"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 md:gap-3">
        <Tile label="Present" value={counts.present} tone="text-emerald-600" />
        <Tile label="Absent" value={counts.absent} tone="text-rose-600" />
        <Tile label="Late" value={counts.late} tone="text-amber-600" />
        <Tile label="Unmarked" value={counts.unmarked} tone="text-slate-500" />
      </div>

      {savedAt && (
        <p className="text-sm text-emerald-700">Register saved at {savedAt}.</p>
      )}

      {onStaff && (
        <div className="rounded-lg border bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="text-sm flex-1">
            <span className="font-medium">Update salary from this register</span>
            <p className="text-muted-foreground">
              Counts present and late days for the chosen month and writes them into the
              salary record, so days-present is not typed in twice.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="w-[150px]">
              <Select value={syncMonth} onValueChange={setSyncMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={onSyncSalary} disabled={syncing}>
              {syncing ? "Updating..." : "Update salary"}
            </Button>
          </div>
        </div>
      )}
      {syncNote && <p className="text-sm text-emerald-700">{syncNote}</p>}

      <div className="border rounded-lg overflow-hidden bg-card divide-y">
        {rows.length === 0 ? (
          <div className="px-4 py-8 text-center text-muted-foreground">
            {onStaff ? "No staff currently working." : "No enrolled students in this class."}
          </div>
        ) : (
          rows.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 px-3 md:px-4 py-2.5">
              <div className="min-w-0">
                <div className="font-medium truncate">{s.primary}</div>
                <div className="text-xs text-muted-foreground truncate">{s.secondary}</div>
              </div>
              <div className="flex gap-1 shrink-0">
                {OPTIONS.map((o) => {
                  const active = marksFor[s.id] === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-label={`${o.value} — ${s.primary}`}
                      aria-pressed={active}
                      onClick={() =>
                        setMarks((prev) => {
                          const next = { ...prev };
                          if (next[s.id] === o.value) delete next[s.id];
                          else next[s.id] = o.value;
                          return next;
                        })
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors ${
                        active ? o.on : "bg-white text-slate-500 hover:bg-slate-50"
                      }`}
                    >
                      {o.icon}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {recentDays.length > 0 && (
        <Card>
          <CardContent className="pt-5">
            <div className="text-sm font-medium mb-3">Recent register days</div>
            <div className="flex flex-wrap gap-2 text-xs">
              {recentDays.map(([d, c]) => (
                <button
                  key={d}
                  onClick={() => {
                    setDay(d);
                    go(d, classFilter);
                  }}
                  className="rounded-md border px-2.5 py-1.5 hover:bg-slate-50"
                >
                  <span className="font-medium">{d}</span>
                  <span className="ml-2 text-emerald-600">{c.present}P</span>
                  <span className="ml-1 text-rose-600">{c.absent}A</span>
                  {c.late > 0 && <span className="ml-1 text-amber-600">{c.late}L</span>}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-lg border bg-white p-2 md:p-3 text-center">
      <div className={`text-lg md:text-2xl font-bold ${tone}`}>{value}</div>
      <div className="text-xs md:text-sm text-gray-600">{label}</div>
    </div>
  );
}
