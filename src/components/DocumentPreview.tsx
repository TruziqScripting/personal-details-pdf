import { useEffect, useRef, useState } from 'react'
import type { FormState, ProcessedPhotos } from '../types.ts'
import {
  fieldDisplay,
  headerName,
  PERSONAL_ROWS,
  REFERENT_FIELDS,
  shouldIncludeAttachments,
  todayDutch,
} from '../lib/format.ts'

type DocumentPreviewProps = {
  state: FormState
  photos: ProcessedPhotos
}

function SheetField({ label, value }: { label: string; value: string }) {
  return (
    <div className="sheet-field">
      <div className="sheet-label">{label}</div>
      <div className="sheet-value">{value}</div>
    </div>
  )
}

function PhotoFrame({
  caption,
  photoUrl,
  emptyLabel,
  tall,
}: {
  caption: string
  photoUrl: string | null
  emptyLabel: string
  tall?: boolean
}) {
  return (
    <figure className={`sheet-slot${tall ? ' is-tall' : ''}`}>
      <figcaption>{caption}</figcaption>
      <div className="sheet-frame">
        {photoUrl ? <img src={photoUrl} alt={caption} /> : <span>{emptyLabel}</span>}
      </div>
    </figure>
  )
}

export function DocumentPreview({ state, photos }: DocumentPreviewProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.72)
  const includeAttachments = shouldIncludeAttachments(state)
  const dateLabel = todayDutch()

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const update = () => {
      const sheet = scroller.querySelector('.sheet')
      if (!(sheet instanceof HTMLElement)) return
      const available = scroller.clientWidth - 8
      const next = Math.min(1, available / sheet.offsetWidth)
      setScale(Number.isFinite(next) && next > 0 ? next : 0.72)
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [includeAttachments])

  return (
    <div className="preview-scroller" ref={scrollerRef}>
      <div className="sheet-stack">
        <p className="sheet-caption">Pagina 1 · Persoonsgegevens</p>
        <div className="sheet-frame-scale" style={{ ['--scale' as string]: String(scale) }}>
          <article className="sheet" aria-label="Voorbeeld pagina 1">
            <header className="sheet-head">
              <div className="sheet-head-row">
                <span className="sheet-kicker">Persoonsgegevens</span>
                <span className="sheet-date">{dateLabel}</span>
              </div>
              <h2 className="sheet-name">{headerName(state)}</h2>
              <p className="sheet-sub">Persoonlijk overzicht</p>
            </header>

            <div className="sheet-columns">
              <div>
                {PERSONAL_ROWS.map((row) => (
                  <SheetField
                    key={row[0].key}
                    label={row[0].label}
                    value={fieldDisplay(state, row[0].key)}
                  />
                ))}
              </div>
              <div>
                {PERSONAL_ROWS.map((row) => (
                  <SheetField
                    key={row[1].key}
                    label={row[1].label}
                    value={fieldDisplay(state, row[1].key)}
                  />
                ))}
              </div>
            </div>

            {state.includeReferent ? (
              <section className="sheet-referent">
                <h3>Referent</h3>
                <div className="sheet-columns">
                  <div>
                    <SheetField label={REFERENT_FIELDS[0].label} value={fieldDisplay(state, REFERENT_FIELDS[0].key)} />
                    <SheetField label={REFERENT_FIELDS[2].label} value={fieldDisplay(state, REFERENT_FIELDS[2].key)} />
                  </div>
                  <div>
                    <SheetField label={REFERENT_FIELDS[1].label} value={fieldDisplay(state, REFERENT_FIELDS[1].key)} />
                    <SheetField label={REFERENT_FIELDS[3].label} value={fieldDisplay(state, REFERENT_FIELDS[3].key)} />
                  </div>
                </div>
              </section>
            ) : null}

            <p className="sheet-note">Controleer de gegevens voordat u dit document deelt of print.</p>
            <footer className="sheet-footer">
              <span>Lokaal opgesteld in de browser · geen verzending naar een server</span>
              <span>{includeAttachments ? '1 / 2' : '1 / 1'}</span>
            </footer>
          </article>
        </div>

        {includeAttachments ? (
          <>
            <p className="sheet-caption">Pagina 2 · Bijlagen</p>
            <div className="sheet-frame-scale" style={{ ['--scale' as string]: String(scale) }}>
              <article className="sheet" aria-label="Voorbeeld pagina 2">
                <header className="sheet-head">
                  <div className="sheet-head-row">
                    <span className="sheet-kicker">Bijlagen</span>
                    <span className="sheet-date">{dateLabel}</span>
                  </div>
                  <h2 className="sheet-name">Kopieën</h2>
                  <p className="sheet-sub">Paspoort of ID en bankpas</p>
                </header>

                <div className="sheet-photos">
                  <PhotoFrame
                    caption="Kopie paspoort of ID – voorkant"
                    photoUrl={photos.idVoor?.dataUrl ?? null}
                    emptyLabel="Nog geen foto van de voorkant"
                    tall
                  />
                  <PhotoFrame
                    caption="Kopie paspoort of ID – achterkant"
                    photoUrl={photos.idAchter?.dataUrl ?? null}
                    emptyLabel="Nog geen foto van de achterkant"
                    tall
                  />
                </div>

                <PhotoFrame
                  caption="Foto van bankpas"
                  photoUrl={photos.bankpas?.dataUrl ?? null}
                  emptyLabel="Nog geen foto van de bankpas"
                />

                <p className="sheet-note">
                  {state.watermarkEnabled
                    ? 'Op de kopieën van paspoort of ID staat het gekozen watermerk.'
                    : 'De foto’s zijn zonder watermerk geplaatst. Zet het watermerk aan als u de ID-kopie wilt markeren.'}
                </p>
                <footer className="sheet-footer">
                  <span>Lokaal opgesteld in de browser · geen verzending naar een server</span>
                  <span>2 / 2</span>
                </footer>
              </article>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
