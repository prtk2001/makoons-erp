import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CLASSES = ["Toddler", "Play Group", "Nursery", "Jr KG", "Sr KG"] as const;
export type StudentClass = (typeof CLASSES)[number];

export const MONTHS = [
  "April", "May", "June", "July", "August", "September",
  "October", "November", "December", "January", "February", "March"
] as const;
export type Month = (typeof MONTHS)[number];

export const FEE_TYPES = [
  "registration",
  "annual",
  "monthly",
  "summer_uniform",
  "winter_uniform",
] as const;
export type FeeType = (typeof FEE_TYPES)[number];

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function getCurrentSession(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  // Academic year starts in April (month 3)
  if (month >= 3) {
    return `${year}-${(year + 1).toString().slice(-2)}`;
  }
  return `${year - 1}-${year.toString().slice(-2)}`;
}

/** Order used when promoting students at the end of a session. */
export const CLASS_PROGRESSION: Record<string, string | null> = {
  "Toddler": "Play Group",
  "Play Group": "Nursery",
  "Nursery": "Jr KG",
  "Jr KG": "Sr KG",
  "Sr KG": null, // graduates
};

export const FEE_TYPE_LABELS: Record<string, string> = {
  registration: "Registration",
  annual: "Annual",
  monthly: "Monthly",
  summer_uniform: "Summer Uniform",
  winter_uniform: "Winter Uniform",
};

/**
 * Index of a calendar month within the academic session (April = 0 ... March = 11).
 */
export function academicMonthIndex(calendarMonth: number): number {
  return (calendarMonth + 9) % 12;
}

/**
 * The session months that should have been paid by `now` (inclusive of the
 * current month). Used everywhere we compute "pending" so the definition of
 * pending stays consistent across pages.
 */
export function monthsDueSoFar(now: Date = new Date()): string[] {
  return MONTHS.slice(0, academicMonthIndex(now.getMonth()) + 1) as unknown as string[];
}

export function currentAcademicMonth(now: Date = new Date()): string {
  return MONTHS[academicMonthIndex(now.getMonth())];
}

/**
 * Fee position for one student: what they owe, what they have paid and which
 * months are outstanding.
 */
export function computeFeeStatus(
  student: {
    monthlyFee: number;
    annualFee: number;
    annualFeePaid: number;
    feeWaiver: boolean;
    payments: { feeType: string; month: string | null; amount: number }[];
  },
  now: Date = new Date()
) {
  const due = monthsDueSoFar(now);
  const paidByMonth = new Map<string, number>();
  for (const p of student.payments) {
    if (p.feeType === "monthly" && p.month) {
      paidByMonth.set(p.month, (paidByMonth.get(p.month) ?? 0) + p.amount);
    }
  }
  const unpaidMonths = due.filter((m) => (paidByMonth.get(m) ?? 0) < student.monthlyFee);
  const monthlyDue = due.length * student.monthlyFee;
  const monthlyPaid = due.reduce((a, m) => a + Math.min(paidByMonth.get(m) ?? 0, student.monthlyFee), 0);
  const annualPending = Math.max(0, student.annualFee - student.annualFeePaid);
  const pendingAmount = student.feeWaiver ? 0 : Math.max(0, monthlyDue - monthlyPaid) + annualPending;

  const status: "paid" | "pending" | "waiver" = student.feeWaiver
    ? "waiver"
    : pendingAmount > 0
    ? "pending"
    : "paid";

  return {
    status,
    unpaidMonths,
    monthlyDue,
    monthlyPaid,
    annualPending,
    pendingAmount,
    /** How many months back the oldest unpaid month is — used for ageing buckets. */
    oldestUnpaidIndex: unpaidMonths.length ? due.indexOf(unpaidMonths[0]) : -1,
    monthsOverdue: unpaidMonths.length,
  };
}
