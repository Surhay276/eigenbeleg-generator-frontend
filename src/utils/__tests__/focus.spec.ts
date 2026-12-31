import { expect, it } from 'vitest'
import { focusFirstError } from '../focus'

it('setzt den Fokus auf das erste Feld mit Fehler', async () => {
  document.body.innerHTML =
    '<form><input name="ok" aria-invalid="false" /><input name="a" aria-invalid="true" /><input name="b" aria-invalid="true" /></form>'

  await focusFirstError()

  expect(document.activeElement?.getAttribute('name')).toBe('a')
})
