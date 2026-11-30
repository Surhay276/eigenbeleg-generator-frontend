<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { deleteReceipt, fetchReceipt, fetchReceiptPdf } from '@/api/receipts'
import { ApiError } from '@/api/http'
import type { Receipt } from '@/types/receipt'
import { saveFile } from '@/utils/download'
import {
  formatCents,
  formatDate,
  paymentMethodLabel,
  receiptTypeLabel,
  vatRateText,
} from '@/utils/format'

// UC-06 Details, UC-07 PDF, UC-08 Bearbeiten, UC-09 Löschen
const props = defineProps<{ id: string }>()
const router = useRouter()

const receipt = ref<Receipt | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const actionError = ref<string | null>(null)
const confirmDelete = ref(false)
// Meldung des Formulars, mitgegeben über router.push({ state })
const notice = window.history.state as { saved?: string; updated?: boolean } | null

onMounted(async () => {
  try {
    receipt.value = await fetchReceipt(props.id)
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 404
        ? 'Beleg nicht gefunden.'
        : 'Der Beleg konnte nicht geladen werden.'
  } finally {
    loading.value = false
  }
})

async function downloadPdf() {
  actionError.value = null
  try {
    saveFile(await fetchReceiptPdf(props.id), `${receipt.value!.number}.pdf`)
  } catch {
    actionError.value = 'PDF konnte nicht erstellt werden.'
  }
}

async function remove() {
  actionError.value = null
  try {
    await deleteReceipt(props.id)
    await router.push({ name: 'receipts', state: { deleted: receipt.value!.number } })
  } catch {
    actionError.value = 'Löschen fehlgeschlagen, bitte erneut versuchen.'
  }
}
</script>

<template>
  <main class="container">
    <RouterLink to="/belege" class="back">← Meine Belege</RouterLink>
    <p v-if="loading" class="status" data-test="loading">Beleg wird geladen …</p>
    <div v-else-if="error" class="status error" role="alert" data-test="error">
      <p>{{ error }}</p>
      <RouterLink to="/belege">Zum Belegverlauf</RouterLink>
    </div>

    <template v-else-if="receipt">
      <h1>{{ receipt.type === 'ANKAUF' ? 'Ankaufbeleg' : 'Eigenbeleg' }} {{ receipt.number }}</h1>
      <p v-if="notice?.saved" class="status success" role="status" data-test="saved">
        Beleg {{ notice.saved }} gespeichert.
      </p>
      <p v-if="notice?.updated" class="status success" role="status" data-test="updated">
        Änderungen gespeichert.
      </p>
      <p v-if="receipt.type === 'ANKAUF'" class="status" data-test="sign-hint">
        Drucke das PDF aus und lass es vom Verkäufer unterschreiben.
      </p>

      <dl class="details">
        <dt>Belegart</dt>
        <dd>{{ receiptTypeLabel[receipt.type] }}</dd>
        <dt>Aussteller</dt>
        <dd class="multiline">{{ receipt.issuerName }}<br />{{ receipt.issuerAddress }}</dd>
        <dt>{{ receipt.type === 'ANKAUF' ? 'Kaufdatum' : 'Datum der Zahlung' }}</dt>
        <dd data-test="paymentDate">{{ formatDate(receipt.paymentDate) }}</dd>
        <dt>Ausstellungsdatum</dt>
        <dd>{{ formatDate(receipt.issueDate) }}</dd>
        <dt>{{ receipt.type === 'ANKAUF' ? 'Verkäufer' : 'Zahlungsempfänger' }}</dt>
        <dd>{{ receipt.payeeName }}</dd>
        <dt>Anschrift</dt>
        <dd class="multiline">{{ receipt.payeeAddress || '–' }}</dd>
        <dt>{{ receipt.type === 'ANKAUF' ? 'Gekaufter Artikel' : 'Art der Aufwendung' }}</dt>
        <dd>{{ receipt.description }}</dd>
        <dt>Betrag (brutto)</dt>
        <dd data-test="amount">{{ formatCents(receipt.amountCents) }}</dd>
        <dt>Umsatzsteuer</dt>
        <dd data-test="vat">{{ vatRateText(receipt.vatRate) }}</dd>
        <dt>Zahlungsart</dt>
        <dd>{{ paymentMethodLabel[receipt.paymentMethod] }}</dd>
        <dt>Grund für fehlenden Originalbeleg</dt>
        <dd>{{ receipt.reason }}</dd>
        <template v-if="receipt.updatedAt">
          <dt>Zuletzt bearbeitet</dt>
          <dd>{{ new Date(receipt.updatedAt).toLocaleString('de-DE') }}</dd>
        </template>
      </dl>

      <p v-if="actionError" class="status error" role="alert" data-test="action-error">
        {{ actionError }}
      </p>

      <div class="actions">
        <button type="button" class="button" data-test="pdf" @click="downloadPdf">
          PDF herunterladen
        </button>
        <RouterLink :to="`/belege/${receipt.id}/bearbeiten`" class="button secondary">
          Bearbeiten
        </RouterLink>
        <button
          type="button"
          class="button secondary"
          data-test="delete"
          @click="confirmDelete = true"
        >
          Löschen
        </button>
      </div>

      <div v-if="confirmDelete" class="status error" role="alertdialog" data-test="confirm">
        <p>
          <strong>Beleg wirklich löschen?</strong> Belege können der Aufbewahrungspflicht
          unterliegen. Das Löschen lässt sich nicht rückgängig machen.
        </p>
        <div class="actions">
          <button type="button" class="button danger" data-test="confirm-delete" @click="remove">
            Ja, löschen
          </button>
          <button type="button" class="button secondary" @click="confirmDelete = false">
            Abbrechen
          </button>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-bottom: 0.75rem;
  color: var(--accent);
  text-decoration: none;
}

.details {
  display: grid;
  grid-template-columns: minmax(160px, 260px) 1fr;
  gap: 0.5rem 1.5rem;
  margin: 1.5rem 0;
  max-width: 820px;
}

.details dt {
  color: var(--muted);
  font-weight: 600;
}

.details dd {
  margin: 0;
}

.multiline {
  white-space: pre-line;
}

@media (max-width: 560px) {
  .details {
    grid-template-columns: 1fr;
    gap: 0.15rem;
  }

  .details dd {
    margin-bottom: 0.6rem;
  }
}
</style>
