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
import { focusFirstError } from '@/utils/focus'
import AppIcon from '@/components/AppIcon.vue'
import FormField from '@/components/FormField.vue'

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
        payee: 'Verkäufer',
        purpose: 'Artikel',
        payment: 'Kauf',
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
        payee: 'Empfänger',
        purpose: 'Aufwendung',
        payment: 'Zahlung',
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
    focusFirstError()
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
      focusFirstError()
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
  <main class="container narrow">
    <RouterLink v-if="!isGuest" to="/belege" class="back"
      ><AppIcon name="back" />Meine Belege</RouterLink
    >
    <div class="page-head">
      <div>
        <h1>{{ labels.title }}</h1>
      </div>
      <nav v-if="!isEdit" class="type-switch" aria-label="Belegart">
        <RouterLink to="/belege/neu?typ=allgemein" :class="{ active: !isPurchase }">
          Allgemeiner Eigenbeleg
        </RouterLink>
        <RouterLink to="/belege/neu?typ=ankauf" :class="{ active: isPurchase }">
          Ankauf von Privat
        </RouterLink>
      </nav>
    </div>

    <p v-if="isGuest" class="status" data-test="guest-hint">
      <span>
        Du nutzt die Seite als Gast. Der Beleg wird nicht gespeichert und erscheint in keinem
        Verlauf.
        <RouterLink to="/anmelden?weiter=/belege/neu">Melde dich an</RouterLink> oder
        <RouterLink to="/registrieren">registriere dich</RouterLink>, um Belege zu speichern.
      </span>
    </p>
    <p v-if="profileMissing" class="status error" role="alert" data-test="profile-missing">
      <span>
        Bevor du Belege speichern kannst, hinterlege bitte deine
        <RouterLink
          :to="`/einstellungen/firma?weiter=/belege/neu?typ=${isPurchase ? 'ankauf' : 'allgemein'}`"
        >
          Firmendaten</RouterLink
        >.
      </span>
    </p>
    <p v-if="loading" class="status loading" role="status" data-test="loading">Wird geladen …</p>

    <form v-else class="form" @submit.prevent="save">
      <section v-if="isGuest" class="card form-section two">
        <h2>Aussteller</h2>
        <FormField
          label="Name des Ausstellers"
          name="issuerName"
          hint="Du oder deine Firma, erscheint oben auf dem PDF"
          :error="errors.issuerName"
        >
          <input
            v-model="form.issuerName"
            name="issuerName"
            required
            maxlength="200"
            :aria-invalid="!!errors.issuerName"
          />
        </FormField>
        <FormField
          label="Belegnummer (optional)"
          name="number"
          hint="Leer lassen, wenn das PDF keine Nummer tragen soll"
          :error="errors.number"
        >
          <input
            v-model="form.number"
            name="number"
            maxlength="30"
            placeholder="EB-2026-0001"
            :aria-invalid="!!errors.number"
          />
        </FormField>
        <FormField
          class="wide"
          label="Anschrift des Ausstellers"
          name="issuerAddress"
          hint="Straße, PLZ und Ort"
          :error="errors.issuerAddress"
        >
          <textarea
            v-model="form.issuerAddress"
            name="issuerAddress"
            rows="2"
            maxlength="500"
            required
            :aria-invalid="!!errors.issuerAddress"
          ></textarea>
        </FormField>
        <FormField
          class="wide"
          label="Logo (optional)"
          name="logo"
          hint="PNG oder JPG, höchstens 1 MB. Wird nicht gespeichert."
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

      <section class="card form-section">
        <h2>{{ labels.payee }}</h2>
        <FormField
          :label="labels.payeeName"
          name="payeeName"
          :hint="labels.payeeNameHelp"
          :error="errors.payeeName"
        >
          <input
            v-model="form.payeeName"
            name="payeeName"
            required
            maxlength="200"
            :aria-invalid="!!errors.payeeName"
          />
        </FormField>
        <FormField
          :label="labels.payeeAddress"
          name="payeeAddress"
          hint="Straße, PLZ und Ort"
          :error="errors.payeeAddress"
        >
          <textarea
            v-model="form.payeeAddress"
            name="payeeAddress"
            rows="2"
            maxlength="500"
            :required="isPurchase"
            :aria-invalid="!!errors.payeeAddress"
          ></textarea>
        </FormField>
      </section>

      <section class="card form-section">
        <h2>{{ labels.purpose }}</h2>
        <FormField
          :label="labels.description"
          name="description"
          :hint="labels.descriptionHelp"
          :error="errors.description"
        >
          <input
            v-model="form.description"
            name="description"
            required
            maxlength="500"
            :aria-invalid="!!errors.description"
          />
        </FormField>
        <FormField
          label="Grund für den fehlenden Originalbeleg"
          name="reason"
          hint="Z. B. „Parkautomat gab keine Quittung aus“"
          :error="errors.reason"
        >
          <textarea
            v-model="form.reason"
            name="reason"
            rows="2"
            maxlength="500"
            required
            placeholder="Warum gibt es keine Quittung?"
            :aria-invalid="!!errors.reason"
          ></textarea>
        </FormField>
      </section>

      <section class="card form-section two">
        <h2>{{ labels.payment }}</h2>
        <FormField
          class="wide"
          :label="labels.amount"
          name="amountCents"
          hint="Der Betrag, der tatsächlich bezahlt wurde"
          :error="errors.amountCents"
        >
          <input
            v-model="form.amount"
            name="amount"
            class="amount"
            inputmode="decimal"
            placeholder="4,50"
            required
            :aria-invalid="!!errors.amountCents"
          />
        </FormField>
        <FormField label="Umsatzsteuer" name="vatRate" :error="errors.vatRate">
          <select v-model="form.vatRate" name="vatRate" :aria-invalid="!!errors.vatRate">
            <option v-for="(label, value) in vatRateLabel" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
          <template #hint>
            <span v-if="isPurchase && form.vatRate !== 'OHNE_UST'" data-test="vat-hint"
              >Bei Privatpersonen fällt in der Regel keine Umsatzsteuer an.</span
            >
            <template v-else>Im Betrag enthaltene Umsatzsteuer</template>
          </template>
        </FormField>
        <FormField label="Zahlungsart" name="paymentMethod" :error="errors.paymentMethod">
          <select
            v-model="form.paymentMethod"
            name="paymentMethod"
            :aria-invalid="!!errors.paymentMethod"
          >
            <option v-for="(label, value) in paymentMethodLabel" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
        </FormField>
        <FormField
          :label="labels.paymentDate"
          name="paymentDate"
          hint="Wann wurde bezahlt? Darf nicht in der Zukunft liegen."
          :error="errors.paymentDate"
        >
          <input
            v-model="form.paymentDate"
            name="paymentDate"
            type="date"
            required
            :max="today"
            :aria-invalid="!!errors.paymentDate"
          />
        </FormField>
        <FormField
          label="Ausstellungsdatum"
          name="issueDate"
          hint="Wann stellst du den Eigenbeleg aus? Meist heute."
          :error="errors.issueDate"
        >
          <input
            v-model="form.issueDate"
            name="issueDate"
            type="date"
            required
            :aria-invalid="!!errors.issueDate"
          />
        </FormField>
      </section>

      <p v-if="saveError" class="status error" role="alert" data-test="save-error">
        {{ saveError }}
      </p>
      <p v-if="guestDone" class="status success" role="status" data-test="guest-done">
        <span>
          PDF erstellt, nicht gespeichert.
          <template v-if="isPurchase"
            >Drucke es aus und lass es vom Verkäufer unterschreiben.
          </template>
          <RouterLink to="/registrieren">Konto anlegen</RouterLink>, um Belege künftig zu speichern.
        </span>
      </p>

      <div class="form-footer">
        <p v-if="saving" class="hint" data-test="saving">
          Beim ersten Aufruf kann das bis zu einer Minute dauern.
        </p>
        <button
          type="submit"
          class="button"
          :disabled="saving || profileMissing"
          :aria-busy="saving"
        >
          <template v-if="saving">{{
            isGuest ? 'PDF wird erstellt …' : 'Wird gespeichert …'
          }}</template>
          <template v-else>{{ isGuest ? 'PDF erstellen' : 'Beleg speichern' }}</template>
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
/* Umschalter: graue Spur, die gewählte Belegart hebt sich heller ab */
.type-switch {
  display: grid;
  grid-template-columns: repeat(2, auto);
  gap: 2px;
  padding: 2px;
  border-radius: var(--radius-field);
  background: var(--surface-3);
}

.type-switch a {
  display: grid;
  place-items: center;
  min-height: 44px;
  padding: 4px 14px;
  border-radius: 12px;
  color: var(--text-2);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25;
  text-align: center;
  text-decoration: none;
}

.type-switch a.active {
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  font-weight: 600;
}

/* Dunkel ist die Spur dunkler, damit die Wahl auch dort heller wirkt */
@media (prefers-color-scheme: dark) {
  .type-switch {
    background: var(--surface);
  }

  .type-switch a.active {
    background: var(--surface-3);
  }
}

@media (max-width: 640px) {
  .type-switch {
    flex: 1 1 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Der Betrag ist die wichtigste Angabe */
input.amount {
  min-height: 64px;
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
</style>
