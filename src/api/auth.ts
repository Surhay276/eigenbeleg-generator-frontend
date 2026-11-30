import type { Session } from '@/auth'
import { json, request } from './http'

/** Legt ein Konto an und meldet direkt an (UC-01). */
export async function register(
  email: string,
  password: string,
  passwordRepeat: string,
): Promise<Session> {
  const response = await request(
    '/api/auth/register',
    json('POST', { email, password, passwordRepeat }),
  )
  return (await response.json()) as Session
}

/** ApiError mit Status 401 und „E-Mail oder Passwort falsch.“, wenn die Daten nicht stimmen. */
export async function login(email: string, password: string): Promise<Session> {
  return (await (
    await request('/api/auth/login', json('POST', { email, password }))
  ).json()) as Session
}

/** Macht den Token im Backend ungültig. */
export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' })
}
