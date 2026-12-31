<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { deleteReceipt, fetchReceipt, fetchReceiptPdf } from '@/api/receipts'
import { ApiError } from '@/api/http'
import AppIcon from '@/components/AppIcon.vue'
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
const dialog = ref<HTMLDialogElement | null>(null)
const busy = ref<'pdf' | 'delete' | null>(null)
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
  busy.value = 'pdf'
  try {
    saveFile(await fetchReceiptPdf(props.id), `${receipt.value!.number}.pdf`)
  } catch {
    actionError.value = 'PDF konnte nicht erstellt werden.'
  } finally {
    busy.value = null
  }
}

// Der Dialog des Browsers hält den Fokus fest, schließt mit Esc und gibt den Fokus danach zurück
async function askDelete() {
  confirmDelete.value = true
  await nextTick()
  dialog.value?.showModal()
}

function closeDialog() {
  dialog.value?.close()
  confirmDelete.value = false
}

async function remove() {
  actionError.value = null
  busy.value = 'delete'
  try {
    await deleteReceipt(props.id)
    await router.push({ name: 'receipts', state: { deleted: receipt.value!.number } })
  } catch {
    actionError.value = 'Löschen fehlgeschlagen, bitte erneut versuchen.'
    closeDialog()
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <main class="container narrow">
    <RouterLink to="/belege" class="back"><AppIcon name="back" />Meine Belege</RouterLink>
    <p v-if="loading" class="status loading" role="status" data-test="loading">
      Beleg wird geladen …
    </p>
    <div v-else-if="error" class="status error" role="alert" data-test="error">
      <div>
        <p>{{ error }}</p>
        <RouterLink to="/belege" class="button secondary">Zum Belegverlauf</RouterLink>
      </div>
    </div>

    <template v-else-if="receipt">
      <div class="page-head">
        <div>
          <h1>
            {{ receipt.type === 'ANKAUF' ? 'Ankaufbeleg' : 'Eigenbeleg' }} {{ receipt.number }}
          </h1>
        </div>
        <div class="actions">
          <button
            type="button"
            class="button"
            data-test="pdf"
            :disabled="busy === 'pdf'"
            :aria-busy="busy === 'pdf'"
            @click="downloadPdf"
          >
            <AppIcon name="download" />PDF herunterladen
          </button>
          <RouterLink :to="`/belege/${receipt.id}/bearbeiten`" class="button secondary">
            <AppIcon name="edit" />Bearbeiten
          </RouterLink>
          <button
            type="button"
            class="button secondary remove"
            data-test="delete"
            @click="askDelete"
          >
            <AppIcon name="trash" />Löschen
          </button>
        </div>
      </div>
      <p v-if="notice?.saved" class="status success" role="status" data-test="saved">
        Beleg {{ notice.saved }} gespeichert.
      </p>
      <p v-if="notice?.updated" class="status success" role="status" data-test="updated">
        Änderungen gespeichert.
      </p>
      <p v-if="receipt.type === 'ANKAUF'" class="status" data-test="sign-hint">
        PDF drucken und vom Verkäufer unterschreiben lassen.
      </p>
      <p v-if="actionError" class="status error" role="alert" data-test="action-error">
        {{ actionError }}
      </p>

      <article class="card">
        <header>
          <div>
            <p class="label">Betrag (brutto)</p>
            <p class="total" data-test="amount">{{ formatCents(receipt.amountCents) }}</p>
            <p class="label" data-test="vat">{{ vatRateText(receipt.vatRate) }}</p>
          </div>
          <span :class="['badge', receipt.type.toLowerCase()]">
            {{ receiptTypeLabel[receipt.type] }}
          </span>
        </header>

        <dl class="details">
          <div>
            <dt>{{ receipt.type === 'ANKAUF' ? 'Gekaufter Artikel' : 'Art der Aufwendung' }}</dt>
            <dd>{{ receipt.description }}</dd>
          </div>
          <div>
            <dt>Grund für fehlenden Originalbeleg</dt>
            <dd>{{ receipt.reason }}</dd>
          </div>
          <div>
            <dt>{{ receipt.type === 'ANKAUF' ? 'Verkäufer' : 'Zahlungsempfänger' }}</dt>
            <dd>{{ receipt.payeeName }}</dd>
          </div>
          <div>
            <dt>Anschrift</dt>
            <dd class="multiline">{{ receipt.payeeAddress || 'Nicht angegeben' }}</dd>
          </div>
          <div>
            <dt>{{ receipt.type === 'ANKAUF' ? 'Kaufdatum' : 'Datum der Zahlung' }}</dt>
            <dd data-test="paymentDate">{{ formatDate(receipt.paymentDate) }}</dd>
          </div>
          <div>
            <dt>Zahlungsart</dt>
            <dd>{{ paymentMethodLabel[receipt.paymentMethod] }}</dd>
          </div>
          <div>
            <dt>Aussteller</dt>
            <dd class="multiline">{{ receipt.issuerName }}<br />{{ receipt.issuerAddress }}</dd>
          </div>
          <div>
            <dt>Ausstellungsdatum</dt>
            <dd>{{ formatDate(receipt.issueDate) }}</dd>
          </div>
          <div v-if="receipt.updatedAt">
            <dt>Zuletzt bearbeitet</dt>
            <dd>
              {{
                new Date(receipt.updatedAt).toLocaleString('de-DE', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              }}
            </dd>
          </div>
        </dl>
      </article>

      <dialog
        v-if="confirmDelete"
        ref="dialog"
        role="alertdialog"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-text"
        data-test="confirm"
        @close="confirmDelete = false"
      >
        <h2 id="confirm-title">Beleg wirklich löschen?</h2>
        <p id="confirm-text">
          Für Belege kann eine Aufbewahrungspflicht gelten. Löschen ist endgültig.
        </p>
        <div class="dialog-actions">
          <button type="button" class="button secondary" @click="closeDialog">Abbrechen</button>
          <button
            type="button"
            class="button danger"
            data-test="confirm-delete"
            :disabled="busy === 'delete'"
            :aria-busy="busy === 'delete'"
            @click="remove"
          >
            Beleg löschen
          </button>
        </div>
      </dialog>
    </template>
  </main>
</template>

<style scoped>
.card header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: var(--card-pad);
  border-bottom: 1px solid var(--border);
}

.label,
dt {
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.43;
}

/* Der Betrag ist das Größte auf der Seite */
.total {
  margin: 2px 0;
  font-size: clamp(2rem, 1.6rem + 1.6vw, 2.5rem);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.details {
  display: grid;
  gap: 20px 24px;
  margin: var(--card-pad) 0 0;
}

dd {
  margin: 2px 0 0;
  overflow-wrap: anywhere;
}

.multiline {
  white-space: pre-line;
}

/* Handy: Hauptaktion über die ganze Breite, darunter die beiden anderen nebeneinander */
@media (max-width: 480px) {
  .actions {
    width: 100%;
  }

  .actions > .secondary {
    flex: 1 1 0;
    padding: 8px 12px;
  }
}

@media (min-width: 641px) {
  .details {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

dialog {
  width: min(420px, calc(100vw - 32px));
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: var(--radius-card);
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow-float);
}

dialog::backdrop {
  background: var(--backdrop);
}

dialog h2 {
  font-size: 1.125rem;
}

dialog p {
  margin-top: 8px;
  color: var(--text-2);
}

.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

/* Handy: Blatt am unteren Rand, in Reichweite des Daumens */
@media (max-width: 640px) {
  dialog {
    width: 100%;
    max-width: none;
    margin: auto 0 0;
    padding-bottom: calc(24px + env(safe-area-inset-bottom));
    border-width: 1px 0 0;
    border-radius: 28px 28px 0 0;
  }

  .dialog-actions > .button {
    flex: 1 1 130px;
  }
}
</style>
