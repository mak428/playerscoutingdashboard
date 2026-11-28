"use client";

/**
 * PitchMap — renders a small portrait-orientation soccer pitch (SVG, 68 × 105 m proportions)
 * with a red circle indicating the typical position for each archetype, plus optional
 * direction arrows that reflect the archetype's characteristic movement pattern.
 *
 * Coordinate system: x ∈ [0,68] left→right, y ∈ [0,105] top (attacking end) → bottom (defending end)
 * Goal lines:  attacking at y = 0  |  defending at y = 105
 */

import React from "react";

// ─── Archetype position config ────────────────────────────────────────────────

interface PitchConfig {
  /** x centre of player dot, 0 = left touchline, 68 = right touchline */
  cx: number;
  /** y centre of player dot, 0 = attacking goal line, 105 = defending goal line */
  cy: number;
  /**
   * Optional movement arrows rendered as lines with arrowheads.
   * dx/dy are OFFSETS from (cx, cy) in pitch units.
   */
  arrows?: { dx: number; dy: number }[];
  /**
   * Optional dashed zone radius to show wide operational coverage area.
   * Used for roles that range across a large zone (e.g. Box-to-Box).
   */
  zone?: number;
}

const PITCH_CONFIGS: Record<string, PitchConfig> = {
  // ── Goalkeepers ──────────────────────────────────────────────────────────────
  // Defending goal is at BOTTOM (y=105). GKs sit near y=100.
  "Classic GK":        { cx: 34, cy: 102 },
  // Modern GK steps slightly off line, more active in distribution
  "Modern GK":         { cx: 34, cy: 100 },
  // Sweeper Keeper ventures well outside the box (box ends at y=88.5)
  "Sweeper Keeper":    { cx: 34, cy: 85, arrows: [{ dx: 0, dy: -16 }] },

  // ── Defenders ────────────────────────────────────────────────────────────────
  // Libero sweeps behind the defensive line, shown with a retreating arrow
  "Libero":                   { cx: 34, cy: 80, arrows: [{ dx: 0, dy: 14 }] },
  // Classic Defender — deep central, no frills
  "Classic Defender":         { cx: 34, cy: 75 },
  // Central Defender — slightly wider, modern build-out position
  "Central Defender":         { cx: 42, cy: 73 },
  // Ball Playing CB — wider left, ball-playing role, stepped up slightly
  "Ball Playing Center Back": { cx: 26, cy: 71 },
  // Classic Full Back — wide, stays relatively deep
  "Classic Full Back":        { cx: 10, cy: 73 },
  // Wing Back — very wide, bombs forward aggressively
  "Wing Back":                { cx: 8,  cy: 60, arrows: [{ dx: 0, dy: -18 }] },
  // Inverted Wing Back — wide then cuts inside into the half-space
  "Inverted Wing Back":       { cx: 17, cy: 65, arrows: [{ dx: 15, dy: -10 }] },

  // ── Midfielders ──────────────────────────────────────────────────────────────
  // Classic CM — central workhorse, standard midfield position
  "Classic CM":               { cx: 34, cy: 52 },
  // Regista — deeper than classic CM, dictates from deep
  "Regista":                  { cx: 34, cy: 63 },
  // Deep Lying Playmaker — sits between defence and midfield
  "Deep Lying Playmaker":     { cx: 34, cy: 65 },
  // Anchor Man — deepest mid role, sits in front of back line
  "Anchor Man":               { cx: 34, cy: 68 },
  // Ball Winning Midfielder — central, pressing role
  "Ball Winning Midfielder":  { cx: 34, cy: 56 },
  // Box-to-Box — ranges across the whole pitch, shown with dual arrows + zone
  "Box-to-Box":               { cx: 34, cy: 50, zone: 16, arrows: [{ dx: 0, dy: -18 }, { dx: 0, dy: 18 }] },
  // Segundo Volante — slightly defensive wide central mid
  "Segundo Volante":          { cx: 26, cy: 58 },
  // Mezzala — drifts diagonally from central into attacking half-space
  "Mezzala":                  { cx: 22, cy: 48, arrows: [{ dx: 14, dy: -12 }] },
  // Wide Midfielder — hugs the left touchline at mid-height
  "Wide Midfielder":          { cx: 8,  cy: 52 },
  // Wide Playmaker — slightly infield, drifts central when in possession
  "Wide Playmaker":           { cx: 14, cy: 44, arrows: [{ dx: 16, dy: 0 }] },
  // Attacking Midfielder — just behind the forwards, No.10 zone
  "Attacking Midfielder":     { cx: 34, cy: 36 },
  // Advanced Playmaker — exploits space between lines slightly deeper
  "Advanced Playmaker":       { cx: 34, cy: 40 },

  // ── Forwards ─────────────────────────────────────────────────────────────────
  // Classic Winger — hugs left touchline, attacks the byline
  "Classic Winger":           { cx: 7,  cy: 24 },
  // Inverted Winger — wide then cuts inside onto stronger foot
  "Inverted Winger":          { cx: 11, cy: 27, arrows: [{ dx: 20, dy: 8 }] },
  // Inside Forward — slightly infield, diagonal run toward goal
  "Inside Forward":           { cx: 17, cy: 25, arrows: [{ dx: 16, dy: 0 }] },
  // Target Man — central focal point, holds up play around box
  "Target Man":               { cx: 34, cy: 20 },
  // Complete Forward — versatile all-rounder, central
  "Complete Forward":         { cx: 34, cy: 22 },
  // Poacher — central, breaks the line, bursts into box
  "Poacher":                  { cx: 34, cy: 15, arrows: [{ dx: 0, dy: -8 }] },
  // Second Striker — just behind lead striker, slightly wide
  "Second Striker":           { cx: 26, cy: 28 },
  // False Nine — nominally a striker but drops deep into midfield
  "False Nine":               { cx: 34, cy: 38, arrows: [{ dx: 0, dy: 20 }] },
};

const DEFAULT_CONFIG: PitchConfig = { cx: 34, cy: 52 };

// ─── Component ────────────────────────────────────────────────────────────────

interface PitchMapProps {
  archetype: string;
}

export default function PitchMap({ archetype }: PitchMapProps) {
  const { cx, cy, arrows = [], zone } = PITCH_CONFIGS[archetype] ?? DEFAULT_CONFIG;

  return (
    <div className="shrink-0 flex flex-col items-center gap-1">
      {/* Orientation label — attacking end */}
      <span className="text-[9px] font-medium text-slate-500 uppercase tracking-wider leading-none">
        ATT ▲
      </span>

      <svg
        viewBox="-2 -5 72 115"
        className="w-24 h-auto"
        aria-label={`Pitch position: ${archetype}`}
        style={{ display: "block" }}
      >
        <defs>
          {/* Arrowhead marker for movement arrows */}
          <marker
            id="pm-arrow"
            markerWidth="4"
            markerHeight="4"
            refX="3.6"
            refY="2"
            orient="auto"
          >
            <path d="M0,0 L0,4 L4,2 z" fill="rgba(255,255,255,0.88)" />
          </marker>
        </defs>

        {/* ── Pitch surface ── */}
        <rect x={0} y={0} width={68} height={105} fill="#166534" rx={1} />

        {/* ── Pitch boundary ── */}
        <rect
          x={0} y={0} width={68} height={105}
          fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth={0.75}
        />

        {/* ── Halfway line ── */}
        <line
          x1={0} y1={52.5} x2={68} y2={52.5}
          stroke="rgba(255,255,255,0.55)" strokeWidth={0.6}
        />

        {/* ── Centre circle + spot ── */}
        <circle
          cx={34} cy={52.5} r={9.15}
          fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={0.6}
        />
        <circle cx={34} cy={52.5} r={0.8} fill="rgba(255,255,255,0.65)" />

        {/* ── Attacking (top) penalty area ── */}
        <rect
          x={13.84} y={0} width={40.32} height={16.5}
          fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6}
        />
        {/* Attacking 6-yard box */}
        <rect
          x={24.84} y={0} width={18.32} height={5.5}
          fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6}
        />
        {/* Attacking goal (extends above pitch) */}
        <rect
          x={30.34} y={-3} width={7.32} height={3}
          fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.72)" strokeWidth={0.6}
        />
        {/* Attacking penalty spot */}
        <circle cx={34} cy={11} r={0.75} fill="rgba(255,255,255,0.65)" />

        {/* ── Defending (bottom) penalty area ── */}
        <rect
          x={13.84} y={88.5} width={40.32} height={16.5}
          fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6}
        />
        {/* Defending 6-yard box */}
        <rect
          x={24.84} y={99.5} width={18.32} height={5.5}
          fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6}
        />
        {/* Defending goal (extends below pitch) */}
        <rect
          x={30.34} y={105} width={7.32} height={3}
          fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.72)" strokeWidth={0.6}
        />
        {/* Defending penalty spot */}
        <circle cx={34} cy={94} r={0.75} fill="rgba(255,255,255,0.65)" />

        {/* ── Corner arcs (r=1m) ── */}
        {/* Top-left */}
        <path d="M 1,0 A 1,1 0 0,1 0,1" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6} />
        {/* Top-right */}
        <path d="M 67,0 A 1,1 0 0,0 68,1" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6} />
        {/* Bottom-left */}
        <path d="M 0,104 A 1,1 0 0,0 1,105" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6} />
        {/* Bottom-right */}
        <path d="M 68,104 A 1,1 0 0,1 67,105" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={0.6} />

        {/* ── Coverage zone (dashed) — for wide-ranging archetypes ── */}
        {zone != null && (
          <circle
            cx={cx} cy={cy} r={zone}
            fill="rgba(239,68,68,0.10)"
            stroke="rgba(239,68,68,0.38)"
            strokeWidth={0.55}
            strokeDasharray="2.2,1.8"
          />
        )}

        {/* ── Movement arrows ── */}
        {arrows.map(({ dx, dy }, i) => {
          const len = Math.sqrt(dx * dx + dy * dy);
          if (len === 0) return null;
          const nx = dx / len;
          const ny = dy / len;
          // Start just outside the player circle (r=3) so the arrow doesn't overlap the dot
          const startX = cx + nx * 3.6;
          const startY = cy + ny * 3.6;
          const endX = cx + dx;
          const endY = cy + dy;
          return (
            <line
              key={i}
              x1={startX} y1={startY}
              x2={endX}   y2={endY}
              stroke="rgba(255,255,255,0.82)"
              strokeWidth={1.1}
              markerEnd="url(#pm-arrow)"
            />
          );
        })}

        {/* ── Player dot ── */}
        <circle
          cx={cx} cy={cy} r={3}
          fill="#ef4444"
          stroke="white"
          strokeWidth={0.75}
        />
      </svg>

      {/* Orientation label — defending end */}
      <span className="text-[9px] font-medium text-slate-500 uppercase tracking-wider leading-none">
        DEF ▼
      </span>
    </div>
  );
}
