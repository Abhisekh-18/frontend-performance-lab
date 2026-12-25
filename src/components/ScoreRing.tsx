"use client";

import { grade } from "@/lib/scoring";

function ringColor(score: number): string {
  if (score >= 90) return "#c6f24e";
  if (score >= 75) return "#8fd14f";
  if (score >= 50) return "#f5c542";
  return "#ff6b5e";
}

export default function ScoreRing({
  label, score, large = false,
}: { label: string; score: number; large?: boolean }) {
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#262b1d" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={ringColor(score)} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dasharray 600ms ease" }}
        />
        <text x="50%" y="47%" textAnchor="middle" dominantBaseline="middle"
          fontSize={large ? 52 : 38} fontWeight={800} fill="#f4f6ee">
          {score}
        </text>
        <text x="50%" y="63%" textAnchor="middle" fontSize={13} fill="#b8bcae">/ 100</text>
      </svg>
      <figcaption>
        <span className="block font-semibold">{label}</span>
        <span className="text-sm text-[#b8bcae]">{grade(score)}</span>
      </figcaption>
    </figure>
  );
}
