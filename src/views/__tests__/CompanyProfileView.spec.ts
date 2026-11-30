import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import CompanyProfileView from '../CompanyProfileView.vue'
import { setSession } from '@/auth'
import { jsonResponse, mountAt, mountWithRouter } from '@/__tests__/helpers'

const profile = {
  companyName: 'Muster GmbH',
  ownerName: null,
  address: 'Hauptstraße 1, 10115 Berlin',
  taxNumber: null,
  numberPrefix: 'EB',
  nextNumber: 4,
  hasLogo: false,
}

function selectFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new Event('change'))
}

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
  setSession({ token: 'abc', email: 'erika@example.de' })
  URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:logo')
  URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('CompanyProfileView (UC-02)', () => {
  it('füllt das Formular mit den gespeicherten Firmendaten', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(profile))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(CompanyProfileView)
    await flushPromises()

    const headers = new Headers(fetchMock.mock.calls[0]![1]?.headers)
    expect(headers.get('Authorization')).toBe('Bearer abc')
    expect((wrapper.get('[name="companyName"]').element as HTMLInputElement).value).toBe(
      'Muster GmbH',
    )
    expect(wrapper.text()).toContain(`EB-${new Date().getFullYear()}-0004`)
  })

  it('markiert die Pflichtfelder mit den Meldungen des Backends', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(jsonResponse({}, 404))
        .mockResolvedValueOnce(
          jsonResponse(
            { companyName: 'Der Firmenname fehlt.', address: 'Die Anschrift fehlt.' },
            400,
          ),
        ),
    )
    const { wrapper } = mountWithRouter(CompanyProfileView)
    await flushPromises()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="error-companyName"]').text()).toBe('Der Firmenname fehlt.')
    expect(wrapper.get('[data-test="error-address"]').text()).toBe('Die Anschrift fehlt.')
    expect(wrapper.get('[name="companyName"]').attributes('aria-invalid')).toBe('true')
  })

  it('zeigt nach der Dateiauswahl eine Vorschau und lädt das Logo beim Speichern hoch', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(profile))
      .mockResolvedValueOnce(jsonResponse(profile))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(CompanyProfileView)
    await flushPromises()

    selectFile(
      wrapper.get('[name="logo"]').element as HTMLInputElement,
      new File(['png'], 'logo.png', { type: 'image/png' }),
    )
    await flushPromises()
    expect(wrapper.get('[data-test="logo-preview"]').attributes('src')).toBe('blob:logo')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(fetchMock.mock.calls[1]![0]).toBe('http://localhost:8080/api/company-profile')
    expect(fetchMock.mock.calls[1]![1]?.method).toBe('PUT')
    expect(fetchMock.mock.calls[2]![0]).toBe('http://localhost:8080/api/company-profile/logo')
    expect(fetchMock.mock.calls[2]![1]?.body).toBeInstanceOf(FormData)
    expect(wrapper.get('[data-test="message"]').text()).toBe('Firmendaten gespeichert.')
  })

  it('lehnt ein zu großes oder falsches Logo sofort ab', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(profile)))
    const { wrapper } = mountWithRouter(CompanyProfileView)
    await flushPromises()

    selectFile(
      wrapper.get('[name="logo"]').element as HTMLInputElement,
      new File(['gif'], 'logo.gif', { type: 'image/gif' }),
    )
    await flushPromises()

    expect(wrapper.get('[data-test="error-logo"]').text()).toContain('PNG- oder JPG-Bild')
    expect(wrapper.find('[data-test="logo-preview"]').exists()).toBe(false)
  })

  it('führt nach der ersten Einrichtung zum Verlauf weiter', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(jsonResponse({}, 404))
        .mockResolvedValueOnce(jsonResponse(profile)),
    )
    const { wrapper, push } = await mountAt('/einstellungen/firma?neu=1', CompanyProfileView)
    await flushPromises()
    expect(wrapper.get('[data-test="first-setup"]').text()).toContain('Willkommen')

    await wrapper.get('[name="companyName"]').setValue('Muster GmbH')
    await wrapper.get('[name="address"]').setValue('Hauptstraße 1')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(push).toHaveBeenCalledWith('/belege')
  })
})
