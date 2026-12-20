import { useCallback, useEffect, useRef, useState } from 'react'
import { FullscreenEnterIcon, FullscreenExitIcon } from './Icons'

function getIsNativeFullscreen() {
  if (typeof document === 'undefined') return false
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement)
}

function applyBoardFullscreenClass(active) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (active) {
    root.classList.add('board-fullscreen')
    root.dataset.boardFullscreen = 'true'
  } else {
    root.classList.remove('board-fullscreen')
    delete root.dataset.boardFullscreen
  }
}

export default function FullscreenButton({ className = '', lockOrientation = true }) {
  const [isBoardFullscreen, setIsBoardFullscreen] = useState(
    () =>
      getIsNativeFullscreen() ||
      (typeof document !== 'undefined' &&
        document.documentElement.classList.contains('board-fullscreen')),
  )
  const usedNativeRef = useRef(getIsNativeFullscreen())

  const exitBoardFullscreen = useCallback(async () => {
    applyBoardFullscreenClass(false)
    setIsBoardFullscreen(false)
    usedNativeRef.current = false
    try {
      if (getIsNativeFullscreen()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen()
        }
      }
    } catch {
      // Ignore exit errors
    }
    try {
      window.screen?.orientation?.unlock?.()
    } catch {
      // Ignore unsupported orientation unlock
    }
  }, [])

  // Sync with native Fullscreen API (e.g. pressing Esc on Mac exits .board-fullscreen automatically)
  useEffect(() => {
    function onNativeChange() {
      const nativeActive = getIsNativeFullscreen()
      if (nativeActive) {
        usedNativeRef.current = true
        applyBoardFullscreenClass(true)
        setIsBoardFullscreen(true)
      } else if (usedNativeRef.current) {
        usedNativeRef.current = false
        applyBoardFullscreenClass(false)
        setIsBoardFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', onNativeChange)
    document.addEventListener('webkitfullscreenchange', onNativeChange)
    return () => {
      document.removeEventListener('fullscreenchange', onNativeChange)
      document.removeEventListener('webkitfullscreenchange', onNativeChange)
    }
  }, [])

  // Also allow Esc key to exit CSS-only fullscreen cleanly
  useEffect(() => {
    if (!isBoardFullscreen) return undefined
    function onKeyDown(e) {
      if (e.code === 'Escape' && !getIsNativeFullscreen()) {
        exitBoardFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [exitBoardFullscreen, isBoardFullscreen])

  // Preserve fullscreen when navigating between the lobby and the board.
  async function handleToggle() {
    if (isBoardFullscreen) {
      await exitBoardFullscreen()
      return
    }

    // Always enable CSS edge-to-edge fullscreen immediately (works on iPhone Safari too!)
    applyBoardFullscreenClass(true)
    setIsBoardFullscreen(true)

    try {
      const el = document.documentElement
      if (el.requestFullscreen) {
        await el.requestFullscreen()
        usedNativeRef.current = true
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen()
        usedNativeRef.current = true
      }
    } catch {
      // Native fullscreen unavailable (e.g. iOS Safari) — CSS edge-to-edge remains active
    }

    try {
      if (lockOrientation) await window.screen?.orientation?.lock?.('landscape')
    } catch {
      // Ignore unsupported orientation lock
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm icon-only-btn ${className}`.trim()}
      onClick={handleToggle}
      aria-pressed={isBoardFullscreen}
      aria-label={isBoardFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      title={isBoardFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen Board'}
    >
      {isBoardFullscreen ? (
        <FullscreenExitIcon size={15} />
      ) : (
        <FullscreenEnterIcon size={15} />
      )}
    </button>
  )
}
