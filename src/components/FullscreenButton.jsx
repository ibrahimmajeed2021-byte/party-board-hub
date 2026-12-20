import { useEffect, useState } from 'react'
import { FullscreenEnterIcon, FullscreenExitIcon } from './Icons'

function getIsFullscreen() {
  if (typeof document === 'undefined') return false
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement)
}

export default function FullscreenButton({ className = '' }) {
  const [isFullscreen, setIsFullscreen] = useState(getIsFullscreen)

  useEffect(() => {
    function sync() {
      setIsFullscreen(getIsFullscreen())
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])

  async function handleToggle() {
    try {
      if (getIsFullscreen()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen()
        }
        try {
          window.screen?.orientation?.unlock?.()
        } catch {
          // Ignore unsupported orientation unlock
        }
      } else {
        const el = document.documentElement
        if (el.requestFullscreen) {
          await el.requestFullscreen()
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen()
        }
        try {
          await window.screen?.orientation?.lock?.('landscape')
        } catch {
          // Ignore unsupported orientation lock (e.g. desktop / iOS Safari)
        }
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm icon-only-btn ${className}`.trim()}
      onClick={handleToggle}
      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
    >
      {isFullscreen ? (
        <FullscreenExitIcon size={15} />
      ) : (
        <FullscreenEnterIcon size={15} />
      )}
    </button>
  )
}
