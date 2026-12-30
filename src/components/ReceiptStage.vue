<script setup lang="ts">
// Grüne Fläche mit einem Musterbeleg: zeigt auf Startseite und Anmeldung, was am Ende herauskommt. Reiner Schmuck.
</script>

<template>
  <div class="stage" aria-hidden="true">
    <div class="paper">
      <p class="issuer">Muster GmbH<br />Beispielstraße 1, 10115 Berlin</p>
      <p class="title"><strong>Eigenbeleg</strong> EB-2026-0001</p>
      <dl>
        <dt>Datum der Zahlung</dt>
        <dd>30.09.2026</dd>
        <dt>Empfänger</dt>
        <dd>Parkhaus Mitte GmbH</dd>
        <dt>Aufwendung</dt>
        <dd>Parkgebühr Kundentermin</dd>
        <dt>Grund</dt>
        <dd>Automat ohne Quittung</dd>
      </dl>
      <p class="total"><span>Betrag</span><strong>4,50 €</strong></p>
      <p class="sign">Unterschrift</p>
    </div>
  </div>
</template>

<style scoped>
.stage {
  display: grid;
  place-items: center;
  padding: 40px 32px;
  border-radius: 28px;
  background: var(--frame);
}

/* Papier bleibt auch im dunklen Modus hell */
.paper {
  width: 100%;
  max-width: 340px;
  padding: 28px 24px;
  border-radius: 6px;
  background: #fcfcfa;
  color: #191d1b;
  font-size: 0.75rem;
  line-height: 1.5;
  box-shadow: 0 24px 48px -12px rgb(12 15 14 / 0.6);
}

.issuer {
  color: #4f5853;
}

.title {
  margin-top: 24px;
}

.title strong {
  display: block;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px 16px;
  margin: 20px 0;
}

dt {
  color: #59625d;
}

dd {
  margin: 0;
  text-align: right;
}

.total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 12px 0;
  border-block: 1px solid #e6e8e3;
}

.total strong {
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.sign {
  margin-top: 48px;
  padding-top: 6px;
  border-top: 1px solid #8c9590;
  color: #59625d;
}
</style>
