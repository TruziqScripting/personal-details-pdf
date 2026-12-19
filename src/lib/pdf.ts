import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { FormState, ProcessedPhoto, ProcessedPhotos } from '../types.ts'
import {
  fieldDisplay,
  headerName,
  PERSONAL_ROWS,
  shouldIncludeAttachments,
  todayDutch,
} from './format.ts'

const PAGE_W = 595.28
const PAGE_H = 841.89
const MM = 72 / 25.4

const BLACK = rgb(0.067, 0.067, 0.067)
const MUTED = rgb(0.38, 0.38, 0.38)
const HAIRLINE = rgb(0.78, 0.78, 0.78)
const RULE = rgb(0.067, 0.067, 0.067)
const FRAME_FILL = rgb(0.973, 0.973, 0.969)
const WHITE = rgb(1, 1, 1)

type Fonts = {
  regular: PDFFont
  medium: PDFFont
  semibold: PDFFont
}

function mm(value: number): number {
  return value * MM
}

function baselineFromTop(top: number, size: number): number {
  return PAGE_H - top - size * 0.8
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['—']

  const lines: string[] = []
  let current = ''

  const pushBroken = (word: string) => {
    let chunk = ''
    for (const char of word) {
      const trial = chunk + char
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
        chunk = trial
      } else {
        if (chunk) lines.push(chunk)
        chunk = char
      }
    }
    current = chunk
  }

  for (const word of words) {
    const trial = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
      current = trial
      continue
    }
    if (current) lines.push(current)
    if (font.widthOfTextAtSize(word, size) <= maxWidth) current = word
    else pushBroken(word)
  }
  if (current) lines.push(current)
  return lines
}

function clipLines(lines: string[], maxLines: number, font: PDFFont, size: number, maxWidth: number): string[] {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last.length > 1 && font.widthOfTextAtSize(`${last}…`, size) > maxWidth) {
    last = last.slice(0, -1)
  }
  kept[maxLines - 1] = `${last.replace(/\s+$/u, '')}…`
  return kept
}

function drawTracked(
  page: PDFPage,
  text: string,
  x: number,
  top: number,
  size: number,
  font: PDFFont,
  tracking: number,
  color = MUTED,
) {
  let cursor = x
  const y = baselineFromTop(top, size)
  for (const char of text) {
    page.drawText(char, { x: cursor, y, size, font, color })
    cursor += font.widthOfTextAtSize(char, size) + tracking
  }
}

function drawHairline(page: PDFPage, x: number, top: number, width: number, color = HAIRLINE, thickness = 0.6) {
  const y = PAGE_H - top
  page.drawLine({
    start: { x, y },
    end: { x: x + width, y },
    thickness,
    color,
  })
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function fontUrl(path: string): string {
  const relative = path.replace(/^\/+/, '')
  return `${import.meta.env.BASE_URL}${relative}`
}

async function loadFontBytes(path: string): Promise<ArrayBuffer> {
  const response = await fetch(fontUrl(path))
  if (!response.ok) {
    throw new Error('Het lettertype kon niet worden geladen.')
  }
  return response.arrayBuffer()
}

function drawField(
  page: PDFPage,
  fonts: Fonts,
  x: number,
  top: number,
  width: number,
  label: string,
  value: string,
): number {
  drawTracked(page, label.toUpperCase(), x, top, 7.1, fonts.medium, 0.85, MUTED)
  const valueTop = top + mm(4.2)
  const lineHeight = 13.2
  const reservedLines = 2
  const lines = clipLines(wrapText(value, fonts.medium, 10.4, width), reservedLines, fonts.medium, 10.4, width)
  lines.forEach((line, index) => {
    page.drawText(line, {
      x,
      y: baselineFromTop(valueTop + index * lineHeight, 10.4),
      size: 10.4,
      font: fonts.medium,
      color: BLACK,
    })
  })
  const lineTop = valueTop + reservedLines * lineHeight + mm(2.1)
  drawHairline(page, x, lineTop, width)
  return lineTop + mm(3.6)
}

function drawFooter(page: PDFPage, fonts: Fonts, pageLabel: string) {
  const top = PAGE_H - mm(11)
  drawHairline(page, mm(16), top, PAGE_W - mm(32), HAIRLINE, 0.5)
  page.drawText('Lokaal opgesteld in de browser · geen verzending naar een server', {
    x: mm(16),
    y: baselineFromTop(top + mm(3.4), 7.2),
    size: 7.2,
    font: fonts.regular,
    color: MUTED,
  })
  const labelWidth = fonts.medium.widthOfTextAtSize(pageLabel, 7.2)
  page.drawText(pageLabel, {
    x: PAGE_W - mm(16) - labelWidth,
    y: baselineFromTop(top + mm(3.4), 7.2),
    size: 7.2,
    font: fonts.medium,
    color: BLACK,
  })
}

function drawPageHeader(
  page: PDFPage,
  fonts: Fonts,
  kicker: string,
  title: string,
  subtitle: string,
  dateLabel: string,
): number {
  const left = mm(16)
  const right = PAGE_W - mm(16)
  drawTracked(page, kicker.toUpperCase(), left, mm(15), 8, fonts.medium, 1.35, BLACK)

  const dateWidth = fonts.regular.widthOfTextAtSize(dateLabel, 8.5)
  page.drawText(dateLabel, {
    x: right - dateWidth,
    y: baselineFromTop(mm(15), 8.5),
    size: 8.5,
    font: fonts.regular,
    color: MUTED,
  })

  const titleLines = clipLines(wrapText(title, fonts.semibold, 22, right - left), 2, fonts.semibold, 22, right - left)
  titleLines.forEach((line, index) => {
    page.drawText(line, {
      x: left,
      y: baselineFromTop(mm(22.5) + index * 26, 22),
      size: 22,
      font: fonts.semibold,
      color: BLACK,
    })
  })

  const subtitleTop = mm(22.5) + titleLines.length * 26 + mm(1.2)
  page.drawText(subtitle, {
    x: left,
    y: baselineFromTop(subtitleTop, 9),
    size: 9,
    font: fonts.regular,
    color: MUTED,
  })

  const ruleTop = subtitleTop + mm(7)
  drawHairline(page, left, ruleTop, right - left, RULE, 0.9)
  return ruleTop + mm(8)
}

async function embedPhoto(doc: PDFDocument, photo: ProcessedPhoto) {
  return doc.embedJpg(dataUrlToBytes(photo.dataUrl))
}

function drawPhotoSlot(
  page: PDFPage,
  fonts: Fonts,
  image: Awaited<ReturnType<PDFDocument['embedJpg']>> | null,
  photo: ProcessedPhoto | null,
  x: number,
  top: number,
  width: number,
  height: number,
  emptyLabel: string,
) {
  const y = PAGE_H - top - height
  page.drawRectangle({
    x,
    y,
    width,
    height,
    color: FRAME_FILL,
    borderColor: BLACK,
    borderWidth: 0.8,
  })

  if (!image || !photo) {
    const label = emptyLabel
    const size = 8.5
    const textWidth = fonts.regular.widthOfTextAtSize(label, size)
    page.drawText(label, {
      x: x + (width - textWidth) / 2,
      y: y + height / 2 - size * 0.3,
      size,
      font: fonts.regular,
      color: MUTED,
    })
    return
  }

  const inset = mm(3.2)
  const boxW = width - inset * 2
  const boxH = height - inset * 2
  const scale = Math.min(boxW / photo.width, boxH / photo.height)
  const drawW = photo.width * scale
  const drawH = photo.height * scale
  page.drawImage(image, {
    x: x + inset + (boxW - drawW) / 2,
    y: y + inset + (boxH - drawH) / 2,
    width: drawW,
    height: drawH,
  })
}

function drawPageOne(page: PDFPage, fonts: Fonts, state: FormState, dateLabel: string, pageCount: number) {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: WHITE })

  let top = drawPageHeader(
    page,
    fonts,
    'Persoonsgegevens',
    headerName(state),
    'Persoonlijk overzicht',
    dateLabel,
  )

  const left = mm(16)
  const gap = mm(10)
  const colW = (PAGE_W - mm(32) - gap) / 2
  const rightX = left + colW + gap

  let rowTop = top
  for (const [leftField, rightField] of PERSONAL_ROWS) {
    const nextLeft = drawField(
      page,
      fonts,
      left,
      rowTop,
      colW,
      leftField.label,
      fieldDisplay(state, leftField.key),
    )
    const nextRight = drawField(
      page,
      fonts,
      rightX,
      rowTop,
      colW,
      rightField.label,
      fieldDisplay(state, rightField.key),
    )
    rowTop = Math.max(nextLeft, nextRight)
  }

  if (state.includeReferent) {
    top = rowTop + mm(4)
    drawHairline(page, left, top, PAGE_W - mm(32), RULE, 0.9)
    top += mm(7)
    drawTracked(page, 'REFERENT', left, top, 8, fonts.semibold, 1.15, BLACK)
    top += mm(8)

    const referent = [
      { label: 'Naam', value: fieldDisplay(state, 'referentNaam') },
      { label: 'Functie', value: fieldDisplay(state, 'referentFunctie') },
      { label: 'Telefoonnummer', value: fieldDisplay(state, 'referentTelefoon') },
      { label: 'Wanneer te bereiken', value: fieldDisplay(state, 'referentBereikbaar') },
    ]

    let refLeft = top
    let refRight = top
    refLeft = drawField(page, fonts, left, refLeft, colW, referent[0].label, referent[0].value)
    refRight = drawField(page, fonts, rightX, refRight, colW, referent[1].label, referent[1].value)
    refLeft = drawField(page, fonts, left, refLeft, colW, referent[2].label, referent[2].value)
    refRight = drawField(page, fonts, rightX, refRight, colW, referent[3].label, referent[3].value)

    top = Math.max(refLeft, refRight) + mm(6)
  } else {
    top = rowTop + mm(6)
  }
  page.drawText('Controleer de gegevens voordat u dit document deelt of print.', {
    x: left,
    y: baselineFromTop(top, 8),
    size: 8,
    font: fonts.regular,
    color: MUTED,
  })

  drawFooter(page, fonts, pageCount > 1 ? '1 / 2' : '1 / 1')
}

async function drawPageTwo(
  doc: PDFDocument,
  page: PDFPage,
  fonts: Fonts,
  state: FormState,
  photos: ProcessedPhotos,
  dateLabel: string,
) {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: WHITE })

  let top = drawPageHeader(
    page,
    fonts,
    'Bijlagen',
    'Kopieën',
    'Paspoort of ID en bankpas',
    dateLabel,
  )

  const left = mm(16)
  const gap = mm(8)
  const slotW = (PAGE_W - mm(32) - gap) / 2
  const idHeight = mm(92)
  const bankHeight = mm(78)

  const slots: {
    key: keyof ProcessedPhotos
    caption: string
    empty: string
  }[] = [
    { key: 'idVoor', caption: 'Kopie paspoort of ID – voorkant', empty: 'Nog geen foto van de voorkant' },
    { key: 'idAchter', caption: 'Kopie paspoort of ID – achterkant', empty: 'Nog geen foto van de achterkant' },
  ]

  const embedded = {
    idVoor: photos.idVoor ? await embedPhoto(doc, photos.idVoor) : null,
    idAchter: photos.idAchter ? await embedPhoto(doc, photos.idAchter) : null,
    bankpas: photos.bankpas ? await embedPhoto(doc, photos.bankpas) : null,
  }

  slots.forEach((slot, index) => {
    const x = left + index * (slotW + gap)
    page.drawText(slot.caption, {
      x,
      y: baselineFromTop(top, 8),
      size: 8,
      font: fonts.medium,
      color: BLACK,
    })
  })
  top += mm(5.5)

  slots.forEach((slot, index) => {
    const x = left + index * (slotW + gap)
    drawPhotoSlot(
      page,
      fonts,
      embedded[slot.key],
      photos[slot.key],
      x,
      top,
      slotW,
      idHeight,
      slot.empty,
    )
  })

  top += idHeight + mm(10)
  page.drawText('Foto van bankpas', {
    x: left,
    y: baselineFromTop(top, 8),
    size: 8,
    font: fonts.medium,
    color: BLACK,
  })
  top += mm(5.5)
  drawPhotoSlot(
    page,
    fonts,
    embedded.bankpas,
    photos.bankpas,
    left,
    top,
    PAGE_W - mm(32),
    bankHeight,
    'Nog geen foto van de bankpas',
  )

  top += bankHeight + mm(8)
  const note = state.watermarkEnabled
    ? 'Op de kopieën van paspoort of ID staat het gekozen watermerk.'
    : 'De foto’s zijn zonder watermerk geplaatst. Zet het watermerk aan als u de ID-kopie wilt markeren.'
  page.drawText(note, {
    x: left,
    y: baselineFromTop(top, 8),
    size: 8,
    font: fonts.regular,
    color: MUTED,
  })

  drawFooter(page, fonts, '2 / 2')
}

export async function buildPdf(state: FormState, photos: ProcessedPhotos): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit as Parameters<PDFDocument['registerFontkit']>[0])

  const [regularBytes, mediumBytes, semiboldBytes] = await Promise.all([
    loadFontBytes('/fonts/Inter-Regular.ttf'),
    loadFontBytes('/fonts/Inter-Medium.ttf'),
    loadFontBytes('/fonts/Inter-SemiBold.ttf'),
  ])

  const fonts: Fonts = {
    regular: await doc.embedFont(regularBytes, { subset: true }),
    medium: await doc.embedFont(mediumBytes, { subset: true }),
    semibold: await doc.embedFont(semiboldBytes, { subset: true }),
  }

  const dateLabel = todayDutch()
  const includeAttachments = shouldIncludeAttachments(state)
  const pageCount = includeAttachments ? 2 : 1

  const pageOne = doc.addPage([PAGE_W, PAGE_H])
  drawPageOne(pageOne, fonts, state, dateLabel, pageCount)

  if (includeAttachments) {
    const pageTwo = doc.addPage([PAGE_W, PAGE_H])
    await drawPageTwo(doc, pageTwo, fonts, state, photos, dateLabel)
  }

  const titleName = state.naam.trim()
  doc.setTitle(titleName ? `Persoonsgegevens — ${titleName}` : 'Persoonsgegevens')
  doc.setSubject('Persoonlijk overzicht, lokaal opgesteld in de browser')
  doc.setCreator('Persoonsgegevens')
  doc.setProducer('Persoonsgegevens — lokaal in de browser')
  doc.setKeywords([])

  return doc.save()
}

export function downloadPdfBytes(bytes: Uint8Array, fileName: string) {
  const copy = new Uint8Array(bytes)
  const blob = new Blob([copy], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
