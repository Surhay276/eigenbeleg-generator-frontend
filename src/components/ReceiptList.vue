<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import type { Receipt } from '@/types/receipt'
import {
  formatCents,
  formatDate,
  paymentMethodLabel,
  receiptTypeLabel,
  vatRateLabel,
} from '@/utils/format'

const props = defineProps<{
  receipts: Receipt[]
  /** Beleg, dessen PDF gerade erstellt wird */
  pdfBusyId?: string | null
}>()

// Die Seite lädt das PDF, damit die Liste ohne Backend testbar bleibt
const emit = defineEmits<{ pdf: [receipt: Receipt] }>()

// Neueste Zahlung zuerst; bei gleichem Datum entscheidet die Belegnummer.
const sortedReceipts = computed(() =>
  [...props.receipts].sort(
    (a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.number.localeCompare(a.number),
  ),
)

// Tabellenüberschrift, z. B. „3 Belege, Summe 189,50 €“
const summary = computed(() => {
  const count = props.receipts.length
  const totalCents = props.receipts.reduce((sum, r) => sum + r.amountCents, 0)
  return `${count} ${count === 1 ? 'Beleg' : 'Belege'}, Summe ${formatCents(totalCents)}`
})
</script>

<template>
  <section class="receipt-list">
    <p v-if="sortedReceipts.length === 0" class="empty" data-test="empty">
      Keine passenden Belege gefunden.
    </p>

    <table v-else>
      <caption>
        {{
          summary
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">Nummer</th>
          <th scope="col">Zahlung</th>
          <th scope="col">Art</th>
          <th scope="col">Empfänger / Verkäufer</th>
          <th scope="col">Beschreibung</th>
          <th scope="col">Zahlart</th>
          <th scope="col" class="amount">Betrag</th>
          <th scope="col"><span class="visually-hidden">PDF</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="receipt in sortedReceipts" :key="receipt.id" data-test="receipt-row">
          <td class="number">
            <RouterLink :to="`/belege/${receipt.id}`">{{ receipt.number }}</RouterLink>
          </td>
          <td class="date">{{ formatDate(receipt.paymentDate) }}</td>
          <td class="type">
            <span :class="['badge', receipt.type.toLowerCase()]">
              {{ receiptTypeLabel[receipt.type] }}
            </span>
          </td>
          <td class="payee">
            <span class="clip">{{ receipt.payeeName }}</span>
          </td>
          <td class="description">
            <span class="clip">{{ receipt.description }}</span>
          </td>
          <td class="method">{{ paymentMethodLabel[receipt.paymentMethod] }}</td>
          <td class="amount">
            {{ formatCents(receipt.amountCents) }}
            <small>{{ vatRateLabel[receipt.vatRate] }}</small>
          </td>
          <td class="file">
            <button
              type="button"
              class="button secondary pdf"
              :aria-label="`PDF von ${receipt.number} herunterladen`"
              :disabled="pdfBusyId === receipt.id"
              :aria-busy="pdfBusyId === receipt.id"
              @click="emit('pdf', receipt)"
            >
              <AppIcon name="download" /><span>PDF</span>
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
/* Maßgeblich ist die Breite der Liste, nicht die des Fensters: links steht am Rechner die Navigation */
.receipt-list {
  container-type: inline-size;
}

table {
  display: block;
  padding: 8px;
  border-radius: var(--radius-card);
  background: var(--surface);
}

caption {
  display: block;
  padding: 8px 8px 12px;
  color: var(--text-2);
  font-weight: 500;
  text-align: left;
}

thead {
  display: none;
}

tbody {
  display: block;
}

/* Schmal: links Name, darunter Nummer und Datum, rechts Betrag und Art, außen das PDF */
tr {
  position: relative;
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 2px 6px;
  padding: 12px 8px;
  border-radius: var(--radius-field);
}

tbody tr + tr::before {
  content: '';
  position: absolute;
  inset: 0 8px auto;
  height: 1px;
  background: var(--border);
}

td {
  padding: 0;
}

.payee {
  grid-area: 1 / 1 / 2 / 4;
  min-width: 0;
  color: var(--text);
  font-weight: 500;
}

.number {
  grid-area: 2 / 1;
}

.date {
  grid-area: 2 / 2;
}

.type {
  grid-area: 2 / 4;
  text-align: right;
}

.amount {
  grid-area: 1 / 4;
  color: var(--text);
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.file {
  grid-area: 1 / 5 / 3 / 6;
}

.amount small,
.description,
.method {
  display: none;
}

.number,
.date {
  color: var(--muted);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.number a {
  color: inherit;
  text-decoration: none;
}

/* Die ganze Zeile führt zum Beleg (UC-05, Schritt 5) */
.number a::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius-field);
}

.number a:focus-visible {
  box-shadow: none;
}

.number a:focus-visible::after {
  box-shadow: inset 0 0 0 2px var(--accent);
}

.clip {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

small {
  display: block;
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1rem;
}

.pdf {
  position: relative; /* liegt über der Fläche, die zum Beleg führt */
  min-height: 44px;
  min-width: 44px;
  padding: 0;
  font-size: 0.875rem;
}

.pdf span {
  display: none;
}

@media (hover: hover) {
  tbody tr:hover {
    background: var(--surface-2);
  }
}

tbody tr:active:not(:has(button:active)) {
  background: var(--surface-3);
}

@container (max-width: 340px) {
  .date {
    grid-area: 3 / 1 / 4 / 4;
  }
}

@container (min-width: 700px) {
  table {
    display: table;
    width: 100%;
    padding: 0 8px 8px;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font-size: 0.875rem;
    line-height: 1.25rem;
  }

  caption {
    display: table-caption;
    padding: 0 0 12px;
    font-size: 1rem;
  }

  thead {
    display: table-header-group;
  }

  tbody {
    display: table-row-group;
  }

  tr {
    display: table-row;
  }

  /* im Tabellenlayout würde die Linie zu einer eigenen Zelle und verschöbe die Spalten */
  tbody tr + tr::before {
    display: none;
  }

  tbody tr:not(:last-child) td {
    border-bottom: 1px solid var(--border);
  }

  :is(th, td) {
    padding: 10px 12px;
    text-align: left;
    vertical-align: middle;
  }

  th {
    height: 44px;
    border-bottom: 1px solid var(--border);
    color: var(--muted);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1rem;
  }

  td {
    color: var(--text-2);
  }

  tbody tr:last-child td:first-child {
    border-bottom-left-radius: var(--radius-field);
  }

  tbody tr:last-child td:last-child {
    border-bottom-right-radius: var(--radius-field);
  }

  /* Namen laufen über höchstens zwei Zeilen, der volle Text steht in der Detailansicht */
  span.clip {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow-wrap: anywhere;
    white-space: normal;
  }

  .pdf {
    padding: 0 14px;
  }

  .pdf svg {
    display: none;
  }

  .pdf span {
    display: inline;
  }

  .number a {
    color: var(--text);
    font-weight: 500;
  }

  .type {
    text-align: left;
  }

  .number,
  .date {
    color: var(--text-2);
    font-size: inherit;
  }

  :is(th, td).amount {
    text-align: right;
  }

  th.amount {
    color: var(--muted);
    font-weight: 500;
  }

  td.amount {
    color: var(--text);
  }

  .amount small {
    display: block;
  }

  .description:is(td) {
    display: none;
  }

  th:nth-child(1) {
    width: 128px;
  }

  th:nth-child(2) {
    width: 104px;
  }

  th:nth-child(3) {
    width: 106px;
  }

  th:is(:nth-child(5), :nth-child(6)) {
    display: none;
  }

  th:nth-child(7) {
    width: 108px;
  }

  th:nth-child(8) {
    width: 84px;
  }

  .file {
    text-align: right;
  }
}

@container (min-width: 860px) {
  .description:is(td),
  th:nth-child(5) {
    display: table-cell;
  }
}

@container (min-width: 1000px) {
  .method:is(td),
  th:nth-child(6) {
    display: table-cell;
    width: 112px;
  }
}
</style>
