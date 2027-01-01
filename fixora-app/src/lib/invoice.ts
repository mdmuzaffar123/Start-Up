import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type InvoiceData = {
  bookingId: string;
  date: string;
  customerName: string;
  address: string;
  lines: { name: string; qty: number; amount: number }[];
  itemTotal: number;
  visitFee: number;
  discount: number;
  tax: number;
  gstPercent: number;
  /** Who sells it. Address and GST number are empty until the owner fills them in. */
  company: { name: string; address: string; gstin: string };
  total: number;
  paymentMode: string;
};

const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rupee = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

function html(d: InvoiceData): string {
  const rows = d.lines
    .map(
      (l) => `<tr>
        <td>${safe(l.name)}</td>
        <td class="num">${l.qty}</td>
        <td class="num">${rupee(l.amount)}</td>
      </tr>`
    )
    .join('');

  const discountRow = d.discount > 0 ? `<div><span>Discount</span><span class="green">− ${rupee(d.discount)}</span></div>` : '';

  const { name, address, gstin } = d.company;
  const seller = [name !== 'Fixora' && name, address, gstin && `GSTIN ${gstin}`].filter((s) => !!s).map((s) => safe(String(s))).join('<br>');

  return `<!doctype html><html><head><meta charset="utf-8">
  <style>
    * { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #121614; }
    body { margin: 0; padding: 40px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .logo { width: 34px; height: 34px; border-radius: 9px; background: #FF7A3D; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; }
    h1 { font-size: 22px; letter-spacing: -0.5px; margin: 0; }
    .muted { color: #697670; font-size: 12px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 28px; }
    .box { background: #F6F4F0; border-radius: 12px; padding: 16px; font-size: 12.5px; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px; }
    th { text-align: left; color: #697670; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #E4E7E2; padding: 8px 0; }
    td { padding: 11px 0; border-bottom: 1px solid #EFF1EC; }
    .num { text-align: right; }
    .totals { margin-top: 18px; margin-left: auto; width: 55%; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
    .grand { border-top: 2px dashed #D8DCD6; margin-top: 6px; padding-top: 12px !important; font-weight: 700; font-size: 16px; }
    .green { color: #1E8E4A; }
    .foot { margin-top: 36px; border-top: 1px solid #EFF1EC; padding-top: 16px; font-size: 11px; color: #8A938A; line-height: 1.6; }
  </style></head><body>
    <div class="head">
      <div>
        <div class="brand"><div class="logo">F</div><h1>Fixora</h1></div>
        <div class="muted" style="margin-top:8px">${seller}</div>
      </div>
      <div style="text-align:right">
        <div style="font-weight:700;font-size:15px">${d.company.gstin ? 'Tax invoice' : 'Invoice'}</div>
        <div class="muted" style="margin-top:6px">${d.bookingId}<br>${d.date}</div>
      </div>
    </div>

    <div class="box" style="margin-top:24px">
      <strong>Billed to</strong><br>${safe(d.customerName)}<br>${safe(d.address)}
    </div>

    <table>
      <thead><tr><th>Service</th><th class="num">Qty</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div><span>Item total</span><span>${rupee(d.itemTotal)}</span></div>
      <div><span>Visit & convenience fee</span><span>${rupee(d.visitFee)}</span></div>
      ${discountRow}
      ${d.tax > 0 ? `<div><span>GST (${d.gstPercent}%)</span><span>${rupee(d.tax)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${rupee(d.total)}</span></div>
      <div class="muted" style="justify-content:flex-start">Payment: ${d.paymentMode}</div>
    </div>

    <div class="foot">
      This is a computer-generated invoice and does not require a signature. For support, open Help in the Fixora app.
      Services carry a 30-day re-service guarantee. Thank you for choosing Fixora.
    </div>
  </body></html>`;
}

/**
 * Turns a page into a PDF and opens the share sheet, so it can be saved to Files,
 * Drive, WhatsApp and so on (phones have no silent "downloads" folder).
 * Throws with a message fit to show.
 */
export async function sharePdf(html: string, title: string): Promise<void> {
  if (Platform.OS === 'web') {
    // On web this opens the browser's print dialog → "Save as PDF".
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' });
}

export const downloadInvoice = (d: InvoiceData) => sharePdf(html(d), 'Fixora invoice');
