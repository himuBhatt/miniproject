import { useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

export default function GalleryScan({ onScan, disabled }) {
  const inputRef = useRef(null)
  const [error, setError] = useState('')

  async function scanFile(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setError('')
    const scanner = new Html5Qrcode('qr-reader-file')
    try {
      const text = await scanner.scanFile(file, true)
      onScan(text)
    } catch {
      setError('Could not find a QR code in that image.')
    } finally {
      event.target.value = ''
    }
  }

  return (
    <div>
      <div id="qr-reader-file" hidden />
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={scanFile}
        hidden
      />
      <button
        type="button"
        className="btn ghost"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        Choose QR from gallery
      </button>
      {error && <p className="error small">{error}</p>}
    </div>
  )
}