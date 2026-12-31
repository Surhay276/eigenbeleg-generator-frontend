import { nextTick } from 'vue'

/** Bringt nach einer Ablehnung das erste Feld mit Fehler ins Bild, sonst bliebe die Meldung in langen Formularen unbemerkt. */
export async function focusFirstError() {
  await nextTick()
  document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus()
}
