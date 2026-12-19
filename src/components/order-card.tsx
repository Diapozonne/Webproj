import Link from "next/link"
import { formatDate } from "@/lib/labels"
import type { OrderListItem } from "@/lib/types"
import { StatusBadge } from "@/components/status-badge"

export function OrderCard({ item, href }: { item: OrderListItem; href: string }) {
  return (
    <Link href={href} className="block rounded-3xl border border-line bg-card p-4 shadow-sm transition duration-500 ease-out hover:-translate-y-1 hover:border-copper/40 hover:shadow-[0_16px_36px_rgba(60,40,20,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-sm">{item.number}</span>
        <div className="flex gap-2">
          <StatusBadge value={item.urgency} kind="urgency" />
          <StatusBadge value={item.status} />
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-base font-medium">{item.title}</p>
      <p className="mt-2 text-sm text-muted">{item.category} · {item.addressLine}</p>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span>{item.counterpart}</span>
        <span className="text-muted">{item.price ?? formatDate(item.when)}</span>
      </div>
    </Link>
  )
}
