"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Ambulance, Building2, BellRing, ClipboardPlus, Settings, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Dispatch dashboard", icon: Activity },
  { href: "/cases/new", label: "New emergency", icon: ClipboardPlus },
  { href: "/cases", label: "Cases", icon: Ambulance },
  { href: "/hospitals", label: "Hospital readiness", icon: Building2 },
  { href: "/prealerts", label: "Pre-alerts", icon: BellRing },
  { href: "/settings", label: "Engine & scenarios", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  return (
    <aside className="bg-card md:sticky md:top-3 md:m-3 md:h-[calc(100vh-1.5rem)] md:w-60 md:shrink-0 md:rounded-3xl">
      <div className="flex items-center gap-2 px-4 py-3">
        <div className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-white"><Ambulance size={18} /></div>
        <div className="leading-tight">
          <div className="text-sm font-bold">Golden Hour</div>
          <div className="text-[11px] text-muted-foreground">Mumbai · readiness-first routing</div>
        </div>
      </div>
      <div className="hidden px-5 pb-1 pt-3 text-[11px] font-medium tracking-widest text-muted-foreground md:block">MENU</div>
      <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href) && !(href === "/cases" && path.startsWith("/cases/new"));
          return (
            <Link key={href} href={href} className={cn("flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm", active ? "border-l-4 border-primary bg-primary/10 font-semibold text-primary md:rounded-l-none" : "text-muted-foreground hover:bg-muted")}>
              <Icon size={16} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="promo-card m-3 hidden rounded-2xl p-4 text-xs leading-snug md:block">
        <div className="mb-1.5 flex items-center gap-1 text-sm font-semibold"><ShieldAlert size={14} /> Prototype build</div>
        Hospital resources, ambulances, traffic and flooding are <b>simulated</b>. Recommendations are decision support for trained crews and never override clinical judgement.
      </div>
    </aside>
  );
}
