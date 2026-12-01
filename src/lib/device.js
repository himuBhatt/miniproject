// Stable per-browser device id. Bound to the student account on first scan.
export function getDeviceId() {
  let id = localStorage.getItem('qra_device_id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('qra_device_id', id)
  }
  return id
}
