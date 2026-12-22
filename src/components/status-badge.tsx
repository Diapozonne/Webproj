import { STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"

const tones: Record<string, string> = {
  NEW: "bg-selected text-on-selected",
  PROCESSING: "bg-foam text-ink",
  ASSIGNED: "bg-copper/15 text-copper",
  POOL: "bg-foam text-muted",
  ACCEPTED: "bg-copper/15 text-copper",
  ON_THE_WAY: "bg-copper text-white",
  ARRIVED: "bg-selected text-on-selected",
  DIAGNOSING: "bg-selected text-on-selected",
  DIAGNOSIS_DONE: "bg-copper/15 text-copper",
  AWAITING_PARTS: "bg-stone-200 text-stone-800",
  IN_PROGRESS: "bg-copper/15 text-copper",
  COMPLETED: "bg-ok/15 text-ok",
  HANDED_OVER: "bg-ok/15 text-ok",
  CLOSED: "bg-pine/10 text-pine",
  CANCELLED: "bg-red-100 text-red-900",
  DISPUTED: "bg-rose-100 text-rose-950",
  EMERGENCY: "bg-[#9f2d2d] text-white",
  URGENT: "bg-copper text-white",
  NORMAL: "bg-foam text-ink",
}

export function StatusBadge({ value, kind = "status" }: { value: string; kind?: "status" | "urgency" }) {
  const label = kind === "urgency" ? URGENCY_LABEL[value] ?? value : STATUS_LABEL[value] ?? value
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", tones[value] ?? "bg-foam")}>{label}</span>
}
