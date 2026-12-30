<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { login, register } from '@/api/auth'
import { ApiError, ValidationError } from '@/api/http'
import { setSession } from '@/auth'
import FormField from '@/components/FormField.vue'
import ReceiptStage from '@/components/ReceiptStage.vue'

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
  <main class="container auth">
    <div class="column">
      <h1>{{ isRegister ? 'Konto erstellen' : 'Anmelden' }}</h1>
      <p class="lead">
        Mit Konto werden deine Belege gespeichert und erscheinen in deinem Verlauf.
      </p>

      <form class="form" @submit.prevent="submit">
        <FormField label="E-Mail" name="email" :error="errors.email">
          <input
            v-model="form.email"
            type="email"
            name="email"
            autocomplete="email"
            required
            :aria-invalid="!!errors.email"
          />
          <template #error-link>
            <RouterLink v-if="isRegister" to="/anmelden">Zur Anmeldung</RouterLink>
          </template>
        </FormField>

        <FormField
          label="Passwort"
          name="password"
          :hint="isRegister ? 'Mindestens 8 Zeichen' : undefined"
          :error="errors.password"
        >
          <input
            v-model="form.password"
            type="password"
            name="password"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            required
            :minlength="isRegister ? 8 : undefined"
            :aria-invalid="!!errors.password"
          />
        </FormField>

        <FormField
          v-if="isRegister"
          label="Passwort wiederholen"
          name="passwordRepeat"
          :error="errors.passwordRepeat"
        >
          <input
            v-model="form.passwordRepeat"
            type="password"
            name="passwordRepeat"
            autocomplete="new-password"
            required
            :aria-invalid="!!errors.passwordRepeat"
          />
        </FormField>

        <p v-if="message" class="status error" role="alert" data-test="message">{{ message }}</p>

        <button type="submit" class="button" :disabled="busy" :aria-busy="busy">
          {{ isRegister ? 'Konto erstellen' : 'Anmelden' }}
        </button>
      </form>

      <div class="others">
        <p>
          {{ isRegister ? 'Schon ein Konto?' : 'Noch kein Konto?' }}
          <RouterLink v-if="isRegister" to="/anmelden">Anmelden</RouterLink>
          <RouterLink v-else to="/registrieren" data-test="to-register">Konto erstellen</RouterLink>
        </p>
        <RouterLink to="/belege/neu?typ=allgemein" class="button secondary" data-test="guest">
          Als Gast fortfahren
        </RouterLink>
      </div>
    </div>
    <ReceiptStage class="stage" />
  </main>
</template>

<style scoped>
.column {
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
}

.form {
  gap: 16px;
  margin-top: 24px;
}

.others {
  display: grid;
  gap: 16px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-strong);
  text-align: center;
}

.others a:not(.button) {
  display: inline-block;
  padding: 10px 4px;
  font-weight: 600;
}

@media (max-width: 899.98px) {
  .stage {
    display: none;
  }
}

@media (min-width: 900px) {
  .auth {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: 48px;
    min-height: calc(100dvh - 64px);
  }

  .stage {
    height: 100%;
  }
}
</style>
