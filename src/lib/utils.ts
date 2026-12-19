import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function orderNumber(number: number) {
  return `FV-${String(number).padStart(4, "0")}`
}
