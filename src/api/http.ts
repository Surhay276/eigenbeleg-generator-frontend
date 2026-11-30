import { auth, setSession } from '@/auth'

/** Das Backend hat die Eingaben abgelehnt (HTTP 400 oder 409); fieldErrors enthält je Feld die Meldung. */
export class ValidationError extends Error {
  constructor(public readonly fieldErrors: Record<string, string>) {
    super('Das Backend hat die Eingaben abgelehnt')
  }
}

/** Jede andere Fehlerantwort; message ist die Meldung des Backends, falls es eine geschickt hat. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

// Adresse des Backends: lokal aus .env.development, auf Render aus der Umgebungsvariable
export function apiUrl(path: string): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  if (!baseUrl) {
    throw new Error('VITE_API_BASE_URL ist nicht gesetzt')
  }
  return `${baseUrl.replace(/\/+$/, '')}${path}`
}

/** fetch mit Anmelde-Token; wirft ValidationError bzw. ApiError, wenn die Antwort nicht ok ist. */
export async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (auth.session) {
    headers.set('Authorization', `Bearer ${auth.session.token}`)
  }
  const response = await fetch(apiUrl(path), { ...init, headers })
  if (response.ok) {
    return response
  }
  if (response.status === 401 && auth.session) {
    setSession(null) // Token abgelaufen oder abgemeldet; App.vue leitet zur Anmeldung um
  }
  const body = (await response.json().catch(() => null)) as Record<string, string> | null
  if ((response.status === 400 || response.status === 409) && body) {
    throw new ValidationError(body)
  }
  throw new ApiError(response.status, body?.message ?? `HTTP ${response.status}`)
}

/** JSON-Body mit passendem Header */
export function json(method: string, data: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}
