import type { GuestReceiptInput, Receipt, ReceiptInput } from '@/types/receipt'
import { json, request } from './http'

export { ValidationError } from './http'

/** Belege des angemeldeten Nutzers, neueste zuerst (UC-05). */
export async function fetchReceipts(): Promise<Receipt[]> {
  return (await (await request('/api/receipts')).json()) as Receipt[]
}

/** Ein Beleg (UC-06); ApiError mit Status 404, wenn es ihn nicht gibt oder er fremd ist. */
export async function fetchReceipt(id: string): Promise<Receipt> {
  return (await (await request(`/api/receipts/${id}`)).json()) as Receipt
}

/** Speichert einen neuen Beleg (UC-03, UC-04) und gibt ihn mit Nummer zurück. */
export async function createReceipt(input: ReceiptInput): Promise<Receipt> {
  return (await (await request('/api/receipts', json('POST', input))).json()) as Receipt
}

/** Ändert einen gespeicherten Beleg (UC-08). */
export async function updateReceipt(id: string, input: ReceiptInput): Promise<Receipt> {
  return (await (await request(`/api/receipts/${id}`, json('PUT', input))).json()) as Receipt
}

/** Löscht einen Beleg (UC-09). */
export async function deleteReceipt(id: string): Promise<void> {
  await request(`/api/receipts/${id}`, { method: 'DELETE' })
}

/** PDF eines gespeicherten Belegs (UC-07). */
export async function fetchReceiptPdf(id: string): Promise<Blob> {
  return (await request(`/api/receipts/${id}/pdf`)).blob()
}

/** Gast-PDF (UC-03, UC-04, UC-07): das Backend erzeugt nur das PDF und speichert nichts. */
export async function createGuestPdf(input: GuestReceiptInput, logo: File | null): Promise<Blob> {
  const form = new FormData()
  form.append('receipt', new Blob([JSON.stringify(input)], { type: 'application/json' }))
  if (logo) form.append('logo', logo)
  return (await request('/api/receipts/pdf', { method: 'POST', body: form })).blob()
}
