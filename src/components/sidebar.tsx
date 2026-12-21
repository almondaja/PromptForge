"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FlaskConical,
  Library,
  GitCompareArrows,
  History,
  Settings,
  Wand2,
} from "lucide-react";

const items = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/playground", label: "Playground", icon: FlaskConical },
  { href: "/compare", label: "Compare", icon: GitCompareArrows },
  { href: "/library", label: "Prompt Library", icon: Library },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-border bg-panel p-3 gap-2 md:sticky md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r md:p-4 md:gap-1">
      <Link href="/" className="flex items-center gap-2 px-2 py-2">
        <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-accent to-accent-2 grid place-items-center">
          <Wand2 className="h-4 w-4 text-white" />
        </span>
        <span className="font-bold tracking-tight">
          Prompt<span className="text-accent">Forge</span>
        </span>
      </Link>
      <nav className="flex flex-row gap-1 mt-1 overflow-x-auto md:flex-col md:mt-4">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors whitespace-nowrap",
                active ? "bg-panel-2 text-white" : "text-zinc-400 hover:text-white hover:bg-panel-2/60"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="hidden md:block mt-auto text-[11px] text-zinc-500 px-2">
        Craft better prompts. Discover better answers.
      </div>
    </aside>
  );
}
