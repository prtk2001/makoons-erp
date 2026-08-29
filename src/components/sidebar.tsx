"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  IndianRupee,
  Bus,
  Cctv,
  Receipt,
  UserCog,
  Download,
  Settings,
  GraduationCap,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Students", href: "/students", icon: Users },
  { name: "Fee Collection", href: "/fees", icon: IndianRupee },
  { name: "Transport", href: "/transport", icon: Bus },
  { name: "Services", href: "/services", icon: Cctv },
  { name: "Expenses", href: "/expenses", icon: Receipt },
  { name: "Staff & Salary", href: "/staff", icon: UserCog },
  { name: "Export Data", href: "/export", icon: Download },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-white border-r border-gray-200">
      {/* Logo / School Name */}
      <div className="flex h-16 items-center gap-3 border-b border-gray-200 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-white">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">Makoons</h1>
          <p className="text-xs text-gray-500">School Management</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navigation.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary-50 text-primary-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <item.icon
                className={cn(
                  "h-5 w-5 flex-shrink-0",
                  isActive ? "text-primary-600" : "text-gray-400"
                )}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Session indicator */}
      <div className="border-t border-gray-200 p-4">
        <div className="rounded-lg bg-primary-50 px-3 py-2 text-center">
          <p className="text-xs text-gray-500">Academic Session</p>
          <p className="text-sm font-semibold text-primary-700">2026-27</p>
        </div>
      </div>
    </aside>
  );
}
