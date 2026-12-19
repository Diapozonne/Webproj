import { STATUS_LABEL, URGENCY_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"

const tones: Record<string, string> = {
  NEW: "bg-amber-100 text-amber-950",
  PROCESSING: "bg-sky-100 text-sky-950",
  ASSIGNED: "bg-indigo-100 text-indigo-950",
  POOL: "bg-violet-100 text-violet-950",
  ACCEPTED: "bg-cyan-100 text-cyan-950",
  ON_THE_WAY: "bg-orange-100 text-orange-950",
  ARRIVED: "bg-orange-200 text-orange-950",
  DIAGNOSING: "bg-yellow-100 text-yellow-950",
  DIAGNOSIS_DONE: "bg-lime-100 text-lime-950",
  AWAITING_PARTS: "bg-stone-200 text-stone-800",
  IN_PROGRESS: "bg-emerald-100 text-emerald-950",
  COMPLETED: "bg-emerald-200 text-emerald-950",
  HANDED_OVER: "bg-teal-100 text-teal-950",
  CLOSED: "bg-pine/10 text-pine",
  CANCELLED: "bg-red-100 text-red-900",
  DISPUTED: "bg-rose-100 text-rose-950",
  EMERGENCY: "bg-danger text-white",
  URGENT: "bg-copper text-white",
  NORMAL: "bg-foam text-ink",
}

export function StatusBadge({ value, kind = "status" }: { value: string; kind?: "status" | "urgency" }) {
  const label = kind === "urgency" ? URGENCY_LABEL[value] ?? value : STATUS_LABEL[value] ?? value
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", tones[value] ?? "bg-foam")}>{label}</span>
}
