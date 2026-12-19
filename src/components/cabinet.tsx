import { Suspense } from "react"
import { Shell } from "@/components/shell"
import type { AppRole } from "@/lib/permissions"
import { requirePageUser } from "@/server/guard"
import { shellNotes } from "@/server/queries"
import { staffChatUnread } from "@/server/staff-chat"

function LoadingCabinet() {
  return (
    <div className="grid min-h-screen place-items-center">
      <p className="font-display text-2xl">FOVорит</p>
    </div>
  )
}

async function Frame({ role, children }: { role: AppRole; children: React.ReactNode }) {
  const user = await requirePageUser(role)
  const notes = await shellNotes(user.id)
  const chatUnread = role === "CLIENT" ? 0 : await staffChatUnread(user.id)
  return (
    <Shell role={role} name={user.name} email={user.email} employmentStatus={user.employmentStatus} unread={notes.unread} chatUnread={chatUnread} notes={notes.notes}>
      {children}
    </Shell>
  )
}

export function Cabinet({ role, children }: { role: AppRole; children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingCabinet />}>
      <Frame role={role}>{children}</Frame>
    </Suspense>
  )
}
