import type { FormState, PhotoSlotId } from '../types.ts'

export const PHOTO_SLOTS: { id: PhotoSlotId; label: string; hint: string }[] = [
  {
    id: 'idVoor',
    label: 'Kopie paspoort of ID – voorkant',
    hint: 'Sleep de voorkant hierheen of kies een bestand.',
  },
  {
    id: 'idAchter',
    label: 'Kopie paspoort of ID – achterkant',
    hint: 'Sleep de achterkant hierheen of kies een bestand.',
  },
  {
    id: 'bankpas',
    label: 'Foto van bankpas',
    hint: 'Sleep een foto van de bankpas hierheen of kies een bestand.',
  },
]

export function todayDutch(date = new Date()): string {
  return new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function isoDateLocal(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseBirthDate(value: string): Date | null {
  const trimmed = value.trim()
  let year = 0
  let month = 0
  let day = 0

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  const dutch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(trimmed)
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else if (dutch) {
    day = Number(dutch[1])
    month = Number(dutch[2])
    year = Number(dutch[3])
  } else {
    return null
  }

  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function formatDutchDate(value: string): string {
  const date = parseBirthDate(value)
  if (!date) return value.trim()
  return todayDutch(date)
}

export function suggestedWatermark(naam: string, date = new Date()): string {
  const subject = naam.trim() || '…'
  return `Kopie voor ${subject} — ${todayDutch(date)}`
}

export function displayValue(value: string): string {
  const trimmed = value.trim()
  return trimmed || '—'
}

export function headerName(state: FormState): string {
  return state.naam.trim() || state.voorletters.trim() || '—'
}

export function hasAnyPhoto(state: FormState): boolean {
  return Boolean(state.idVoor || state.idAchter || state.bankpas)
}

export function shouldIncludeAttachments(state: FormState): boolean {
  return hasAnyPhoto(state) || state.includeEmptyAttachments
}

export function formatIban(value: string): string {
  const compact = value.replace(/\s+/g, '').toUpperCase()
  return compact.replace(/(.{4})/g, '$1 ').trim()
}

export function pdfFileName(naam: string, date = new Date()): string {
  const slug = naam
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const stamp = isoDateLocal(date)
  return slug ? `persoonsgegevens-${slug}-${stamp}.pdf` : `persoonsgegevens-${stamp}.pdf`
}

export function createInitialState(date = new Date()): FormState {
  return {
    voorletters: '',
    naam: '',
    adres: '',
    postcodePlaats: '',
    geboortedatum: '',
    geboorteplaats: '',
    bsn: '',
    paspoortnummer: '',
    iban: '',
    kledingmaat: '',
    referentNaam: '',
    referentFunctie: '',
    referentTelefoon: '',
    referentBereikbaar: '',
    includeReferent: true,
    idVoor: null,
    idAchter: null,
    bankpas: null,
    watermarkEnabled: false,
    watermarkText: suggestedWatermark('', date),
    watermarkTouched: false,
    includeEmptyAttachments: true,
  }
}

export const PERSONAL_ROWS: { key: keyof FormState; label: string }[][] = [
  [
    { key: 'voorletters', label: 'Voorletters' },
    { key: 'naam', label: 'Voornaam + achternaam' },
  ],
  [
    { key: 'adres', label: 'Adres' },
    { key: 'postcodePlaats', label: 'Postcode en woonplaats' },
  ],
  [
    { key: 'geboortedatum', label: 'Geboortedatum' },
    { key: 'geboorteplaats', label: 'Geboorteplaats' },
  ],
  [
    { key: 'bsn', label: 'BSN-nummer' },
    { key: 'paspoortnummer', label: 'Paspoortnummer' },
  ],
  [
    { key: 'iban', label: 'Bankrekeningnummer (IBAN)' },
    { key: 'kledingmaat', label: 'Kledingmaat' },
  ],
]

export const REFERENT_FIELDS: { key: keyof FormState; label: string }[] = [
  { key: 'referentNaam', label: 'Naam' },
  { key: 'referentFunctie', label: 'Functie' },
  { key: 'referentTelefoon', label: 'Telefoonnummer' },
  { key: 'referentBereikbaar', label: 'Wanneer te bereiken' },
]

export function fieldDisplay(state: FormState, key: keyof FormState): string {
  const raw = state[key]
  if (typeof raw !== 'string') return '—'
  if (key === 'geboortedatum') return displayValue(formatDutchDate(raw))
  if (key === 'iban') return displayValue(formatIban(raw) || raw)
  return displayValue(raw)
}
