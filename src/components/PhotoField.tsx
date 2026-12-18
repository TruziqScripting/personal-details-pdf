import { useId, useRef, useState, type DragEvent } from 'react'

type PhotoFieldProps = {
  id: string
  label: string
  hint: string
  fileName: string | null
  previewUrl: string | null
  error: string | null
  onFile: (file: File) => void
  onRotate: () => void
  onRemove: () => void
}

export function PhotoField({
  id,
  label,
  hint,
  fileName,
  previewUrl,
  error,
  onFile,
  onRotate,
  onRemove,
}: PhotoFieldProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const takeFile = (fileList: FileList | null) => {
    const file = fileList?.[0]
    if (file) onFile(file)
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    takeFile(event.dataTransfer.files)
  }

  return (
    <div className="photo-field">
      <div className="photo-field-head">
        <label className="field-label" htmlFor={inputId}>
          {label}
        </label>
        {fileName ? <span className="photo-filename">{fileName}</span> : null}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        data-testid={`file-${id}`}
        onChange={(event) => {
          takeFile(event.target.files)
          event.target.value = ''
        }}
      />

      {previewUrl ? (
        <div
          className={`photo-preview${dragging ? ' is-dragging' : ''}`}
          onDragEnter={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            takeFile(event.dataTransfer.files)
          }}
        >
          <img src={previewUrl} alt={`Voorbeeld: ${label}`} />
        </div>
      ) : (
        <label
          className={`dropzone${dragging ? ' is-dragging' : ''}`}
          htmlFor={inputId}
          onDragEnter={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span className="dropzone-title">Sleep een foto hierheen</span>
          <span className="dropzone-hint">{hint}</span>
          <span className="dropzone-meta">JPG, PNG of WEBP</span>
        </label>
      )}

      {previewUrl ? (
        <div className="photo-actions">
          <button type="button" className="button button-ghost" onClick={() => inputRef.current?.click()}>
            Andere foto
          </button>
          <button type="button" className="button button-ghost" onClick={onRotate}>
            Draai 90°
          </button>
          <button type="button" className="button button-ghost" onClick={onRemove}>
            Verwijderen
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
