<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { deleteLogo, fetchLogo, fetchProfile, saveProfile, uploadLogo } from '@/api/company'
import { ValidationError } from '@/api/http'
import FormField from '@/components/FormField.vue'
import { focusFirstError } from '@/utils/focus'

// UC-02: Firmendaten, Nummernkreis und optionales Logo
const route = useRoute()
const router = useRouter()
const isFirstSetup = route.query.neu === '1' // direkt nach der Registrierung

const form = reactive({
  companyName: '',
  ownerName: '',
  address: '',
  taxNumber: '',
  numberPrefix: 'EB',
  nextNumber: 1,
})
const errors = ref<Record<string, string>>({})
const message = ref<string | null>(null)
const saved = ref(false) // Farbe der Meldung: Erfolg oder Fehler
const loading = ref(true)
const saving = ref(false)
const hasLogo = ref(false)
const logoFile = ref<File | null>(null)
const logoPreview = ref<string | null>(null)
const removeLogo = ref(false)
const year = new Date().getFullYear()

function showPreview(blob: Blob | null) {
  if (logoPreview.value) URL.revokeObjectURL(logoPreview.value)
  logoPreview.value = blob ? URL.createObjectURL(blob) : null
}

onMounted(async () => {
  try {
    const profile = await fetchProfile()
    if (profile) {
      Object.assign(form, {
        ...profile,
        ownerName: profile.ownerName ?? '',
        taxNumber: profile.taxNumber ?? '',
      })
      hasLogo.value = !!profile.hasLogo
      if (profile.hasLogo) showPreview(await fetchLogo())
    }
  } catch {
    message.value = 'Die Firmendaten konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
})

onUnmounted(() => showPreview(null))

function chooseLogo(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  errors.value = { ...errors.value, logo: '' }
  // Gleiche Regel wie im Backend (UC-02, 5a), damit die Meldung sofort kommt
  if (file && (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 1024 * 1024)) {
    errors.value = {
      ...errors.value,
      logo: 'Das Logo muss ein PNG- oder JPG-Bild mit höchstens 1 MB sein.',
    }
    return
  }
  logoFile.value = file
  removeLogo.value = false
  showPreview(file)
}

function dropLogo() {
  logoFile.value = null
  removeLogo.value = true
  showPreview(null)
}

async function save() {
  errors.value = {}
  message.value = null
  saved.value = false
  saving.value = true
  try {
    await saveProfile({ ...form, nextNumber: Number(form.nextNumber) })
    if (logoFile.value) await uploadLogo(logoFile.value)
    else if (removeLogo.value && hasLogo.value) await deleteLogo()
    hasLogo.value = !!logoPreview.value
    logoFile.value = null
    removeLogo.value = false
    if (isFirstSetup) {
      const next = route.query.weiter
      await router.push(typeof next === 'string' && next.startsWith('/') ? next : '/belege')
      return
    }
    message.value = 'Firmendaten gespeichert.'
    saved.value = true
  } catch (e) {
    if (e instanceof ValidationError) {
      errors.value = e.fieldErrors
      focusFirstError()
    } else message.value = 'Speichern fehlgeschlagen, bitte erneut versuchen.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="container narrow">
    <div class="page-head">
      <div>
        <h1>Firmendaten</h1>
        <p class="lead">
          Name und Anschrift erscheinen auf jedem gespeicherten Beleg. Spätere Änderungen gelten nur
          für neue Belege.
        </p>
      </div>
    </div>
    <p v-if="isFirstSetup" class="status" data-test="first-setup">
      Willkommen! Hinterlege zuerst deine Firmendaten, danach kannst du Belege speichern.
    </p>
    <p v-if="loading" class="status loading" role="status" data-test="loading">
      Firmendaten werden geladen …
    </p>

    <form v-else class="form" @submit.prevent="save">
      <section class="card form-section two">
        <h2>Firma</h2>
        <FormField label="Firmenname" name="companyName" :error="errors.companyName">
          <input
            v-model="form.companyName"
            name="companyName"
            required
            maxlength="200"
            :aria-invalid="!!errors.companyName"
          />
        </FormField>
        <FormField label="Inhaber (optional)" name="ownerName">
          <input v-model="form.ownerName" name="ownerName" maxlength="200" />
        </FormField>
        <FormField
          class="wide"
          label="Anschrift"
          name="address"
          hint="Straße, PLZ und Ort, gern in mehreren Zeilen"
          :error="errors.address"
        >
          <textarea
            v-model="form.address"
            name="address"
            rows="3"
            required
            maxlength="500"
            :aria-invalid="!!errors.address"
          ></textarea>
        </FormField>
        <FormField label="Steuernummer (optional)" name="taxNumber">
          <input v-model="form.taxNumber" name="taxNumber" maxlength="50" />
        </FormField>
      </section>

      <section class="card form-section two">
        <h2>Nummernkreis</h2>
        <FormField label="Präfix" name="numberPrefix" :error="errors.numberPrefix">
          <input
            v-model="form.numberPrefix"
            name="numberPrefix"
            required
            pattern="[A-Za-z0-9]{1,10}"
            maxlength="10"
            :aria-invalid="!!errors.numberPrefix"
          />
        </FormField>
        <FormField
          :label="`Nächste Nummer in ${year}`"
          name="nextNumber"
          :error="errors.nextNumber"
        >
          <input
            v-model="form.nextNumber"
            type="number"
            name="nextNumber"
            min="1"
            step="1"
            required
            :aria-invalid="!!errors.nextNumber"
          />
        </FormField>
        <p class="wide next-number">
          <span>Nächster Beleg</span>
          <strong
            >{{ form.numberPrefix }}-{{ year }}-{{
              String(form.nextNumber).padStart(4, '0')
            }}</strong
          >
        </p>
        <p class="wide hint">Am 1. Januar beginnt die Zählung wieder bei 1.</p>
      </section>

      <section class="card form-section">
        <h2>Logo</h2>
        <div v-if="logoPreview" class="logo-preview">
          <img :src="logoPreview" alt="Vorschau des Logos" data-test="logo-preview" />
          <button type="button" class="button secondary remove" @click="dropLogo">
            Logo entfernen
          </button>
        </div>
        <FormField
          label="Bilddatei (optional)"
          name="logo"
          hint="PNG oder JPG, höchstens 1 MB. Ein Eigenbeleg braucht kein Logo."
          :error="errors.logo"
        >
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg"
            :aria-invalid="!!errors.logo"
            @change="chooseLogo"
          />
        </FormField>
      </section>

      <p
        v-if="message"
        :class="['status', saved ? 'success' : 'error']"
        role="status"
        data-test="message"
      >
        {{ message }}
      </p>

      <div class="form-footer">
        <button type="submit" class="button" :disabled="saving" :aria-busy="saving">
          Speichern
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.next-number {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  padding: 14px 16px;
  border-radius: var(--radius-field);
  background: var(--band);
  color: var(--text-2);
}

.next-number strong {
  color: var(--text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.next-number + .hint {
  margin-top: -8px;
  padding-left: 16px;
}

.logo-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

/* Papier: Logos sind für hellen Grund gemacht */
.logo-preview img {
  max-width: 200px;
  max-height: 80px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: #fcfcfa;
}
</style>
