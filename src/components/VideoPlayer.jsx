import { useEffect, useRef } from 'react'
import { youtubeId } from '../lib/utils'

let ytReady
function loadYouTubeApi() {
  if (!ytReady) {
    ytReady = new Promise((resolve) => {
      if (window.YT?.Player) return resolve(window.YT)
      window.onYouTubeIframeAPIReady = () => resolve(window.YT)
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(s)
    })
  }
  return ytReady
}

/**
 * Lecteur vidéo avec reprise de la lecture.
 * - Lien YouTube (vidéo non répertoriée ou direct) : lecteur YouTube sans cookies.
 * - Autre lien (.mp4, .m3u8 d'un service de streaming) : lecteur HTML5.
 * onProgress(seconds, duration) est appelé toutes les 5 s et en fin de vidéo.
 */
export default function VideoPlayer({ url, startAt = 0, onProgress, live = false }) {
  const box = useRef(null)
  const cb = useRef(onProgress)
  cb.current = onProgress
  const ytId = youtubeId(url)

  useEffect(() => {
    if (!ytId || !box.current) return
    let player, timer, dead
    const report = () => {
      try {
        const t = player.getCurrentTime(), d = player.getDuration()
        if (d > 0) cb.current?.(t, d)
      } catch {}
    }
    loadYouTubeApi().then((YT) => {
      if (dead) return
      const el = document.createElement('div')
      box.current.appendChild(el)
      player = new YT.Player(el, {
        videoId: ytId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { start: live ? 0 : Math.floor(startAt), rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onStateChange: (e) => e.data === YT.PlayerState.ENDED && report(),
        },
      })
      if (!live) timer = setInterval(report, 5000)
    })
    return () => {
      dead = true
      clearInterval(timer)
      report()
      player?.destroy?.()
      if (box.current) box.current.innerHTML = ''
    }
  }, [ytId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!url) return <div className="video video-empty">Vidéo bientôt disponible</div>
  if (ytId) return <div className="video" ref={box} />

  return (
    <div className="video">
      <video
        src={url}
        controls
        playsInline
        onLoadedMetadata={(e) => startAt && !live && (e.target.currentTime = startAt)}
        onTimeUpdate={(e) => {
          const v = e.target
          if (!v._last || Math.abs(v.currentTime - v._last) >= 5) {
            v._last = v.currentTime
            cb.current?.(v.currentTime, v.duration)
          }
        }}
        onEnded={(e) => cb.current?.(e.target.duration, e.target.duration)}
      />
    </div>
  )
}
