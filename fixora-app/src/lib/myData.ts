import { request } from '@/lib/client';
import { asUser } from '@/store/auth';
import { sharePdf } from '@/lib/invoice';

type Value = string | number | boolean | null | Value[] | { [key: string]: Value };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** "payment_status" or "paymentStatus" → "Payment status" */
const words = (key: string) => {
  const s = key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return s[0].toUpperCase() + s.slice(1);
};

function show(v: Value): string {
  if (v === null || v === '') return '–';
  if (Array.isArray(v)) return v.length ? v.map((x) => (x && typeof x === 'object' ? `<div class="item">${show(x)}</div>` : show(x))).join('') : 'Nothing';
  if (typeof v === 'object') return `<table>${Object.entries(v).map(([k, x]) => `<tr><th>${escape(words(k))}</th><td>${show(x)}</td></tr>`).join('')}</table>`;
  return escape(String(v)) + ' ';
}

/** Everything Fixora holds about the logged-in person, as a PDF they can save or send. */
export async function downloadMyData() {
  const data = await asUser((t) => request<Record<string, Value>>(t, 'GET', '/account/data'));
  const parts = Object.entries(data).map(([k, v]) => `<h2>${escape(words(k))}</h2>${show(v)}`).join('');
  await sharePdf(
    `<html><head><meta charset="utf-8"><style>
      body{font-family:sans-serif;font-size:11px;color:#121614;padding:24px} h1{color:#06584C} h2{margin:22px 0 6px;color:#0B7A6B}
      table{width:100%;border-collapse:collapse} th{text-align:left;width:150px;color:#697670;font-weight:normal;vertical-align:top} td,th{padding:3px 0}
      .item{border-top:1px solid #E4E7E2;padding:6px 0}
    </style></head><body><h1>Your Fixora data</h1>${parts}</body></html>`,
    'Your Fixora data'
  );
}
