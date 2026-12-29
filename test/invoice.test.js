import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, fresh, money, readDraft, validateForExport } from '../src/invoice.js'
import { layout, width, height } from '../src/layout.js'

const invoice = fresh(true, new Date(2026, 11, 15))
const line = invoice.lines[0]
const withLine = (quantity, rate, changes = {}) => ({
  ...invoice,
  discount: '0',
  tax: '0',
  lines: [{ ...line, quantity, rate }],
  ...changes,
})
test('30-day terms across a year boundary', () => {
  assert.deepEqual([invoice.issued, invoice.due], ['2026-12-15', '2027-01-14'])
})
test('apply discount before tax and round to cents', () => {
  assert.deepEqual(calculate(invoice), {
    lines: [185000n, 72000n, 78000n],
    subtotal: 335000n,
    discount: 33500n,
    tax: 24874n,
    total: 326374n,
    digits: 2,
  })
})
test('half-up rounding applies to every row before summing', () => {
  const d = withLine('0.005', '1')
  d.lines.push(d.lines[0])
  assert.equal(calculate(d).total, 2n)
  assert.equal(calculate(withLine('0.004', '1')).total, 0n)
  assert.equal(calculate(withLine('1', '.01', { tax: '50' })).total, 2n)
  assert.equal(calculate(withLine('1', '.01', { tax: '50', discount: '50' })).total, 0n)
})
test('zero decimal currencies round to whole units and forbid fractional rates', () => {
  for (const currency of ['JPY', 'KRW']) {
    const { total, digits } = calculate(withLine('1.5', '25', { currency }))
    assert.equal(money(total, digits), '38')
    assert.throws(() => calculate(withLine('1', '25.4', { currency })), /no decimals/)
  }
})
test('reject impossible dates and reverse terms', () => {
  for (const due of ['2027-02-29', '2026-12-14', '2030-13-29', '', ['2028-02-29']])
    assert.throws(() => calculate({ ...invoice, due }), /valid dates/)
  calculate({ ...invoice, due: '2028-02-29' })
})
test('do not silently coerce numbers or misinterpret punctuation', () => {
  for (const rate of ['0.001', '1e2', '3,2', '12 400', '-1', '1000000', '', null, 0, {}])
    assert.throws(() => calculate(withLine('1', rate)), /rate/)
  for (const qty of ['0', '-2', '10000', '1.0001'])
    assert.throws(() => calculate(withLine(qty, '1')), /quantity/)
  for (const tax of ['100.01', '0.001', 's', null])
    assert.throws(() => calculate({ ...invoice, tax }))
})
test('save an incomplete draft but require names and descriptions to export', () => {
  assert.deepEqual(readDraft(JSON.stringify({ ...invoice, extra: 'unused' })), invoice)
  assert.throws(() => readDraft('{"version":2}'), /v1/)
  assert.throws(() => readDraft('{"version":1}'), /v1/)
  assert.throws(() => readDraft(JSON.stringify({ ...invoice, lines: [] })), /items/)
  assert.throws(() => validateForExport(fresh(false)), /sender/)
  assert.throws(
    () => validateForExport({ ...invoice, lines: [{ ...line, description: '' }] }),
    /Describe/,
  )
  validateForExport(invoice)
})
test('long invoices paginate with every row and totals once', () => {
  const d = {
    ...invoice,
    lines: Array.from({ length: 100 }, (_, i) => ({
      ...line,
      description: 'Item ' + (i + 1) + ' ' + 'A'.repeat(100),
    })),
    notes: 'Many words '.repeat(72),
  }
  const pages = layout(d, calculate(d), (s, size) => s.length * size * 0.6)
  assert.ok(pages.length > 10)
  const commands = pages.flat()
  assert.equal(commands.filter((c) => c.value === 'Amount due').length, 1)
  assert.equal(commands.filter((c) => c.value?.startsWith('Item ')).length, 100)
  for (const [i, page] of pages.entries()) {
    assert.ok(page.some((c) => c.value === 'Page ' + (i + 1) + ' of ' + pages.length))
    for (const c of page)
      assert.ok(c.x >= 0 && c.x + (c.w || 0) <= width + 0.01 && c.y + (c.h || 0) < height)
  }
})
