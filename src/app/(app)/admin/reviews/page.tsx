import { ReviewButtons } from "@/components/admin-panels"
import { PageHeader } from "@/components/ui"
import { REVIEW_LABEL } from "@/lib/labels"
import { prisma } from "@/lib/prisma"
import { requirePageUser } from "@/server/guard"

export default async function ReviewsPage() {
  await requirePageUser("ADMIN")
  const reviews = await prisma.review.findMany({ include: { author: true, master: true, order: true }, orderBy: { createdAt: "desc" } })
  return (
    <>
      <PageHeader eyebrow="Модерация" title="Отзывы и споры" description="Спорные заказы видны в списке заказов со статусом «Спор»." />
      <div className="grid gap-3">
        {reviews.map((review) => (
          <article key={review.id} className="rounded-3xl border border-line bg-card p-4">
            <p className="font-medium">{"★".repeat(review.rating)} · {review.master.name}</p>
            <p className="text-sm">{review.text}</p>
            <p className="text-xs text-muted">{review.author.name} · заказ {review.order.number} · {REVIEW_LABEL[review.status]}</p>
            <div className="mt-3"><ReviewButtons id={review.id} /></div>
          </article>
        ))}
      </div>
    </>
  )
}
