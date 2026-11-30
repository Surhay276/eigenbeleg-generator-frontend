<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import ReceiptList from '@/components/ReceiptList.vue'
import { fetchReceiptPdf, fetchReceipts } from '@/api/receipts'
import type { Receipt } from '@/types/receipt'
import { saveFile } from '@/utils/download'

// UC-05 Belegverlauf, UC-10 Suchen und Filtern
const receipts = ref<Receipt[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const pdfError = ref<string | null>(null)
// Meldung der vorherigen Seite, mitgegeben über router.push({ state })
const notice = (window.history.state as { deleted?: string } | null)?.deleted

const filter = reactive({ search: '', type: '', from: '', to: '' })
const filterActive = computed(() => Object.values(filter).some((v) => v !== ''))

const filtered = computed(() => {
  const search = filter.search.trim().toLowerCase()
  return receipts.value.filter(
    (r) =>
      (!search ||
        [r.number, r.payeeName, r.description].some((text) =>
          text.toLowerCase().includes(search),
        )) &&
      (!filter.type || r.type === filter.type) &&
      (!filter.from || r.paymentDate >= filter.from) &&
      (!filter.to || r.paymentDate <= filter.to),
  )
})

async function loadReceipts() {
  loading.value = true
  error.value = null
  try {
    receipts.value = await fetchReceipts()
  } catch {
    error.value = 'Die Belege konnten nicht geladen werden. Bitte versuche es erneut.'
  } finally {
    loading.value = false
  }
}

async function downloadPdf(receipt: Receipt) {
  pdfError.value = null
  try {
    saveFile(await fetchReceiptPdf(receipt.id), `${receipt.number}.pdf`)
  } catch {
    pdfError.value = 'PDF konnte nicht erstellt werden.'
  }
}

onMounted(loadReceipts)
</script>

<template>
  <main class="container">
    <h1>Meine Belege</h1>
    <nav class="actions" aria-label="Neuer Beleg">
      <RouterLink class="button" to="/belege/neu?typ=allgemein">Neuer Eigenbeleg</RouterLink>
      <RouterLink class="button" to="/belege/neu?typ=ankauf">Neuer Ankaufbeleg</RouterLink>
    </nav>
    <p v-if="notice" class="status success" role="status" data-test="notice">
      Beleg {{ notice }} gelöscht.
    </p>
    <p v-if="pdfError" class="status error" role="alert">{{ pdfError }}</p>

    <p v-if="loading" class="status" data-test="loading">
      Belege werden geladen … Beim ersten Aufruf kann das bis zu einer Minute dauern.
    </p>
    <div v-else-if="error" class="status error" role="alert" data-test="error">
      <p>{{ error }}</p>
      <button type="button" @click="loadReceipts">Erneut laden</button>
    </div>
    <p v-else-if="receipts.length === 0" class="empty" data-test="empty">
      Noch keine Belege –
      <RouterLink to="/belege/neu?typ=allgemein">lege deinen ersten Eigenbeleg an</RouterLink>.
    </p>
    <template v-else>
      <form class="filters" role="search" @submit.prevent>
        <label>
          Suche
          <input
            v-model="filter.search"
            type="search"
            name="search"
            placeholder="Nummer, Empfänger oder Beschreibung"
          />
        </label>
        <label>
          Belegart
          <select v-model="filter.type" name="type">
            <option value="">Alle</option>
            <option value="ALLGEMEIN">Allgemein</option>
            <option value="ANKAUF">Ankauf</option>
          </select>
        </label>
        <label>
          Von
          <input v-model="filter.from" type="date" name="from" />
        </label>
        <label>
          Bis
          <input v-model="filter.to" type="date" name="to" />
        </label>
      </form>
      <p v-if="filterActive" class="hint" role="status" data-test="hits">
        {{ filtered.length }} Treffer
      </p>
      <ReceiptList :receipts="filtered" @pdf="downloadPdf" />
    </template>
  </main>
</template>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr);
  gap: 0.75rem;
  margin: 1rem 0;
}

.filters label {
  display: grid;
  gap: 0.25rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--muted);
}

.filters input,
.filters select {
  font: inherit;
  padding: 0.4rem 0.5rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
}

@media (max-width: 720px) {
  .filters {
    grid-template-columns: 1fr 1fr;
  }

  .filters label:first-child {
    grid-column: 1 / -1;
  }
}

.empty {
  padding: 2rem;
  text-align: center;
  color: var(--muted);
  border: 1px dashed var(--border);
  border-radius: 8px;
}
</style>
