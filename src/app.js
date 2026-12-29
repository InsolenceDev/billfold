import './style.css'
import {
  calculate,
  currencies,
  fresh,
  money,
  readDraft,
  validateForExport,
  minor,
} from './invoice.js'
import { layout, preview } from './layout.js'

const $ = (id) => document.getElementById(id)
const fixed = ['number', 'from', 'to', 'issued', 'due', 'currency', 'discount', 'tax', 'notes']
const canvas = document.createElement('canvas').getContext('2d')
const dialog = document.querySelector('dialog')
let draft,
  pages,
  dirty = false,
  timeout,
  generating = false
function notify(message, error = false, sticky = false) {
  clearTimeout(timeout)
  $('message').textContent = message
  $('message').classList.toggle('error', error)
  $('message').hidden = !message
  if (!sticky) timeout = setTimeout(() => ($('message').hidden = true), 6000)
}
function download(data, ext, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = (draft.number.trim().replace(/[^a-z0-9_-]/gi, '-') || 'invoice') + '.' + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function measure(value, size, bold) {
  canvas.font = (bold ? 700 : 400) + ' ' + size + 'px DM, sans-serif'
  return canvas.measureText(value).width
}
function draw() {
  try {
    const sum = calculate(draft)
    pages = layout(draft, sum, measure)
    $('pages').replaceChildren(...pages.map(preview))
    $('total').textContent = 'Due  ' + draft.currency + ' ' + money(sum.total, sum.digits)
    notify('')
  } catch (e) {
    pages = null
    $('pages').replaceChildren()
    $('total').textContent = 'Check invoice fields'
    notify(e.message, true, true)
  }
  $('currencyNote').textContent =
    draft.currency + ' rates' + (minor(draft.currency) ? '' : ' · whole units')
  for (const id of ['print', 'save', 'download']) $(id).disabled = !pages || generating
}
function update() {
  dirty = true
  draw()
}
function rows() {
  $('items').replaceChildren(
    ...draft.lines.map((line, i) => {
      const row = document.createElement('div')
      row.className = 'item'
      for (const [key, label, limit] of [
        ['description', 'Description', 140],
        ['quantity', 'Quantity', 14],
        ['rate', 'Rate', 14],
      ]) {
        const input = document.createElement('input')
        input.setAttribute('aria-label', label + ' ' + (i + 1))
        input.maxLength = limit
        if (key !== 'description') input.inputMode = 'decimal'
        else input.placeholder = 'Service or product'
        input.value = line[key]
        input.oninput = () => {
          line[key] = input.value
          update()
        }
        row.append(input)
      }
      const button = document.createElement('button')
      button.setAttribute('aria-label', 'Remove item ' + (i + 1))
      button.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7"/></svg>'
      button.disabled = draft.lines.length === 1
      button.className = 'remove'
      button.onclick = () => {
        draft.lines.splice(i, 1)
        rows()
        update()
        $('items').children[Math.min(i, draft.lines.length - 1)].firstChild.focus()
      }
      row.append(button)
      return row
    }),
  )
  $('add').disabled = draft.lines.length >= 100
}
function load(next) {
  if (dirty) {
    dialog.returnValue = 'cancel'
    dialog.onclose = () => {
      if (dialog.returnValue === 'replace') {
        dirty = false
        load(next)
      }
    }
    dialog.showModal()
    return
  }
  draft = next
  fixed.forEach((id) => ($(id).value = draft[id]))
  rows()
  draw()
}
currencies.forEach((c) => $('currency').add(new Option(c, c)))
fixed.forEach(
  (id) =>
    ($(id).oninput = () => {
      draft[id] = $(id).value
      update()
    }),
)
$('new').onclick = () => load(fresh(false))
$('example').onclick = () => load(fresh())
$('add').onclick = () => {
  draft.lines.push({ description: '', quantity: '1', rate: '0' })
  rows()
  update()
  $('items').lastChild.firstChild.focus()
}
$('save').onclick = () => {
  download(JSON.stringify(draft, null, 2), 'json', 'application/json')
  dirty = false
  notify('Draft downloaded. Choose Open draft to edit it again.')
}
$('open').onclick = () => $('file').click()
$('file').onchange = async () => {
  const file = $('file').files[0]
  if (!file) return
  $('file').value = ''
  try {
    if (file.size > 512 * 1024) throw Error('Choose a Billfold draft under 512 KB.')
    load(readDraft(await file.text()))
  } catch (e) {
    notify(e instanceof SyntaxError ? 'Open a JSON file saved by Billfold.' : e.message, true)
  }
}
$('print').onclick = () => {
  try {
    validateForExport(draft)
    window.print()
  } catch (e) {
    notify(e.message, true)
  }
}
$('download').onclick = async () => {
  try {
    validateForExport(draft)
    generating = true
    draw()
    const snapshot = pages,
      number = draft.number
    notify('Preparing PDF...', false, true)
    const { createPDF } = await import('./pdf.js')
    const bytes = await createPDF(snapshot, number)
    if (pages !== snapshot)
      throw Error('The invoice changed. Download again for the latest version.')
    download(bytes, 'pdf', 'application/pdf')
    notify('PDF downloaded.')
  } catch (e) {
    notify(e.message, true)
  } finally {
    generating = false
    $('print').disabled = $('save').disabled = $('download').disabled = !pages
  }
}
const jump = document.querySelector('.jump')
new IntersectionObserver(([entry]) => {
  jump.href = entry.isIntersecting ? '#editor' : '#proof'
  jump.textContent = entry.isIntersecting ? 'Edit invoice' : 'Preview invoice'
}).observe($('proof'))
document.querySelector('.editor').id = 'editor'
load(fresh())
document.fonts.ready.then(() => {
  if (!generating) draw()
})
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
