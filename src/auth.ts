import { reactive } from 'vue'

// Anmeldung (UC-01): Token und E-Mail bleiben im localStorage, damit ein Neuladen nicht abmeldet.
export interface Session {
  token: string
  email: string
}

const KEY = 'eigenbeleg-session'

function load(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null
  } catch {
    return null // z. B. gesperrter Speicher im privaten Fenster
  }
}

export const auth = reactive<{ session: Session | null }>({ session: load() })

export function setSession(session: Session | null) {
  auth.session = session
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session))
    else localStorage.removeItem(KEY)
  } catch {
    // ohne Speicher gilt die Anmeldung nur bis zum Neuladen
  }
}
