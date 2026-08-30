"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, Download, Users, Bus, IndianRupee, BookOpen, GraduationCap } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ExportClient({ classes }: { classes: readonly string[] | string[] }) {
  const [selectedClass, setSelectedClass] = useState<string>(classes[0]);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const handleExport = async (type: string, param?: string) => {
    setIsExporting(type);
    try {
      const url = new URL("/api/export", window.location.origin);
      url.searchParams.set("type", type);
      if (param) url.searchParams.set("class", param);
      
      // Navigate to download
      window.location.href = url.toString();
    } catch (error) {
      console.error("Export failed", error);
    } finally {
      setTimeout(() => setIsExporting(null), 1500);
    }
  };

  const exports = [
    {
      id: "fee_summary",
      title: "Fee Summary",
      description: "Month-by-month fee status for all students.",
      icon: <IndianRupee className="w-8 h-8 text-blue-500" />,
      action: () => handleExport("fee_summary")
    },
    {
      id: "student_details",
      title: "Student Details by Class",
      description: "Export full student ledger for a specific class.",
      icon: <GraduationCap className="w-8 h-8 text-indigo-500" />,
      action: () => handleExport("student_details", selectedClass),
      extra: (
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger className="mt-2 w-full">
            <SelectValue placeholder="Select Class" />
          </SelectTrigger>
          <SelectContent>
            {classes.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      )
    },
    {
      id: "transport",
      title: "Transport Summary",
      description: "Transport fee collections month-by-month.",
      icon: <Bus className="w-8 h-8 text-amber-500" />,
      action: () => handleExport("transport")
    },
    {
      id: "expenses",
      title: "Expense Report",
      description: "Complete list of fixed and one-time expenses.",
      icon: <FileSpreadsheet className="w-8 h-8 text-red-500" />,
      action: () => handleExport("expenses")
    },
    {
      id: "staff",
      title: "Staff Salary Report",
      description: "Staff list along with attendance and salary details.",
      icon: <Users className="w-8 h-8 text-emerald-500" />,
      action: () => handleExport("staff")
    },
    {
      id: "directory",
      title: "Student Directory",
      description: "Basic student information including contacts and addresses.",
      icon: <BookOpen className="w-8 h-8 text-purple-500" />,
      action: () => handleExport("directory")
    },
    {
      id: "payments",
      title: "All Payments",
      description: "Every receipt recorded this session, with type, month and amount.",
      icon: <FileSpreadsheet className="w-8 h-8 text-amber-500" />,
      action: () => handleExport("payments")
    },
    {
      id: "services",
      title: "CCTV & Day Care",
      description: "Service enrolments, monthly rates and total collected.",
      icon: <FileSpreadsheet className="w-8 h-8 text-cyan-500" />,
      action: () => handleExport("services")
    },
    {
      id: "attendance",
      title: "Student Attendance",
      description: "Every day marked on the student register.",
      icon: <BookOpen className="w-8 h-8 text-indigo-500" />,
      action: () => handleExport("attendance")
    },
    {
      id: "staff_attendance",
      title: "Staff Attendance",
      description: "Every day marked on the staff register.",
      icon: <Users className="w-8 h-8 text-teal-500" />,
      action: () => handleExport("staff_attendance")
    }
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {exports.map((item) => (
        <Card key={item.id} className="flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-4 mb-2">
              <div className="p-2 bg-slate-100 rounded-lg">
                {item.icon}
              </div>
              <CardTitle className="text-xl">{item.title}</CardTitle>
            </div>
            <CardDescription>{item.description}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-end gap-4 mt-auto">
            {item.extra && <div>{item.extra}</div>}
            <Button 
              className="w-full" 
              onClick={item.action} 
              disabled={isExporting === item.id}
            >
              {isExporting === item.id ? (
                "Exporting..."
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" /> Download Excel
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
