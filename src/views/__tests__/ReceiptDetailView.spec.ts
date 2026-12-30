import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import ReceiptDetailView from '../ReceiptDetailView.vue'
import { setSession } from '@/auth'
import { sampleReceipts } from '@/data/sampleReceipts'
import { jsonResponse, mountWithRouter } from '@/__tests__/helpers'

const purchase = {
  ...sampleReceipts[1]!,
  issuerName: 'Muster GmbH',
  issuerAddress: 'Hauptstraße 1',
}

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
  setSession({ token: 'abc', email: 'erika@example.de' })
  URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:pdf')
  URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
  // jsdom kennt <dialog>, aber nicht dessen Methoden
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>()
  HTMLDialogElement.prototype.close = vi.fn<() => void>()
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  window.history.replaceState(null, '')
})

describe('ReceiptDetailView (UC-06, UC-07, UC-09)', () => {
  it('zeigt alle Angaben mit deutschem Betrag, Datum und Steuertext', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(purchase))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(ReceiptDetailView, { id: purchase.id })
    await flushPromises()

    expect(fetchMock.mock.calls[0]![0]).toBe(`http://localhost:8080/api/receipts/${purchase.id}`)
    expect(wrapper.get('h1').text()).toBe(`Ankaufbeleg ${purchase.number}`)
    expect(wrapper.get('[data-test="amount"]').text()).toMatch(/180,00\s€/)
    expect(wrapper.get('[data-test="paymentDate"]').text()).toBe('03.10.2026')
    expect(wrapper.get('[data-test="vat"]').text()).toBe('ohne Umsatzsteuer')
    expect(wrapper.text()).toContain('Muster GmbH')
    expect(wrapper.get('[data-test="sign-hint"]').text()).toContain('vom Verkäufer unterschreiben')
  })

  it('meldet einen gerade gespeicherten Beleg', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(purchase)))
    window.history.replaceState({ saved: purchase.number }, '')
    const { wrapper } = mountWithRouter(ReceiptDetailView, { id: purchase.id })
    await flushPromises()

    expect(wrapper.get('[data-test="saved"]').text()).toBe(`Beleg ${purchase.number} gespeichert.`)
  })

  it('zeigt „Beleg nicht gefunden“ bei HTTP 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(jsonResponse({ message: 'Beleg nicht gefunden.' }, 404)),
    )
    const { wrapper } = mountWithRouter(ReceiptDetailView, { id: 'fremd' })
    await flushPromises()

    expect(wrapper.get('[data-test="error"]').text()).toContain('Beleg nicht gefunden.')
    expect(wrapper.get('[data-test="error"] a').attributes('href')).toBe('/belege')
  })

  it('lädt das PDF über die richtige URL und speichert es mit der Belegnummer', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(purchase))
      .mockResolvedValueOnce(new Response(new Blob(['%PDF']), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { wrapper } = mountWithRouter(ReceiptDetailView, { id: purchase.id })
    await flushPromises()

    await wrapper.get('[data-test="pdf"]').trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1]![0]).toBe(
      `http://localhost:8080/api/receipts/${purchase.id}/pdf`,
    )
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(`${purchase.number}.pdf`)
    click.mockRestore()
  })

  it('löscht erst nach der Rückfrage und kehrt zum Verlauf zurück', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(purchase))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper, push } = mountWithRouter(ReceiptDetailView, { id: purchase.id })
    await flushPromises()

    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.get('[data-test="confirm"]').text()).toContain('Beleg wirklich löschen?')
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await wrapper.get('[data-test="confirm-delete"]').trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[1]![1]?.method).toBe('DELETE')
    expect(push).toHaveBeenCalledWith({ name: 'receipts', state: { deleted: purchase.number } })
  })

  it('lässt den Beleg beim Abbrechen der Rückfrage unverändert', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(purchase))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(ReceiptDetailView, { id: purchase.id })
    await flushPromises()

    await wrapper.get('[data-test="delete"]').trigger('click')
    await wrapper.get('[data-test="confirm"] .secondary').trigger('click')

    expect(wrapper.find('[data-test="confirm"]').exists()).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
