import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import ReceiptsView from '../ReceiptsView.vue'
import { setSession } from '@/auth'
import { sampleReceipts } from '@/data/sampleReceipts'
import { jsonResponse, mountWithRouter } from '@/__tests__/helpers'

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
  setSession({ token: 'abc', email: 'erika@example.de' })
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  window.history.replaceState(null, '')
})

describe('ReceiptsView (UC-05, UC-10)', () => {
  it('zeigt einen Ladehinweis, solange das Backend nicht geantwortet hat', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => new Promise(() => {})),
    )
    const { wrapper } = mountWithRouter(ReceiptsView)

    expect(wrapper.find('[data-test="loading"]').exists()).toBe(true)
  })

  it('lädt die eigenen Belege mit Anmelde-Token und verlinkt jede Zeile zur Detailansicht', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(sampleReceipts))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(ReceiptsView)
    await flushPromises()

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:8080/api/receipts')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc')
    expect(wrapper.findAll('[data-test="receipt-row"]')).toHaveLength(sampleReceipts.length)
    expect(wrapper.get('[data-test="receipt-row"] .number a').attributes('href')).toMatch(
      /^\/belege\/[0-9a-f-]+$/,
    )
  })

  it('zeigt eine Fehlermeldung und lädt mit „Erneut laden“ neu', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(sampleReceipts))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(ReceiptsView)
    await flushPromises()

    expect(wrapper.get('[data-test="error"]').text()).toContain('nicht geladen werden')
    await wrapper.get('[data-test="error"] button').trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('[data-test="receipt-row"]')).toHaveLength(sampleReceipts.length)
  })

  it('fordert ohne Belege zum ersten Eigenbeleg auf (UC-05, 3a)', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse([])))
    const { wrapper } = mountWithRouter(ReceiptsView)
    await flushPromises()

    expect(wrapper.get('[data-test="empty"]').text()).toContain('lege deinen ersten Eigenbeleg an')
    expect(wrapper.get('[data-test="empty"] a').attributes('href')).toBe(
      '/belege/neu?typ=allgemein',
    )
  })

  it('filtert nach Suchbegriff, Belegart und Zeitraum und zeigt die Trefferzahl', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(sampleReceipts)))
    const { wrapper } = mountWithRouter(ReceiptsView)
    await flushPromises()

    await wrapper.get('[name="type"]').setValue('ANKAUF')
    const purchases = sampleReceipts.filter((r) => r.type === 'ANKAUF')
    expect(wrapper.findAll('[data-test="receipt-row"]')).toHaveLength(purchases.length)
    expect(wrapper.get('[data-test="hits"]').text()).toBe(`${purchases.length} Treffer`)

    await wrapper.get('[name="type"]').setValue('')
    await wrapper.get('[name="search"]').setValue('parkhaus')
    expect(wrapper.findAll('[data-test="receipt-row"] .number').map((n) => n.text())).toEqual([
      'EB-2026-0001',
    ])

    await wrapper.get('[name="search"]').setValue('')
    await wrapper.get('[name="from"]').setValue('2099-01-01')
    expect(wrapper.findAll('[data-test="receipt-row"]')).toHaveLength(0)
    expect(wrapper.get('[data-test="hits"]').text()).toBe('0 Treffer')
  })

  it('meldet einen gerade gelöschten Beleg', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse([])))
    window.history.replaceState({ deleted: 'EB-2026-0004' }, '')
    const { wrapper } = mountWithRouter(ReceiptsView)
    await flushPromises()

    expect(wrapper.get('[data-test="notice"]').text()).toBe('Beleg EB-2026-0004 gelöscht.')
  })
})
