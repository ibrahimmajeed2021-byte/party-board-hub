export function CoinIcon({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="#F5B82E" stroke="#C98A0E" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="6.5" stroke="#FFE28A" strokeWidth="1.25" />
      <path
        d="M12 8.2v7.6M9.8 10.2c0-.9.9-1.5 2.2-1.5s2.2.6 2.2 1.5c0 1.7-4.4 1.2-4.4 3.1 0 .9 1 1.5 2.2 1.5s2.2-.6 2.2-1.5"
        stroke="#784C04"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ShopIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 8h12l1 12H5L6 8Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9 8V6a3 3 0 0 1 6 0v2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function LadderIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function SnakeIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 18c0-2.5 2.5-3.5 6-3.5s6-1 6-3.5-2.5-3.5-6-3.5-5-1-5-3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="7" cy="4.5" r="1.5" fill="currentColor" />
    </svg>
  )
}

export function LuckyIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3l2.2 6.2L20.5 11l-6.3 1.8L12 19l-2.2-6.2L3.5 11l6.3-1.8L12 3Z"
        fill="currentColor"
      />
    </svg>
  )
}

export function UnluckyIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3L21 19H3L12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 9.5v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="16.2" r="1" fill="currentColor" />
    </svg>
  )
}

export function EventIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 2L4.5 13.5H11L10 22l9.5-11.5H13L13 2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ChanceIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 4h4v4M4 20l6-6m10-10l-6 6M16 20h4v-4M4 4l16 16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BowserIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3c2.5 3 5.5 5 5.5 9.5a5.5 5.5 0 1 1-11 0c0-2.1.9-3.9 2.2-5.4.1 1.6 1 2.7 2.1 2.9C10.5 7.4 10.9 5 12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DiceIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" />
    </svg>
  )
}

export function ShieldIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3l7.5 3v5.5c0 4.6-3.1 8.4-7.5 9.5-4.4-1.1-7.5-4.9-7.5-9.5V6L12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SwapIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 7h11l-3-3M17 17H6l3 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CurseIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 8v7m0 0l-3-3m3 3l3-3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function TargetIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </svg>
  )
}

export function CrownIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 17l1.5-9 4.5 4 2-6 2 6 4.5-4L20 17H4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FlagIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 20V4m0 0h11l-2.5 4.5L17 13H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function TrophyIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5a2 2 0 0 0 2 4h1M16 6h3a2 2 0 0 1-2 4h-1M12 13v5M8.5 20h7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function VolumeOnIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M11 5L6 9H3v6h3l5 4V5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function VolumeOffIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M11 5L6 9H3v6h3l5 4V5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M16 9l5 6m0-6l-5 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function MagnetIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 5v7a6 6 0 0 0 12 0V5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M4.5 5h3M16.5 5h3M4.5 8.5h3M16.5 8.5h3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function BootIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 5h6v8l4.5 1.8A2 2 0 0 1 19 16.7V19H5v-3.5L7 13V5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BoostIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4l5 6h-3.2v5.5h-3.6V10H7l5-6ZM8.5 19.5h7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FlipIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M17 4l3 3-3 3M20 7H9a4 4 0 0 0-4 4v1M7 20l-3-3 3-3M4 17h11a4 4 0 0 0 4-4v-1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DoubleExitIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 18V8m0 0L4 11m3-3l3 3M17 18V8m0 0l-3 3m3-3l3 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function GiftIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="9" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 9v11M4 13h16M12 9H8.5a2 2 0 1 1 0-4C10.5 5 12 9 12 9Zm0 0h3.5a2 2 0 1 0 0-4C13.5 5 12 9 12 9Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function StarIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.7 6.6 19.6l1-6.1-4.4-4.3 6.1-.9L12 2.8Z"
        fill="#F5B82E"
        stroke="#C98A0E"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function WarpBoxIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M9 12a3 3 0 1 1 3 3m0-3v6m-4.5-9.5h9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function GoldenPipeIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 9h14v3.5H5V9Z"
        fill="#FACC15"
        stroke="#B45309"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M7 12.5h10v7H7v-7Z"
        fill="#FDE047"
        stroke="#B45309"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 3.5l1.1 2.2 2.4.4-1.8 1.7.4 2.4L12 9l-2.1 1.2.4-2.4L8.5 6.1l2.4-.4L12 3.5Z"
        fill="#F59E0B"
      />
    </svg>
  )
}

export function DuelIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 19l6-6m0 0l7-7v4m-7 3l-2-2m10 8l-6-6m0 0l-7-7v4m7 3l2-2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PhantomIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 12a7 7 0 0 1 14 0v7.5l-2.3-1.8-2.4 1.8-2.3-1.8-2.3 1.8-2.4-1.8L5 19.5V12Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="11.5" r="1.2" fill="currentColor" />
      <circle cx="14.5" cy="11.5" r="1.2" fill="currentColor" />
    </svg>
  )
}

export function TurboCapIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 3L6 13h5l-1 8 8-11h-5l0-7Z"
        fill="#FACC15"
        stroke="#B45309"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function StarWhistleIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 17V7l10-2v10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="17.5" r="2.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.5" cy="15.5" r="2.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

export function SwapMirrorIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="3" width="12" height="16" rx="6" stroke="currentColor" strokeWidth="2" />
      <path d="M9.5 9.5l5-3m-4.5 7l4-2.5M9 21h6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

export function PlunderChestIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="7" width="18" height="13" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M3 12h18M10 12v3h4v-3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

export function CameraIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="7" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="13" r="3" stroke="currentColor" strokeWidth="2" />
      <path d="M8.5 7l1.2-2h4.6l1.2 2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

export function FullscreenEnterIcon({ size = 15, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FullscreenExitIcon({ size = 15, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function RotatePhoneIcon({ size = 44, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="14" y="6" width="20" height="34" rx="4" fill="#EFF6FF" stroke="#1E293B" strokeWidth="2.6" />
      <circle cx="24" cy="35" r="1.8" fill="#1E293B" />
      <path
        d="M8 22a16 16 0 0 1 28-10m0 0-5-.6m5 .6-.9 4.8"
        stroke="#0EA5E9"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SpaceIcon({ type, size = 14, className = '' }) {
  switch (type) {
    case 'start':
      return <FlagIcon size={size} className={className} />
    case 'finish':
      return <CrownIcon size={size} className={className} />
    case 'blue':
      return <CoinIcon size={size} className={className} />
    case 'red':
      return <CurseIcon size={size} className={className} />
    case 'shop':
      return <ShopIcon size={size} className={className} />
    case 'item':
      return <GiftIcon size={size} className={className} />
    case 'lucky':
      return <LuckyIcon size={size} className={className} />
    case 'unlucky':
      return <UnluckyIcon size={size} className={className} />
    case 'event':
      return <EventIcon size={size} className={className} />
    case 'chanceTime':
      return <ChanceIcon size={size} className={className} />
    case 'bowser':
      return <BowserIcon size={size} className={className} />
    case 'vs':
      return <DuelIcon size={size} className={className} />
    case 'phantom':
      return <PhantomIcon size={size} className={className} />
    default:
      return null
  }
}

export function ItemIcon({ itemId, size = 16, className = '' }) {
  switch (itemId) {
    case 'doubleDice':
    case 'tripleDice':
      return <DiceIcon size={size} className={className} />
    case 'cursedDice':
      return <CurseIcon size={size} className={className} />
    case 'customDice':
      return <TargetIcon size={size} className={className} />
    case 'snakeShield':
    case 'safeShield':
      return <ShieldIcon size={size} className={className} />
    case 'swapPipe':
      return <SwapIcon size={size} className={className} />
    case 'luckySix':
      return <LuckyIcon size={size} className={className} />
    case 'jinxToken':
      return <EventIcon size={size} className={className} />
    case 'coinMagnet':
      return <MagnetIcon size={size} className={className} />
    case 'goldenBoot':
      return <BootIcon size={size} className={className} />
    case 'ladderBoost':
      return <BoostIcon size={size} className={className} />
    case 'boardFlipper':
      return <FlipIcon size={size} className={className} />
    case 'doubleExit':
      return <DoubleExitIcon size={size} className={className} />
    case 'warpBox':
      return <WarpBoxIcon size={size} className={className} />
    case 'goldenPipe':
      return <GoldenPipeIcon size={size} className={className} />
    case 'turboShroom':
      return <TurboCapIcon size={size} className={className} />
    case 'starWhistle':
      return <StarWhistleIcon size={size} className={className} />
    case 'swapMirror':
      return <SwapMirrorIcon size={size} className={className} />
    case 'plunderChest':
      return <PlunderChestIcon size={size} className={className} />
    case 'duelGlove':
      return <DuelIcon size={size} className={className} />
    default:
      return <DiceIcon size={size} className={className} />
  }
}
