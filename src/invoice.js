export const currencies = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'JPY',
  'NZD',
  'CHF',
  'BRL',
  'MXN',
  'INR',
  'DKK',
  'NOK',
  'SEK',
  'SGD',
  'HKD',
  'ZAR',
  'KRW',
]
export const minor = (currency) => (['JPY', 'KRW'].includes(currency) ? 0 : 2)

export function fresh(sample = true, date = new Date()) {
  const now = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const iso = (offset) => new Date(now + offset * 86400000).toISOString().slice(0, 10)
  return {
    version: 1,
    number: sample ? 'INV-042' : 'INV-001',
    currency: 'USD',
    issued: iso(0),
    due: iso(30),
    from: sample ? 'Common Thread Studio\n16 Willow Street\nBrooklyn, NY 11201' : '',
    to: sample ? 'Dune Coffee Co.\n84 Pearl Avenue\nPortland, OR 97209' : '',
    lines: sample
      ? [
          { description: 'Visual identity', quantity: '1', rate: '1850' },
          { description: 'Packaging design', quantity: '3', rate: '240' },
          { description: 'Art direction', quantity: '6.5', rate: '120' },
        ]
      : [{ description: '', quantity: '1', rate: '0' }],
    discount: sample ? '10' : '0',
    tax: sample ? '8.25' : '0',
    notes: sample
      ? 'Please include the invoice number with your transfer.\nQuestions? Write to hello@example.com.'
      : '',
  }
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}
function calendar(value) {
  if (typeof value !== 'string') return false
  const date = new Date(value + 'T00:00Z')
  return (
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    value.slice(0, 4) !== '0000' &&
    Number.isFinite(+date) &&
    date.toISOString().slice(0, 10) === value
  )
}
function units(text, digits, label, max = 999999) {
  const [whole, fraction = ''] = String(text).split('.')
  check(
    typeof text === 'string' &&
      text.length <= 14 &&
      /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) &&
      fraction.length <= digits,
    label +
      ' needs a positive number or zero with ' +
      (digits ? 'up to ' + digits + ' decimal places.' : 'no decimals.'),
  )
  const value = BigInt((whole || '0') + fraction.padEnd(digits, '0'))
  check(value <= BigInt(max) * 10n ** BigInt(digits), label + ' cannot exceed ' + max + '.')
  return value
}
// Keep money in minor units. Each line, the discount and then tax round separately.
export function calculate(draft) {
  check(
    draft?.version === 1 && currencies.includes(draft.currency),
    'Choose a Billfold v1 invoice with a supported currency.',
  )
  for (const [key, limit] of Object.entries({ number: 28, from: 350, to: 350, notes: 800 })) {
    check(
      typeof draft[key] === 'string' &&
        !/[\u0000-\u0009\u000b-\u001f]/.test(draft[key]) &&
        draft[key].length <= limit,
      'Check the ' + key + ' field. Limit it to ' + limit + ' characters.',
    )
  }
  check(!draft.number.includes('\n'), 'Use one line for the invoice number.')
  check(
    calendar(draft.issued) && calendar(draft.due) && draft.issued <= draft.due,
    'Use valid dates and set the due date on or after the issue date.',
  )
  check(
    Array.isArray(draft.lines) && draft.lines.length > 0 && draft.lines.length <= 100,
    'Keep between 1 and 100 items.',
  )
  const digits = minor(draft.currency)
  const lines = draft.lines.map((line, i) => {
    const label = 'Item ' + (i + 1)
    check(
      typeof line?.description === 'string' &&
        line.description.length <= 140 &&
        !/[\u0000-\u001f]/.test(line.description),
      label + ' needs a single line of up to 140 characters.',
    )
    const qty = units(line.quantity, 3, label + ' quantity', 9999)
    check(qty > 0n, label + ' needs a quantity above zero.')
    return (qty * units(line.rate, digits, label + ' rate') + 500n) / 1000n
  })
  const subtotal = lines.reduce((a, b) => a + b, 0n)
  check(
    typeof draft.discount === 'string' &&
      draft.discount.length <= 6 &&
      typeof draft.tax === 'string' &&
      draft.tax.length <= 6,
    'Keep the tax and discount to six characters each.',
  )
  const discount = (subtotal * units(draft.discount, 2, 'Discount', 100) + 5000n) / 10000n
  const tax = ((subtotal - discount) * units(draft.tax, 2, 'Tax', 100) + 5000n) / 10000n
  return { lines, subtotal, discount, tax, total: subtotal - discount + tax, digits }
}
export function validateForExport(draft) {
  calculate(draft)
  check(
    draft.number.trim() && draft.from.trim() && draft.to.trim(),
    'Add the invoice number, sender and client before exporting.',
  )
  check(
    draft.lines.every((l) => l.description.trim()),
    'Describe each item before exporting.',
  )
}
export function money(value, digits) {
  return (Number(value) / 10 ** digits).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}
export function readDraft(json) {
  const draft = JSON.parse(json)
  calculate(draft)
  const clean = Object.fromEntries(Object.keys(fresh()).map((key) => [key, draft[key]]))
  clean.lines = draft.lines.map(({ description, quantity, rate }) => ({
    description,
    quantity,
    rate,
  }))
  return clean
}
