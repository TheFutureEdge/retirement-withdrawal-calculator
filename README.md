# Retirement withdrawal calculator

[Use the calculator on iPulse AI](https://ipulseai.com/tools/retirement-withdrawal-calculator)

How long will a portfolio cover a budget if pension income starts later?
Compare a steady return with one loss at the beginning or end of retirement.
Inspect the first missed payment and the cash flows behind it.

[Download the offline calculator](https://github.com/TheFutureEdge/retirement-withdrawal-calculator/releases/download/v1.1.0/demo.html)
and open it in your browser. No installation, login, data feed or network
access is needed. The demo includes an accessible yearly table and a monthly
CSV for all three scenarios. Personal inputs stay in the tab. Store your
exports privately.

## Compare two scenarios

Select **Pin these results** and edit your assumptions. Change the spending level or return sequence to compare the first gap and the ending balance.
The comparison stays in memory until you clear it or leave the calculator.
The download still describes the current plan. The module also exports
`scenarioChanges(current, pinned)` for comparing two calculation results.
It returns the value, the previous figure and the signed change. A missing
checkpoint has no numeric change. Dollar amounts use dollars even when
the underlying model represents a value in cents.

## Use the model

Run Node.js 24 and import the ES module from this repository, or install the
tarball from the [GitHub release](https://github.com/TheFutureEdge/retirement-withdrawal-calculator/releases/tag/v1.0.0).
The package includes TypeScript declarations and has no runtime dependencies.

```js
import { compareWithdrawals, withdrawalCsv } from './index.js'

const plan = {
  age: 65, endAge: 95, savings: 800000, spending: 4500,
  income: 1800, waitYears: 2, returnPct: 5, inflationPct: 2.5, lossPct: 20
}
const { steady, early, late } = compareWithdrawals(plan)
console.log(steady.coveredMonths, early.firstShortfall, late.firstShortfall)
// 360 278 null
const csv = withdrawalCsv(plan)
```

In this worked example, the portfolio pays $4,500 each month for two
years. From month 25, other income covers $1,800 and withdrawals fall to
$2,700. In the early-loss path, 277 months are fully funded and the next
payment is short by $1,907.56. With the loss at the end, the model finishes
with $100,471 in starting purchasing power, rounded to the nearest dollar.

## Timing and units

- Age is the start of withdrawals. The horizon is 12 times the difference
  between end age and starting age. The first row ends one month later.
- Rates use percentage points. Annual investment return is nominal after
  fees. A 20% loss replaces the usual return with -20% for exactly one year.
  The early and late paths have the same annual returns in different order.
  The steady path contains no substituted year.
- Each month first applies the real growth factor
  `((1 + annualReturn / 100) / (1 + inflation / 100)) ** (1 / 12)`.
  Spending and outside income keep pace with inflation. Income starts after
  the specified number of whole years. An unused surplus is excluded.
- Withdrawals come at month end and cannot exceed the available balance.
  The first shortfall is one-based. A null result covers the chosen horizon.
  Ending exactly at zero can still fund every payment. A later pension may
  cover spending even after a gap. The ledger continues to the end age.
- The required opening balance discounts each monthly withdrawal request
  back to the start using that path's growth factors. It assumes no legacy
  target. The ledger uses floating point internally and rounds CSV cash
  flows to cents. Comparisons tolerate negligible floating-point error.

The model illustrates assumptions. It cannot estimate probabilities or
guarantee a withdrawal rate. It excludes taxes, new portfolio deposits,
large one-off expenses and any path other than the three shown.
[Schwab's explanation of sequence risk](https://www.schwab.com/learn/story/timing-matters-understanding-sequence-returns-risk)
provides background on the effect of timing.

## Embed or contribute

Import `widget.css`, call `renderPlanner()` to render the fixed example
inside a container, then call `mountPlanner(container)` from `widget.js`.
The returned function detaches the listeners. Keep private values away from
analytics and session replay.

Run `npm run build` to regenerate the self-contained HTML and `npm test`
to verify the checked-in demo and calculations. Tests include a separate
nominal-dollar simulation. Use synthetic amounts for reports. See
[security guidance](SECURITY.md) and the [MIT license](LICENSE).

Maintained by Future Edge Group for [iPulse AI](https://ipulseai.com/).
For the earlier decision about when to stop contributing, see
[Coast FIRE Calculator](https://github.com/TheFutureEdge/coast-fire-calculator).
