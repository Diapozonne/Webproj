import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-base font-semibold transition duration-200 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-action text-on-action hover:bg-action-hover",
        pine: "bg-pine text-white hover:bg-pine/90",
        ghost: "bg-white text-copper border border-copper/40 hover:bg-foam",
        danger: "bg-white text-danger border border-danger/30 hover:bg-red-50",
      },
      size: {
        md: "h-11",
        lg: "h-14 w-full text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
)

export function Button({
  className,
  variant,
  size,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-xl border border-line bg-white px-3 outline-none ring-copper/30 placeholder:text-muted/70 focus:ring-4",
        props.className,
      )}
    />
  )
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        "min-h-28 w-full rounded-xl border border-line bg-white px-3 py-2 outline-none ring-copper/30 focus:ring-4",
        props.className,
      )}
    />
  )
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn("h-11 w-full rounded-xl border border-line bg-white px-3 outline-none focus:ring-4 focus:ring-copper/30", props.className)}
    />
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-base">
      <span className="font-semibold">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  )
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("min-w-0 rounded-3xl border border-line bg-card p-4 sm:p-6", className)}>{children}</section>
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        {eyebrow ? <p className="mb-1 text-base font-semibold text-copper">{eyebrow}</p> : null}
        <h1 className="font-display text-[28px] font-semibold leading-tight md:text-[34px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-base text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
