export type PhotoSlotId = 'idVoor' | 'idAchter' | 'bankpas'

export type PhotoRecord = {
  sourceDataUrl: string
  width: number
  height: number
  rotation: number
  fileName: string
}

export type ProcessedPhoto = {
  dataUrl: string
  width: number
  height: number
}

export type FormState = {
  voorletters: string
  naam: string
  adres: string
  postcodePlaats: string
  geboortedatum: string
  geboorteplaats: string
  bsn: string
  paspoortnummer: string
  iban: string
  kledingmaat: string
  referentNaam: string
  referentFunctie: string
  referentTelefoon: string
  referentBereikbaar: string
  includeReferent: boolean
  idVoor: PhotoRecord | null
  idAchter: PhotoRecord | null
  bankpas: PhotoRecord | null
  watermarkEnabled: boolean
  watermarkText: string
  watermarkTouched: boolean
  includeEmptyAttachments: boolean
}

export type ProcessedPhotos = Record<PhotoSlotId, ProcessedPhoto | null>

export type TextFieldKey = Exclude<
  keyof FormState,
  | PhotoSlotId
  | 'watermarkEnabled'
  | 'watermarkText'
  | 'watermarkTouched'
  | 'includeEmptyAttachments'
  | 'includeReferent'
>
