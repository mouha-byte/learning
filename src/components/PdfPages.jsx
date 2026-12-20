import { useEffect, useRef, useState } from 'react'
// Version « legacy » : fonctionne aussi sur les téléphones un peu anciens
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.min.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

// Dessine les pages du PDF dans l'application : même affichage sur ordinateur, Android et iPhone
export default function PdfPages({ url }) {
  const box = useRef(null)
  const [state, setState] = useState('loading') // loading | ready | error

  useEffect(() => {
    let dead = false
    let observer
    const holder = box.current
    setState('loading')
    holder.replaceChildren()
    const task = pdfjs.getDocument({ url })

    const draw = async (doc, canvas) => {
      const page = await doc.getPage(Number(canvas.dataset.page))
      const base = page.getViewport({ scale: 1 })
      const scale = (holder.clientWidth / base.width) * Math.min(devicePixelRatio || 1, 2)
      const viewport = page.getViewport({ scale })
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, viewport }).promise
    }

    task.promise
      .then(async (doc) => {
        const first = (await doc.getPage(1)).getViewport({ scale: 1 })
        if (dead) return
        // Une page n'est dessinée que lorsqu'elle approche de l'écran (mémoire limitée sur téléphone)
        observer = new IntersectionObserver(
          (entries) =>
            entries.forEach((e) => {
              if (!e.isIntersecting) return
              observer.unobserve(e.target)
              draw(doc, e.target).catch(() => !dead && setState('error'))
            }),
          { rootMargin: '600px' }
        )
        for (let n = 1; n <= doc.numPages; n++) {
          const canvas = document.createElement('canvas')
          canvas.dataset.page = n
          canvas.style.aspectRatio = `${first.width} / ${first.height}`
          canvas.setAttribute('role', 'img')
          canvas.setAttribute('aria-label', `Page ${n} sur ${doc.numPages}`)
          holder.appendChild(canvas)
          observer.observe(canvas)
        }
        setState('ready')
      })
      .catch(() => !dead && setState('error'))

    return () => {
      dead = true
      observer?.disconnect()
      task.destroy()
    }
  }, [url])

  return (
    <>
      {state === 'loading' && <div className="pdf pdf-empty">Chargement du PDF…</div>}
      {state === 'error' && <div className="alert">Impossible d’afficher ce PDF ici. Utilisez le lien ci-dessous.</div>}
      <div className="pdf-pages" ref={box} />
    </>
  )
}
