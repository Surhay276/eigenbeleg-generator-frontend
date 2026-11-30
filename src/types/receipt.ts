// Spiegelt die Entity `Receipt` aus dem Spring-Boot-Backend (htw.webtech2026.Webtech2026.model).

export type ReceiptType = 'ALLGEMEIN' | 'ANKAUF'

export type VatRate = 'REGELSATZ_19' | 'ERMAESSIGT_7' | 'OHNE_UST'

export type PaymentMethod = 'BAR' | 'UEBERWEISUNG' | 'KARTE'

export interface Receipt {
  id: string
  number: string
  type: ReceiptType
  /** ISO-Datum, z. B. "2026-10-01" (Java LocalDate) */
  issueDate: string
  /** ISO-Datum der Zahlung bzw. des Kaufs */
  paymentDate: string
  payeeName: string
  payeeAddress: string | null
  description: string
  /** Bruttobetrag in Cent */
  amountCents: number
  vatRate: VatRate
  reason: string
  paymentMethod: PaymentMethod
  /** Kopie des Firmennamens beim Speichern; null, solange es keine Firmendaten gibt */
  issuerName: string | null
  /** Kopie der Firmenanschrift beim Speichern */
  issuerAddress: string | null
  /** ISO-Zeitstempel (Java Instant) */
  createdAt: string
  /** Letzte Bearbeitung (UC-08); fehlt oder null, wenn nie bearbeitet */
  updatedAt?: string | null
  /** Angemeldeter Nutzer; Belege aus M4 ohne Login haben null */
  ownerId: string | null
}

/** Was das Formular an POST /api/receipts schickt; id, number, createdAt usw. setzt das Backend. */
export type ReceiptInput = Omit<
  Receipt,
  'id' | 'number' | 'createdAt' | 'updatedAt' | 'ownerId' | 'issuerName' | 'issuerAddress'
>

/** Gast-PDF (POST /api/receipts/pdf): Aussteller und optionale Nummer kommen aus dem Formular. */
export type GuestReceiptInput = ReceiptInput & {
  issuerName: string
  issuerAddress: string
  number: string | null
}

/** Firmendaten (UC-02), Spiegel der Entity CompanyProfile */
export interface CompanyProfile {
  companyName: string
  ownerName: string | null
  address: string
  taxNumber: string | null
  numberPrefix: string
  nextNumber: number
  /** nur lesend: ob ein Logo hinterlegt ist */
  hasLogo?: boolean
}
