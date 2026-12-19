import { Suspense } from "react"
import { StaffMessenger } from "@/components/staff-messenger"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StaffMessenger />
    </Suspense>
  )
}
