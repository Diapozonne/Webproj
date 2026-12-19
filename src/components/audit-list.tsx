import { PageHeader } from "@/components/ui"
import { formatDate } from "@/lib/labels"
import { prisma } from "@/lib/prisma"

export async function AuditList({ critical = false, title }: { critical?: boolean; title: string }) {
  const logs = await prisma.auditLog.findMany({
    where: critical ? { critical: true } : undefined,
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 80,
  })
  return (
    <>
      <PageHeader eyebrow="Audit log" title={title} description="Кто изменил статус, тариф, права или кадровое состояние." />
      <div className="grid gap-2">
        {logs.map((log) => (
          <article key={log.id} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm">
            <p className="font-medium">{log.critical ? "Критично · " : ""}{log.summary}</p>
            <p className="text-muted">{log.actor?.name ?? "Система"} · {log.action} · {formatDate(log.createdAt)}</p>
          </article>
        ))}
      </div>
    </>
  )
}
