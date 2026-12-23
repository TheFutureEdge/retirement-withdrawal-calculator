// All balances and cash flows are expressed in today's purchasing power.
const scenarios = ['steady', 'early', 'late']
const monthly = pct => Math.exp(Math.log1p(pct / 100) / 12)

function checked(input) {
  if (!input || typeof input !== 'object') throw new TypeError('Provide a plan.')
  const read = (key, min, max, integer = false) => {
    const n = input[key]
    if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
      throw new RangeError(key + ' must be ' + (integer ? 'a whole number ' : '') + 'between ' + min + ' and ' + max + '.')
    }
    return n
  }
  const age = read('age', 18, 105, true)
  return {
    age, endAge: read('endAge', age + 1, 110, true),
    savings: read('savings', 0, 1e10), spending: read('spending', 1, 1e7),
    income: read('income', 0, 1e7), waitYears: read('waitYears', 0, 92, true),
    returnPct: read('returnPct', -20, 25), inflationPct: read('inflationPct', -5, 25),
    lossPct: read('lossPct', 0, 80)
  }
}

function project(plan, scenario) {
  const months = (plan.endAge - plan.age) * 12
  const prices = monthly(plan.inflationPct)
  const normal = monthly(plan.returnPct) / prices
  const loss = monthly(-plan.lossPct) / prices
  const rows = []
  let balance = plan.savings
  let firstShortfall = null, withdrawn = 0, unmet = 0
  let required = 0, discount = 1
  for (let month = 1; month <= months; month++) {
    const stress = (scenario === 'early' && month <= 12) || (scenario === 'late' && month > months - 12)
    const factor = stress ? loss : normal
    const income = month > 12 * plan.waitYears ? plan.income : 0
    const requested = Math.max(0, plan.spending - income)
    const opening = balance
    const available = opening * factor
    const taken = Math.min(available, requested)
    balance = Math.max(0, available - taken)
    // Ignore only numerical noise when comparing an exactly funded payment.
    const gap = requested - taken > Math.max(1, requested) * 1e-11 ? requested - taken : 0
    if (gap > 0 && firstShortfall === null) firstShortfall = month
    withdrawn += taken
    unmet += gap
    discount /= factor
    required += requested * discount
    rows.push({ month, annualReturnPct: stress ? -plan.lossPct : plan.returnPct, opening,
      growth: available - opening, income, requested, taken, gap, closing: balance })
  }
  return { scenario, firstShortfall, coveredMonths: firstShortfall === null ? months : firstShortfall - 1,
    ending: balance, withdrawn, unmet, required, rows }
}

/** End-of-month payments, inflation-linked spending and income, no reinvestment of surplus income. */
export function compareWithdrawals(input) {
  const plan = checked(input)
  return Object.fromEntries(scenarios.map(key => [key, project(plan, key)]))
}

/** A numeric monthly ledger for all paths. Each row repeats its starting assumptions. */
export function withdrawalCsv(input) {
  const plan = checked(input)
  const result = compareWithdrawals(plan)
  const lines = ['scenario,start_age,end_age,starting_savings,monthly_spending,monthly_income,wait_years,normal_return_pct,inflation_pct,loss_pct,month,annual_return_pct,opening_real,growth_real,income_real,requested_real,withdrawn_real,unfunded_real,closing_real']
  for (const key of scenarios) {
    for (const row of result[key].rows) {
      lines.push([key, ...Object.values(plan), row.month, row.annualReturnPct,
        ...[row.opening, row.growth, row.income, row.requested, row.taken, row.gap, row.closing].map(n => n.toFixed(2))].join(','))
    }
  }
  return lines.join('\r\n') + '\r\n'
}
// Turn the exact model output into comparable metrics without parsing display text.
export function scenarioChanges(current, pinned) {
  function values(r) {
    return [
      ['Full months covered', r.coveredMonths, 'mo'],
      ['Total shortfall', r.unmet, '$'],
      ['Starting balance needed', r.required, '$'],
      ['Ending balance', r.ending, '$']
    ]
  }
  const saved = pinned ? values(pinned) : []
  return values(current).map(([label, value, unit], i) => {
    const before = saved[i]?.[1] ?? null
    const change = before === null || value === null ? null : value - before
    return { label, unit, before, value, change }
  })
}
