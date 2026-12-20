function PawnSilhouette({ variant, color }) {
  // 4 distinct standing figurine silhouettes (0: Crowned Knight, 1: Fox/Cat, 2: Star Mage, 3: Visor Bot)
  const v = variant % 4

  return (
    <svg
      viewBox="0 0 32 42"
      className="pawn-svg"
      aria-hidden="true"
    >
      {/* Grounded contact shadow */}
      <ellipse cx="16" cy="39" rx="9.5" ry="2.6" fill="rgba(0,0,0,0.48)" />

      {/* Base pedestal */}
      <path
        d="M8.5 36.5c0-2.8 3.2-4.8 7.5-4.8s7.5 2 7.5 4.8c0 1.2-1 2-2.4 2H10.9c-1.4 0-2.4-.8-2.4-2Z"
        fill={color}
        stroke="#111318"
        strokeWidth="1.5"
      />

      {/* Torso */}
      <path
        d="M11 32.5L13 21h6l2 11.5H11Z"
        fill={color}
        stroke="#111318"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {v === 0 && (
        <>
          {/* Crowned Knight head */}
          <circle cx="16" cy="14.5" r="6" fill={color} stroke="#111318" strokeWidth="1.5" />
          <path
            d="M11.5 9.5L12.5 5l3.5 2.5L19.5 5l1 4.5h-9Z"
            fill="#F5B82E"
            stroke="#111318"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="14.5" r="1.1" fill="#111318" />
          <circle cx="18" cy="14.5" r="1.1" fill="#111318" />
        </>
      )}

      {v === 1 && (
        <>
          {/* Cat / Fox ears figurine */}
          <path
            d="M10.5 13L10 6.5l5 3.5h2l5-3.5-.5 6.5"
            fill={color}
            stroke="#111318"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="14.8" r="6" fill={color} stroke="#111318" strokeWidth="1.5" />
          <circle cx="14" cy="14.6" r="1.1" fill="#111318" />
          <circle cx="18" cy="14.6" r="1.1" fill="#111318" />
          <path d="M15 17h2" stroke="#111318" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}

      {v === 2 && (
        <>
          {/* Pointed Mage Hat figurine */}
          <circle cx="16" cy="16" r="5.6" fill={color} stroke="#111318" strokeWidth="1.5" />
          <path
            d="M8.5 12.2h15L16 3.5l-7.5 8.7Z"
            fill={color}
            stroke="#111318"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="14.2" cy="16.2" r="1" fill="#111318" />
          <circle cx="17.8" cy="16.2" r="1" fill="#111318" />
        </>
      )}

      {v === 3 && (
        <>
          {/* Visor Bot figurine */}
          <line x1="16" y1="8.5" x2="16" y2="5" stroke="#111318" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16" cy="4.5" r="1.6" fill="#F3F4F6" stroke="#111318" strokeWidth="1.1" />
          <rect
            x="10"
            y="9"
            width="12"
            height="11"
            rx="4"
            fill={color}
            stroke="#111318"
            strokeWidth="1.5"
          />
          <rect x="12" y="12.2" width="8" height="3.8" rx="1.8" fill="#111318" />
          <circle cx="14.2" cy="14.1" r="0.9" fill="#F3F4F6" />
          <circle cx="17.8" cy="14.1" r="0.9" fill="#F3F4F6" />
        </>
      )}
    </svg>
  )
}

export default function PlayerPawn({
  player,
  playerIndex,
  xPercent,
  yPercent,
  offsetX = 0,
  offsetY = 0,
  isActive = false,
  isHopping = false,
  hopNonce = 0,
  isLanding = false,
  isSliding = false,
  is25D = true,
}) {
  return (
    <div
      className={[
        'pawn-anchor',
        isActive ? 'pawn-anchor--active' : '',
        isSliding ? 'pawn-anchor--sliding' : '',
        is25D ? 'pawn-anchor--25d' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        '--offset-x': `${offsetX}px`,
        '--offset-y': `${offsetY}px`,
      }}
      title={`${player.name} (Tile ${player.position})`}
    >
      <div
        key={isHopping ? `hop-${hopNonce}` : 'idle'}
        className={[
          'pawn-body',
          isActive && !isHopping && !isSliding ? 'pawn-body--idle' : '',
          isHopping ? 'pawn-body--hop' : '',
          isLanding ? 'pawn-body--land' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <PawnSilhouette variant={playerIndex} color={player.color} />
        <span className="pawn-badge tabular">{playerIndex + 1}</span>
      </div>
    </div>
  )
}
