<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import ReceiptList from '@/components/ReceiptList.vue'
import { fetchReceiptPdf, fetchReceipts } from '@/api/receipts'
import type { Receipt } from '@/types/receipt'
import { saveFile } from '@/utils/download'

// UC-05 Belegverlauf, UC-10 Suchen und Filtern
const receipts = ref<Receipt[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const pdfError = ref<string | null>(null)
const pdfBusyId = ref<string | null>(null)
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
  pdfBusyId.value = receipt.id
  try {
    saveFile(await fetchReceiptPdf(receipt.id), `${receipt.number}.pdf`)
  } catch {
    pdfError.value = 'PDF konnte nicht erstellt werden.'
  } finally {
    pdfBusyId.value = null
  }
}

onMounted(loadReceipts)
</script>

<template>
  <main class="container">
    <div class="page-head">
      <div><h1>Meine Belege</h1></div>
      <nav class="actions" aria-label="Neuer Beleg">
        <RouterLink class="button" to="/belege/neu?typ=allgemein">
          <AppIcon name="plus" /><span><span class="word">Neuer </span>Eigenbeleg</span>
        </RouterLink>
        <RouterLink class="button secondary" to="/belege/neu?typ=ankauf">
          <AppIcon name="plus" /><span><span class="word">Neuer </span>Ankaufbeleg</span>
        </RouterLink>
      </nav>
    </div>
    <p v-if="notice" class="status success" role="status" data-test="notice">
      Beleg {{ notice }} gelöscht.
    </p>
    <p v-if="pdfError" class="status error" role="alert">{{ pdfError }}</p>

    <p v-if="loading" class="status loading" role="status" data-test="loading">
      Belege werden geladen … Das kann bis zu 1 Minute dauern.
    </p>
    <div v-else-if="error" class="status error" role="alert" data-test="error">
      <div>
        <p>{{ error }}</p>
        <button type="button" class="button secondary" @click="loadReceipts">Erneut laden</button>
      </div>
    </div>
    <div v-else-if="receipts.length === 0" class="empty" data-test="empty">
      <span class="icon-tile"><AppIcon name="receipt" /></span>
      <p>
        Noch keine Belege –
        <RouterLink to="/belege/neu?typ=allgemein">lege deinen ersten Eigenbeleg an</RouterLink>.
      </p>
    </div>
    <template v-else>
      <form class="filters" role="search" @submit.prevent>
        <label class="tool search">
          <AppIcon name="search" />
          <span class="visually-hidden">Suche</span>
          <input v-model="filter.search" type="search" name="search" placeholder="Suchen …" />
        </label>
        <label class="tool type">
          <span class="visually-hidden">Belegart</span>
          <select v-model="filter.type" name="type">
            <option value="">Alle Belegarten</option>
            <option value="ALLGEMEIN">Allgemein</option>
            <option value="ANKAUF">Ankauf</option>
          </select>
        </label>
        <label class="tool date">
          <span>Von</span>
          <input v-model="filter.from" type="date" name="from" />
        </label>
        <label class="tool date">
          <span>Bis</span>
          <input v-model="filter.to" type="date" name="to" />
        </label>
      </form>
      <p v-if="filterActive" class="hits" role="status" data-test="hits">
        {{ filtered.length }} Treffer
      </p>
      <ReceiptList :receipts="filtered" :pdf-busy-id="pdfBusyId" @pdf="downloadPdf" />
    </template>
  </main>
</template>

<style scoped>
/* Suche und Filter sind Werkzeuge: Pillen ohne Rand direkt auf dem Grund */
.filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}

.tool {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 12px 0 16px;
  border-radius: var(--radius-full);
  background: var(--surface);
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 500;
}

.tool:focus-within {
  box-shadow: inset 0 0 0 2px var(--accent);
}

.tool :is(input, select) {
  flex: 1;
  width: 100%;
  min-width: 0;
  height: 44px;
  padding: 0;
  border: 0;
  outline: 2px solid transparent;
  outline-offset: -2px;
  background: transparent;
  color: var(--text);
  font-size: 1rem;
  font-weight: 400;
}

.tool ::-webkit-search-cancel-button {
  filter: grayscale(1);
}

/* Handy: der ganze Filter öffnet den Kalender, das Symbol braucht keinen Platz */
@media (max-width: 480px) {
  .date {
    position: relative;
  }

  .date ::-webkit-calendar-picker-indicator {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
  }

  .word {
    display: none;
  }

  .page-head .actions {
    gap: 8px;
    width: 100%;
  }

  .page-head .button {
    flex: 1 1 0;
    padding: 8px;
  }
}

.tool select {
  cursor: pointer;
}

/* Auswahlliste des Browsers: ohne eigene Farbe wäre sie im Dunkeln hell auf hell */
.tool option {
  background: var(--surface);
}

.tool ::placeholder {
  color: var(--muted);
  opacity: 1;
}

@media (max-width: 350px) {
  .tool {
    grid-column: 1 / -1;
  }
}

@media (min-width: 740px) {
  .filters {
    display: flex;
    flex-wrap: wrap;
  }

  .tool {
    flex: 0 1 auto;
  }

  .search {
    flex: 1 1 180px;
  }

  .type {
    flex-basis: 172px;
  }

  .tool :is(input, select) {
    font-size: 0.875rem;
  }
}

.hits {
  margin-bottom: 8px;
  color: var(--text-2);
  font-size: 0.875rem;
  font-weight: 500;
}
</style>
