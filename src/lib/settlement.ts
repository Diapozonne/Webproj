export function settlement(gross: number, partsCost: number, percent: number) {
  const parts = Math.max(0, Math.min(Math.round(partsCost), Math.round(gross)))
  const labor = Math.round(gross) - parts
  const commission = Math.round((labor * percent) / 100)
  return { parts, labor, commission, pay: Math.round(gross) - commission }
}
