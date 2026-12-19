import { Cabinet } from "@/components/cabinet"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Cabinet role="DIRECTOR">{children}</Cabinet>
}
