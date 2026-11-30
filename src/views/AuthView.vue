<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { login, register } from '@/api/auth'
import { ApiError, ValidationError } from '@/api/http'
import { setSession } from '@/auth'

// UC-01: dieselbe Seite für Anmelden und Registrieren
const props = defineProps<{ mode: 'login' | 'register' }>()
const route = useRoute()
const router = useRouter()

const isRegister = computed(() => props.mode === 'register')
const form = reactive({ email: '', password: '', passwordRepeat: '' })
const errors = ref<Record<string, string>>({})
const message = ref<string | null>(null)
const busy = ref(false)

// Nach dem Anmelden zurück zur gewünschten Seite (UC-01, 2b), sonst zum Verlauf
const target = computed(() => {
  const next = route.query.weiter
  return typeof next === 'string' && next.startsWith('/') ? next : '/belege'
})

async function submit() {
  errors.value = {}
  message.value = null
  if (isRegister.value && form.password !== form.passwordRepeat) {
    errors.value = { passwordRepeat: 'Die Passwörter stimmen nicht überein.' }
    return
  }
  busy.value = true
  try {
    if (isRegister.value) {
      setSession(await register(form.email.trim(), form.password, form.passwordRepeat))
      // Vor dem ersten gespeicherten Beleg braucht es die Firmendaten (UC-02)
      await router.push({ name: 'company', query: { neu: '1', weiter: route.query.weiter } })
    } else {
      setSession(await login(form.email.trim(), form.password))
      await router.push(target.value)
    }
  } catch (e) {
    if (e instanceof ValidationError) errors.value = e.fieldErrors
    else if (e instanceof ApiError && e.status === 401) message.value = e.message
    else message.value = 'Das hat nicht geklappt. Bitte versuche es erneut.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="container">
    <h1>{{ isRegister ? 'Konto erstellen' : 'Anmelden' }}</h1>
    <p class="hint">Mit Konto werden deine Belege gespeichert und erscheinen in deinem Verlauf.</p>

    <form class="form auth-form" @submit.prevent="submit">
      <label>
        E-Mail
        <input
          v-model="form.email"
          type="email"
          name="email"
          autocomplete="email"
          required
          :aria-invalid="!!errors.email"
        />
        <span v-if="errors.email" class="field-error" data-test="error-email">
          {{ errors.email }}
          <RouterLink v-if="isRegister" to="/anmelden">Zur Anmeldung</RouterLink>
        </span>
      </label>

      <label>
        Passwort
        <input
          v-model="form.password"
          type="password"
          name="password"
          :autocomplete="isRegister ? 'new-password' : 'current-password'"
          required
          :minlength="isRegister ? 8 : undefined"
          :aria-invalid="!!errors.password"
        />
        <small v-if="isRegister">Mindestens 8 Zeichen</small>
        <span v-if="errors.password" class="field-error" data-test="error-password">
          {{ errors.password }}
        </span>
      </label>

      <label v-if="isRegister">
        Passwort wiederholen
        <input
          v-model="form.passwordRepeat"
          type="password"
          name="passwordRepeat"
          autocomplete="new-password"
          required
          :aria-invalid="!!errors.passwordRepeat"
        />
        <span v-if="errors.passwordRepeat" class="field-error" data-test="error-passwordRepeat">
          {{ errors.passwordRepeat }}
        </span>
      </label>

      <p v-if="message" class="status error" role="alert" data-test="message">{{ message }}</p>

      <button type="submit" :disabled="busy">
        {{ isRegister ? 'Konto erstellen' : 'Anmelden' }}
      </button>
    </form>

    <div class="actions">
      <RouterLink v-if="isRegister" to="/anmelden">Schon ein Konto? Anmelden</RouterLink>
      <RouterLink v-else to="/registrieren" data-test="to-register">Konto erstellen</RouterLink>
      <RouterLink to="/belege/neu?typ=allgemein" class="button secondary" data-test="guest">
        Als Gast fortfahren
      </RouterLink>
    </div>
  </main>
</template>

<style scoped>
.auth-form {
  max-width: 420px;
}

.actions {
  align-items: center;
  margin-top: 1.5rem;
}
</style>
