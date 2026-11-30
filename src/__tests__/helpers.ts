import { vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Router mit leeren Seiten unter den Namen der echten Routen, damit push und RouterLink funktionieren */
export function testRouter() {
  const page = { template: '<p />' }
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: page },
      { path: '/anmelden', name: 'login', component: page },
      { path: '/registrieren', name: 'register', component: page },
      { path: '/einstellungen/firma', name: 'company', component: page },
      { path: '/belege', name: 'receipts', component: page, meta: { requiresAuth: true } },
      { path: '/belege/neu', name: 'new-receipt', component: page },
      { path: '/belege/:id', name: 'receipt', component: page, meta: { requiresAuth: true } },
      { path: '/belege/:id/bearbeiten', name: 'edit-receipt', component: page },
    ],
  })
}

/** Bindet eine Komponente mit Test-Router ein; push ist beobachtet. */
export function mountWithRouter(component: Component, props: Record<string, unknown> = {}) {
  const router = testRouter()
  const push = vi.spyOn(router, 'push')
  const wrapper = mount(component, { props, global: { plugins: [router] } })
  return { wrapper, router, push }
}

/** Wie mountWithRouter, aber die Route (z. B. mit Query) steht schon vor dem Einbinden fest. */
export async function mountAt(
  path: string,
  component: Component,
  props: Record<string, unknown> = {},
) {
  const router = testRouter()
  await router.push(path)
  const push = vi.spyOn(router, 'push')
  const wrapper = mount(component, { props, global: { plugins: [router] } })
  return { wrapper, router, push }
}
