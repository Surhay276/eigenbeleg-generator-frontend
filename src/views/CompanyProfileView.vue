<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { deleteLogo, fetchLogo, fetchProfile, saveProfile, uploadLogo } from '@/api/company'
import { ValidationError } from '@/api/http'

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
  } catch (e) {
    if (e instanceof ValidationError) errors.value = e.fieldErrors
    else message.value = 'Speichern fehlgeschlagen, bitte erneut versuchen.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="container">
    <h1>Firmendaten</h1>
    <p class="hint">
      Name und Anschrift erscheinen auf jedem gespeicherten Beleg. Spätere Änderungen gelten nur für
      neue Belege.
    </p>
    <p v-if="isFirstSetup" class="status success" data-test="first-setup">
      Willkommen! Hinterlege zuerst deine Firmendaten, danach kannst du Belege speichern.
    </p>
    <p v-if="loading" class="status" data-test="loading">Firmendaten werden geladen …</p>

    <form v-else class="form" @submit.prevent="save">
      <label>
        Firmenname
        <input
          v-model="form.companyName"
          name="companyName"
          required
          maxlength="200"
          :aria-invalid="!!errors.companyName"
        />
        <span v-if="errors.companyName" class="field-error" data-test="error-companyName">
          {{ errors.companyName }}
        </span>
      </label>

      <label>
        Inhaber (optional)
        <input v-model="form.ownerName" name="ownerName" maxlength="200" />
      </label>

      <label>
        Anschrift
        <textarea
          v-model="form.address"
          name="address"
          rows="3"
          required
          maxlength="500"
          :aria-invalid="!!errors.address"
        ></textarea>
        <small>Straße, PLZ und Ort, gern in mehreren Zeilen</small>
        <span v-if="errors.address" class="field-error" data-test="error-address">
          {{ errors.address }}
        </span>
      </label>

      <label>
        Steuernummer (optional)
        <input v-model="form.taxNumber" name="taxNumber" maxlength="50" />
      </label>

      <fieldset class="number-range">
        <legend>Nummernkreis</legend>
        <label>
          Präfix
          <input
            v-model="form.numberPrefix"
            name="numberPrefix"
            required
            pattern="[A-Za-z0-9]{1,10}"
            maxlength="10"
            :aria-invalid="!!errors.numberPrefix"
          />
          <span v-if="errors.numberPrefix" class="field-error">{{ errors.numberPrefix }}</span>
        </label>
        <label>
          Nächste Nummer in {{ year }}
          <input
            v-model="form.nextNumber"
            type="number"
            name="nextNumber"
            min="1"
            step="1"
            required
            :aria-invalid="!!errors.nextNumber"
          />
          <span v-if="errors.nextNumber" class="field-error" data-test="error-nextNumber">
            {{ errors.nextNumber }}
          </span>
        </label>
        <small>
          Nächster Beleg: {{ form.numberPrefix }}-{{ year }}-{{
            String(form.nextNumber).padStart(4, '0')
          }}. Am 1. Januar beginnt die Zählung wieder bei 1.
        </small>
      </fieldset>

      <label>
        Logo (optional)
        <input type="file" name="logo" accept="image/png,image/jpeg" @change="chooseLogo" />
        <small>PNG oder JPG, höchstens 1 MB. Ein Eigenbeleg braucht kein Logo.</small>
        <span v-if="errors.logo" class="field-error" data-test="error-logo">{{ errors.logo }}</span>
      </label>
      <div v-if="logoPreview" class="logo-preview">
        <img :src="logoPreview" alt="Vorschau des Logos" data-test="logo-preview" />
        <button type="button" class="button secondary" @click="dropLogo">Logo entfernen</button>
      </div>

      <p v-if="message" class="status" role="status" data-test="message">{{ message }}</p>

      <button type="submit" :disabled="saving">Speichern</button>
    </form>
  </main>
</template>

<style scoped>
.number-range {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0.75rem 1rem 1rem;
}

.number-range legend {
  font-weight: 600;
  padding: 0 0.25rem;
}

.number-range small {
  grid-column: 1 / -1;
}

.logo-preview {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.logo-preview img {
  max-width: 200px;
  max-height: 80px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: #fff;
  padding: 0.25rem;
}
</style>
