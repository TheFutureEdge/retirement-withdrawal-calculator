import { scenarioChanges, compareWithdrawals, withdrawalCsv } from './index.js'

export const sample = Object.freeze({ age:65, endAge:95, savings:800000, spending:4500, income:1800, waitYears:2, returnPct:5, inflationPct:2.5, lossPct:20 })
const choices = { steady:'Steady return', early:'Loss first', late:'Loss last' }
const fields = [
  ['age','Starting age',18,105,''], ['endAge','Plan to age',19,110,''],
  ['savings','Starting savings',0,1e10,'$'], ['spending','Monthly spending',1,1e7,'$'],
  ['income','Monthly income',0,1e7,'$'], ['waitYears','Starts in years',0,92,''],
  ['returnPct','Annual return',-20,25,'%'], ['inflationPct','Inflation',-5,25,'%'],
  ['lossPct','One bad year · loss',0,80,'%']
]
const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const compact = new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})
const money = n => Math.abs(n) < 0.5 && n !== 0 ? (n < 0 ? '−' : '') + '<$1' : dollars.format(n)
const ageAt = (plan, months) => (plan.age + Math.floor(months / 12)) + (months % 12 ? ' + ' + months % 12 + ' mo' : '')
const outcome = (p, result) => result.firstShortfall === null ? 'Through age ' + p.endAge : 'Gap in month ' + result.firstShortfall

function chart(plan, data, key) {
  const values = Object.values(data)
  const months = values[0].rows.length
  const peak = Math.max(1,plan.savings,...values.map(v => Math.max(...v.rows.map(r => r.closing))))
  const x = month => (86 + 552 * month / months).toFixed(2)
  const y = balance => (245 - balance / peak * 222).toFixed(2)
  const labels = [0,0.25,0.5,0.75,1].map(frac =>
    '<path d="M86 '+y(peak*frac)+'H638" stroke="#dbe4dd" /><text text-anchor="end" x="77" y="'+(Number(y(peak*frac))+6)+'">$'+compact.format(peak*frac)+'</text>').join('')
  const tickCount = Math.min(4, months / 12)
  const dates = Array.from({length:tickCount+1},(_,i)=>{
    const year = Math.round(i*months/12/tickCount)
    return '<text x="'+x(12*year)+'" y="275" text-anchor="middle">'+(plan.age+year)+'</text>'
  }).join('')
  const colors = {steady:'#116654',early:'#b14420',late:'#485795'}
  const lines = [...Object.keys(choices).filter(k=>k!==key),key].map(k=>{
    const path = 'M86 '+y(plan.savings)+data[k].rows.map(r=>'L'+x(r.month)+' '+y(r.closing)).join('')
    return '<path fill="none" stroke="'+colors[k]+'" stroke-width="'+(k===key?5:3)+'" stroke-dasharray="'+(k==='steady'?'none':k==='early'?'9 5':'3 5')+'" d="'+path+'"/>'
  }).join('')
  return '<svg class="rw-chart" viewBox="0 0 672 291" role="img" aria-label="Savings by age. Each scenario is summarized below, with a yearly table for the selected path.">'+labels+dates+lines+'</svg>'
}

function summary(p, data, key) {
  const result = data[key]
  const short = result.firstShortfall
  const amount = short ? result.rows[short-1].gap : result.ending
  const years = result.rows.filter(row=>row.month%12===0).map(row=>{
    const year = result.rows.slice(row.month-12,row.month)
    const sum = field => money(year.reduce((s,item)=>s+item[field],0))
    return '<tr><th scope="row">'+(p.age+row.month/12)+'</th><td>'+sum('income')+'</td><td>'+sum('taken')+'</td><td>'+sum('gap')+'</td><td>'+money(row.closing)+'</td></tr>'
  }).join('')
  const description = short
    ? 'At age '+ageAt(p,short-1)+', savings and income first fall short by '+money(amount)+'.'
    : 'All '+result.coveredMonths+' monthly budgets are covered. The model stops at age '+p.endAge+'.'
  const details = Object.keys(choices).map(k=>'<li data-line="'+k+'"><b>'+choices[k]+'</b><span>'+outcome(p,data[k])+'</span></li>').join('')
  return '<div class="rw-hero"><div role="status"><span>'+choices[key]+' · Spending covered</span><strong>'+
    (short ? result.coveredMonths+' full month'+(result.coveredMonths===1?'':'s') : outcome(p,result))+'</strong><p>'+description+'</p></div>'+
    '<dl><div><dt>Left at '+p.endAge+'</dt><dd>'+money(result.ending)+'</dd></div><div><dt>Withdrawn</dt><dd>'+money(result.withdrawn)+'</dd></div><div><dt>Total shortfall</dt><dd>'+money(result.unmet)+'</dd></div></dl></div>'+
    '<section class="rw-panel"><h3>Balance by age</h3><p>Today’s dollars · after each monthly withdrawal</p>'+
    chart(p,data,key)+'<ul>'+details+'</ul><p class="rw-context">The loss paths use the same annual returns in a different order. Each replaces one normal year with a '+p.lossPct+'% loss spread across 12 months.</p>'+
    '<p class="rw-required">Starting balance needed for this path <b>'+money(result.required)+'</b></p></section>'+
    '<details class="rw-panel"><summary>Yearly cash flow · '+choices[key]+'</summary><div tabindex="0" role="region" aria-label="Yearly cash flow"><table><thead><tr><th>End age</th><th>Income</th><th>Withdrawn</th><th>Gap</th><th>Balance</th></tr></thead><tbody>'+years+'</tbody></table></div></details>'
}

export function renderPlanner() {
  const inputs = fields.map(([name,label,lo,hi,unit])=>'<label>'+label+'<span>'+(unit==='$'?'$':'')+
    '<input required type="number" name="'+name+'" min="'+lo+'" max="'+hi+'" step="'+(unit?'any':1)+'" value="'+sample[name]+'">'+(unit==='%'?'%':'')+'</span></label>').join('')
  return '<section class="rw-plan" aria-label="Retirement scenarios"><div class="rw-panel rw-controls"><div class="rw-title"><h2>Your budget</h2><button type="button" data-reset>Reset example</button></div>'+
    '<p>Use today’s dollars. Enter income from pensions or other sources, excluding savings withdrawals.</p><div class="rw-grid">'+inputs+'</div>'+
    '<p>Enter your annual return after fees, before inflation. Spending and income rise with inflation.</p><div class="rw-error" role="alert"></div>'+
    '<button type="button" data-export>Download monthly CSV <span aria-hidden="true">↓</span></button></div>'+
    '<div class="rw-body"><div class="rw-tabs" role="group" aria-label="Highlight a scenario">'+Object.entries(choices).map(([k,label])=>'<button type="button" data-choice="'+k+'" aria-pressed="'+(k==='steady')+'">'+label+'</button>').join('')+
    '</div><div data-results>'+summary(sample,compareWithdrawals(sample),'steady')+'</div></div></section>'
}

export function mountPlanner(container) {
  const compare = createComparison()
  const el = container.querySelector('.rw-plan')
  const inputs = [...el.querySelectorAll('input')]
  const report = el.querySelector('[data-results]')
  const warning = el.querySelector('.rw-error')
  const download = el.querySelector('[data-export]')
  const buttons = [...el.querySelectorAll('[data-choice]')]
  let key = 'steady'
  const values = () => Object.fromEntries(inputs.map(node=>[node.name,node.valueAsNumber]))
  function draw() {
    for (const button of buttons) button.setAttribute('aria-pressed',String(key===button.dataset.choice))
    const plan = values()
    const invalid = inputs.find(input=>!input.validity.valid)
    const ages = plan.endAge <= plan.age
    for(const input of inputs) input.setAttribute('aria-invalid',String(!input.validity.valid || (ages && input.name==='endAge')))
    download.disabled = Boolean(invalid || ages)
    const open = report.querySelector('details')?.open
    if(download.disabled) {
      report.replaceChildren()
      const field = invalid && fields.find(([name])=>name===invalid.name)
      warning.textContent = field ? field[1]+' must be '+(field[4]?'':'a whole number ')+'between '+field[2]+' and '+field[3]+'.' : 'Plan to an age later than the starting age.'
      return
    }
    warning.textContent = ''
    // Only validated numbers and the three predefined choices reach the template.
    const projections = compareWithdrawals(plan)
    report.innerHTML = summary(plan,projections,key)
    compare(report, projections[key], choices[key])
    if(open) report.querySelector('details').open = true
  }
  function click(event) {
    const button = event.target.closest('button')
    if(!button || !el.contains(button)) return
    if(button.hasAttribute('data-reset')) {
      for(const input of inputs) input.value=String(sample[input.name])
      key='steady'
      draw()
    } else if(buttons.includes(button)) {
      key=button.dataset.choice
      draw()
    } else if(button===download && !download.disabled) {
      const link=document.createElement('a')
      const url=URL.createObjectURL(new Blob([withdrawalCsv(values())],{type:'text/csv;charset=utf-8'}))
      link.href=url
      link.download='retirement-withdrawals.csv'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    }
  }
  el.addEventListener('input',draw)
  el.addEventListener('click',click)
  draw()
  return () => {
    el.removeEventListener('input',draw)
    el.removeEventListener('click',click)
  }
}

// Scoped to one mount. Only model results are retained, never raw fields or storage.
function createComparison() {
  let pinned
  const format = (value, unit) => {
    if (value === null) return 'Not reached'
    const n = Math.abs(value) < 0.005 ? 0 : value
    return unit === '$' ? n.toLocaleString('en-US', {style:'currency', currency:'USD'})
      : n.toLocaleString('en-US',{maximumFractionDigits:2}) + (unit === '%' ? '%' : ' ' + unit)
  }
  return function show(container, current, context = '') {
    const slot = document.createElement('section')
    slot.className = 'plan-compare'
    slot.setAttribute('aria-label','Compare scenarios')
    function draw() {
      const rows = scenarioChanges(current, pinned?.result)
      slot.replaceChildren()
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = pinned ? 'Clear comparison' : 'Pin these results'
      button.onclick = event => {
        event.stopPropagation()
        pinned = pinned ? undefined : { result:current, context }
        draw()
        slot.querySelector('button').focus({preventScroll:true})
      }
      slot.append(button)
      const note = document.createElement('p')
      note.textContent = pinned ? 'Change the inputs to compare against the pinned results in this tab.' : 'Change the spending level or return sequence to compare the first gap and the ending balance.'
      slot.append(note)
      if (!pinned) return
      const grid = document.createElement('div')
      grid.className = 'plan-values'
      function cell(value, tag = 'span') {
        const el = document.createElement(tag)
        el.textContent = value
        grid.append(el)
      }
      cell('Measure','b')
      cell('Pinned' + (pinned.context ? ' · '+pinned.context : ''),'b')
      cell('Now' + (context ? ' · '+context : ''),'b')
      for (const row of rows) {
        cell(row.label)
        cell(format(row.before,row.unit))
        const delta = row.change
        const label = delta === null ? '' : (delta >= 0.005 ? '+' : '') + format(delta, row.unit === '%' ? 'pp' : row.unit)
        cell(format(row.value,row.unit),'b')
        if (label) {
          const change = document.createElement('small')
          change.textContent = label
          grid.lastChild.append(change)
        }
      }
      slot.append(grid)
      note.textContent = 'Changes below each current value are relative to pinned results.' +
        (rows.some(row=>row.unit === '%' || row.unit === 'pp') ? ' pp means percentage points.' : '')
    }
    draw()
    const first = container.firstElementChild
    if (first) first.after(slot)
    else container.append(slot)
  }
}
