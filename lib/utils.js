import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...a) => twMerge(clsx(a));

export const fmtMin = (m) => (m == null ? "—" : m < 1 ? "<1 min" : `${Math.round(m)} min`);

export function ageLabel(min) {
  if (min == null) return "never";
  if (min < 1) return "just now";
  if (min < 60) return `${Math.round(min)} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  return `${Math.round(min / 1440)} d ago`;
}

export const SEVERITY_STYLE = {
  CRITICAL: "bg-red-600 text-white",
  HIGH: "bg-orange-500 text-white",
  MODERATE: "bg-amber-400 text-amber-950",
};
