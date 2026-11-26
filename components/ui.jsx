// Minimal shadcn-style primitives (class-variance-authority + tailwind-merge), kept in one file for the prototype.
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        default: "btn-grad text-primary-foreground hover:brightness-110",
        outline: "border border-primary/60 bg-card text-primary hover:bg-primary/5",
        ghost: "hover:bg-primary/10",
        danger: "bg-danger text-white hover:opacity-90",
      },
      size: { default: "h-9 px-4", sm: "h-8 px-3 text-xs", lg: "h-11 px-6 text-base" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export const Button = ({ className, variant, size, ...p }) => <button className={cn(button({ variant, size }), className)} {...p} />;

export const Card = ({ className, ...p }) => <div className={cn("rise rounded-3xl bg-card shadow-[0_2px_10px_-4px_rgba(16,60,38,0.12)] transition-shadow hover:shadow-[0_10px_28px_-12px_rgba(16,60,38,0.28)]", className)} {...p} />;
export const CardHeader = ({ className, ...p }) => <div className={cn("flex items-center justify-between gap-2 px-5 pb-1 pt-4", className)} {...p} />;
export const CardTitle = ({ className, ...p }) => <h3 className={cn("text-[15px] font-semibold", className)} {...p} />;
export const CardBody = ({ className, ...p }) => <div className={cn("px-5 pb-5 pt-3", className)} {...p} />;

const badge = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    tone: {
      neutral: "bg-muted text-foreground",
      ok: "bg-primary/10 text-primary",
      warn: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
      bad: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
      info: "bg-primary/10 text-primary",
      sim: "border border-dashed border-purple-500 text-purple-700 dark:text-purple-300",
    },
  },
  defaultVariants: { tone: "neutral" },
});
export const Badge = ({ className, tone, ...p }) => <span className={cn(badge({ tone }), className)} {...p} />;

const field = "w-full rounded-xl border border-transparent bg-muted px-3.5 py-2.5 text-sm placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary/30";
export const Input = ({ className, ...p }) => <input className={cn(field, className)} {...p} />;
export const Textarea = ({ className, ...p }) => <textarea className={cn(field, className)} {...p} />;
export const Select = ({ className, ...p }) => <select className={cn(field, className)} {...p} />;
export const Label = ({ className, ...p }) => <label className={cn("mb-1 block text-xs font-medium text-muted-foreground", className)} {...p} />;

export const SimBadge = ({ children = "Simulated" }) => <Badge tone="sim">{children}</Badge>;
