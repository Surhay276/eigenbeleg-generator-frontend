import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import App from '../App.vue'
import { auth, setSession } from '@/auth'
import { testRouter } from './helpers'

async function mountApp(path = '/') {
  const router = testRouter()
  await router.push(path)
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
})

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('App (Navigationsleiste)', () => {
  it('zeigt Gästen „Neuer Beleg“, Anmelden und Registrieren, aber keinen Verlauf', async () => {
    const { wrapper } = await mountApp()

    const links = wrapper.findAll('nav a').map((a) => a.text())
    expect(links).toEqual(['Neuer Beleg', 'Anmelden', 'Registrieren'])
  })

  it('zeigt Angemeldeten Verlauf, Firmendaten, E-Mail und Abmelden', async () => {
    setSession({ token: 't', email: 'erika@example.de' })
    const { wrapper } = await mountApp()

    const links = wrapper.findAll('nav a').map((a) => a.text())
    expect(links).toEqual(['Neuer Beleg', 'Meine Belege', 'Firmendaten'])
    expect(wrapper.get('[data-test="user-email"]').text()).toBe('erika@example.de')
  })

  it('meldet über das Backend ab und zeigt die Startseite (UC-01)', async () => {
    setSession({ token: 't', email: 'erika@example.de' })
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const { wrapper, router } = await mountApp('/belege')

    await wrapper.get('[data-test="logout"]').trigger('click')
    await flushPromises()

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:8080/api/auth/logout')
    expect(auth.session).toBeNull()
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('leitet bei abgelaufener Anmeldung von geschützten Seiten zur Anmeldung um', async () => {
    setSession({ token: 't', email: 'erika@example.de' })
    const { router } = await mountApp('/belege')

    setSession(null) // so reagiert request() auf HTTP 401
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.weiter).toBe('/belege')
  })
})
