import type { CompanyProfile } from '@/types/receipt'
import { ApiError, json, request } from './http'

/** Firmendaten (UC-02) oder null, solange noch keine hinterlegt sind. */
export async function fetchProfile(): Promise<CompanyProfile | null> {
  try {
    return (await (await request('/api/company-profile')).json()) as CompanyProfile
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

export async function saveProfile(profile: CompanyProfile): Promise<CompanyProfile> {
  return (await (
    await request('/api/company-profile', json('PUT', profile))
  ).json()) as CompanyProfile
}

export async function uploadLogo(file: File): Promise<void> {
  const form = new FormData()
  form.append('logo', file)
  await request('/api/company-profile/logo', { method: 'POST', body: form })
}

export async function deleteLogo(): Promise<void> {
  await request('/api/company-profile/logo', { method: 'DELETE' })
}

/** Das gespeicherte Logo als Bild, z. B. für die Vorschau */
export async function fetchLogo(): Promise<Blob> {
  return (await request('/api/company-profile/logo')).blob()
}
