export interface Plan {
  age: number
  endAge: number
  savings: number
  spending: number
  income: number
  waitYears: number
  returnPct: number
  inflationPct: number
  lossPct: number
}
export type Scenario = 'steady' | 'early' | 'late'
export interface Month {
  month: number
  annualReturnPct: number
  opening: number
  growth: number
  income: number
  requested: number
  taken: number
  gap: number
  closing: number
}
export interface Projection {
  scenario: Scenario
  firstShortfall: number | null
  coveredMonths: number
  ending: number
  withdrawn: number
  unmet: number
  required: number
  rows: Month[]
}
export function compareWithdrawals(input: Plan): Record<Scenario, Projection>
export function withdrawalCsv(input: Plan): string
export function scenarioChanges(current: Projection, pinned?: Projection): Array<{
  label: string; unit: string; before: number | null; value: number | null; change: number | null
}>
