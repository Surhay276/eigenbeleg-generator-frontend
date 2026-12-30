<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import ReceiptStage from '@/components/ReceiptStage.vue'
</script>

<template>
  <main class="container home">
    <div class="intro">
      <h1>Eigenbelege erstellen, wenn die Quittung fehlt</h1>
      <p class="lead">
        Parkautomat ohne Quittung, Trinkgeld oder Ankauf von privat: Hier erstellst du einen
        vollständigen Eigenbeleg als PDF zum Ausdrucken und Unterschreiben.
      </p>

      <section class="card">
        <h2>Als Gast fortfahren</h2>
        <p class="text">Ohne Konto. Du erhältst das PDF, der Beleg wird aber nicht gespeichert.</p>
        <div class="choices">
          <RouterLink class="choice" to="/belege/neu?typ=allgemein" data-test="guest-general">
            <span class="icon-tile"><AppIcon name="receipt" /></span>
            <span class="name">Allgemeiner Eigenbeleg</span>
            <AppIcon name="next" />
          </RouterLink>
          <RouterLink class="choice" to="/belege/neu?typ=ankauf" data-test="guest-purchase">
            <span class="icon-tile"><AppIcon name="tag" /></span>
            <span class="name">Ankauf von Privat</span>
            <AppIcon name="next" />
          </RouterLink>
        </div>
      </section>

      <section class="card">
        <h2>Mit Konto</h2>
        <p class="text">
          Belege werden gespeichert, fortlaufend nummeriert und tragen automatisch deine
          Firmendaten.
        </p>
        <div class="actions">
          <RouterLink class="button" to="/anmelden">Anmelden</RouterLink>
          <RouterLink class="button secondary" to="/registrieren">Konto erstellen</RouterLink>
        </div>
      </section>

      <p class="hint">
        Hochschulprojekt mit fiktiven Testdaten. Die Anwendung ersetzt keine Steuerberatung.
      </p>
    </div>
    <ReceiptStage class="stage" />
  </main>
</template>

<style scoped>
.intro {
  display: grid;
  align-content: center;
  gap: 16px;
}

h1 {
  font-size: clamp(1.75rem, 1.2rem + 2.4vw, 2.5rem);
  line-height: 1.15;
}

.lead {
  margin: 0 0 8px;
}

.text {
  margin: 4px 0 16px;
  color: var(--text-2);
}

.choices {
  display: grid;
  gap: 8px;
}

.choice {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 8px 16px 8px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 20px;
  color: var(--text);
  text-decoration: none;
  transition: background-color 120ms var(--ease);
}

.choice:focus-visible {
  border-radius: 20px;
}

.choice .name {
  flex: 1;
  font-weight: 600;
}

.choice > svg {
  color: var(--muted);
}

@media (hover: hover) {
  .choice:hover {
    background: var(--surface-2);
  }
}

.choice:active {
  background: var(--surface-3);
}

@media (max-width: 899.98px) {
  .stage {
    display: none;
  }
}

@media (min-width: 900px) {
  .home {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.85fr);
    gap: 48px;
  }
}
</style>
