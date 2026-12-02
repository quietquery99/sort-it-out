# Receipt printer (saved for later)

An animated receipt printer for the Learn page: pick a district and its waste numbers
print out as a receipt. Removed from the site for now; nothing here is loaded by the app.

To bring it back:
1. Move `ReceiptPrinter.jsx` to `src/components/`.
2. Replace the `District()` function in `src/components/Learn.jsx` with the one in
   `DistrictReceipt.jsx`, and add `import ReceiptPrinter, { usePrinterStage } from './ReceiptPrinter'`.
3. Paste `receipt-printer.css` at the end of `src/styles.css`.
