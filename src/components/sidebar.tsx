"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/login/actions";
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
  Menu,
  X,
  BarChart3,
  ClipboardCheck,
  LogOut,
  Package,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Students", href: "/students", icon: Users },
  { name: "Fee Collection", href: "/fees", icon: IndianRupee },
  { name: "Reports", href: "/reports", icon: BarChart3 },
  { name: "Attendance", href: "/attendance", icon: ClipboardCheck },
  { name: "Transport", href: "/transport", icon: Bus },
  { name: "Services", href: "/services", icon: Cctv },
  { name: "Expenses", href: "/expenses", icon: Receipt },
  { name: "Kits", href: "/kits", icon: Package },
  { name: "Staff & Salary", href: "/staff", icon: UserCog },
  { name: "Export Data", href: "/export", icon: Download },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // The sign-in screen has no navigation and no session to sign out of.
  const hidden = pathname === "/login";

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (hidden) return null;

  const sidebarContent = (
    <>
      {/* Logo / School Name */}
      <div className="flex h-16 items-center gap-3 border-b border-gray-200 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-600 text-white">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-gray-900">Makoons</h1>
          <p className="text-xs text-gray-500">School Management</p>
        </div>
        {/* Close button - mobile only */}
        <button
          onClick={() => setIsOpen(false)}
          className="md:hidden p-1 rounded-lg hover:bg-gray-100 transition-colors"
          aria-label="Close menu"
        >
          <X className="h-5 w-5 text-gray-500" />
        </button>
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
      <div className="border-t border-gray-200 p-4 space-y-2">
        <div className="rounded-lg bg-primary-50 px-3 py-2 text-center">
          <p className="text-xs text-gray-500">Academic Session</p>
          <p className="text-sm font-semibold text-primary-700">2026-27</p>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </form>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile top bar with hamburger */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 flex h-14 items-center gap-3 border-b border-gray-200 bg-white px-4">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5 text-gray-700" />
        </button>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
          <GraduationCap className="h-4 w-4" />
        </div>
        <h1 className="text-base font-bold text-gray-900">Makoons</h1>
      </div>

      {/* Mobile overlay backdrop */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50 transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar - desktop: always visible, mobile: slide-in overlay */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-white border-r border-gray-200 transition-transform duration-200 ease-in-out",
          "md:translate-x-0 md:z-40",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
