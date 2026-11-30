import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import ReceiptForm from '../ReceiptForm.vue'
import type { ReceiptType } from '@/types/receipt'
import { setSession } from '@/auth'
import { jsonResponse, mountWithRouter } from '@/__tests__/helpers'

const profile = {
  companyName: 'Muster GmbH',
  address: 'Hauptstraße 1',
  numberPrefix: 'EB',
  nextNumber: 1,
}

function mountForm(type: ReceiptType, id?: string) {
  return mountWithRouter(ReceiptForm, id ? { type, id } : { type })
}

async function fillRequiredFields(wrapper: ReturnType<typeof mountForm>['wrapper']) {
  await wrapper.get('[name="paymentDate"]').setValue('2026-09-30')
  await wrapper.get('[name="issueDate"]').setValue('2026-10-01')
  await wrapper.get('[name="payeeName"]').setValue('Parkhaus Mitte GmbH')
  await wrapper.get('[name="description"]').setValue('Parkgebühr Kundentermin')
  await wrapper.get('[name="amount"]').setValue('4,50')
  await wrapper.get('[name="reason"]').setValue('Parkautomat gab keine Quittung aus')
}

/** Erster Aufruf beim Einbinden: GET /api/company-profile; danach die übergebenen Antworten */
function stubFetch(...responses: (Response | Error)[]) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(profile))
  for (const r of responses) {
    if (r instanceof Error) fetchMock.mockRejectedValueOnce(r)
    else fetchMock.mockResolvedValueOnce(r)
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const today = new Date().toLocaleDateString('sv-SE')

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
  setSession({ token: 'abc', email: 'erika@example.de' })
  sessionStorage.clear()
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('ReceiptForm', () => {
  it('belegt den allgemeinen Eigenbeleg mit heute, 19 % und bar vor (UC-03)', async () => {
    stubFetch()
    const { wrapper } = mountForm('ALLGEMEIN')
    await flushPromises()

    expect(wrapper.find('h1').text()).toBe('Neuer Eigenbeleg')
    expect((wrapper.get('[name="issueDate"]').element as HTMLInputElement).value).toBe(today)
    expect((wrapper.get('[name="vatRate"]').element as HTMLSelectElement).value).toBe(
      'REGELSATZ_19',
    )
    expect((wrapper.get('[name="paymentMethod"]').element as HTMLSelectElement).value).toBe('BAR')
    expect((wrapper.get('[name="reason"]').element as HTMLTextAreaElement).value).toBe('')
    expect(wrapper.get('[name="payeeAddress"]').attributes('required')).toBeUndefined()
  })

  it('zeigt beim Ankaufbeleg Verkäufer-Felder, ohne USt und den vorausgefüllten Grund (UC-04)', async () => {
    stubFetch()
    const { wrapper } = mountForm('ANKAUF')
    await flushPromises()

    expect(wrapper.find('h1').text()).toBe('Neuer Ankaufbeleg')
    expect(wrapper.text()).toContain('Name des Verkäufers')
    expect(wrapper.get('[name="payeeAddress"]').attributes('required')).toBeDefined()
    expect((wrapper.get('[name="vatRate"]').element as HTMLSelectElement).value).toBe('OHNE_UST')
    expect((wrapper.get('[name="reason"]').element as HTMLTextAreaElement).value).toBe(
      'Ankauf von Privatperson ohne Rechnung',
    )
    expect(wrapper.find('[data-test="vat-hint"]').exists()).toBe(false)

    await wrapper.get('[name="vatRate"]').setValue('REGELSATZ_19')
    expect(wrapper.find('[data-test="vat-hint"]').exists()).toBe(true)
  })

  it('speichert den Beleg mit dem Betrag in Cent und zeigt danach seine Detailansicht', async () => {
    const fetchMock = stubFetch(jsonResponse({ id: 'neu-1', number: 'EB-2026-0004' }, 201))
    const { wrapper, push } = mountForm('ALLGEMEIN')
    await flushPromises()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:8080/api/company-profile')
    const [url, init] = fetchMock.mock.calls[1]!
    expect(url).toBe('http://localhost:8080/api/receipts')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({
      type: 'ALLGEMEIN',
      paymentDate: '2026-09-30',
      issueDate: '2026-10-01',
      payeeName: 'Parkhaus Mitte GmbH',
      payeeAddress: null,
      description: 'Parkgebühr Kundentermin',
      amountCents: 450,
      vatRate: 'REGELSATZ_19',
      reason: 'Parkautomat gab keine Quittung aus',
      paymentMethod: 'BAR',
    })
    expect(push).toHaveBeenCalledWith({
      name: 'receipt',
      params: { id: 'neu-1' },
      state: { saved: 'EB-2026-0004' },
    })
    expect(wrapper.get('button[type="submit"]').text()).toBe('Beleg speichern')
  })

  it('zeigt die Meldungen des Backends am jeweiligen Feld und bleibt auf der Seite', async () => {
    stubFetch(
      jsonResponse(
        {
          payeeAddress: 'Bei einem Ankaufbeleg ist die Anschrift des Verkäufers Pflicht.',
          issueDate: 'Das Ausstellungsdatum darf nicht vor dem Datum der Zahlung liegen.',
        },
        400,
      ),
    )
    const { wrapper, push } = mountForm('ANKAUF')
    await flushPromises()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="error-payeeAddress"]').text()).toBe(
      'Bei einem Ankaufbeleg ist die Anschrift des Verkäufers Pflicht.',
    )
    expect(wrapper.get('[data-test="error-issueDate"]').text()).toContain('nicht vor dem Datum')
    expect(wrapper.get('[name="payeeAddress"]').attributes('aria-invalid')).toBe('true')
    expect((wrapper.get('[name="payeeName"]').element as HTMLInputElement).value).toBe(
      'Parkhaus Mitte GmbH',
    )
    expect(push).not.toHaveBeenCalled()
  })

  it('lehnt einen ungültigen Betrag ab, ohne das Backend aufzurufen', async () => {
    const fetchMock = stubFetch()
    const { wrapper } = mountForm('ALLGEMEIN')
    await flushPromises()

    await fillRequiredFields(wrapper)
    await wrapper.get('[name="amount"]').setValue('vier Euro')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.get('[data-test="error-amountCents"]').text()).toContain('z. B. 4,50')
    expect(fetchMock).toHaveBeenCalledTimes(1) // nur das Laden der Firmendaten
  })

  it('meldet einen Verbindungsfehler und behält die Eingaben (UC-03, 5a)', async () => {
    stubFetch(new TypeError('Failed to fetch'))
    const { wrapper, push } = mountForm('ALLGEMEIN')
    await flushPromises()

    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="save-error"]').text()).toBe(
      'Speichern fehlgeschlagen, bitte erneut versuchen.',
    )
    expect((wrapper.get('[name="amount"]').element as HTMLInputElement).value).toBe('4,50')
    expect(push).not.toHaveBeenCalled()
  })

  it('verweist ohne Firmendaten auf die Einstellungen und sperrt das Speichern (UC-02, 6a)', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 404)))
    const { wrapper } = mountForm('ANKAUF')
    await flushPromises()

    expect(wrapper.get('[data-test="profile-missing"] a').attributes('href')).toBe(
      '/einstellungen/firma?weiter=/belege/neu?typ=ankauf',
    )
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('bearbeitet einen gespeicherten Beleg vorausgefüllt und schickt PUT (UC-08)', async () => {
    const stored = {
      id: 'b1',
      number: 'EB-2026-0002',
      type: 'ANKAUF',
      paymentDate: '2026-10-01',
      issueDate: '2026-10-02',
      payeeName: 'Max Mustermann',
      payeeAddress: 'Beispielweg 5',
      description: 'Notebook',
      amountCents: 18005,
      vatRate: 'OHNE_UST',
      reason: 'Ankauf von Privatperson ohne Rechnung',
      paymentMethod: 'BAR',
    }
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(stored))
      .mockResolvedValueOnce(jsonResponse(stored))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper, push } = mountForm('ALLGEMEIN', 'b1')
    await flushPromises()

    expect(wrapper.find('h1').text()).toBe('Ankaufbeleg bearbeiten')
    expect((wrapper.get('[name="amount"]').element as HTMLInputElement).value).toBe('180,05')
    await wrapper.get('[name="payeeName"]').setValue('Max Muster')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const [url, init] = fetchMock.mock.calls[1]!
    expect(url).toBe('http://localhost:8080/api/receipts/b1')
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(init?.body as string)).toMatchObject({
      type: 'ANKAUF',
      payeeName: 'Max Muster',
      amountCents: 18005,
    })
    expect(push).toHaveBeenCalledWith({
      name: 'receipt',
      params: { id: 'b1' },
      state: { updated: true },
    })
  })

  it('behält die Eingaben, wenn man zwischendurch zur Anmeldung geht (UC-03, 5c)', async () => {
    setSession(null)
    const first = mountForm('ALLGEMEIN')
    await first.wrapper.get('[name="payeeName"]').setValue('Parkhaus Mitte GmbH')
    first.wrapper.unmount()

    const again = mountForm('ALLGEMEIN')
    expect((again.wrapper.get('[name="payeeName"]').element as HTMLInputElement).value).toBe(
      'Parkhaus Mitte GmbH',
    )
  })
})

describe('ReceiptForm als Gast', () => {
  beforeEach(() => {
    setSession(null)
    URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
  })

  it('zeigt den Gast-Hinweis, Ausstellerfelder und „PDF erstellen“ statt „Beleg speichern“', () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountForm('ALLGEMEIN')

    expect(wrapper.get('[data-test="guest-hint"]').text()).toContain(
      'Der Beleg wird nicht gespeichert',
    )
    expect(wrapper.find('[name="issuerName"]').exists()).toBe(true)
    expect(wrapper.find('[name="number"]').exists()).toBe(true)
    expect(wrapper.get('button[type="submit"]').text()).toBe('PDF erstellen')
    expect(fetchMock).not.toHaveBeenCalled() // Gäste haben keine Firmendaten
  })

  it('schickt die Daten an POST /api/receipts/pdf, lädt das PDF herunter und speichert nichts', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(new Blob(['%PDF']), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { wrapper, push } = mountForm('ANKAUF')

    await wrapper.get('[name="issuerName"]').setValue('Gast Einzelunternehmen')
    await wrapper.get('[name="issuerAddress"]').setValue('Gastweg 2')
    await wrapper.get('[name="number"]').setValue('G-17')
    await fillRequiredFields(wrapper)
    await wrapper.get('[name="payeeAddress"]').setValue('Beispielweg 5')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:8080/api/receipts/pdf')
    const sent = JSON.parse(await ((init!.body as FormData).get('receipt') as Blob).text())
    expect(sent).toMatchObject({
      type: 'ANKAUF',
      issuerName: 'Gast Einzelunternehmen',
      issuerAddress: 'Gastweg 2',
      number: 'G-17',
      amountCents: 450,
    })
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('Eigenbeleg-2026-10-01.pdf')
    expect(wrapper.get('[data-test="guest-done"]').text()).toContain(
      'PDF erstellt, nicht gespeichert',
    )
    expect(wrapper.get('[data-test="guest-done"]').text()).toContain('vom Verkäufer unterschreiben')
    expect(push).not.toHaveBeenCalled()
    click.mockRestore()
  })

  it('meldet „PDF konnte nicht erstellt werden“, wenn das Backend nicht erreichbar ist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    )
    const { wrapper } = mountForm('ALLGEMEIN')

    await wrapper.get('[name="issuerName"]').setValue('Gast')
    await wrapper.get('[name="issuerAddress"]').setValue('Gastweg 2')
    await fillRequiredFields(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="save-error"]').text()).toBe('PDF konnte nicht erstellt werden.')
  })
})
