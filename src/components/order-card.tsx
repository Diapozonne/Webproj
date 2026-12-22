import Link from "next/link"
import { ChevronRight, MapPin } from "lucide-react"
import { formatDate } from "@/lib/labels"
import type { OrderListItem } from "@/lib/types"
import { StatusBadge } from "@/components/status-badge"

export function OrderCard({ item, href }: { item: OrderListItem; href: string }) {
  return (
    <Link href={href} className="order-item">
      <header>
        <span className="font-semibold">{item.number}</span>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={item.urgency} kind="urgency" />
          <StatusBadge value={item.status} />
        </div>
      </header>
      <h2 className="line-clamp-2">{item.title}</h2>
      <p className="flex items-start gap-2 text-sm text-muted">
        <MapPin className="mt-0.5 shrink-0" size={16} /> {item.category} · {item.addressLine}
      </p>
      <footer>
        <span>{item.counterpart}</span>
        <span className="flex items-center gap-2 font-semibold">{item.price ?? formatDate(item.when)}<ChevronRight className="text-copper" size={18}/></span>
      </footer>
    </Link>
  )
}
