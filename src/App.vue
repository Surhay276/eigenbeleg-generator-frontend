<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { auth, setSession } from './auth'
import { logout } from './api/auth'
import AppIcon from './components/AppIcon.vue'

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
  <div :class="['app', auth.session ? 'is-user' : 'is-guest']">
    <header class="app-header">
      <RouterLink to="/" class="logo">
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span>Eigenbeleg Generator</span>
      </RouterLink>
      <nav aria-label="Hauptnavigation">
        <RouterLink to="/belege/neu?typ=allgemein" class="new">
          <AppIcon name="plus" /><span>Neuer Beleg</span>
        </RouterLink>
        <template v-if="auth.session">
          <RouterLink
            to="/belege"
            :class="{ current: route.name === 'receipt' || route.name === 'edit-receipt' }"
          >
            <AppIcon name="receipt" /><span>Meine Belege</span>
          </RouterLink>
          <RouterLink to="/einstellungen/firma">
            <AppIcon name="building" /><span>Firmendaten</span>
          </RouterLink>
        </template>
        <template v-else>
          <RouterLink to="/anmelden"><AppIcon name="login" /><span>Anmelden</span></RouterLink>
          <RouterLink to="/registrieren">
            <AppIcon name="user" /><span>Registrieren</span>
          </RouterLink>
        </template>
      </nav>
      <div v-if="auth.session" class="account">
        <span class="email" data-test="user-email">{{ auth.session.email }}</span>
        <button type="button" data-test="logout" @click="signOut">
          <AppIcon name="logout" />Abmelden
        </button>
      </div>
    </header>

    <RouterView :key="route.fullPath" />
  </div>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 8px var(--gutter);
}

.logo {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  color: var(--text);
  font-weight: 600;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.logo img {
  flex: none;
}

nav a {
  display: flex;
  align-items: center;
  text-decoration: none;
}

.account {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin-left: auto;
}

.email {
  overflow: hidden;
  color: var(--text-2);
  font-size: 0.875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account button {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--surface);
  color: var(--error);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

/* Handy und Tablet hoch: Navigation als schwebende Leiste unten, „Neuer Beleg“ in der Mitte */
@media (max-width: 899.98px) {
  .app {
    padding-bottom: calc(96px + env(safe-area-inset-bottom));
  }

  .app :deep(main) {
    padding-top: 8px;
    padding-bottom: 24px;
  }

  .is-user .logo span {
    display: none;
  }

  nav {
    position: fixed;
    right: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom));
    left: 12px;
    z-index: 10;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    max-width: 440px;
    margin: 0 auto;
    padding: 6px;
    border-radius: 34px;
    background: var(--surface);
    box-shadow: var(--shadow-float);
  }

  nav a {
    flex-direction: column;
    justify-content: center;
    grid-row: 1;
    gap: 2px;
    min-height: 56px;
    border-radius: 28px;
    color: var(--text-2);
    font-size: 0.75rem;
    font-weight: 500;
    white-space: nowrap;
  }

  nav a:is(.router-link-active, .current):not(.new) {
    background: var(--accent-soft);
    color: var(--accent);
  }

  nav a:focus-visible {
    border-radius: 28px;
  }

  nav .new {
    grid-column: 2;
    margin: 0 4px;
    background: var(--accent-fill);
    color: var(--on-accent);
  }
}

@media (min-width: 900px) {
  nav a {
    gap: 12px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-md);
    font-weight: 500;
  }

  /* Gäste: schlichte Kopfzeile */
  .is-guest .app-header {
    max-width: 1200px;
    margin: 0 auto;
  }

  .is-guest nav {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }

  .is-guest nav a {
    color: var(--text-2);
  }

  .is-guest nav a svg {
    display: none;
  }

  .is-guest nav a.router-link-active {
    background: var(--surface-3);
    color: var(--text);
  }

  /* Angemeldet: dunkle Seitenleiste */
  .is-user {
    padding-left: var(--sidebar);
  }

  .is-user .app-header {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 10;
    flex-direction: column;
    align-items: stretch;
    gap: 20px;
    width: var(--sidebar);
    padding: 16px 12px;
    overflow-y: auto;
    background: var(--frame);
    --ring: 0 0 0 2px var(--frame), 0 0 0 4px var(--frame-accent);
  }

  .is-user .logo {
    padding: 0 10px;
    color: var(--frame-strong);
  }

  .is-user nav {
    display: grid;
    gap: 4px;
  }

  .is-user nav a {
    color: var(--frame-text);
  }

  .is-user nav a:is(.router-link-active, .current):not(.new) {
    background: var(--frame-active);
    color: var(--frame-strong);
  }

  .is-user nav a:is(.router-link-active, .current):not(.new) svg {
    color: var(--frame-accent);
  }

  .is-user nav .new {
    justify-content: center;
    gap: 8px;
    margin-bottom: 8px;
    background: #fcfcfa;
    color: #191d1b;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .is-user .account {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    margin: auto 0 0;
    padding-top: 12px;
    border-top: 1px solid var(--frame-active);
  }

  .is-user .email {
    flex: none;
    padding: 4px 14px;
    color: var(--frame-text);
  }

  .is-user .account button {
    gap: 12px;
    border-radius: var(--radius-md);
    background: none;
    color: var(--frame-danger);
    font-size: 1rem;
    font-weight: 500;
  }
}

@media (min-width: 900px) and (hover: hover) {
  .is-guest nav a:hover {
    background: var(--surface-3);
  }

  .is-user nav a:not(.new):hover,
  .is-user .account button:hover {
    background: var(--frame-hover);
  }

  .is-user nav .new:hover {
    background: #e8e9e4;
  }
}
</style>
