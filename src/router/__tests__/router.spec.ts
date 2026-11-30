import { afterEach, describe, expect, it } from 'vitest'

import router from '../index'
import { setSession } from '@/auth'

afterEach(() => setSession(null))

describe('Router (UC-01, 2b)', () => {
  it('leitet geschützte Seiten ohne Anmeldung zur Anmeldung um und merkt sich das Ziel', async () => {
    for (const path of ['/belege', '/belege/abc', '/einstellungen/firma']) {
      await router.push(path)
      expect(router.currentRoute.value.name).toBe('login')
      expect(router.currentRoute.value.query.weiter).toBe(path)
    }
  })

  it('lässt das Belegformular ohne Anmeldung offen', async () => {
    await router.push('/belege/neu?typ=ankauf')
    expect(router.currentRoute.value.name).toBe('new-receipt')
  })

  it('zeigt Angemeldeten statt der Startseite den Verlauf', async () => {
    setSession({ token: 't', email: 'erika@example.de' })
    await router.push('/belege/neu')
    await router.push('/')
    expect(router.currentRoute.value.name).toBe('receipts')
  })
})
