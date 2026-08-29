"use client";

import { useState } from "react";
import { updateSettings, resetDatabase } from "@/app/settings/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MONTHS } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { School, Database, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";

export default function SettingsClient({ initialSettings }: { initialSettings: any }) {
  const [formData, setFormData] = useState({
    schoolName: initialSettings?.schoolName || "Makoons Preschool",
    currentSession: initialSettings?.currentSession || "2024-25",
    sessionStart: initialSettings?.sessionStart || "April",
    sessionEnd: initialSettings?.sessionEnd || "March",
  });
  
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetConfirm, setResetConfirm] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await updateSettings(initialSettings?.id, formData);
    alert("Settings saved successfully.");
  }

  async function handleReset() {
    if (resetConfirm !== "RESET") return;
    await resetDatabase();
    setIsResetOpen(false);
    alert("Database has been reset.");
    window.location.reload();
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <School className="w-5 h-5 text-blue-500" />
            <CardTitle>School Information</CardTitle>
          </div>
          <CardDescription>Update your school&apos;s basic details and session.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>School Name</Label>
              <Input 
                value={formData.schoolName} 
                onChange={(e) => setFormData({...formData, schoolName: e.target.value})} 
                required 
              />
            </div>
            <div className="space-y-2">
              <Label>Current Session</Label>
              <Input 
                value={formData.currentSession} 
                onChange={(e) => setFormData({...formData, currentSession: e.target.value})} 
                required 
                placeholder="e.g. 2024-25"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Session Start</Label>
                <Select value={formData.sessionStart} onValueChange={(v) => setFormData({...formData, sessionStart: v})}>
                  <SelectTrigger><SelectValue placeholder="Select Month" /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Session End</Label>
                <Select value={formData.sessionEnd} onValueChange={(v) => setFormData({...formData, sessionEnd: v})}>
                  <SelectTrigger><SelectValue placeholder="Select Month" /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit">Save Changes</Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-500" />
            <CardTitle>Data Management</CardTitle>
          </div>
          <CardDescription>Import data or reset your database.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <Label className="text-base font-medium">Import from Excel</Label>
              <Badge variant="secondary">Coming Soon</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Bulk import students, fees, and staff data from existing Excel templates.
            </p>
            <Button disabled variant="outline" className="w-full">
              Choose Excel File
            </Button>
          </div>

          <div className="pt-4 border-t space-y-2">
            <Label className="text-base font-medium text-red-600">Danger Zone</Label>
            <p className="text-sm text-muted-foreground">
              Permanently delete all students, fees, expenses, and staff records. This cannot be undone.
            </p>
            
            <Dialog open={isResetOpen} onOpenChange={setIsResetOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive" className="w-full">
                  Reset Database
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-red-600">
                    <AlertTriangle className="w-5 h-5" /> Confirm Reset
                  </DialogTitle>
                  <DialogDescription>
                    This action will permanently delete all data in the database. Are you absolutely sure?
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Type <span className="font-bold">RESET</span> to confirm</Label>
                    <Input 
                      value={resetConfirm} 
                      onChange={(e) => setResetConfirm(e.target.value)} 
                      placeholder="RESET"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsResetOpen(false)}>Cancel</Button>
                  <Button 
                    variant="destructive" 
                    disabled={resetConfirm !== "RESET"} 
                    onClick={handleReset}
                  >
                    Delete All Data
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
