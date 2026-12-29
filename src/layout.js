import { money } from './invoice.js'
export const width = 595.28,
  height = 841.89
const ink = '#103e37',
  muted = '#526d63',
  rule = '#d8e5dc',
  light = '#e0f4e9',
  accent = '#ffad77'
const date = (value) =>
  new Date(value + 'T00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
export function layout(draft, sum, measure) {
  const pages = []
  let page, y
  const amount = (value) => money(value, sum.digits)
  function text(value, x, top, size = 12, bold = false, color = ink, max = 500, right = false) {
    const raw = measure(value, size, bold)
    const scale = raw > max ? max / raw : 1
    page.push({ value, x: right ? x - raw * scale : x, y: top, size: size * scale, bold, color })
  }
  function rect(x, y, w, h, color) {
    page.push({ x, y, w, h, color })
  }
  function split(value, max, size, bold = false) {
    const lines = []
    for (const row of value.split('\n')) {
      let line = ''
      for (const word of row.split(/\s+/)) {
        const next = (line ? line + ' ' : '') + word
        if (measure(next, size, bold) <= max) {
          line = next
          continue
        }
        if (line) lines.push(line)
        line = ''
        for (const ch of word) {
          if (measure(line + ch, size, bold) > max) {
            lines.push(line)
            line = ''
          }
          line += ch
        }
      }
      lines.push(line)
    }
    return lines
  }
  function start() {
    page = []
    pages.push(page)
    rect(0, 0, width, 8, ink)
    rect(410, 0, 110, 8, '#23a787')
    rect(520, 0, width - 520, 8, accent)
    const first = pages.length === 1
    text(first ? 'Invoice' : 'Invoice (continued)', 42, first ? 90 : 55, first ? 46 : 19, true)
    text(draft.number || 'Draft', 553, first ? 80 : 55, 16, true, ink, 218, true)
    y = first ? 123 : 80
  }
  function ensure(h, table = false) {
    if (y + h > 767) {
      start()
      if (table) head()
    }
  }
  function head() {
    rect(42, y, 511, 32, ink)
    text('Description', 52, y + 21, 11, true, '#ffffff')
    for (const [label, x] of [
      ['Qty', 337],
      ['Rate', 429],
      ['Amount', 543],
    ])
      text(label, x, y + 21, 11, true, '#ffffff', 100, true)
    y += 32
  }
  start()
  const addresses = [draft.from || 'Your business', draft.to || 'Client'].map((a) =>
    a
      .split('\n')
      .flatMap((row, i) => split(row, 164, i ? 11 : 13, !i).map((value) => ({ value, first: !i }))),
  )
  for (let i = 0; i < Math.max(...addresses.map((a) => a.length)); i++) {
    if (i === 0 || y + 20 > 767) {
      ensure(40)
      text('From', 42, y, 11, true, muted)
      text('Bill to', 224, y, 11, true, muted)
      if (i === 0) {
        text('Issued', 420, y, 11, true, muted)
        text(date(draft.issued), 420, y + 21, 13, true)
        text('Due date', 420, y + 51, 11, true, muted)
        text(date(draft.due), 420, y + 72, 13, true)
      }
      y += 21
    }
    addresses.forEach((a, j) => {
      if (a[i]) text(a[i].value, 42 + j * 182, y, a[i].first ? 13 : 11, a[i].first, ink, 164)
    })
    y += 17
  }
  y = Math.max(pages.length === 1 ? 232 : 0, y + 18)
  ensure(80)
  head()
  draft.lines.forEach((line, i) => {
    const rows = split(line.description || 'Untitled item', 222, 12)
    const h = 41 + (rows.length - 1) * 16
    ensure(h, true)
    rows.forEach((row, j) => text(row, 52, y + 25 + 16 * j, 12, false, ink, 222))
    text(line.quantity, 337, y + 25, 12, false, ink, 58, true)
    text(
      amount(BigInt(Math.round(Number(line.rate) * 10 ** sum.digits))),
      429,
      y + 25,
      12,
      false,
      ink,
      82,
      true,
    )
    text(amount(sum.lines[i]), 543, y + 25, 12, true, ink, 105, true)
    y += h
    rect(42, y, 511, 1, rule)
  })
  y += 29
  ensure(135)
  const summary = [
    ['Subtotal', amount(sum.subtotal)],
    ['Discount (' + draft.discount + '%)', (sum.discount ? '-' : '') + amount(sum.discount)],
    ['Tax (' + draft.tax + '%)', amount(sum.tax)],
  ]
  for (const [label, value] of summary) {
    text(label, 298, y, 12, false, muted)
    text(value, 543, y, 12, false, ink, 122, true)
    y += 23
  }
  rect(42, y - 4, 511, 54, light)
  rect(42, y - 4, 5, 54, '#159775')
  text('Amount due', 59, y + 29, 16, true)
  text(draft.currency + ' ' + amount(sum.total), 537, y + 31, 22, true, ink, 335, true)
  y += 88
  if (draft.notes.trim()) {
    ensure(44)
    text('Payment notes', 42, y, 13, true)
    y += 21
    for (const row of split(draft.notes, 506, 11)) {
      ensure(16)
      text(row, 42, y, 11, false, muted, 506)
      y += 16
    }
  }
  pages.forEach((p, i) => {
    page = p
    rect(42, 788, 511, 1, rule)
    text('All amounts in ' + draft.currency, 42, 810, 10, false, muted)
    text('Page ' + (i + 1) + ' of ' + pages.length, 553, 810, 10, false, muted, 120, true)
  })
  return pages
}
export function preview(commands) {
  function svg(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val)
    return el
  }
  const sheet = svg('svg', {
    viewBox: '0 0 ' + width + ' ' + height,
    'font-family': 'DM, sans-serif',
  })
  for (const c of commands) {
    const attrs = { x: c.x, y: c.y, fill: c.color }
    if ('w' in c) sheet.append(svg('rect', { ...attrs, width: c.w, height: c.h }))
    else {
      const el = svg('text', { ...attrs, 'font-size': c.size, 'font-weight': c.bold ? 700 : 400 })
      el.textContent = c.value
      sheet.append(el)
    }
  }
  return sheet
}
