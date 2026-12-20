import { useState } from 'react'
import { RotatePhoneIcon } from './Icons'

const DISMISS_KEY = 'pbh_portrait_dismissed'

export default function RotateLandscapePrompt() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  if (dismissed) return null

  function handleDismiss() {
    setDismissed(true)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  return (
    <div className="rotate-landscape-overlay" role="dialog" aria-label="Rotate device to landscape">
      <div className="rotate-landscape-card">
        <div className="rotate-phone-anim">
          <RotatePhoneIcon size={54} />
        </div>
        <h3 className="rotate-landscape-title">Best in Landscape!</h3>
        <p className="rotate-landscape-desc">
          Rotate your phone to landscape for the best 3D board view!
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleDismiss}
        >
          Continue in Portrait
        </button>
      </div>
    </div>
  )
}
