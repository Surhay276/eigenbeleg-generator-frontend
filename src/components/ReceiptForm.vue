<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { createGuestPdf, createReceipt, fetchReceipt, updateReceipt } from '@/api/receipts'
import { ValidationError } from '@/api/http'
import { fetchProfile } from '@/api/company'
import { auth } from '@/auth'
import type { PaymentMethod, ReceiptInput, ReceiptType, VatRate } from '@/types/receipt'
import {
  centsToEuroInput,
  paymentMethodLabel,
  parseEuroToCents,
  vatRateLabel,
} from '@/utils/format'
import { saveFile } from '@/utils/download'

// UC-03 und UC-04: Nutzer speichern den Beleg, Gäste erhalten nur das PDF; mit id bearbeitet das Formular (UC-08)
const props = withDefaults(defineProps<{ type?: ReceiptType; id?: string }>(), {
  type: 'ALLGEMEIN',
  id: undefined,
})
const router = useRouter()

const receiptType = ref<ReceiptType>(props.type)
const isPurchase = computed(() => receiptType.value === 'ANKAUF')
const isGuest = computed(() => !auth.session)
const isEdit = !!props.id
// Heutiges Datum in der Zeitzone des Browsers als "JJJJ-MM-TT" (schwedisches Format ist ISO)
const today = new Date().toLocaleDateString('sv-SE')

// Vorbelegungen laut UC-03 (19 %, bar) und UC-04 (ohne USt, Grund vorausgefüllt)
const form = reactive({
  paymentDate: '',
  issueDate: today,
  payeeName: '',
  payeeAddress: '',
  description: '',
  amount: '',
  vatRate: (isPurchase.value ? 'OHNE_UST' : 'REGELSATZ_19') as VatRate,
  reason: isPurchase.value ? 'Ankauf von Privatperson ohne Rechnung' : '',
  paymentMethod: 'BAR' as PaymentMethod,
  // nur für Gäste
  issuerName: '',
  issuerAddress: '',
  number: '',
})
const logo = ref<File | null>(null)

const errors = ref<Record<string, string>>({})
const saveError = ref<string | null>(null)
const saving = ref(false)
const loading = ref(isEdit)
const profileMissing = ref(false)
const guestDone = ref(false)

// UC-03, 5c: Eingaben überstehen das Anmelden oder Registrieren zwischendurch
const draftKey = `beleg-entwurf-${props.type}`
if (!isEdit) {
  try {
    Object.assign(form, JSON.parse(sessionStorage.getItem(draftKey) ?? '{}'))
  } catch {
    // kein oder kaputter Entwurf
  }
  watch(form, () => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(form))
    } catch {
      // ohne Speicher geht nur der Entwurf verloren
    }
  })
}

onMounted(async () => {
  try {
    if (isEdit) {
      const receipt = await fetchReceipt(props.id!)
      receiptType.value = receipt.type
      Object.assign(form, {
        ...receipt,
        payeeAddress: receipt.payeeAddress ?? '',
        amount: centsToEuroInput(receipt.amountCents),
      })
    } else if (!isGuest.value) {
      // UC-02, 6a: ohne Firmendaten kann der Beleg nicht gespeichert werden
      profileMissing.value = (await fetchProfile()) === null
    }
  } catch {
    saveError.value = 'Die Daten konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
})

const labels = computed(() =>
  isPurchase.value
    ? {
        title: isEdit ? 'Ankaufbeleg bearbeiten' : 'Neuer Ankaufbeleg',
        paymentDate: 'Kaufdatum',
        payeeName: 'Name des Verkäufers',
        payeeNameHelp: 'Von wem hast du die Ware gekauft?',
        payeeAddress: 'Anschrift des Verkäufers',
        description: 'Gekaufter Artikel',
        descriptionHelp: 'Möglichst mit Modell oder Seriennummer',
        amount: 'Kaufpreis (brutto, in Euro)',
      }
    : {
        title: isEdit ? 'Eigenbeleg bearbeiten' : 'Neuer Eigenbeleg',
        paymentDate: 'Datum der Zahlung',
        payeeName: 'Zahlungsempfänger',
        payeeNameHelp: 'Wer hat das Geld bekommen?',
        payeeAddress: 'Anschrift des Empfängers (empfohlen)',
        description: 'Art der Aufwendung',
        descriptionHelp: 'Wofür war die Zahlung, z. B. Parkgebühr Kundentermin?',
        amount: 'Betrag (brutto, in Euro)',
      },
)

function chooseLogo(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  const valid =
    !file || (['image/png', 'image/jpeg'].includes(file.type) && file.size <= 1024 * 1024)
  errors.value = {
    ...errors.value,
    logo: valid ? '' : 'Das Logo muss ein PNG- oder JPG-Bild mit höchstens 1 MB sein.',
  }
  logo.value = valid ? file : null
}

async function save() {
  errors.value = {}
  saveError.value = null
  guestDone.value = false

  const amountCents = parseEuroToCents(form.amount)
  if (amountCents === null || amountCents <= 0) {
    errors.value = { amountCents: 'Bitte einen Betrag größer als 0 eingeben, z. B. 4,50.' }
    return
  }
  const input: ReceiptInput = {
    type: receiptType.value,
    paymentDate: form.paymentDate,
    issueDate: form.issueDate,
    payeeName: form.payeeName,
    payeeAddress: form.payeeAddress.trim() || null,
    description: form.description,
    amountCents,
    vatRate: form.vatRate,
    reason: form.reason,
    paymentMethod: form.paymentMethod,
  }

  saving.value = true
  try {
    if (isEdit) {
      await updateReceipt(props.id!, input)
      await router.push({ name: 'receipt', params: { id: props.id }, state: { updated: true } })
    } else if (isGuest.value) {
      const pdf = await createGuestPdf(
        {
          ...input,
          issuerName: form.issuerName,
          issuerAddress: form.issuerAddress,
          number: form.number.trim() || null,
        },
        logo.value,
      )
      saveFile(pdf, `Eigenbeleg-${form.issueDate}.pdf`)
      guestDone.value = true
    } else {
      const saved = await createReceipt(input)
      sessionStorage.removeItem(draftKey)
      // Detailansicht des neuen Belegs mit Erfolgsmeldung (UC-03, Schritt 6)
      await router.push({
        name: 'receipt',
        params: { id: saved.id },
        state: { saved: saved.number },
      })
    }
  } catch (e) {
    if (e instanceof ValidationError) {
      errors.value = e.fieldErrors
      profileMissing.value = !!e.fieldErrors.profile
    } else {
      // Eingaben bleiben erhalten (UC-03, 5a)
      saveError.value = isGuest.value
        ? 'PDF konnte nicht erstellt werden.'
        : 'Speichern fehlgeschlagen, bitte erneut versuchen.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="container">
    <RouterLink v-if="!isGuest" to="/belege" class="back">← Meine Belege</RouterLink>
    <h1>{{ labels.title }}</h1>

    <nav v-if="!isEdit" class="type-switch" aria-label="Belegart">
      <RouterLink to="/belege/neu?typ=allgemein" :class="{ active: !isPurchase }">
        Allgemeiner Eigenbeleg
      </RouterLink>
      <RouterLink to="/belege/neu?typ=ankauf" :class="{ active: isPurchase }">
        Ankauf von Privat
      </RouterLink>
    </nav>

    <p v-if="isGuest" class="status" data-test="guest-hint">
      Du nutzt die Seite als Gast. Der Beleg wird nicht gespeichert und erscheint in keinem Verlauf.
      <RouterLink to="/anmelden?weiter=/belege/neu">Melde dich an</RouterLink> oder
      <RouterLink to="/registrieren">registriere dich</RouterLink>, um Belege zu speichern.
    </p>
    <p v-if="profileMissing" class="status error" role="alert" data-test="profile-missing">
      Bevor du Belege speichern kannst, hinterlege bitte deine
      <RouterLink
        :to="`/einstellungen/firma?weiter=/belege/neu?typ=${isPurchase ? 'ankauf' : 'allgemein'}`"
      >
        Firmendaten</RouterLink
      >.
    </p>
    <p v-if="loading" class="status" data-test="loading">Wird geladen …</p>

    <form v-else class="form" @submit.prevent="save">
      <template v-if="isGuest">
        <label>
          Name des Ausstellers
          <input
            v-model="form.issuerName"
            name="issuerName"
            required
            maxlength="200"
            :aria-invalid="!!errors.issuerName"
          />
          <small>Du oder deine Firma, erscheint oben auf dem PDF</small>
          <span v-if="errors.issuerName" class="field-error" data-test="error-issuerName">
            {{ errors.issuerName }}
          </span>
        </label>
        <label>
          Anschrift des Ausstellers
          <textarea
            v-model="form.issuerAddress"
            name="issuerAddress"
            rows="2"
            required
            maxlength="500"
            :aria-invalid="!!errors.issuerAddress"
          ></textarea>
          <span v-if="errors.issuerAddress" class="field-error" data-test="error-issuerAddress">
            {{ errors.issuerAddress }}
          </span>
        </label>
        <label>
          Belegnummer (optional)
          <input v-model="form.number" name="number" maxlength="30" placeholder="EB-2026-0001" />
          <small>Leer lassen, wenn das PDF keine Nummer tragen soll</small>
          <span v-if="errors.number" class="field-error">{{ errors.number }}</span>
        </label>
      </template>

      <label>
        {{ labels.paymentDate }}
        <input
          v-model="form.paymentDate"
          type="date"
          name="paymentDate"
          required
          :max="today"
          :aria-invalid="!!errors.paymentDate"
        />
        <small>Wann wurde bezahlt? Darf nicht in der Zukunft liegen.</small>
        <span v-if="errors.paymentDate" class="field-error" data-test="error-paymentDate">
          {{ errors.paymentDate }}
        </span>
      </label>

      <label>
        Ausstellungsdatum
        <input
          v-model="form.issueDate"
          type="date"
          name="issueDate"
          required
          :aria-invalid="!!errors.issueDate"
        />
        <small>Wann stellst du den Eigenbeleg aus? Meist heute.</small>
        <span v-if="errors.issueDate" class="field-error" data-test="error-issueDate">
          {{ errors.issueDate }}
        </span>
      </label>

      <label>
        {{ labels.payeeName }}
        <input
          v-model="form.payeeName"
          name="payeeName"
          required
          maxlength="200"
          :aria-invalid="!!errors.payeeName"
        />
        <small>{{ labels.payeeNameHelp }}</small>
        <span v-if="errors.payeeName" class="field-error" data-test="error-payeeName">
          {{ errors.payeeName }}
        </span>
      </label>

      <label>
        {{ labels.payeeAddress }}
        <textarea
          v-model="form.payeeAddress"
          name="payeeAddress"
          rows="2"
          maxlength="500"
          :required="isPurchase"
          :aria-invalid="!!errors.payeeAddress"
        ></textarea>
        <small>Straße, PLZ und Ort</small>
        <span v-if="errors.payeeAddress" class="field-error" data-test="error-payeeAddress">
          {{ errors.payeeAddress }}
        </span>
      </label>

      <label>
        {{ labels.description }}
        <input
          v-model="form.description"
          name="description"
          required
          maxlength="500"
          :aria-invalid="!!errors.description"
        />
        <small>{{ labels.descriptionHelp }}</small>
        <span v-if="errors.description" class="field-error" data-test="error-description">
          {{ errors.description }}
        </span>
      </label>

      <label>
        {{ labels.amount }}
        <input
          v-model="form.amount"
          name="amount"
          inputmode="decimal"
          placeholder="4,50"
          required
          :aria-invalid="!!errors.amountCents"
        />
        <small>Der Betrag, der tatsächlich bezahlt wurde</small>
        <span v-if="errors.amountCents" class="field-error" data-test="error-amountCents">
          {{ errors.amountCents }}
        </span>
      </label>

      <label>
        Umsatzsteuer
        <select v-model="form.vatRate" name="vatRate" :aria-invalid="!!errors.vatRate">
          <option v-for="(label, value) in vatRateLabel" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
        <small v-if="isPurchase && form.vatRate !== 'OHNE_UST'" data-test="vat-hint">
          Bei Privatpersonen fällt in der Regel keine Umsatzsteuer an.
        </small>
        <small v-else>Im Betrag enthaltene Umsatzsteuer</small>
        <span v-if="errors.vatRate" class="field-error">{{ errors.vatRate }}</span>
      </label>

      <label>
        Grund für den fehlenden Originalbeleg
        <textarea
          v-model="form.reason"
          name="reason"
          rows="2"
          required
          maxlength="500"
          placeholder="Warum gibt es keine Quittung?"
          :aria-invalid="!!errors.reason"
        ></textarea>
        <small>Z. B. „Parkautomat gab keine Quittung aus“</small>
        <span v-if="errors.reason" class="field-error" data-test="error-reason">
          {{ errors.reason }}
        </span>
      </label>

      <label>
        Zahlungsart
        <select
          v-model="form.paymentMethod"
          name="paymentMethod"
          :aria-invalid="!!errors.paymentMethod"
        >
          <option v-for="(label, value) in paymentMethodLabel" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
        <span v-if="errors.paymentMethod" class="field-error">{{ errors.paymentMethod }}</span>
      </label>

      <label v-if="isGuest">
        Logo (optional)
        <input type="file" name="logo" accept="image/png,image/jpeg" @change="chooseLogo" />
        <small>PNG oder JPG, höchstens 1 MB. Wird nicht gespeichert.</small>
        <span v-if="errors.logo" class="field-error" data-test="error-logo">{{ errors.logo }}</span>
      </label>

      <p v-if="saveError" class="status error" role="alert" data-test="save-error">
        {{ saveError }}
      </p>
      <p v-if="guestDone" class="status success" role="status" data-test="guest-done">
        PDF erstellt, nicht gespeichert.
        <template v-if="isPurchase"
          >Drucke es aus und lass es vom Verkäufer unterschreiben.</template
        >
        <RouterLink to="/registrieren">Konto anlegen</RouterLink>, um Belege künftig zu speichern.
      </p>

      <button type="submit" :disabled="saving || profileMissing">
        <template v-if="saving">{{
          isGuest ? 'PDF wird erstellt …' : 'Wird gespeichert …'
        }}</template>
        <template v-else>{{ isGuest ? 'PDF erstellen' : 'Beleg speichern' }}</template>
      </button>
      <p v-if="saving" class="hint" data-test="saving">
        Beim ersten Aufruf kann das bis zu einer Minute dauern.
      </p>
    </form>
  </main>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-bottom: 0.75rem;
  color: var(--accent);
  text-decoration: none;
}

.type-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.75rem 0;
}

.type-switch a {
  padding: 0.35rem 0.8rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--text);
  text-decoration: none;
}

.type-switch a.active {
  border-color: var(--accent);
  color: var(--accent);
  font-weight: 600;
}
</style>
