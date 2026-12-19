"use client"

import { BRAND } from "@/lib/brand"

export function ArrivalStory() {
  return (
    <div className="mt-8 h-40 rounded-lg border border-white/10 bg-[#2a5641] p-4 lg:h-48">
      <svg viewBox="0 0 360 160" className="h-full w-full" aria-hidden>
        <path
          d="M 30 130 C 70 50 120 45 160 90 C 200 135 240 140 280 90 C 310 55 330 80 320 130"
          fill="none"
          stroke="rgba(244,239,232,0.5)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="30" cy="130" r="4" fill="#f4efe8" />
        <circle cx="320" cy="130" r="4" fill="#f4efe8" />
        <text x="30" y="150" textAnchor="middle" fill="#d9cbbd" fontSize="11">офис</text>
        <text x="320" y="150" textAnchor="middle" fill="#d9cbbd" fontSize="11">вы</text>
      </svg>
      <p className="mt-2 text-sm text-[#eadccb]">
        {BRAND} — когда что-то сломалось, без лишних слов.
      </p>
    </div>
  )
}