const phone = () => matchMedia('(pointer: coarse)').matches

// Taille réelle des images de la caméra (getSettings ne tient pas toujours compte de la rotation)
async function frameSize(stream) {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.srcObject = stream
  await v.play().catch(() => {})
  if (!v.videoWidth) await new Promise((r) => ((v.onloadedmetadata = r), setTimeout(r, 1500)))
  const size = [v.videoWidth, v.videoHeight]
  v.srcObject = null
  return size
}

// Caméra + micro. Sur un téléphone tenu debout, on veut une image verticale (pas de format « panorama »).
export async function openCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 25 } },
    audio: { echoCancellation: true, noiseSuppression: true },
  })
  if (phone() && matchMedia('(orientation: portrait)').matches) {
    const [w, h] = await frameSize(stream)
    // Certains téléphones livrent quand même du paysage : on redemande en inversant largeur et hauteur
    if (w > h) {
      await stream.getVideoTracks()[0]
        .applyConstraints({ width: { ideal: 720 }, height: { ideal: 1280 }, aspectRatio: { ideal: 9 / 16 } })
        .catch(() => {})
    }
  }
  return stream
}
