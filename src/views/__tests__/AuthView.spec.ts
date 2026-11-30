import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import AuthView from '../AuthView.vue'
import { auth, setSession } from '@/auth'
import { jsonResponse, mountAt, mountWithRouter } from '@/__tests__/helpers'

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('AuthView (UC-01)', () => {
  it('zeigt bei abweichender Passwort-Wiederholung einen Fehler, ohne das Backend zu fragen', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper } = mountWithRouter(AuthView, { mode: 'register' })

    await wrapper.get('[name="email"]').setValue('erika@example.de')
    await wrapper.get('[name="password"]').setValue('geheim123')
    await wrapper.get('[name="passwordRepeat"]').setValue('geheim124')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.get('[data-test="error-passwordRepeat"]').text()).toBe(
      'Die Passwörter stimmen nicht überein.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('registriert, meldet an und führt zu den Firmendaten', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ token: 'abc', email: 'erika@example.de' }, 201))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper, push } = mountWithRouter(AuthView, { mode: 'register' })

    await wrapper.get('[name="email"]').setValue(' erika@example.de ')
    await wrapper.get('[name="password"]').setValue('geheim123')
    await wrapper.get('[name="passwordRepeat"]').setValue('geheim123')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:8080/api/auth/register')
    expect(JSON.parse(init?.body as string)).toEqual({
      email: 'erika@example.de',
      password: 'geheim123',
      passwordRepeat: 'geheim123',
    })
    expect(auth.session).toEqual({ token: 'abc', email: 'erika@example.de' })
    expect(push).toHaveBeenCalledWith({ name: 'company', query: { neu: '1', weiter: undefined } })
  })

  it('zeigt die Meldung für eine schon registrierte E-Mail am Feld', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          jsonResponse({ email: 'Für diese E-Mail gibt es schon ein Konto.' }, 409),
        ),
    )
    const { wrapper } = mountWithRouter(AuthView, { mode: 'register' })

    await wrapper.get('[name="email"]').setValue('erika@example.de')
    await wrapper.get('[name="password"]').setValue('geheim123')
    await wrapper.get('[name="passwordRepeat"]').setValue('geheim123')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="error-email"]').text()).toContain('schon ein Konto')
    expect(wrapper.get('[data-test="error-email"] a').attributes('href')).toBe('/anmelden')
  })

  it('meldet bei falschen Daten „E-Mail oder Passwort falsch“', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(jsonResponse({ message: 'E-Mail oder Passwort falsch.' }, 401)),
    )
    const { wrapper, push } = mountWithRouter(AuthView, { mode: 'login' })

    await wrapper.get('[name="email"]').setValue('erika@example.de')
    await wrapper.get('[name="password"]').setValue('falsch')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="message"]').text()).toBe('E-Mail oder Passwort falsch.')
    expect(auth.session).toBeNull()
    expect(push).not.toHaveBeenCalled()
  })

  it('kehrt nach dem Anmelden zur gewünschten Seite zurück', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ token: 'abc', email: 'e@x.de' })),
    )
    const { wrapper, push } = await mountAt('/anmelden?weiter=/belege/123', AuthView, {
      mode: 'login',
    })

    await wrapper.get('[name="email"]').setValue('e@x.de')
    await wrapper.get('[name="password"]').setValue('geheim123')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(push).toHaveBeenCalledWith('/belege/123')
  })

  it('bietet „Als Gast fortfahren“ an, das zum Belegformular führt', () => {
    const { wrapper } = mountWithRouter(AuthView, { mode: 'login' })
    expect(wrapper.get('[data-test="guest"]').attributes('href')).toBe('/belege/neu?typ=allgemein')
    expect(wrapper.get('[data-test="to-register"]').text()).toBe('Konto erstellen')
  })
})
