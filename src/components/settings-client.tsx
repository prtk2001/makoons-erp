"use client";

import { useState } from "react";
import { updateSettings } from "@/app/settings/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MONTHS } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { School, Database } from "lucide-react";
import { DialogFooter } from "@/components/ui/dialog";

export default function SettingsClient({ initialSettings }: { initialSettings: any }) {
  const [formData, setFormData] = useState({
    schoolName: initialSettings?.schoolName || "Makoons Preschool",
    currentSession: initialSettings?.currentSession || "2024-25",
    sessionStart: initialSettings?.sessionStart || "April",
    sessionEnd: initialSettings?.sessionEnd || "March",
  });
  

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await updateSettings(initialSettings?.id, formData);
    alert("Settings saved successfully.");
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
          <CardDescription>Import data into the system.</CardDescription>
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

        </CardContent>
      </Card>
    </div>
  );
}
