"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { previewPromotion, promoteStudents } from "@/app/students/actions";

interface Row {
  id: number;
  name: string;
  class: string;
  nextClass: string | null;
}

/**
 * End-of-session class promotion. Always previews first — this moves every
 * enrolled student at once, so it should never fire on a single click.
 */
export function PromoteStudents() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [graduate, setGraduate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ promoted: number; graduated: number } | null>(null);

  async function load() {
    setBusy(true);
    setRows(await previewPromotion());
    setBusy(false);
  }

  const moving = rows?.filter((r) => r.nextClass && r.nextClass !== r.class) ?? [];
  const leaving = rows?.filter((r) => r.nextClass === null) ?? [];
  const staying = rows?.filter((r) => r.nextClass === r.class) ?? [];

  async function onConfirm() {
    if (!rows) return;
    setBusy(true);
    const ids = rows.filter((r) => r.nextClass !== r.class).map((r) => r.id);
    const res = await promoteStudents(ids, graduate);
    setBusy(false);
    setDone(res);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) { setDone(null); load(); } else { setRows(null); }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full sm:w-auto">
          <GraduationCap className="mr-2 h-4 w-4" /> Promote Class
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Promote students to the next class</DialogTitle>
          <DialogDescription>
            Run this once at the end of the session. Fees are carried over unchanged, so
            review each class&apos;s monthly and annual fee afterwards.
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="py-4 text-sm">
            <p className="text-emerald-700 font-medium">
              {done.promoted} student{done.promoted === 1 ? "" : "s"} promoted
              {done.graduated > 0 && `, ${done.graduated} graduated`}.
            </p>
            <p className="text-muted-foreground mt-2">
              Check the fee amounts for each class before collecting for the new session.
            </p>
          </div>
        ) : !rows ? (
          <p className="py-6 text-center text-muted-foreground text-sm">Working out who moves where…</p>
        ) : (
          <div className="space-y-4 py-2 text-sm">
            <div className="rounded-md border divide-y max-h-64 overflow-y-auto">
              {moving.map((r) => (
                <div key={r.id} className="flex justify-between px-3 py-1.5">
                  <span>{r.name}</span>
                  <span className="text-muted-foreground">
                    {r.class} → <span className="font-medium text-slate-900">{r.nextClass}</span>
                  </span>
                </div>
              ))}
              {moving.length === 0 && (
                <div className="px-3 py-4 text-center text-muted-foreground">No one to move up.</div>
              )}
            </div>

            <div className="rounded-md bg-slate-50 p-3 space-y-2">
              <p><span className="font-medium">{moving.length}</span> move up a class.</p>
              {staying.length > 0 && (
                <p><span className="font-medium">{staying.length}</span> stay where they are (Day Care).</p>
              )}
              {leaving.length > 0 && (
                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={graduate}
                    onChange={(e) => setGraduate(e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    Mark the <span className="font-medium">{leaving.length}</span> Sr KG student
                    {leaving.length === 1 ? "" : "s"} as graduated (they leave the school).
                    Untick to leave them in Sr KG.
                  </span>
                </label>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          {done ? (
            <Button onClick={() => setOpen(false)}>Close</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={onConfirm} disabled={busy || !rows || moving.length + leaving.length === 0}>
                {busy ? "Promoting..." : "Promote students"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
