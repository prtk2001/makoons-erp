import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CLASSES = ["Toddler", "Play Group", "Nursery", "Jr KG", "Sr KG", "Day Care"] as const;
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
  "Day Care": "Day Care",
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

/** The concession fields as stored on a student. */
export interface Concession {
  feeWaiver: boolean;
  waiverType: string;   // "none" | "amount" | "percent"
  waiverValue: number;  // rupees off per month, or a percentage
  waiverScope: string;  // "monthly" | "annual" | "both"
}

/**
 * Work out what a student's concession is worth.
 *
 * "amount" takes `waiverValue` rupees off each month's tuition and/or off the
 * annual charge once, depending on scope. "percent" takes that percentage off.
 * A 100% concession scoped to both is a full waiver.
 */
export function concessionFor(
  student: Concession & { monthlyFee: number; annualFee: number }
) {
  const active = student.feeWaiver && student.waiverType !== "none" && student.waiverValue > 0;
  if (!active) {
    return {
      active: false,
      monthlyDiscount: 0,
      annualDiscount: 0,
      effectiveMonthlyFee: student.monthlyFee,
      effectiveAnnualFee: student.annualFee,
      label: null as string | null,
      isFull: false,
    };
  }

  const hitsMonthly = student.waiverScope === "monthly" || student.waiverScope === "both";
  const hitsAnnual = student.waiverScope === "annual" || student.waiverScope === "both";

  const cut = (base: number) =>
    student.waiverType === "percent"
      ? (base * Math.min(student.waiverValue, 100)) / 100
      : Math.min(student.waiverValue, base);

  const monthlyDiscount = hitsMonthly ? cut(student.monthlyFee) : 0;
  const annualDiscount = hitsAnnual ? cut(student.annualFee) : 0;

  const effectiveMonthlyFee = Math.max(0, student.monthlyFee - monthlyDiscount);
  const effectiveAnnualFee = Math.max(0, student.annualFee - annualDiscount);

  const scopeWord =
    student.waiverScope === "both"
      ? "all fees"
      : student.waiverScope === "annual"
      ? "annual fee"
      : "monthly fee";
  const label =
    student.waiverType === "percent"
      ? `${student.waiverValue}% off ${scopeWord}`
      : `${formatCurrency(student.waiverValue)} off ${scopeWord}`;

  return {
    active: true,
    monthlyDiscount,
    annualDiscount,
    effectiveMonthlyFee,
    effectiveAnnualFee,
    label,
    isFull: effectiveMonthlyFee === 0 && effectiveAnnualFee === 0,
  };
}

/**
 * Fee position for one student: what they owe after any concession, what they
 * have paid, and which months are outstanding.
 */
export function computeFeeStatus(
  student: Concession & {
    monthlyFee: number;
    annualFee: number;
    annualFeePaid: number;
    payments: { feeType: string; month: string | null; amount: number }[];
  },
  now: Date = new Date()
) {
  const due = monthsDueSoFar(now);
  const c = concessionFor(student);
  const perMonth = c.effectiveMonthlyFee;

  const paidByMonth = new Map<string, number>();
  for (const p of student.payments) {
    if (p.feeType === "monthly" && p.month) {
      paidByMonth.set(p.month, (paidByMonth.get(p.month) ?? 0) + p.amount);
    }
  }

  const unpaidMonths = perMonth > 0
    ? due.filter((m) => (paidByMonth.get(m) ?? 0) < perMonth)
    : [];
  const monthlyDue = due.length * perMonth;
  const monthlyPaid = due.reduce((a, m) => a + Math.min(paidByMonth.get(m) ?? 0, perMonth), 0);
  const annualPending = Math.max(0, c.effectiveAnnualFee - student.annualFeePaid);
  const pendingAmount = Math.max(0, monthlyDue - monthlyPaid) + annualPending;

  const status: "paid" | "pending" | "waiver" =
    c.isFull && pendingAmount === 0 ? "waiver" : pendingAmount > 0 ? "pending" : "paid";

  return {
    status,
    concession: c,
    unpaidMonths,
    monthlyDue,
    monthlyPaid,
    annualPending,
    pendingAmount,
    /** Total rupees this student is not being charged over the months due so far. */
    discountGiven: due.length * c.monthlyDiscount + c.annualDiscount,
    /** How many months back the oldest unpaid month is — used for ageing buckets. */
    oldestUnpaidIndex: unpaidMonths.length ? due.indexOf(unpaidMonths[0]) : -1,
    monthsOverdue: unpaidMonths.length,
  };
}

export const WAIVER_TYPES = [
  { value: "none", label: "No concession" },
  { value: "amount", label: "Fixed amount (₹)" },
  { value: "percent", label: "Percentage (%)" },
] as const;

export const WAIVER_SCOPES = [
  { value: "monthly", label: "Monthly fee only" },
  { value: "annual", label: "Annual fee only" },
  { value: "both", label: "Monthly + annual" },
] as const;

/**
 * Months of the session a service was actually running for, given the month it
 * started. A student who joined the van in July does not owe April to June.
 */
export function serviceMonthsDue(startDate: string | null | undefined, now: Date = new Date()) {
  const due = monthsDueSoFar(now);
  if (!startDate) return due;
  const d = new Date(startDate);
  if (Number.isNaN(d.getTime())) return due;
  const startMonth = MONTHS[academicMonthIndex(d.getMonth())];
  const from = due.indexOf(startMonth);
  return from <= 0 ? due : due.slice(from);
}

/** A concession on one service's monthly rate. */
export interface ServiceConcession {
  waiverType?: string;  // "none" | "amount" | "percent"
  waiverValue?: number;
}

/**
 * What a service actually charges after its own concession. Kept separate from
 * the tuition concession: a sibling might get free transport but pay full fees,
 * or the other way round.
 */
export function serviceConcession(service: { monthlyFee: number } & ServiceConcession) {
  const type = service.waiverType ?? "none";
  const value = service.waiverValue ?? 0;
  const active = type !== "none" && value > 0;

  const discount = !active
    ? 0
    : type === "percent"
    ? (service.monthlyFee * Math.min(value, 100)) / 100
    : Math.min(value, service.monthlyFee);

  const effectiveFee = Math.max(0, service.monthlyFee - discount);
  return {
    active,
    discount,
    effectiveFee,
    label: active
      ? type === "percent"
        ? `${value}% off`
        : `${formatCurrency(value)} off`
      : null,
  };
}

/**
 * Outstanding balance on a monthly service (transport, CCTV, day care).
 * Charges the effective monthly rate — after any concession — for each month
 * the service has been running, less what was received in that month.
 */
export function serviceDues(
  service: {
    monthlyFee: number;
    startDate?: string | null;
    payments: { month: string; amountReceived: number }[];
  } & ServiceConcession,
  now: Date = new Date()
) {
  const months = serviceMonthsDue(service.startDate, now);
  const conc = serviceConcession(service);
  const rate = conc.effectiveFee;

  const received = new Map<string, number>();
  for (const p of service.payments) {
    received.set(p.month, (received.get(p.month) ?? 0) + p.amountReceived);
  }
  const unpaidMonths = rate > 0 ? months.filter((m) => (received.get(m) ?? 0) < rate) : [];
  const expected = months.length * rate;
  const collected = months.reduce((a, m) => a + Math.min(received.get(m) ?? 0, rate), 0);
  return {
    monthsDue: months,
    unpaidMonths,
    expected,
    collected,
    concession: conc,
    effectiveFee: rate,
    pending: Math.max(0, expected - collected),
    totalReceived: service.payments.reduce((a, p) => a + p.amountReceived, 0),
  };
}

/** The amount actually spent on an expense in a given month. */
export function expenseAmountFor(
  expense: {
    type: string;
    amount: number;
    actualAmount: number | null;
    month: string | null;
    monthly?: { month: string; amount: number }[];
  },
  month: string
): number {
  if (expense.type !== "fixed") {
    // one-off spend: counted only in its own month (April if none recorded)
    return (expense.month ?? "April") === month ? (expense.actualAmount ?? expense.amount) : 0;
  }
  const override = expense.monthly?.find((m) => m.month === month);
  if (override) return override.amount;
  return expense.actualAmount ?? expense.amount;
}

/** Attendance percentage, ignoring days nobody was marked. */
export function attendanceRate(counts: { present: number; absent: number; late: number }) {
  const marked = counts.present + counts.absent + counts.late;
  if (!marked) return null;
  return Math.round(((counts.present + counts.late) / marked) * 100);
}
