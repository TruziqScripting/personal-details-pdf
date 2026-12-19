import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ConfirmDialog } from './components/ConfirmDialog.tsx'
import { DocumentPreview } from './components/DocumentPreview.tsx'
import { PhotoField } from './components/PhotoField.tsx'
import {
  createInitialState,
  formatIban,
  pdfFileName,
  PHOTO_SLOTS,
  suggestedWatermark,
} from './lib/format.ts'
import { nextRotation, readImageFile, renderPhoto } from './lib/images.ts'
import type { FormState, PhotoSlotId, ProcessedPhotos, TextFieldKey } from './types.ts'

const EMPTY_PHOTOS: ProcessedPhotos = {
  idVoor: null,
  idAchter: null,
  bankpas: null,
}

function TextField({
  id,
  label,
  value,
  placeholder,
  autoComplete,
  inputMode,
  type = 'text',
  onChange,
  onBlur,
}: {
  id: TextFieldKey
  label: string
  value: string
  placeholder: string
  autoComplete?: string
  inputMode?: 'text' | 'numeric' | 'tel'
  type?: 'text' | 'date' | 'tel'
  onChange: (value: string) => void
  onBlur?: () => void
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        data-testid={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
        onBlur={onBlur}
      />
    </div>
  )
}

export default function App() {
  const [state, setState] = useState<FormState>(() => createInitialState())
  const [photos, setPhotos] = useState<ProcessedPhotos>(EMPTY_PHOTOS)
  const [photoErrors, setPhotoErrors] = useState<Partial<Record<PhotoSlotId, string>>>({})
  const [mobileView, setMobileView] = useState<'form' | 'preview'>('form')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  const { idVoor, idAchter, bankpas, watermarkEnabled, watermarkText } = state

  useEffect(() => {
    let cancelled = false

    async function processPhotos() {
      const next: ProcessedPhotos = { ...EMPTY_PHOTOS }
      const slots: { id: PhotoSlotId; photo: FormState[PhotoSlotId] }[] = [
        { id: 'idVoor', photo: idVoor },
        { id: 'idAchter', photo: idAchter },
        { id: 'bankpas', photo: bankpas },
      ]
      await Promise.all(
        slots.map(async ({ id, photo }) => {
          if (!photo) return
          const watermark = watermarkEnabled && id !== 'bankpas'
          next[id] = await renderPhoto(photo, {
            watermark,
            watermarkText,
          })
        }),
      )
      if (!cancelled) setPhotos(next)
    }

    void processPhotos()
    return () => {
      cancelled = true
    }
  }, [idVoor, idAchter, bankpas, watermarkEnabled, watermarkText])

  const filledCount = useMemo(() => {
    const values = [
      state.voorletters,
      state.naam,
      state.adres,
      state.postcodePlaats,
      state.geboortedatum,
      state.geboorteplaats,
      state.bsn,
      state.paspoortnummer,
      state.iban,
      state.kledingmaat,
    ]
    if (state.includeReferent) {
      values.push(
        state.referentNaam,
        state.referentFunctie,
        state.referentTelefoon,
        state.referentBereikbaar,
      )
    }
    return values.filter((value) => value.trim()).length
  }, [state])

  const updateText = (key: TextFieldKey, value: string) => {
    setState((current) => {
      const next = { ...current, [key]: value }
      if (key === 'naam' && !current.watermarkTouched) {
        next.watermarkText = suggestedWatermark(value)
      }
      return next
    })
  }

  const onPhoto = async (slot: PhotoSlotId, file: File) => {
    try {
      const photo = await readImageFile(file)
      setState((current) => ({ ...current, [slot]: photo }))
      setPhotoErrors((current) => ({ ...current, [slot]: undefined }))
      setStatus('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'De foto kon niet worden gelezen.'
      setPhotoErrors((current) => ({ ...current, [slot]: message }))
    }
  }

  const rotatePhoto = (slot: PhotoSlotId) => {
    setState((current) => {
      const photo = current[slot]
      if (!photo) return current
      return { ...current, [slot]: { ...photo, rotation: nextRotation(photo.rotation) } }
    })
  }

  const removePhoto = (slot: PhotoSlotId) => {
    setState((current) => ({ ...current, [slot]: null }))
    setPhotos((current) => ({ ...current, [slot]: null }))
    setPhotoErrors((current) => ({ ...current, [slot]: undefined }))
  }

  const resetAll = () => {
    setState(createInitialState())
    setPhotos(EMPTY_PHOTOS)
    setPhotoErrors({})
    setConfirmOpen(false)
    setStatus('Alle gegevens zijn gewist.')
    setMobileView('form')
  }

  const onDownload = async () => {
    setBusy(true)
    setStatus('PDF wordt gemaakt…')
    try {
      const { buildPdf, downloadPdfBytes } = await import('./lib/pdf.ts')
      const bytes = await buildPdf(state, photos)
      downloadPdfBytes(bytes, pdfFileName(state.naam))
      setStatus('PDF gedownload. Het bestand is alleen op dit apparaat gemaakt.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'De PDF kon niet worden gemaakt.'
      setStatus(message)
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
  }

  return (
    <div className={`app${mobileView === 'preview' ? ' show-preview' : ''}`}>
      <header className="app-header">
        <div className="brand">
          <p className="eyebrow">Persoonlijk document</p>
          <h1>Persoonsgegevens</h1>
          <p className="lede">
            Vul uw gegevens in, voeg foto’s toe en download een printklare A4-pdf.
          </p>
        </div>

        <aside className="privacy-badge" aria-label="Privacy">
          <span className="privacy-mark" aria-hidden="true" />
          <div>
            <strong>100% lokaal in de browser</strong>
            <p>
              Alles wordt op dit apparaat verwerkt. Er worden geen gegevens of foto’s naar een
              server gestuurd.
            </p>
          </div>
        </aside>
      </header>

      <div className="view-switch" role="tablist" aria-label="Weergave">
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'form'}
          className={mobileView === 'form' ? 'is-active' : ''}
          onClick={() => setMobileView('form')}
        >
          Formulier
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'preview'}
          className={mobileView === 'preview' ? 'is-active' : ''}
          onClick={() => setMobileView('preview')}
        >
          Voorbeeld
        </button>
      </div>

      <div className="workspace">
        <form className="form-pane" onSubmit={onSubmit}>
          <section className="form-section">
            <div className="section-head">
              <span>01</span>
              <h2>Persoonsgegevens</h2>
            </div>
            <div className="field-grid">
              <TextField
                id="voorletters"
                label="Voorletters"
                value={state.voorletters}
                placeholder="A.J."
                autoComplete="off"
                onChange={(value) => updateText('voorletters', value.toUpperCase())}
              />
              <TextField
                id="naam"
                label="Voornaam + achternaam"
                value={state.naam}
                placeholder="Anna de Vries"
                autoComplete="name"
                onChange={(value) => updateText('naam', value)}
              />
              <TextField
                id="adres"
                label="Adres"
                value={state.adres}
                placeholder="Keizersgracht 12"
                autoComplete="street-address"
                onChange={(value) => updateText('adres', value)}
              />
              <TextField
                id="postcodePlaats"
                label="Postcode en woonplaats"
                value={state.postcodePlaats}
                placeholder="1015 CJ Amsterdam"
                autoComplete="postal-code"
                onChange={(value) => updateText('postcodePlaats', value)}
              />
              <TextField
                id="geboortedatum"
                label="Geboortedatum"
                value={state.geboortedatum}
                placeholder="dd-mm-jjjj"
                autoComplete="bday"
                onChange={(value) => updateText('geboortedatum', value)}
              />
              <TextField
                id="geboorteplaats"
                label="Geboorteplaats"
                value={state.geboorteplaats}
                placeholder="Utrecht"
                autoComplete="off"
                onChange={(value) => updateText('geboorteplaats', value)}
              />
              <TextField
                id="bsn"
                label="BSN-nummer"
                value={state.bsn}
                placeholder="123456782"
                autoComplete="off"
                inputMode="numeric"
                onChange={(value) => updateText('bsn', value.replace(/\D/g, '').slice(0, 9))}
              />
              <TextField
                id="paspoortnummer"
                label="Paspoortnummer"
                value={state.paspoortnummer}
                placeholder="NX12B34C5"
                autoComplete="off"
                onChange={(value) => updateText('paspoortnummer', value.toUpperCase())}
              />
              <TextField
                id="iban"
                label="Bankrekeningnummer (IBAN)"
                value={state.iban}
                placeholder="NL91 ABNA 0417 1643 00"
                autoComplete="off"
                onChange={(value) => updateText('iban', value.toUpperCase())}
                onBlur={() => updateText('iban', formatIban(state.iban))}
              />
              <TextField
                id="kledingmaat"
                label="Kledingmaat"
                value={state.kledingmaat}
                placeholder="M of 42"
                autoComplete="off"
                onChange={(value) => updateText('kledingmaat', value)}
              />
            </div>
          </section>

          <section className="form-section">
            <div className="section-head">
              <span>02</span>
              <h2>Referent</h2>
            </div>
            <label className="toggle referent-toggle">
              <input
                type="checkbox"
                checked={state.includeReferent}
                data-testid="referent-toggle"
                onChange={(event) =>
                  setState((current) => ({ ...current, includeReferent: event.target.checked }))
                }
              />
              <span>
                <strong>Referent opnemen</strong>
                <em>Standaard aan. Zet uit om de referent weg te laten uit het voorbeeld en de pdf.</em>
              </span>
            </label>
            {state.includeReferent ? (
              <div className="field-grid">
                <TextField
                  id="referentNaam"
                  label="Naam"
                  value={state.referentNaam}
                  placeholder="Naam van de referent"
                  autoComplete="off"
                  onChange={(value) => updateText('referentNaam', value)}
                />
                <TextField
                  id="referentFunctie"
                  label="Functie"
                  value={state.referentFunctie}
                  placeholder="Leidinggevende"
                  autoComplete="organization-title"
                  onChange={(value) => updateText('referentFunctie', value)}
                />
                <TextField
                  id="referentTelefoon"
                  label="Telefoonnummer"
                  value={state.referentTelefoon}
                  placeholder="06 12345678"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  onChange={(value) => updateText('referentTelefoon', value)}
                />
                <TextField
                  id="referentBereikbaar"
                  label="Wanneer te bereiken"
                  value={state.referentBereikbaar}
                  placeholder="Werkdagen 09:00–17:00"
                  autoComplete="off"
                  onChange={(value) => updateText('referentBereikbaar', value)}
                />
              </div>
            ) : null}
          </section>

          <section className="form-section">
            <div className="section-head">
              <span>03</span>
              <h2>Bijlagen (foto’s)</h2>
            </div>

            <div className="photo-list">
              {PHOTO_SLOTS.map((slot) => (
                <PhotoField
                  key={slot.id}
                  id={slot.id}
                  label={slot.label}
                  hint={slot.hint}
                  fileName={state[slot.id]?.fileName ?? null}
                  previewUrl={photos[slot.id]?.dataUrl ?? null}
                  error={photoErrors[slot.id] ?? null}
                  onFile={(file) => {
                    void onPhoto(slot.id, file)
                  }}
                  onRotate={() => rotatePhoto(slot.id)}
                  onRemove={() => removePhoto(slot.id)}
                />
              ))}
            </div>

            <div className="option-block">
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={state.watermarkEnabled}
                  data-testid="watermark-toggle"
                  onChange={(event) =>
                    setState((current) => ({ ...current, watermarkEnabled: event.target.checked }))
                  }
                />
                <span>
                  <strong>Watermerk in KopieID-stijl</strong>
                  <em>Optioneel, standaard uit. Alleen over de foto’s van paspoort of ID.</em>
                </span>
              </label>

              {state.watermarkEnabled ? (
                <div className="field">
                  <label className="field-label" htmlFor="watermarkText">
                    Tekst van het watermerk
                  </label>
                  <input
                    id="watermarkText"
                    data-testid="watermark-text"
                    type="text"
                    value={state.watermarkText}
                    onChange={(event) =>
                      setState((current) => ({
                        ...current,
                        watermarkText: event.target.value,
                        watermarkTouched: true,
                      }))
                    }
                  />
                </div>
              ) : null}

              <label className="toggle">
                <input
                  type="checkbox"
                  checked={state.includeEmptyAttachments}
                  data-testid="attachments-toggle"
                  onChange={(event) =>
                    setState((current) => ({
                      ...current,
                      includeEmptyAttachments: event.target.checked,
                    }))
                  }
                />
                <span>
                  <strong>Lege bijlagenpagina opnemen</strong>
                  <em>Als er nog geen foto’s zijn, toch pagina 2 met lege kaders toevoegen.</em>
                </span>
              </label>
            </div>
          </section>

          <p className="session-note">
            Gegevens blijven alleen in dit tabblad. Na wissen, sluiten of vernieuwen zijn ze weg.
            {filledCount > 0 ? ` ${filledCount} velden ingevuld.` : ''}
          </p>

          <div className="action-bar">
            <button
              type="button"
              className="button button-primary"
              data-testid="download-pdf"
              onClick={() => {
                void onDownload()
              }}
              disabled={busy}
            >
              {busy ? 'PDF wordt gemaakt…' : 'Download PDF'}
            </button>
            <button
              type="button"
              className="button button-ghost"
              data-testid="wissen"
              onClick={() => setConfirmOpen(true)}
            >
              Wissen
            </button>
            <p className="status" aria-live="polite">
              {status}
            </p>
          </div>
        </form>

        <aside className="preview-pane" aria-label="Live voorbeeld">
          <div className="preview-toolbar">
            <div>
              <p className="eyebrow">Live voorbeeld</p>
              <h2>A4-document</h2>
            </div>
            <p>Wijzigt mee terwijl u typt of foto’s toevoegt.</p>
          </div>
          <DocumentPreview state={state} photos={photos} />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Alles wissen?"
        body="Alle ingevulde gegevens en foto’s worden gewist. Dit kan niet ongedaan worden gemaakt."
        confirmLabel="Wissen"
        cancelLabel="Annuleren"
        onConfirm={resetAll}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
