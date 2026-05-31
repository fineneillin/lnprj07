// ── Constants ────────────────────────────────────
const COUNTRY_FLAGS = {
  TW: '🇹🇼', US: '🇺🇸', KR: '🇰🇷', NL: '🇳🇱', JP: '🇯🇵',
  CN: '🇨🇳', IL: '🇮🇱', DE: '🇩🇪', GB: '🇬🇧', SG: '🇸🇬',
}
function flag(code) { return COUNTRY_FLAGS[code] || '🏳️' }
function enName(co) { return co.english_name || co.nameEn || '' }

// ── State ────────────────────────────────────────
let chainData = null
let selectedCompany = null

// ── View helpers ──────────────────────────────────
const $ = (id) => document.getElementById(id)
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'))
  $(`view-${name}`).classList.remove('hidden')
}

// ── Normalize raw chain data ──────────────────────
// Handles both legacy { company, upstream, downstream }
// and new { id, name, english_name, supply_chain: { upstream, midstream, downstream, key_customers } }
function normalizeChain(raw) {
  if (raw.supply_chain) {
    const sc = raw.supply_chain
    let downstream   = sc.downstream  || []
    let downstreamLabel = '下游客戶'

    // key_customers → synthetic downstream when downstream is empty
    if (downstream.length === 0 && (sc.key_customers || []).length > 0) {
      downstreamLabel = '主要客戶'
      downstream = [{
        category: '主要客戶',
        companies: sc.key_customers.map(c => ({
          id:           c.id,
          name:         c.name,
          english_name: c.english_name,
          ticker:       c.ticker,
          exchange:     c.exchange || inferExchange(c.country),
          country:      c.country,
          description:  c.relationship || '',
          // role intentionally omitted — relationship is the description
        })),
      }]
    }

    return {
      id:               raw.id,
      name:             raw.name,
      nameEn:           raw.english_name || raw.nameEn || '',
      ticker:           raw.ticker,
      exchange:         raw.exchange,
      country:          raw.country,
      description:      raw.description,
      upstream:         sc.upstream  || [],
      midstream:        sc.midstream || [],
      downstream,
      downstreamLabel,
    }
  }
  // Legacy format
  const c = raw.company || {}
  return {
    id:               c.id       || raw.id,
    name:             c.name     || raw.name,
    nameEn:           c.nameEn   || c.english_name || '',
    ticker:           c.ticker   || raw.ticker,
    exchange:         c.exchange || raw.exchange,
    country:          c.country  || raw.country,
    description:      c.description || raw.description,
    upstream:         raw.upstream  || [],
    midstream:        [],
    downstream:       raw.downstream || [],
    downstreamLabel:  '下游客戶',
  }
}

function inferExchange(country) {
  const map = { TW: 'TWSE', US: 'NASDAQ', KR: 'KRX', JP: 'TSE', NL: 'AMS' }
  return map[country] || ''
}

// ── Home ──────────────────────────────────────────
document.querySelectorAll('.company-card').forEach(card => {
  card.addEventListener('click', () => loadChain(card.dataset.company))
})

async function loadChain(companyId) {
  try {
    const res = await fetch(`/api/chain/${companyId}`)
    const raw = await res.json()
    chainData = normalizeChain(raw)
    renderChain(chainData)
    showView('chain')
  } catch {
    alert('載入失敗，請重試')
  }
}

// ── Chain rendering ───────────────────────────────
function renderChain(data) {
  // Header
  $('chain-flag').textContent   = flag(data.country)
  $('chain-name').textContent   = `${data.name}  ${data.nameEn}`
  $('chain-ticker').textContent = `${data.ticker} · ${data.exchange}`
  $('chain-analyze-btn').onclick = () => openAnalyzeModal(data)

  // Left: upstream
  $('upstream-content').innerHTML = renderCategories(data.upstream)

  // Center: midstream if present, else company card
  const hasMid      = data.midstream.length > 0
  const hdrCenter   = $('col-header-center')
  const bodyCenter  = $('center-content')

  if (hasMid) {
    hdrCenter.textContent = '中游整合商'
    hdrCenter.className   = 'col-header midstream'
    bodyCenter.classList.remove('center-content')
    bodyCenter.innerHTML  = renderCategories(data.midstream)
  } else {
    hdrCenter.textContent = '核心企業'
    hdrCenter.className   = 'col-header center'
    bodyCenter.classList.add('center-content')
    bodyCenter.innerHTML  = renderCompanyCard(data)
    bodyCenter.querySelector('.btn-center-analyze')
      ?.addEventListener('click', () => openAnalyzeModal(data))
  }

  // Right: downstream (or key_customers)
  $('col-header-downstream').textContent = data.downstreamLabel || '下游客戶'
  $('downstream-content').innerHTML = renderCategories(data.downstream)

  attachCategoryToggle()
  attachNodeClick()
}

function renderCategories(categories) {
  return categories.map(cat => `
    <div class="category-group">
      <div class="category-header">
        <span>${cat.category}</span>
        <span style="display:flex;gap:.4rem;align-items:center">
          <span class="count">${cat.companies.length}</span>
          <span class="category-chevron">▶</span>
        </span>
      </div>
      <div class="company-list collapsed">
        ${cat.companies.map(co => `
          <div class="company-node" data-id="${co.id}">
            <span class="node-flag">${flag(co.country)}</span>
            <div class="node-info">
              <div class="node-name">${co.name}</div>
              <div class="node-ticker">${co.ticker !== 'Private' ? `${co.ticker} · ${co.exchange}` : '未上市'}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('')
}

function renderCompanyCard(data) {
  return `
    <div class="center-flag">${flag(data.country)}</div>
    <div class="center-name">${data.name}</div>
    <div class="center-name-en">${data.nameEn}</div>
    <div class="center-ticker">${data.ticker} · ${data.exchange}</div>
    <p class="center-desc">${data.description}</p>
    <button class="btn-center-analyze">查看財報分析</button>
  `
}

function attachCategoryToggle() {
  document.querySelectorAll('.category-header').forEach(header => {
    header.addEventListener('click', () => {
      const list   = header.nextElementSibling
      const isOpen = !list.classList.contains('collapsed')
      list.classList.toggle('collapsed', isOpen)
      header.classList.toggle('open', !isOpen)
    })
  })
}

function attachNodeClick() {
  document.querySelectorAll('.company-node').forEach(node => {
    node.addEventListener('click', () => {
      const co = findCompany(node.dataset.id, chainData)
      if (co) openPanel(co)
    })
  })
}

function findCompany(id, data) {
  for (const cat of [...data.upstream, ...data.midstream, ...data.downstream]) {
    const found = cat.companies.find(c => c.id === id)
    if (found) return found
  }
  return null
}

// ── Back ──────────────────────────────────────────
$('btn-back').addEventListener('click', () => {
  closePanel()
  showView('home')
})

// ── Company panel ─────────────────────────────────
function openPanel(co) {
  selectedCompany = co
  $('panel-flag').textContent    = flag(co.country)
  $('panel-name').textContent    = co.name
  $('panel-name-en').textContent = enName(co)
  $('panel-ticker').textContent  = co.ticker !== 'Private'
    ? `${co.ticker} · ${co.exchange}` : '未上市'
  $('panel-desc').textContent    = co.description || ''

  const roleEl = $('panel-role')
  if (co.role) {
    roleEl.textContent = `在供應鏈中的角色：${co.role}`
    roleEl.classList.remove('hidden')
  } else {
    roleEl.classList.add('hidden')
  }

  $('panel-overlay').classList.remove('hidden')
  $('company-panel').classList.remove('hidden')
}

function closePanel() {
  $('panel-overlay').classList.add('hidden')
  $('company-panel').classList.add('hidden')
  selectedCompany = null
}

$('panel-overlay').addEventListener('click', closePanel)
$('panel-close').addEventListener('click', closePanel)

$('btn-analyze').addEventListener('click', () => {
  if (!selectedCompany) return
  const co = selectedCompany   // capture before closePanel() nulls it
  closePanel()
  openAnalyzeModal(co)
})

// ── Analyze modal ─────────────────────────────────
function openAnalyzeModal(co) {
  const f = co.country ? flag(co.country) : ''
  $('modal-company-name').textContent = `${f}  ${co.name} 財報分析`
  $('stock-code-input').value = (co.ticker && co.ticker !== 'Private') ? co.ticker : ''
  resetModal()
  $('analyze-overlay').classList.remove('hidden')
  $('analyze-modal').classList.remove('hidden')
}

function closeAnalyzeModal() {
  $('analyze-overlay').classList.add('hidden')
  $('analyze-modal').classList.add('hidden')
}

$('analyze-overlay').addEventListener('click', closeAnalyzeModal)
$('modal-close').addEventListener('click', closeAnalyzeModal)
$('btn-reset').addEventListener('click', resetModal)

function resetModal() {
  showSection('upload')
  $('error-msg').classList.add('hidden')
  const btn = $('btn-submit')
  btn.disabled = false
  btn.textContent = '開始分析'
  document.querySelectorAll('.pdf-file-input').forEach(input => {
    input.value = ''
    const slot = input.closest('.pdf-slot')
    slot.classList.remove('has-file', 'drag-over')
    slot.querySelector('.pdf-name').textContent = ''
  })
}

function showSection(name) {
  $('upload-section').classList.toggle('hidden', name !== 'upload')
  $('loading-section').classList.toggle('hidden', name !== 'loading')
  $('result-section').classList.toggle('hidden', name !== 'result')
}

// ── PDF slots: click + drag & drop ───────────────
function applyFileTo(slot, file) {
  if (!file || file.type !== 'application/pdf') return
  const input  = slot.querySelector('.pdf-file-input')
  const nameEl = slot.querySelector('.pdf-name')
  const dt = new DataTransfer()
  dt.items.add(file)
  input.files = dt.files
  const label = file.name.length > 24 ? file.name.slice(0, 22) + '…' : file.name
  nameEl.textContent = label
  slot.classList.add('has-file')
}

document.querySelectorAll('.pdf-slot').forEach(slot => {
  const input  = slot.querySelector('.pdf-file-input')
  const nameEl = slot.querySelector('.pdf-name')

  input.addEventListener('change', () => {
    if (input.files[0]) {
      const label = input.files[0].name.length > 24
        ? input.files[0].name.slice(0, 22) + '…'
        : input.files[0].name
      nameEl.textContent = label
      slot.classList.add('has-file')
    } else {
      nameEl.textContent = ''
      slot.classList.remove('has-file')
    }
  })

  slot.addEventListener('dragover', e => {
    e.preventDefault()
    slot.classList.add('drag-over')
  })
  slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'))
  slot.addEventListener('drop', e => {
    e.preventDefault()
    slot.classList.remove('drag-over')
    applyFileTo(slot, e.dataTransfer.files[0])
  })
})

// ── Submit ────────────────────────────────────────
$('btn-submit').addEventListener('click', async () => {
  const stockCode = $('stock-code-input').value.trim()
  if (!stockCode) return showError('請輸入股票代碼')

  const form = new FormData()
  form.append('stockCode', stockCode)

  let count = 0
  document.querySelectorAll('.pdf-file-input').forEach(input => {
    if (input.files[0]) {
      form.append(`pdf_${input.dataset.quarter}`, input.files[0])
      count++
    }
  })
  if (count === 0) return showError('請至少上傳一份財報 PDF')

  // Loading state
  const btn = $('btn-submit')
  btn.disabled    = true
  btn.textContent = '分析中…'
  $('error-msg').classList.add('hidden')

  try {
    const res  = await fetch('/api/analyze', { method: 'POST', body: form })
    const data = await res.json()
    if (!res.ok || data.error) throw new Error(data.error || '分析失敗')
    $('result-content').innerHTML = renderResult(data)
    showSection('result')
  } catch (err) {
    btn.disabled    = false
    btn.textContent = '開始分析'
    showError(err.message)
  }
})

function showError(msg) {
  const el = $('error-msg')
  el.textContent = msg
  el.classList.remove('hidden')
}

// ── Result rendering ──────────────────────────────
const METRIC_DEFS = [
  { key: 'revenue',         label: '營業收入' },
  { key: 'operatingIncome', label: '營業利益' },
  { key: 'netIncome',       label: '稅後淨利' },
  { key: 'eps',             label: 'EPS' },
  { key: 'grossMargin',     label: '毛利率' },
  { key: 'operatingMargin', label: '營益率' },
  { key: 'roe',             label: 'ROE' },
  { key: 'roa',             label: 'ROA' },
  { key: 'debtRatio',       label: '負債比' },
]

function stars(n) {
  const filled = Math.max(0, Math.min(5, Math.round(n)))
  return '★'.repeat(filled) + '☆'.repeat(5 - filled)
}

function renderResult(d) {
  const m = d.metrics || {}

  // Metrics grid
  const metricsHtml = METRIC_DEFS.map(({ key, label }) => {
    const mv = m[key]
    if (!mv) return ''
    const yoyNum = parseFloat(mv.yoy)
    const yoyHtml = mv.yoy
      ? `<span class="metric-yoy ${yoyNum >= 0 ? 'up' : 'down'}">${yoyNum >= 0 ? '▲' : '▼'} ${Math.abs(yoyNum).toFixed(1)}% YoY</span>`
      : ''
    const plainHtml = mv.plain ? `<div class="metric-plain">${mv.plain}</div>` : ''
    return `
      <div class="metric-card">
        <div class="metric-label">${label}</div>
        <div><span class="metric-value">${mv.value}</span><span class="metric-unit"> ${mv.unit}</span></div>
        ${yoyHtml}${plainHtml}
      </div>`
  }).join('')

  // Score card
  const sc = d.scoreCard || {}
  const scoreDims = [
    { key: 'profitability', label: '獲利能力' },
    { key: 'growth',        label: '成長動能' },
    { key: 'stability',     label: '財務穩健' },
    { key: 'risk',          label: '風險程度' },
  ]
  const scoreItemsHtml = scoreDims.map(({ key, label }) => {
    const item = sc[key]
    if (!item) return ''
    return `
      <div class="score-item">
        <div class="score-name">${label}</div>
        <div class="score-stars">${stars(item.stars)}</div>
        <div class="score-reason">${item.reason || ''}</div>
      </div>`
  }).join('')
  const scoreHtml = `
    <div class="score-section">
      <div class="section-title">評分卡</div>
      <div class="score-grid">
        ${scoreItemsHtml}
        ${sc.conclusion ? `<div class="score-conclusion"><span class="sc-conclusion-label">綜合結論　</span>${sc.conclusion}</div>` : ''}
      </div>
    </div>`

  // Quarterly table (if present)
  let quarterlyHtml = ''
  if (d.isMultiQuarter && (d.quarterly || []).length > 0) {
    const COLS = [
      { key: 'revenue',         label: '營業收入' },
      { key: 'operatingIncome', label: '營業利益' },
      { key: 'netIncome',       label: '稅後淨利' },
      { key: 'eps',             label: 'EPS' },
    ]
    const periods = d.quarterly.map(q => q.period)
    const headerCells = periods.map(p => `<th>${p}</th>`).join('')
    const rows = COLS.map(col => {
      const cells = d.quarterly.map(q => `<td>${q.metrics?.[col.key]?.value ?? 'N/A'}</td>`).join('')
      return `<tr><td>${col.label}</td>${cells}</tr>`
    }).join('')
    quarterlyHtml = `
      <div class="list-section">
        <div class="section-title">季度比較</div>
        <table class="quarterly-table">
          <thead><tr><th></th>${headerCells}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`
  }

  return `
    <div class="result-header">
      <span class="result-company">${d.company || ''}</span>
      <span class="result-period">${(d.periods || []).join(' · ')}</span>
    </div>

    <div class="metrics-grid">${metricsHtml}</div>

    ${scoreHtml}

    ${quarterlyHtml}

    <div class="list-section">
      <div class="section-title">財務亮點</div>
      <ul class="highlight-list">${(d.highlights || []).map(h => `<li>${h}</li>`).join('')}</ul>
    </div>

    <div class="list-section">
      <div class="section-title">風險因素</div>
      <ul class="risk-list">${(d.risks || []).map(r => `<li>${r}</li>`).join('')}</ul>
    </div>

    <div class="list-section">
      <div class="section-title">整體展望</div>
      <div class="outlook-box">${d.outlook || ''}</div>
    </div>
  `
}
