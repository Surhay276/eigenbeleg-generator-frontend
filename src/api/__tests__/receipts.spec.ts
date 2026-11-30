import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createGuestPdf,
  createReceipt,
  deleteReceipt,
  fetchReceipts,
  updateReceipt,
  ValidationError,
} from '../receipts'
import { ApiError } from '../http'
import { auth, setSession } from '@/auth'

const input = {
  type: 'ALLGEMEIN',
  issueDate: '2026-10-01',
  paymentDate: '2026-09-30',
  payeeName: 'Parkhaus',
  payeeAddress: null,
  description: 'Parken',
  amountCents: 450,
  vatRate: 'REGELSATZ_19',
  reason: 'Keine Quittung',
  paymentMethod: 'BAR',
} as const

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://backend.example')
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('API-Aufrufe', () => {
  it('ruft /api/receipts unter der konfigurierten Adresse auf, auch mit / am Ende', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://backend.example/')
    const fetchMock = stubFetch(new Response('[]', { status: 200 }))

    await expect(fetchReceipts()).resolves.toEqual([])
    expect(fetchMock.mock.calls[0]![0]).toBe('https://backend.example/api/receipts')
  })

  it('wirft einen verständlichen Fehler, wenn die Adresse fehlt', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const fetchMock = stubFetch(new Response('[]'))

    await expect(fetchReceipts()).rejects.toThrow('VITE_API_BASE_URL ist nicht gesetzt')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('schickt angemeldet den Token mit, als Gast nicht', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('[]'))
    vi.stubGlobal('fetch', fetchMock)
    await fetchReceipts()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).has('Authorization')).toBe(false)

    setSession({ token: 'abc', email: 'e@x.de' })
    await fetchReceipts()
    expect(new Headers(fetchMock.mock.calls[1]![1]?.headers).get('Authorization')).toBe(
      'Bearer abc',
    )
  })

  it('meldet bei HTTP 401 ab, damit die App zur Anmeldung führt', async () => {
    setSession({ token: 'abgelaufen', email: 'e@x.de' })
    stubFetch(new Response('{"message":"Bitte melde dich an."}', { status: 401 }))

    const error = await fetchReceipts().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('Bitte melde dich an.')
    expect(auth.session).toBeNull()
  })

  it('wirft bei anderen Fehlerantworten einen ApiError mit HTTP-Status', async () => {
    stubFetch(new Response('', { status: 503 }))
    await expect(fetchReceipts()).rejects.toThrow('HTTP 503')
  })

  it('schickt einen neuen Beleg als JSON per POST', async () => {
    const fetchMock = stubFetch(new Response('{"number":"EB-2026-0001"}', { status: 201 }))

    await expect(createReceipt(input)).resolves.toEqual({ number: 'EB-2026-0001' })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://backend.example/api/receipts')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    expect(init?.body).toBe(JSON.stringify(input))
  })

  it('wirft bei HTTP 400 und 409 einen ValidationError mit den Feldmeldungen', async () => {
    for (const status of [400, 409]) {
      stubFetch(new Response('{"amountCents":"zu klein"}', { status }))
      const error = await createReceipt(input).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(ValidationError)
      expect((error as ValidationError).fieldErrors).toEqual({ amountCents: 'zu klein' })
    }
  })

  it('ändert per PUT und löscht per DELETE unter der Beleg-ID', async () => {
    const fetchMock = stubFetch(new Response('{}'))
    await updateReceipt('abc', input)
    expect(fetchMock.mock.calls[0]![0]).toBe('https://backend.example/api/receipts/abc')
    expect(fetchMock.mock.calls[0]![1]?.method).toBe('PUT')

    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await deleteReceipt('abc')
    expect(fetchMock.mock.calls[1]![1]?.method).toBe('DELETE')
  })

  it('schickt das Gast-PDF als multipart/form-data mit JSON-Teil und Logo', async () => {
    const fetchMock = stubFetch(new Response(new Blob(['%PDF']), { status: 200 }))
    const logo = new File(['png'], 'logo.png', { type: 'image/png' })
    const guest = { ...input, issuerName: 'Gast', issuerAddress: 'Weg 1', number: null }

    await createGuestPdf(guest, logo)

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://backend.example/api/receipts/pdf')
    const form = init?.body as FormData
    const receiptPart = form.get('receipt') as Blob
    expect(receiptPart.type).toBe('application/json')
    expect(JSON.parse(await receiptPart.text())).toEqual(guest)
    expect((form.get('logo') as File).name).toBe('logo.png')
  })
})
