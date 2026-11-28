"use client";

import { useState, useEffect, useMemo } from "react";
import {
  getShortlist,
  ShortlistEntry,
  getPlayerCompareStats,
  CompareStatsResponse,
} from "@/lib/api";
import PlayerCard from "@/components/PlayerCard";
import PlotlyChart from "@/components/PlotlyChart";

// ── Position-group helpers ────────────────────────────────────────────────────

type PosGroup = "GK" | "DEF" | "MID" | "FWD";

/**
 * Maps FBRef detailed position codes → one of the four position groups.
 * Returns null if the code is unrecognised (shouldn't happen with clean data).
 */
function getPosGroup(pos?: string): PosGroup | null {
  if (!pos) return null;
  const p = pos.toUpperCase().trim();
  if (p === "GK") return "GK";
  if (["CB", "LB", "RB", "LWB", "RWB", "WB", "DF"].includes(p)) return "DEF";
  if (["CM", "DM", "AM", "LM", "RM", "MF", "CAM", "CDM"].includes(p)) return "MID";
  if (["CF", "ST", "LW", "RW", "SS", "FW", "FWD"].includes(p)) return "FWD";
  return null;
}

const POS_GROUP_LABEL: Record<PosGroup, string> = {
  GK: "Goalkeeper",
  DEF: "Defender",
  MID: "Midfielder",
  FWD: "Forward",
};

// ── Stat display labels ───────────────────────────────────────────────────────

const STAT_LABELS: Record<string, string> = {
  PSxG: "PSxG",
  "Save%": "Save %",
  "#OPA": "OPA Actions",
  "Launch%": "Launch %",
  "Tkl+Int": "Tkl + Int",
  TklW: "Tackles Won",
  Challenges: "Challenges",
  Blocks: "Blocks",
  "Cmp%": "Pass Cmp %",
  KP: "Key Passes",
  "G+A": "Goals + Assists",
  Live: "Live Passes",
  Carries: "Carries",
  Gls: "Goals",
  Ast: "Assists",
  npxG: "npxG",
  "SoT%": "Shots on Target %",
  "Head Won%": "Headers Won %",
};

// ── Colours for each player trace on the radar ───────────────────────────────

const TRACE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

// ─────────────────────────────────────────────────────────────────────────────

export default function ShortlistPage() {
  const [shortlist, setShortlist] = useState<ShortlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [compareStats, setCompareStats] = useState<CompareStatsResponse | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  // ── Load shortlist on mount ─────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const data = await getShortlist();
        setShortlist(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Selection handlers ──────────────────────────────────────────────────────
  function handleRemove(player: string) {
    setShortlist((prev) => prev.filter((p) => p.player !== player));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(player);
      return next;
    });
    setCompareStats(null);
  }

  function toggleSelect(player: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(player)) {
        next.delete(player);
      } else {
        next.add(player);
      }
      return next;
    });
    // Clear any previous comparison when selection changes
    setCompareStats(null);
  }

  // ── Derive position groups of currently-selected players ───────────────────
  const { selectedGroups, posGroup } = useMemo(() => {
    const groups = new Set<PosGroup>();
    for (const name of Array.from(selected)) {
      const entry = shortlist.find((e) => e.player === name);
      const g = getPosGroup(entry?.pos);
      if (g) groups.add(g);
    }
    const posGroup =
      groups.size === 1 ? (Array.from(groups)[0] as PosGroup) : null;
    return { selectedGroups: groups, posGroup };
  }, [selected, shortlist]);

  const canCompare =
    selected.size >= 2 && selectedGroups.size === 1 && posGroup !== null;
  const mixedPositions = selected.size >= 2 && selectedGroups.size > 1;

  // ── Fetch stats comparison ──────────────────────────────────────────────────
  async function handleCompare() {
    if (!canCompare || !posGroup) return;
    const players = Array.from(selected);
    setCompareLoading(true);
    try {
      const data = await getPlayerCompareStats(players, posGroup);
      setCompareStats(data);
    } finally {
      setCompareLoading(false);
    }
  }

  // ── Build radar (scatterpolar) chart data ───────────────────────────────────
  const radarChartData = useMemo(() => {
    if (!compareStats || compareStats.players.length < 2) return [];
    const { metrics, players } = compareStats;

    // Find the per-metric maximum to normalise values to 0–100
    const maxPerMetric: Record<string, number> = {};
    for (const m of metrics) {
      const vals = players
        .map((p) => p.stats[m] ?? 0)
        .filter((v) => v > 0);
      maxPerMetric[m] = vals.length > 0 ? Math.max(...vals) : 1;
    }

    return players.map((p, i) => {
      const labels = metrics.map((m) => STAT_LABELS[m] ?? m);
      const normalised = metrics.map((m) => {
        const v = p.stats[m] ?? 0;
        const max = maxPerMetric[m] || 1;
        return Math.round((v / max) * 100);
      });

      // scatterpolar requires the first point repeated to close the polygon
      return {
        type: "scatterpolar" as const,
        // Show only last name on the legend to save space
        name: p.player.split(" ").pop() ?? p.player,
        r: [...normalised, normalised[0]],
        theta: [...labels, labels[0]],
        fill: "toself" as const,
        fillcolor: `${TRACE_COLORS[i % TRACE_COLORS.length]}28`,
        line: { color: TRACE_COLORS[i % TRACE_COLORS.length], width: 2.5 },
        hovertemplate: `<b>%{theta}</b><br>%{r}% of best<extra>${p.player}</extra>`,
      };
    });
  }, [compareStats]);

  // ── Render ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="text-slate-400 animate-pulse text-center py-16">
        Loading shortlist…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Player Shortlist</h1>
          <p className="text-slate-400 mt-1">
            Your saved players. Add players from the Archetypes or Tactical Fit
            pages.
          </p>
        </div>
        {canCompare && (
          <button
            onClick={handleCompare}
            disabled={compareLoading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {compareLoading
              ? "Loading…"
              : `Compare ${selected.size} ${
                  posGroup ? POS_GROUP_LABEL[posGroup] + "s" : "Players"
                }`}
          </button>
        )}
      </div>

      {/* ── Empty state ── */}
      {shortlist.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <p className="text-slate-400">Your shortlist is empty.</p>
          <p className="text-slate-500 text-sm">
            Go to the Archetypes or Tactical Fit pages and click &quot;+
            Shortlist&quot; on any player.
          </p>
        </div>
      ) : (
        <>
          {/* ── Hint ── */}
          <p className="text-xs text-slate-500">
            Click a card to select it for comparison. Only players of the same
            position (GK / DEF / MID / FWD) can be compared.
          </p>

          {/* ── Mixed-position warning ── */}
          {mixedPositions && (
            <div className="flex items-start gap-2.5 bg-amber-950/40 border border-amber-700/40 rounded-lg px-4 py-3 text-sm text-amber-300">
              <span className="mt-0.5 shrink-0">⚠</span>
              <span>
                You&apos;ve selected players from different positions (
                <strong>{Array.from(selectedGroups).join(", ")}</strong>).
                Deselect until you have players from one position group, then
                hit Compare.
              </span>
            </div>
          )}

          {/* ── Player cards grid ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {shortlist.map((entry) => {
              const isSelected = selected.has(entry.player);
              const entryGroup = getPosGroup(entry.pos);
              // Dim cards that can't be compared with the current selection
              const incompatible =
                selected.size > 0 &&
                !isSelected &&
                posGroup !== null &&
                entryGroup !== posGroup;

              return (
                <div
                  key={entry.player}
                  onClick={() => toggleSelect(entry.player)}
                  className={`cursor-pointer rounded-xl transition-all ${
                    isSelected
                      ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-950"
                      : ""
                  } ${incompatible ? "opacity-40" : ""}`}
                >
                  <PlayerCard entry={entry} onRemove={handleRemove} />
                </div>
              );
            })}
          </div>

          {/* ── Stat comparison panel ── */}
          {compareStats && radarChartData.length >= 2 && (
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-5">
              {/* Panel header */}
              <div>
                <h2 className="text-base font-semibold text-white">
                  Stat Comparison
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {posGroup ? POS_GROUP_LABEL[posGroup] : ""} key metrics ·
                  radar values normalised to the best among selected players
                </p>
              </div>

              {/* Radar chart */}
              <PlotlyChart
                data={radarChartData}
                layout={{
                  polar: {
                    bgcolor: "rgba(0,0,0,0)",
                    radialaxis: {
                      visible: true,
                      range: [0, 100],
                      ticksuffix: "%",
                      tickfont: {
                        size: 8,
                        color: "rgba(255,255,255,0.35)",
                      },
                      gridcolor: "rgba(255,255,255,0.08)",
                      linecolor: "rgba(255,255,255,0.08)",
                    },
                    angularaxis: {
                      tickfont: { size: 10.5, color: "#cbd5e1" },
                      gridcolor: "rgba(255,255,255,0.08)",
                      linecolor: "rgba(255,255,255,0.12)",
                    },
                  },
                  height: 400,
                  legend: {
                    orientation: "h",
                    y: -0.06,
                    font: { size: 11, color: "#e2e8f0" },
                  },
                }}
              />

              {/* Raw stat values table */}
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">
                  Raw values · 2023–24 season
                </p>
                <div className="overflow-x-auto rounded-lg border border-slate-700/60">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-800">
                      <tr>
                        <th className="text-left text-xs text-slate-400 font-medium py-2.5 px-4">
                          Metric
                        </th>
                        {compareStats.players.map((p) => (
                          <th
                            key={p.player}
                            className="text-right text-xs text-slate-300 font-medium py-2.5 px-4"
                          >
                            {p.player}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {compareStats.metrics.map((m) => {
                        const values = compareStats.players.map(
                          (p) => p.stats[m] ?? null
                        );
                        const numericVals = values.filter(
                          (v): v is number => v !== null
                        );
                        const maxVal =
                          numericVals.length > 0
                            ? Math.max(...numericVals)
                            : null;

                        return (
                          <tr key={m} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-2.5 px-4 text-slate-400 text-xs whitespace-nowrap">
                              {STAT_LABELS[m] ?? m}
                            </td>
                            {compareStats.players.map((p) => {
                              const v = p.stats[m];
                              const isBest =
                                v !== null && maxVal !== null && v === maxVal;
                              return (
                                <td
                                  key={p.player}
                                  className={`py-2.5 px-4 text-right text-xs font-mono ${
                                    isBest
                                      ? "text-emerald-400 font-semibold"
                                      : "text-slate-300"
                                  }`}
                                >
                                  {v != null ? v.toFixed(1) : "—"}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
