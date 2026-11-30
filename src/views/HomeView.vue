<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <main class="container home">
    <h1>Eigenbelege erstellen, wenn die Quittung fehlt</h1>
    <p class="intro">
      Parkautomat ohne Quittung, Trinkgeld oder Ankauf von privat: Hier erstellst du einen
      vollständigen Eigenbeleg als PDF zum Ausdrucken und Unterschreiben.
    </p>

    <section class="choices">
      <div class="card">
        <h2>Als Gast fortfahren</h2>
        <p>Ohne Konto. Du erhältst das PDF, der Beleg wird aber nicht gespeichert.</p>
        <div class="actions">
          <RouterLink class="button" to="/belege/neu?typ=allgemein" data-test="guest-general">
            Allgemeiner Eigenbeleg
          </RouterLink>
          <RouterLink class="button" to="/belege/neu?typ=ankauf" data-test="guest-purchase">
            Ankauf von Privat
          </RouterLink>
        </div>
      </div>

      <div class="card">
        <h2>Mit Konto</h2>
        <p>
          Belege werden gespeichert, fortlaufend nummeriert und tragen automatisch deine
          Firmendaten.
        </p>
        <div class="actions">
          <RouterLink class="button" to="/anmelden">Anmelden</RouterLink>
          <RouterLink class="button secondary" to="/registrieren">Konto erstellen</RouterLink>
        </div>
      </div>
    </section>

    <p class="hint">
      Hochschulprojekt mit fiktiven Testdaten. Die Anwendung ersetzt keine Steuerberatung.
    </p>
  </main>
</template>

<style scoped>
.intro {
  max-width: 640px;
  color: var(--muted);
}

.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
  margin: 1.5rem 0;
}

.card {
  padding: 1.25rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
}

.card h2 {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
}

.card p {
  margin: 0;
  color: var(--muted);
}
</style>
