import test from 'node:test'
import assert from 'node:assert/strict'
import { compareWithdrawals, withdrawalCsv } from './index.js'
import { renderPlanner, sample } from './widget.js'
const zero = {age:60, endAge:62, savings:12000, spending:1000, income:0, waitYears:0, returnPct:0, inflationPct:0, lossPct:0}
const near = (a,b) => assert(Math.abs(a-b) <= Math.max(1,Math.abs(b))*1e-9, a+' != '+b)
test('exact depletion is different from the first missed payment',()=>{
  const a = compareWithdrawals(zero).steady
  assert.equal(a.firstShortfall,13)
  assert.equal(a.coveredMonths,12)
  assert.equal(a.unmet,12000)
  assert.equal(a.required,24000)
  assert.equal(compareWithdrawals({...zero,endAge:61}).steady.firstShortfall,null)
})
test('partial last withdrawal and a pension starting after a gap',()=>{
  const r = compareWithdrawals({...zero,savings:5500,income:1100,waitYears:1}).steady
  assert.equal(r.firstShortfall,6)
  assert.equal(r.rows[5].gap,500)
  assert.equal(r.rows[11].income,0)
  assert.equal(r.rows[12].gap,0)
  assert.equal(r.ending,0)
  assert.equal(r.withdrawn,5500)
  assert.equal(r.unmet,6500)
})
test('inflation-linked surplus does not create deposits',()=>{
  const r = compareWithdrawals({...zero,savings:0,income:5000,waitYears:0}).steady
  assert.equal(r.required,0)
  assert.equal(r.firstShortfall,null)
  assert.equal(r.ending,0)
})
test('same returns in different order give equal balances without withdrawals',()=>{
  const r = compareWithdrawals({...sample,income:5500,waitYears:0})
  near(r.early.ending,r.late.ending)
  near(r.steady.ending,sample.savings*(1.05/1.025)**30)
  near(r.early.ending,sample.savings*0.8*1.05**29/1.025**30)
})
test('positive withdrawals expose sequence risk in the worked example',()=>{
  const {steady,early,late}=compareWithdrawals(sample)
  assert.equal(early.firstShortfall,278)
  assert.equal(late.firstShortfall,null)
  assert.equal(steady.firstShortfall,null)
  near(early.rows[277].gap,1907.558889317725)
  assert.equal(Math.round(steady.ending),137163)
  assert.equal(Math.round(late.ending),100471)
})
test('reconciles each month against an independent nominal simulation',()=>{
  for(const plan of [sample,{...sample, inflationPct:5},{...sample,returnPct:-4, inflationPct:7},{...zero,lossPct:80,waitYears:5},{...sample,inflationPct:-2,waitYears:0,income:0}]){
    for(const [key,r] of Object.entries(compareWithdrawals(plan))){
      let cash=plan.savings
      let index=1
      for(let i=0;i<r.rows.length;i++){
        const month=r.rows[i]
        const bad=key==='early'?i<12:key==='late'&&i>=r.rows.length-12
        index*=(1+plan.inflationPct/100)**(1/12)
        cash*=(1+(bad?-plan.lossPct:plan.returnPct)/100)**(1/12)
        const bill=Math.max(0,plan.spending-(i>=plan.waitYears*12?plan.income:0))*index
        near(month.gap,Math.max(0,bill-cash)/index)
        cash=Math.max(0,cash-bill)
        near(month.closing,cash/index)
        near(month.requested,month.taken+month.gap)
        near(month.opening+month.growth,month.closing+month.taken)
      }
    }
  }
})
test('present value funds the monthly cash flows',()=>{
  for(const [key,r] of Object.entries(compareWithdrawals(sample))){
    const funded=compareWithdrawals({...sample,savings:r.required})[key]
    assert.equal(funded.firstShortfall,null)
    assert(funded.ending<1e-6)
    assert(compareWithdrawals({...sample,savings:r.required-1})[key].firstShortfall!==null)
  }
})
test('rejects missing, fractional ages and non-numeric or unbounded inputs',()=>{
  for (const diff of [{age:65.1},{savings:'1'},{income:-1},{returnPct:Infinity},{endAge:64},{endAge:65},{lossPct:100},{inflationPct:NaN},{waitYears:0.5},{spending:0},{spending:undefined}]){
    assert.throws(()=>compareWithdrawals({...sample,...diff}),RangeError)
  }
})
test('export has three complete series and no extra user fields',()=>{
  const lines=withdrawalCsv({...sample,other:'PRIVATE'}).trim().split('\r\n')
  assert.equal(lines.length,1081)
  assert(lines.every(row=>row.split(',').length===19&&!row.includes('PRIVATE')))
  assert.equal(lines[1].split(',')[0],'steady')
  assert.equal(lines[361].split(',')[0],'early')
  assert.equal(lines[1080].split(',')[0],'late')
})
test('SSR provides a chart and yearly ledger',()=>{
  const doc=renderPlanner()
  assert(doc.includes('Through age 95'))
  assert.equal(doc.match(/<tr>/g).length,31)
  assert(!doc.includes('NaN'))
})
import { scenarioChanges } from './index.js'
test('compare raw model results with a pinned scenario without changing either', () => {
  const current = compareWithdrawals(zero).steady
  const original = JSON.stringify(current)
  assert.equal(scenarioChanges(current).length, 4)
  for (const r of scenarioChanges(current)) {
    assert.equal(r.change, null)
    assert.ok(r.value === null || Number.isFinite(r.value))
  }
  for (const r of scenarioChanges(current, current)) assert.equal(r.change, r.value === null ? null : 0)
  assert.equal(JSON.stringify(current), original)
})
