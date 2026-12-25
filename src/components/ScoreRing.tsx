"use client";

import { grade } from "@/lib/scoring";

/** Category hues (all pass contrast on the paper/card background). */
export const RING_COLORS = {
  overall: "#3730a3", // deep indigo
  performance: "#4f46e5", // indigo
  accessibility: "#0f766e", // teal
  seo: "#b45309", // amber
} as const;

export default function ScoreRing({
  label, score, large = false, color = RING_COLORS.overall,
}: { label: string; score: number; large?: boolean; color?: string }) {
  const size = large ? 168 : 120;
  const stroke = large ? 12 : 10;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = (score / 100) * circumference;
  return (
    <figure className="flex flex-col items-center gap-2 text-center">
      <svg
        width={size} height={size} viewBox={`0 0 ${size} ${size}`}
        role="img" aria-label={`${label} score ${score} out of 100, ${grade(score)}`}
      >
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e9e2d6" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dasharray 600ms ease" }}
        />
        <text x="50%" y="47%" textAnchor="middle" dominantBaseline="middle"
          fontSize={large ? 52 : 38} fontWeight={800} fill="#23203f">
          {score}
        </text>
        <text x="50%" y="63%" textAnchor="middle" fontSize={13} fill="#5c5872">/ 100</text>
      </svg>
      <figcaption>
        <span className="block font-semibold">{label}</span>
        <span className="text-sm text-[#5c5872]">{grade(score)}</span>
      </figcaption>
    </figure>
  );
}
