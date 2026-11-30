/** Lässt den Browser eine Datei speichern, z. B. das PDF eines Belegs. */
export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Erst später freigeben, sonst bricht manch ein Browser den Download ab
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
