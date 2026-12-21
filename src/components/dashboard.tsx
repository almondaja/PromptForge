"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FlaskConical, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

type Stats = {
  totals: { experiments: number; requests: number; prompts: number; promptVersions: number; last7Days: number };
  avgDurationMs: number | null;
  recentExperiments: { id: string; title: string; model: string; status: string; createdAt: string; results: { model: string }[] }[];
  usageByModel: { model: string; requests: number }[];
  activity: { day: string; count: number }[];
};

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/stats")
      .then(async (r) => {
        if (!r.ok) throw new Error(`Stats request failed (HTTP ${r.status})`);
        return (await r.json()) as Stats;
      })
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load stats");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    { label: "Experiments", value: stats?.totals.experiments },
    { label: "Prompts", value: stats?.totals.prompts },
    { label: "AI requests", value: stats?.totals.requests },
    { label: "Last 7 days", value: stats?.totals.last7Days },
  ];
  const maxActivity = Math.max(1, ...(stats?.activity.map((d) => d.count) ?? [1]));

  return (
    <div className="p-6 md:p-10 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Dashboard</h1>
          <p className="text-zinc-400 text-sm mt-1">Real data from your database. Nothing is simulated.</p>
        </div>
        <Link href="/playground" className="btn-primary">
          <FlaskConical className="h-4 w-4" /> New run
        </Link>
      </header>

      {error && <div className="card border-rose-500/40 p-3 text-sm text-rose-300">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <div className="text-xs uppercase tracking-wider text-zinc-500">{c.label}</div>
            <div className="text-2xl font-bold mt-2">
              {loading ? <span className="skeleton inline-block w-16 h-6" /> : c.value ?? 0}
            </div>
          </div>
        ))}
      </div>

      <div className="card p-4 flex items-center gap-2 text-xs text-zinc-500">
        <TrendingUp className="h-3.5 w-3.5" />
        Avg. response time (recent runs):{" "}
        {stats?.avgDurationMs != null ? `${(stats.avgDurationMs / 1000).toFixed(2)} s` : "—"}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent experiments</h2>
            <Link href="/history" className="text-sm text-accent inline-flex items-center gap-1">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card p-3 flex gap-3 items-center">
                  <span className="skeleton h-4 w-2/3" />
                  <span className="skeleton h-4 w-20" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {stats?.recentExperiments.map((e) => (
                <Link key={e.id} href={`/history#${e.id}`} className="card p-3 flex flex-wrap items-center justify-between gap-2 hover:border-accent/50">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{e.title}</div>
                    <div className="text-xs text-zinc-500">
                      {e.model} · {new Date(e.createdAt).toLocaleString()} · {e.results.length} result(s)
                    </div>
                  </div>
                  <span
                    className={cn(
                      "badge",
                      e.status === "success" && "border-emerald-500/40 text-emerald-400",
                      e.status === "error" && "border-rose-500/40 text-rose-400"
                    )}
                  >
                    {e.status}
                  </span>
                </Link>
              ))}
              {!stats?.recentExperiments.length && (
                <div className="card p-6 text-center text-zinc-500 text-sm">
                  No experiments yet. Run a prompt in the{" "}
                  <Link href="/playground" className="text-accent">Playground</Link>.
                </div>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">Prompt activity</h2>
          <div className="card p-4">
            <div className="flex items-end gap-1 h-32">
              {(stats?.activity ?? []).slice(-14).map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded bg-accent/70"
                    style={{ height: `${Math.max(4, (d.count / maxActivity) * 100)}%` }}
                    title={`${d.day}: ${d.count}`}
                  />
                  <span className="text-[9px] text-zinc-500">{d.day.slice(5)}</span>
                </div>
              ))}
              {!stats?.activity.length && <span className="text-xs text-zinc-500">No activity yet</span>}
            </div>
            <div className="text-xs text-zinc-500 mt-2">Experiments per day.</div>
          </div>

          <div className="card p-4 space-y-2">
            <h3 className="text-sm font-semibold">Recently used models</h3>
            {stats?.usageByModel.length ? (
              stats.usageByModel.map((m) => (
                <div key={m.model} className="flex items-center justify-between text-sm">
                  <span className="truncate">{m.model}</span>
                  <span className="text-zinc-400">{m.requests} run(s)</span>
                </div>
              ))
            ) : (
              <div className="text-sm text-zinc-500">Run something to populate model usage.</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}