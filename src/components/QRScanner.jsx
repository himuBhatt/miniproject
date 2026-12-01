import { useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

// Opens the rear camera and calls onScan(text) once per successful decode.
export default function QRScanner({ onScan, paused }) {
  const scannerRef = useRef(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const scanner = new Html5Qrcode('qr-reader')
    scannerRef.current = scanner
    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (text) => {
          if (!pausedRef.current) onScan(text)
        },
        () => {}
      )
      .catch((e) => console.error('Camera error', e))

    return () => {
      scanner.isScanning && scanner.stop().then(() => scanner.clear()).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div id="qr-reader" className="scanner" />
}
