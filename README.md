# Billfold

[Build an invoice](https://insolencedev.github.io/billfold/) · [Mobile preview](docs/mobile.png)

Edit an itemized invoice beside its A4 preview. Download a PDF with selectable text or save an editable JSON draft to reuse next month.

[![Billfold showing a studio invoice and its live preview](docs/preview.png)](https://insolencedev.github.io/billfold/)

## Try the studio invoice

Change the quantity for **Art direction** from `6.5` to `7`. The amount due changes from **USD 3,263.74** to **USD 3,322.19** after the discount and tax. Choose **Save draft**, then **New invoice** and **Open draft** to restore your changes. **Download PDF** creates an A4 invoice. You can also print directly.

## How it works

- One layout routine positions addresses, dates, rows, totals and notes for both the SVG preview and PDF. Long descriptions wrap, table headings repeat on continuation pages and every page gets a number.
- The calculator uses integer minor units. It rounds each line half up, applies the percentage discount, then calculates tax on the discounted subtotal. Quantities allow three decimal places. JPY and KRW use whole units. The other 16 currencies use two decimals. Changing the currency does no exchange conversion.
- The invoice editor keeps data in memory. Save a draft before closing the tab. Opening another draft prompts before replacing unsaved edits. No invoice data goes to a server.
- PDF export loads its renderer and fonts on demand. DM Sans covers the Latin subset bundled here. For other scripts, use **Print** and choose your system's PDF destination. Check the preview for missing glyphs before sharing.
- Each draft supports up to 100 items, a single discount and a single tax rate. This is an invoice editor. It does no bookkeeping, payment collection or jurisdiction-specific tax calculation.

## Development

Use Node.js 24 or newer. Browser checks expect Chrome on Linux and macOS, or Microsoft Edge on Windows. Set `BROWSER_CHANNEL` to change the Playwright channel.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run test:browser
npm run dev
```

The browser suite edits the sample, validates a draft round trip, exports an accented company name, and checks the page count of a 40-line invoice against print output. Set `OUTPUT_PDF` to a writable path to keep the test invoice. Set `BASE_URL` to check an existing deployment. GitHub Actions tests and publishes the static `dist/` directory.

## Credits

Billfold adds the invoice calculations, editable draft format, live preview and page layout to [pdf-lib](https://github.com/Hopding/pdf-lib) with [@pdf-lib/fontkit](https://github.com/Hopding/fontkit), a fork of [fontkit](https://github.com/foliojs/fontkit). The [fontkit notice](fontkit-license.txt) is included. [wawoff2](https://github.com/fontello/wawoff2) expands DM Sans at build time for PDF embedding. [Fontsource](https://github.com/fontsource/fontsource) distributes DM Sans and Bricolage Grotesque under the SIL Open Font License.

[MIT](LICENSE) · [Bundled license notices](https://insolencedev.github.io/billfold/licenses.txt)
