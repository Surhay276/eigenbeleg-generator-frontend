<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { auth, setSession } from './auth'
import { logout } from './api/auth'

const route = useRoute()
const router = useRouter()

let signingOut = false

// UC-01: Sitzung beenden und Startseite zeigen
async function signOut() {
  signingOut = true
  await logout().catch(() => {}) // auch ohne erreichbares Backend lokal abmelden
  setSession(null)
  await router.push({ name: 'home' })
  signingOut = false
}

// Token abgelaufen (das Backend antwortet mit 401): geschützte Seiten wieder sperren
watch(
  () => auth.session,
  (session) => {
    if (!session && !signingOut && route.meta.requiresAuth) {
      router.push({ name: 'login', query: { weiter: route.fullPath } })
    }
  },
)
</script>

<template>
  <header class="app-header">
    <div class="container">
      <RouterLink to="/" class="logo">Eigenbeleg Generator</RouterLink>
      <nav aria-label="Hauptnavigation">
        <RouterLink to="/belege/neu?typ=allgemein">Neuer Beleg</RouterLink>
        <template v-if="auth.session">
          <RouterLink to="/belege">Meine Belege</RouterLink>
          <RouterLink to="/einstellungen/firma">Firmendaten</RouterLink>
        </template>
        <div class="account">
          <template v-if="auth.session">
            <span data-test="user-email">{{ auth.session.email }}</span>
            <button type="button" data-test="logout" @click="signOut">Abmelden</button>
          </template>
          <template v-else>
            <RouterLink to="/anmelden">Anmelden</RouterLink>
            <RouterLink to="/registrieren">Registrieren</RouterLink>
          </template>
        </div>
      </nav>
    </div>
  </header>

  <RouterView :key="route.fullPath" />
</template>

<style>
:root {
  --bg: #f7f7f5;
  --surface: #ffffff;
  --text: #1f2328;
  --muted: #5f6670;
  --border: #e3e3df;
  --row-hover: #f2f4f7;
  --accent: #1d4ed8;
  --badge-general-bg: #e0ecff;
  --badge-general-fg: #1d4ed8;
  --badge-purchase-bg: #fdecc8;
  --badge-purchase-fg: #8a4b00;
  --error: #b42318;
  color-scheme: light dark;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #15171a;
    --surface: #1d2024;
    --text: #e8e9eb;
    --muted: #a0a6ad;
    --border: #33373d;
    --row-hover: #24282d;
    --accent: #7aa2ff;
    --badge-general-bg: #1e2f52;
    --badge-general-fg: #a9c3ff;
    --badge-purchase-bg: #4a3512;
    --badge-purchase-fg: #f5c97a;
    --error: #ff8a80;
  }
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    sans-serif;
  line-height: 1.45;
}

.container {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 16px;
}

.app-header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 0.9rem 0;
}

.logo {
  text-decoration: none;
  font-weight: 700;
  font-size: 1.1rem;
  color: var(--accent);
}

main {
  padding-top: 1.5rem;
  padding-bottom: 3rem;
}

h1 {
  margin: 0 0 0.25rem;
  font-size: 1.6rem;
}

.status {
  margin: 1rem 0;
  padding: 1rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--muted);
}

.status.error {
  color: var(--text);
  border-color: var(--badge-purchase-fg);
}

.status p {
  margin: 0 0 0.75rem;
}

.status.success {
  color: var(--text);
  border-color: var(--accent);
}

/* Formulare (Belegformular, Anmeldung, Firmendaten) */
.form {
  display: grid;
  gap: 1rem;
  max-width: 640px;
  margin-top: 1rem;
}

.form label {
  display: grid;
  gap: 0.3rem;
  font-weight: 600;
}

.form input,
.form textarea,
.form select {
  font: inherit;
  font-weight: 400;
  padding: 0.5rem 0.6rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
}

.form [aria-invalid='true'] {
  border-color: var(--error);
}

.form small,
.hint {
  font-weight: 400;
  color: var(--muted);
  font-size: 0.85rem;
  margin: 0;
}

.field-error {
  font-weight: 400;
  color: var(--error);
  font-size: 0.9rem;
}

/* Hauptschaltfläche und gleich aussehende Links */
.button,
.form button[type='submit'] {
  display: inline-block;
  justify-self: start;
  font: inherit;
  font-weight: 600;
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  background: var(--accent);
  color: var(--surface);
  text-decoration: none;
  cursor: pointer;
}

/* Zweitrangige Schaltfläche */
.button.secondary,
.status button {
  font: inherit;
  padding: 0.45rem 0.9rem;
  border: 1px solid var(--accent);
  border-radius: 6px;
  background: var(--surface);
  color: var(--accent);
  cursor: pointer;
}

.button.danger {
  background: var(--error);
  color: var(--surface);
  border: none;
}

button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0.75rem 0 0.5rem;
}

.app-header .container {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
}

.app-header nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  flex: 1;
}

.app-header nav a {
  color: var(--text);
  text-decoration: none;
}

.app-header nav a.router-link-active {
  color: var(--accent);
  font-weight: 600;
}

.app-header .account {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: var(--muted);
  font-size: 0.9rem;
}

.app-header .account button {
  font: inherit;
  background: none;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 0.25rem 0.7rem;
  color: var(--text);
  cursor: pointer;
}
</style>
