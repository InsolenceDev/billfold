import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { width, height } from './layout.js'

const color = (hex) =>
  rgb(
    ...hex
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255),
  )
export async function createPDF(sheets, number) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle('Invoice ' + number)
  doc.setCreator('Billfold')
  const faces = await Promise.all(
    ['./dm-400.ttf', './dm-700.ttf'].map(async (path) => {
      const response = await fetch(new URL(path, import.meta.url))
      if (!response.ok)
        throw Error('Could not load PDF fonts. Check your connection and try again.')
      const bytes = await response.arrayBuffer()
      const font = await doc.embedFont(bytes, { subset: true, features: { liga: false } })
      return { font, chars: new Set(font.getCharacterSet()) }
    }),
  )
  for (const commands of sheets) {
    const page = doc.addPage([width, height])
    for (const c of commands) {
      const style = { x: c.x, y: height - c.y, color: color(c.color) }
      if ('w' in c) page.drawRectangle({ ...style, y: style.y - c.h, width: c.w, height: c.h })
      else if (c.value) {
        const { font, chars } = faces[+c.bold]
        for (const ch of c.value)
          if (!chars.has(ch.codePointAt(0)))
            throw Error(
              'The PDF font cannot display “' +
                ch +
                '”. Choose Print and save as PDF using your system fonts.',
            )
        page.drawText(c.value, { ...style, font, size: c.size })
      }
    }
  }
  return doc.save()
}
