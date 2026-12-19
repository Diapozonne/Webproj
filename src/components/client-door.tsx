import Link from "next/link"
import { ArrivalStory } from "@/components/arrival-story"
import { BRAND } from "@/lib/brand"

export function ClientDoor({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative flex flex-col overflow-hidden bg-sidebar px-6 pb-8 pt-7 text-[#f6efe6] sm:px-10 lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute -left-24 -top-28 h-80 w-80 rounded-full bg-copper/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-pine/50 blur-3xl" />
        <Link href="/" className="relative z-10 flex items-center gap-3">
          <img src="/brand.png" alt="" className="brand-mark h-11 w-11 rounded-2xl" />
          <span className="font-display text-xl tracking-tight">{BRAND}</span>
        </Link>
        <div className="relative z-10 lg:mt-auto">
          <p className="hidden font-display text-7xl leading-[0.95] lg:block">{BRAND}</p>
          <ArrivalStory />
        </div>
      </aside>
      <main className="flex items-center justify-center bg-paper px-6 py-12 sm:px-12">
        <div className="rise w-full max-w-sm">
          <h1 className="font-display text-4xl leading-none">{title}</h1>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
