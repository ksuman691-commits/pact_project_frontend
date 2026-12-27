/** Helpers for UPI tips. CirclePact never handles the money: we only build the
 * standard upi://pay text that GPay, PhonePe, Paytm and BHIM all understand, for QR codes.
 * Don't put it behind a button: UPI apps refuse a payment to a person that starts from a link
 * ("You've exceeded the bank limit"). People pay with components/tips/PayByHand. */

export const UPI_ID_PATTERN = /^[A-Za-z0-9.\-_]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/

export function isValidUpiId(value: string) {
  return UPI_ID_PATTERN.test(value.trim())
}

export function buildUpiUri({ upiId, payeeName, note, amount }: { upiId: string; payeeName?: string; note?: string; amount?: number | null }) {
  // The UPI ID goes in as-is (it only has safe characters); some UPI apps
  // don't decode %40 back to @.
  const parts = [`pa=${String(upiId ?? "").trim()}`]
  if (payeeName) parts.push(`pn=${encodeURIComponent(String(payeeName).trim())}`)
  if (note) parts.push(`tn=${encodeURIComponent(note.slice(0, 50))}`)
  if (amount && amount > 0) parts.push(`am=${amount.toFixed(2)}`)
  parts.push('cu=INR')
  return `upi://pay?${parts.join('&')}`
}

/** The bank's own number for a UPI payment (UTR, "UPI transaction ID"). */
export const UPI_REF_DIGITS = 12
export const upiRefDigits = (value: string) => value.replace(/\D/g, '')
/** Left out, or all of it. */
export const upiRefOk = (value: string) => [0, UPI_REF_DIGITS].includes(upiRefDigits(value).length)
/** "4123 5678 9012": easier to compare with the one in the UPI app. */
export const showUpiRef = (ref: string) => ref.replace(/(\d{4})(?=\d)/g, '$1 ')

/** "su••••@okaxis": enough to recognise it, not enough to use. A UPI ID is often a phone number. */
export function maskUpiId(upiId: string) {
  const [name, bank] = upiId.split('@')
  const phone = /^\d{10}$/.test(name)
  const seen = phone ? name.slice(-4) : name.slice(0, name.length > 4 ? 2 : 1)
  return `${phone ? `••••${seen}` : `${seen}••••`}${bank ? `@${bank}` : ''}`
}

/** Puts the payment QR in the phone's gallery (or its share sheet), to pick inside a UPI app. Null when they closed the share sheet. */
export async function saveUpiQr(uri: string, fileName: string): Promise<'saved' | 'shared' | null> {
  const { default: QRCode } = await import('qrcode')
  const picture = await QRCode.toDataURL(uri, { width: 900, margin: 4, errorCorrectionLevel: 'M' })
  const bytes = Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0))
  const file = new File([bytes], fileName, { type: 'image/png' })
  // iPhones have no download folder people look in: the share sheet has Save Image.
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return null
      throw err
    }
  }
  const href = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = href
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 2000)
  return 'saved'
}

/** Reads the UPI ID and name out of the text inside a GPay/PhonePe QR code. */
export function parseUpiUri(text: string): { upiId: string; payeeName: string | null } | null {
  const trimmed = text.trim()
  if (!/^upi:\/\/pay\?/i.test(trimmed)) return isValidUpiId(trimmed) ? { upiId: trimmed, payeeName: null } : null
  try {
    const params = new URLSearchParams(trimmed.slice(trimmed.indexOf('?') + 1))
    const upiId = params.get('pa')?.trim()
    if (!upiId || !isValidUpiId(upiId)) return null
    return { upiId, payeeName: params.get('pn')?.trim() || null }
  } catch {
    return null
  }
}

/** Decodes a QR code from an uploaded image (a GPay "scan to pay" screenshot). */
export async function readQrFromImage(file: File): Promise<string | null> {
  const { default: jsQR } = await import('jsqr')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = url
    })
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function isLikelyMobile() {
  if (typeof navigator === 'undefined') return false
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

export function isIphone() {
  if (typeof navigator === 'undefined') return false
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
}

/** Opens the app and nothing more. Never add a payee or an amount: a payment to a person that starts from a link is refused. */
export const IPHONE_UPI_APPS = [
  { name: 'Google Pay', open: 'gpay://' },
  { name: 'PhonePe', open: 'phonepe://' },
  { name: 'Paytm', open: 'paytmmp://' },
] as const
