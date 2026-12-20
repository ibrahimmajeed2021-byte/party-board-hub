import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'

function shadeHex(hex, percent) {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean, 16)
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + Math.round(2.55 * percent)))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + Math.round(2.55 * percent)))
  const b = Math.min(255, Math.max(0, (num & 255) + Math.round(2.55 * percent)))
  return `rgb(${r}, ${g}, ${b})`
}

function createSkyGradientTexture(stops) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color)
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createSkylineWindowTexture(accentHex, secondaryHex) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  // Bright electric-indigo tower facade (not pitch black)
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#4338ca')
  grad.addColorStop(1, '#312e81')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 256)

  // Subtle vertical building ribs
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(0, 0, 10, 256)
  ctx.fillRect(118, 0, 10, 256)

  // Glowing pastel neon window grid
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const lit = Math.random() > 0.25
      if (!lit) continue
      ctx.fillStyle =
        Math.random() > 0.68
          ? secondaryHex
          : Math.random() > 0.28
            ? accentHex
            : '#fef08a'
      ctx.globalAlpha = 0.78 + Math.random() * 0.22
      ctx.fillRect(16 + col * 25, 14 + row * 19, 16, 10)
    }
  }
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createRadialArenaFloorTexture(innerHex, midHex, outerHex) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256)
  grad.addColorStop(0, innerHex)
  grad.addColorStop(0.55, midHex)
  grad.addColorStop(1, outerHex)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)

  // Cheerful concentric arena rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.lineWidth = 3
  for (const r of [90, 150, 210]) {
    ctx.beginPath()
    ctx.arc(256, 256, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createRichTileTexture({
  size = 256,
  tileNumber = null,
  tileType = 'normal',
  bg = '#3B82F6',
  accent = '#DBEAFE',
  tag = '',
}) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const s = size / 256
  const isGoldTile = tileType === 'start' || tileType === 'finish'
  const ink = '#1E293B'

  // Vibrant glossy saturated gradient base
  const grad = ctx.createLinearGradient(0, 0, size, size)
  grad.addColorStop(0, shadeHex(bg, 16))
  grad.addColorStop(0.55, bg)
  grad.addColorStop(1, shadeHex(bg, -14))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Glossy candy specular sheen across top-left
  ctx.save()
  const sheen = ctx.createLinearGradient(0, 0, size * 0.72, size * 0.72)
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)')
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.12)')
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = sheen
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(size * 0.85, 0)
  ctx.lineTo(0, size * 0.72)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Subtle polka dots on normal tiles
  if (tileType === 'normal') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
    for (let x = 44; x <= 212; x += 42) {
      for (let y = 44; y <= 212; y += 42) {
        ctx.beginPath()
        ctx.arc(x * s, y * s, 3.4 * s, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // Crisp glossy white inner frame + bold comic ink outer outline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'
  ctx.lineWidth = 9 * s
  ctx.strokeRect(11 * s, 11 * s, 234 * s, 234 * s)

  ctx.strokeStyle = ink
  ctx.lineWidth = 5 * s
  ctx.strokeRect(4 * s, 4 * s, 248 * s, 248 * s)

  // Corner rivets
  ctx.fillStyle = isGoldTile
    ? '#B45309'
    : tileType === 'normal'
      ? 'rgba(255, 255, 255, 0.9)'
      : accent
  for (const [rx, ry] of [
    [24, 24],
    [232, 24],
    [24, 232],
    [232, 232],
  ]) {
    ctx.beginPath()
    ctx.arc(rx * s, ry * s, 4 * s, 0, Math.PI * 2)
    ctx.fill()
  }

  // ===== HAND-CRAFTED ILLUSTRATED CANVAS EMBLEMS =====
  const cx = 128 * s
  const cy = (tileNumber !== null ? 132 : 114) * s
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  if (tileType === 'lucky') {
    // Bright 4-leaf clover + sparkle dots
    const leafOffsets = [
      [-22, -16],
      [22, -16],
      [-22, 18],
      [22, 18],
    ]
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    // Stem
    ctx.beginPath()
    ctx.moveTo(cx, cy + 16 * s)
    ctx.quadraticCurveTo(cx + 8 * s, cy + 44 * s, cx + 22 * s, cy + 52 * s)
    ctx.stroke()
    for (const [ox, oy] of leafOffsets) {
      ctx.fillStyle = '#BEF264'
      ctx.beginPath()
      ctx.arc(cx + ox * s, cy + oy * s, 22 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.fillStyle = '#FEF08A'
    ctx.beginPath()
    ctx.arc(cx, cy + 1 * s, 8 * s, 0, Math.PI * 2)
    ctx.fill()
    // Tiny sparkle dots
    for (const [sx, sy] of [
      [-52, -40],
      [54, -36],
      [50, 38],
    ]) {
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(cx + sx * s, cy + sy * s, 5 * s, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (tileType === 'unlucky') {
    // Grumpy storm cloud + bright yellow lightning bolt
    ctx.fillStyle = '#E2E8F0'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    ctx.beginPath()
    ctx.arc(cx - 28 * s, cy - 6 * s, 22 * s, Math.PI * 0.5, Math.PI * 1.65)
    ctx.arc(cx - 4 * s, cy - 22 * s, 28 * s, Math.PI * 1.05, Math.PI * 1.92)
    ctx.arc(cx + 28 * s, cy - 6 * s, 22 * s, Math.PI * 1.35, Math.PI * 0.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Lightning bolt
    ctx.fillStyle = '#FDE047'
    ctx.beginPath()
    ctx.moveTo(cx + 4 * s, cy + 6 * s)
    ctx.lineTo(cx - 14 * s, cy + 32 * s)
    ctx.lineTo(cx + 2 * s, cy + 32 * s)
    ctx.lineTo(cx - 8 * s, cy + 56 * s)
    ctx.lineTo(cx + 22 * s, cy + 24 * s)
    ctx.lineTo(cx + 6 * s, cy + 24 * s)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (tileType === 'item') {
    // Cute wrapped gift box with golden ribbon & bow
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    // Box body
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(cx - 42 * s, cy - 18 * s, 84 * s, 64 * s)
    ctx.strokeRect(cx - 42 * s, cy - 18 * s, 84 * s, 64 * s)
    // Lid
    ctx.fillStyle = '#E0F2FE'
    ctx.fillRect(cx - 48 * s, cy - 34 * s, 96 * s, 20 * s)
    ctx.strokeRect(cx - 48 * s, cy - 34 * s, 96 * s, 20 * s)
    // Golden ribbon cross
    ctx.fillStyle = '#FACC15'
    ctx.fillRect(cx - 11 * s, cy - 34 * s, 22 * s, 80 * s)
    ctx.strokeRect(cx - 11 * s, cy - 34 * s, 22 * s, 80 * s)
    // Bow loops
    ctx.beginPath()
    ctx.ellipse(cx - 18 * s, cy - 44 * s, 16 * s, 10 * s, -0.35, 0, Math.PI * 2)
    ctx.ellipse(cx + 18 * s, cy - 44 * s, 16 * s, 10 * s, 0.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else if (tileType === 'phantom') {
    // Playful cute ghost silhouette with round eyes
    ctx.fillStyle = '#F8FAFC'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    ctx.beginPath()
    ctx.arc(cx, cy - 12 * s, 38 * s, Math.PI, 0, false)
    ctx.lineTo(cx + 38 * s, cy + 40 * s)
    ctx.quadraticCurveTo(cx + 25 * s, cy + 28 * s, cx + 13 * s, cy + 40 * s)
    ctx.quadraticCurveTo(cx, cy + 28 * s, cx - 13 * s, cy + 40 * s)
    ctx.quadraticCurveTo(cx - 25 * s, cy + 28 * s, cx - 38 * s, cy + 40 * s)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Cute round eyes + blush
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.arc(cx - 14 * s, cy - 10 * s, 7 * s, 0, Math.PI * 2)
    ctx.arc(cx + 14 * s, cy - 10 * s, 7 * s, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#F472B6'
    ctx.beginPath()
    ctx.arc(cx - 24 * s, cy + 2 * s, 5 * s, 0, Math.PI * 2)
    ctx.arc(cx + 24 * s, cy + 2 * s, 5 * s, 0, Math.PI * 2)
    ctx.fill()
  } else if (tileType === 'bowser') {
    // Spiked fiery hazard crown / flame crest
    ctx.fillStyle = '#FACC15'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    ctx.beginPath()
    ctx.moveTo(cx - 44 * s, cy + 32 * s)
    ctx.lineTo(cx - 50 * s, cy - 22 * s)
    ctx.lineTo(cx - 20 * s, cy + 2 * s)
    ctx.lineTo(cx, cy - 42 * s)
    ctx.lineTo(cx + 20 * s, cy + 2 * s)
    ctx.lineTo(cx + 50 * s, cy - 22 * s)
    ctx.lineTo(cx + 44 * s, cy + 32 * s)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Crimson center jewel
    ctx.fillStyle = '#EF4444'
    ctx.beginPath()
    ctx.arc(cx, cy + 12 * s, 11 * s, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else if (tileType === 'vs') {
    // Crossed lightning bolts clash emblem
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    ctx.fillStyle = '#FEF08A'
    for (const dir of [-1, 1]) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(dir * 0.58)
      ctx.beginPath()
      ctx.moveTo(-10 * s, -48 * s)
      ctx.lineTo(14 * s, -4 * s)
      ctx.lineTo(-2 * s, -4 * s)
      ctx.lineTo(12 * s, 48 * s)
      ctx.lineTo(-14 * s, 4 * s)
      ctx.lineTo(2 * s, 4 * s)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  } else if (tileType === 'shop') {
    // Striped market awning + gold coin badge
    ctx.strokeStyle = ink
    ctx.lineWidth = 5 * s
    const stripeW = 24 * s
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FF4D6D'
      ctx.fillRect(cx - 48 * s + i * stripeW, cy - 40 * s, stripeW, 30 * s)
      ctx.strokeRect(cx - 48 * s + i * stripeW, cy - 40 * s, stripeW, 30 * s)
    }
    ctx.fillStyle = '#FACC15'
    ctx.beginPath()
    ctx.arc(cx, cy + 20 * s, 26 * s, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#92400E'
    ctx.fillRect(cx - 4 * s, cy + 8 * s, 8 * s, 24 * s)
  } else if (tileType === 'chanceTime') {
    // Swirling twin arrows + gold star
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 10 * s
    ctx.beginPath()
    ctx.arc(cx, cy, 40 * s, 0.2, Math.PI * 0.85)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, 40 * s, Math.PI + 0.2, Math.PI * 1.85)
    ctx.stroke()
    // Center star
    ctx.fillStyle = '#FACC15'
    ctx.strokeStyle = ink
    ctx.lineWidth = 5 * s
    ctx.beginPath()
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 24 * s : 11 * s
      const a = (i * Math.PI) / 5 - Math.PI / 2
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (tileType === 'event') {
    // Sparkling golden exclamation burst
    ctx.fillStyle = '#FEF08A'
    ctx.strokeStyle = ink
    ctx.lineWidth = 6 * s
    ctx.beginPath()
    ctx.roundRect(cx - 12 * s, cy - 44 * s, 24 * s, 56 * s, 10 * s)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy + 32 * s, 12 * s, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else if (tileType === 'blue' || tileType === 'red') {
    // Bold coin ring emblem
    ctx.fillStyle = tileType === 'blue' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.18)'
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 7 * s
    ctx.beginPath()
    ctx.arc(cx, cy + 12 * s, 56 * s, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else if (isGoldTile || tileType === 'safe') {
    // Glossy golden star crest + checkered flourish
    ctx.fillStyle = 'rgba(180, 83, 9, 0.22)'
    for (let i = 0; i < 6; i += 1) {
      if (i % 2 === 0) ctx.fillRect((20 + i * 36) * s, 212 * s, 36 * s, 18 * s)
    }
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = ink
    ctx.lineWidth = 5 * s
    ctx.beginPath()
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 36 * s : 16 * s
      const a = (i * Math.PI) / 5 - Math.PI / 2
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()

  const labelColor = isGoldTile ? '#451A03' : '#FFFFFF'
  const labelOutline = isGoldTile ? 'rgba(255,255,255,0.8)' : ink

  // Tile number (top-left, Snakes & Ladders)
  if (tileNumber !== null && tileNumber !== undefined) {
    ctx.font = `900 ${Math.round(42 * s)}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 6 * s
    ctx.strokeStyle = labelOutline
    ctx.strokeText(String(tileNumber), 26 * s, 28 * s)
    ctx.fillStyle = labelColor
    ctx.fillText(String(tileNumber), 26 * s, 28 * s)
  }

  // Bold readable caption tag (centered for +3/-3, bottom ribbon for illustrated icons)
  if (tag) {
    const isNumericCoin = tileType === 'blue' || tileType === 'red'
    const fontPx = isNumericCoin
      ? Math.round(64 * s)
      : tag.length <= 4
        ? Math.round(34 * s)
        : Math.round(28 * s)
    const ty = isNumericCoin ? cy + 14 * s : 210 * s
    ctx.font = `900 ${fontPx}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = (isNumericCoin ? 9 : 7) * s
    ctx.strokeStyle = labelOutline
    ctx.strokeText(tag, cx, ty)
    ctx.fillStyle = labelColor
    ctx.fillText(tag, cx, ty)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createCircularDiscTexture({
  size = 256,
  tileType = 'blue',
  bg = '#3B82F6',
  accent = '#DBEAFE',
  tag = '',
}) {
  const baseTex = createRichTileTexture({
    size,
    tileNumber: null,
    tileType,
    bg,
    accent,
    tag,
  })
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const r = size / 2

  ctx.save()
  ctx.beginPath()
  ctx.arc(r, r, r - 4, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(baseTex.image, 0, 0, size, size)
  ctx.restore()
  baseTex.dispose()

  // Crisp white circular rim + dark comic ink outline
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = (size / 256) * 14
  ctx.beginPath()
  ctx.arc(r, r, r - (size / 256) * 10, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#1E293B'
  ctx.lineWidth = (size / 256) * 6
  ctx.beginPath()
  ctx.arc(r, r, r - (size / 256) * 3, 0, Math.PI * 2)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createMiniTileProp(tileType, worldPos, boardTopY, scale = 1) {
  const group = new THREE.Group()
  let created = false

  if (tileType === 'shop') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.45,
      }),
    )
    group.add(gem)
    created = true
  } else if (tileType === 'item') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.24 * scale, 0.24 * scale),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.3,
      }),
    )
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.26 * scale, 0.06 * scale, 0.26 * scale),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
      }),
    )
    group.add(box, ribbon)
    created = true
  } else if (tileType === 'chanceTime') {
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0xdb2777,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.55,
      }),
    )
    diamond.scale.set(1, 1.35, 1)
    group.add(diamond)
    created = true
  } else if (tileType === 'bowser') {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.18 * scale, 0.045 * scale, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      }),
    )
    crown.rotation.x = Math.PI / 2
    group.add(crown)
    created = true
  } else if (tileType === 'vs') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.55,
      }),
    )
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28 * scale, 0.035 * scale, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    )
    ring.rotation.x = Math.PI / 3
    group.add(gem, ring)
    created = true
  } else if (tileType === 'phantom') {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2 * scale, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.85,
        roughness: 0.18,
      }),
    )
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.27 * scale, 0.032 * scale, 8, 18),
      new THREE.MeshBasicMaterial({ color: 0xe9d5ff }),
    )
    halo.rotation.x = Math.PI / 2
    group.add(orb, halo)
    created = true
  } else if (tileType === 'finish') {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
        roughness: 0.16,
        metalness: 0.75,
      }),
    )
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32 * scale, 0.03 * scale, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    )
    group.add(star, ring)
    created = true
  }

  if (!created) return null

  const offset = tileType === 'finish' ? 0 : 0.42 * scale
  const baseY = boardTopY + (tileType === 'finish' ? 0.82 * scale : 0.44 * scale)
  group.position.set(worldPos.x + offset, baseY, worldPos.z - offset)
  return {
    mesh: group,
    baseY,
    phase: Math.random() * Math.PI * 2,
  }
}

function createFluffyCloud(scale = 1) {
  const cloud = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.22,
    roughness: 0.85,
    flatShading: true,
  })
  const puffs = [
    [0, 0, 0, 1.35],
    [-1.15, -0.18, 0.15, 0.98],
    [1.15, -0.15, -0.1, 1.05],
    [-0.45, 0.42, -0.25, 0.88],
    [0.52, 0.36, 0.25, 0.85],
  ]
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat)
    puff.position.set(px, py, pz)
    cloud.add(puff)
  }
  cloud.scale.setScalar(scale)
  return cloud
}

function disposeTree(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose()
    if (child.material) {
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material]
      for (const m of mats) {
        if (m.map) m.map.dispose()
        m.dispose()
      }
    }
  })
}

export function buildBoardEnvironment(scene, themeId = 'obsidian', boardRadius = 10) {
  const cfg = getThemeConfig(themeId)
  const group = new THREE.Group()
  const animators = []

  // Stepped floating pedestal rim beneath the board slab
  const stepWidth = boardRadius * 2.1
  const underStep = new THREE.Mesh(
    new THREE.BoxGeometry(stepWidth, 0.5, stepWidth),
    new THREE.MeshStandardMaterial({
      color: cfg.plinthColor,
      roughness: 0.55,
      metalness: 0.12,
    }),
  )
  underStep.position.y = -1.02
  underStep.receiveShadow = true
  group.add(underStep)

  // Glossy gold / bright accent trim strip wrapping the base pedestal
  const trimStrip = new THREE.Mesh(
    new THREE.BoxGeometry(stepWidth + 0.24, 0.12, stepWidth + 0.24),
    new THREE.MeshStandardMaterial({
      color: cfg.lanternColor,
      emissive: cfg.lanternColor,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  )
  trimStrip.position.y = -0.76
  group.add(trimStrip)

  // Cheerful colourful perimeter pennants around the board edge
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.15,
  })
  const pennantPalette = [0xff4d6d, 0xfacc15, 0x0ea5e9, 0x10b981]
  const flagMats = pennantPalette.map(
    (col) =>
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.22,
        roughness: 0.28,
      }),
  )
  const apronDist = boardRadius + 0.15
  const apronFlags = []
  let flagIdx = 0
  for (const side of [-1, 1]) {
    for (const offset of [-boardRadius * 0.48, boardRadius * 0.48]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 1.0, 8),
        postMat,
      )
      pole.position.set(offset, 0.2, side * apronDist)
      group.add(pole)

      const pennant = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.46, 4),
        flagMats[flagIdx % flagMats.length],
      )
      flagIdx += 1
      pennant.rotation.z = -Math.PI / 2
      pennant.position.set(offset + 0.22, 0.58, side * apronDist)
      group.add(pennant)
      apronFlags.push({ mesh: pennant, phase: offset + side })
    }
  }

  animators.push((elapsed) => {
    for (const f of apronFlags) {
      f.mesh.rotation.y = Math.sin(elapsed * 3.1 + f.phase) * 0.26
    }
  })

  if (themeId === 'arcade') {
    // ===== RAINBOW ARCADE: vibrant electric-indigo/magenta twilight sky, pastel neon towers, party spotlights & confetti =====
    const arcadeSky = new THREE.Mesh(
      new THREE.SphereGeometry(68, 24, 18),
      new THREE.MeshBasicMaterial({
        map: createSkyGradientTexture([
          [0, '#312e81'],
          [0.38, '#4f46e5'],
          [0.72, '#9333ea'],
          [0.92, '#ec4899'],
          [1, '#f472b6'],
        ]),
        side: THREE.BackSide,
        fog: false,
      }),
    )
    group.add(arcadeSky)

    const floorTex = createRadialArenaFloorTexture('#6366f1', '#4338ca', '#312e81')
    const arenaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(68, 48),
      new THREE.MeshBasicMaterial({ map: floorTex }),
    )
    arenaFloor.rotation.x = -Math.PI / 2
    arenaFloor.position.y = -1.35
    group.add(arenaFloor)

    // 14-Tower Pastel Neon Skyline encircling the arena
    const winTexCyan = createSkylineWindowTexture('#67e8f9', '#f9a8d4')
    const winTexGold = createSkylineWindowTexture('#fde047', '#6ee7b7')
    const towerMatA = new THREE.MeshStandardMaterial({
      map: winTexCyan,
      emissiveMap: winTexCyan,
      emissive: 0xffffff,
      emissiveIntensity: 0.72,
      roughness: 0.45,
    })
    const towerMatB = new THREE.MeshStandardMaterial({
      map: winTexGold,
      emissiveMap: winTexGold,
      emissive: 0xffffff,
      emissiveIntensity: 0.72,
      roughness: 0.45,
    })
    const capColors = [0x67e8f9, 0xf9a8d4, 0xfde047, 0x6ee7b7]

    const towerCount = 14
    for (let i = 0; i < towerCount; i += 1) {
      const ang = (i / towerCount) * Math.PI * 2 + 0.15
      const dist = boardRadius + 13.5 + (i % 3) * 3.2
      const w = 2.6 + (i % 3) * 0.9
      const h = 7.5 + ((i * 7) % 9) * 1.35
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, w),
        i % 2 === 0 ? towerMatA : towerMatB,
      )
      tower.position.set(Math.cos(ang) * dist, h / 2 - 1.4, Math.sin(ang) * dist)
      tower.rotation.y = -ang
      group.add(tower)

      const capCol = capColors[i % capColors.length]
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.18, 0.28, w + 0.18),
        new THREE.MeshBasicMaterial({ color: capCol }),
      )
      roof.position.set(Math.cos(ang) * dist, h - 1.3, Math.sin(ang) * dist)
      roof.rotation.y = -ang
      group.add(roof)
    }

    // 3 Cheerful Sweeping Party Spotlights
    const beamGeo = new THREE.ConeGeometry(4.4, 26, 20, 1, true)
    const beamConfigs = [
      { x: -12, z: -(boardRadius + 10), color: 0x67e8f9, phase: 0 },
      { x: 0, z: -(boardRadius + 12), color: 0xf472b6, phase: 2.1 },
      { x: 12, z: -(boardRadius + 10), color: 0xfde047, phase: 4.2 },
    ]
    const beams = beamConfigs.map((bc) => {
      const mat = new THREE.MeshBasicMaterial({
        color: bc.color,
        transparent: true,
        opacity: 0.13,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const pivot = new THREE.Group()
      pivot.position.set(bc.x, -1.2, bc.z)
      const cone = new THREE.Mesh(beamGeo, mat)
      cone.position.y = 13
      cone.rotation.x = Math.PI
      pivot.add(cone)
      group.add(pivot)
      return { pivot, phase: bc.phase }
    })

    // Floating pastel neon star buoys around the corners
    const floaters = []
    const buoyDist = boardRadius + 5.6
    const buoySpots = [
      [-buoyDist, -buoyDist, 0x67e8f9],
      [buoyDist, -buoyDist, 0xf472b6],
      [-buoyDist, buoyDist, 0x6ee7b7],
      [buoyDist, buoyDist, 0xfde047],
    ]
    buoySpots.forEach(([bx, bz, col], idx) => {
      const fGroup = new THREE.Group()
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.72, 0),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.4,
        }),
      )
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.07, 8, 28),
        new THREE.MeshBasicMaterial({ color: col }),
      )
      fGroup.add(orb, ring)
      fGroup.position.set(bx, 2.8, bz)
      group.add(fGroup)
      floaters.push({ mesh: fGroup, ring, phase: idx * 1.5 })
    })

    animators.push((elapsed) => {
      for (const b of beams) {
        b.pivot.rotation.z = Math.sin(elapsed * 0.65 + b.phase) * 0.44
        b.pivot.rotation.x = 0.22 + Math.cos(elapsed * 0.45 + b.phase) * 0.14
      }
      for (const f of floaters) {
        f.mesh.position.y = 2.8 + Math.sin(elapsed * 1.4 + f.phase) * 0.5
        f.mesh.rotation.y = elapsed * 0.75 + f.phase
        f.ring.rotation.x = elapsed * 1.15 + f.phase
      }
    })
  } else if (themeId === 'obsidian') {
    // ===== SKY KINGDOM: bright azure daytime sky, fluffy white clouds, golden-trimmed cream/ivory floating islands & pennants =====
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(68, 24, 18),
      new THREE.MeshBasicMaterial({
        map: createSkyGradientTexture([
          [0, '#1e90ff'],
          [0.42, '#38bdf8'],
          [0.75, '#7dd3fc'],
          [0.95, '#bae6fd'],
          [1, '#e0f2fe'],
        ]),
        side: THREE.BackSide,
        fog: false,
      }),
    )
    group.add(skyDome)

    // Bright sunlit sky-mist floor below the floating islands
    const cloudSeaTex = createRadialArenaFloorTexture('#bae6fd', '#7dd3fc', '#38bdf8')
    const cloudSea = new THREE.Mesh(
      new THREE.CircleGeometry(68, 48),
      new THREE.MeshBasicMaterial({ map: cloudSeaTex }),
    )
    cloudSea.rotation.x = -Math.PI / 2
    cloudSea.position.y = -4.2
    group.add(cloudSea)

    // Golden-trimmed cream/ivory floating islands encircling the board
    const ivoryMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      roughness: 0.45,
      metalness: 0.08,
    })
    const rockUnderMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.75,
      flatShading: true,
    })
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.65,
    })
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      roughness: 0.65,
      flatShading: true,
    })

    const islands = []
    const islandCount = 6
    for (let i = 0; i < islandCount; i += 1) {
      const ang = (i / islandCount) * Math.PI * 2 + 0.35
      const dist = boardRadius + 8.8 + (i % 2) * 3.4
      const ix = Math.cos(ang) * dist
      const iz = Math.sin(ang) * dist
      const baseY = -0.3 + (i % 3) * 1.15

      const island = new THREE.Group()
      // Tapered cream/ivory underside cone
      const baseCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.35, 3.2, 7),
        rockUnderMat,
      )
      baseCone.rotation.x = Math.PI
      baseCone.position.y = -1.6
      island.add(baseCone)

      // Ivory deck slab
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(2.5, 2.35, 0.55, 8),
        ivoryMat,
      )
      deck.position.y = 0.1
      island.add(deck)

      // Golden trim ring
      const goldRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.52, 0.11, 8, 24),
        goldMat,
      )
      goldRing.rotation.x = Math.PI / 2
      goldRing.position.y = 0.28
      island.add(goldRing)

      // Cheerful emerald hilltop tuft + colourful pennant
      const tuft = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 2.1, 0.24, 8),
        grassMat,
      )
      tuft.position.y = 0.46
      island.add(tuft)

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6),
        postMat,
      )
      pole.position.set(0, 1.55, 0)
      island.add(pole)

      const banner = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.85, 4),
        flagMats[i % flagMats.length],
      )
      banner.rotation.z = -Math.PI / 2
      banner.position.set(0.42, 2.35, 0)
      island.add(banner)

      island.position.set(ix, baseY, iz)
      group.add(island)
      islands.push({ mesh: island, banner, baseY, phase: i * 1.15 })
    }

    // Fluffy white low-poly clouds floating around the sky
    const clouds = []
    for (let i = 0; i < 12; i += 1) {
      const ang = (i / 12) * Math.PI * 2 + 0.2
      const dist = boardRadius + 10.5 + (i % 3) * 5.2
      const cloud = createFluffyCloud(1.15 + (i % 3) * 0.45)
      const baseY = 1.6 + (i % 4) * 2.1
      cloud.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist)
      cloud.rotation.y = ang + 0.5
      group.add(cloud)
      clouds.push({ mesh: cloud, ang, dist, baseY, phase: i * 0.85 })
    }

    animators.push((elapsed) => {
      for (const isl of islands) {
        isl.mesh.position.y = isl.baseY + Math.sin(elapsed * 0.9 + isl.phase) * 0.35
        isl.banner.rotation.y = Math.sin(elapsed * 2.8 + isl.phase) * 0.28
      }
      for (const c of clouds) {
        const driftAng = c.ang + elapsed * 0.025
        c.mesh.position.x = Math.cos(driftAng) * c.dist
        c.mesh.position.z = Math.sin(driftAng) * c.dist
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.65 + c.phase) * 0.3
      }
    })
  } else if (themeId === 'sunset') {
    // ===== SUNNY RESORT: warm coral-peach sky, sparkling bright turquoise ocean, sandy golden beach rim, vibrant palms & festive balloons =====
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(68, 24, 18),
      new THREE.MeshBasicMaterial({
        map: createSkyGradientTexture([
          [0, '#38bdf8'],
          [0.35, '#93c5fd'],
          [0.62, '#fde68a'],
          [0.82, '#fdba74'],
          [1, '#fb923c'],
        ]),
        side: THREE.BackSide,
        fog: false,
      }),
    )
    group.add(skyDome)

    // Sparkling bright turquoise ocean
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(68, 48),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.35,
      }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.y = -1.32
    water.receiveShadow = true
    group.add(water)

    // Sandy golden beach rim around the board pedestal
    const beachRim = new THREE.Mesh(
      new THREE.RingGeometry(boardRadius + 1.2, boardRadius + 3.4, 40),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.85,
      }),
    )
    beachRim.rotation.x = -Math.PI / 2
    beachRim.position.y = -1.24
    group.add(beachRim)

    // Warm glowing resort sun + halo
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(6.0, 24, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false }),
    )
    sun.position.set(0, 8.2, -(boardRadius + 28))
    group.add(sun)

    const sunHalo = new THREE.Mesh(
      new THREE.RingGeometry(6.5, 9.8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    )
    sunHalo.position.copy(sun.position)
    group.add(sunHalo)

    // Sandy golden islets + vibrant green palm tree clusters
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      roughness: 0.82,
      flatShading: true,
    })
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.85,
    })
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.18,
      roughness: 0.55,
      flatShading: true,
    })

    const isletAngles = [-2.6, -2.0, -1.2, -0.5, 0.5, 2.5]
    isletAngles.forEach((ang, idx) => {
      const dist = boardRadius + 7.2 + (idx % 2) * 3.2
      const ix = Math.cos(ang) * dist
      const iz = Math.sin(ang) * dist

      const sandIslet = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.2 + (idx % 3) * 0.55, 0),
        sandMat,
      )
      sandIslet.scale.set(1.45, 0.48, 1.3)
      sandIslet.position.set(ix, -1.1, iz)
      group.add(sandIslet)

      const palm = new THREE.Group()
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 3.8, 6),
        trunkMat,
      )
      trunk.position.y = 1.7
      trunk.rotation.z = idx % 2 === 0 ? 0.16 : -0.16
      palm.add(trunk)

      for (let f = 0; f < 5; f += 1) {
        const leaf = new THREE.Mesh(
          new THREE.ConeGeometry(0.4, 2.0, 4),
          leafMat,
        )
        const la = (f / 5) * Math.PI * 2
        leaf.position.set(Math.cos(la) * 0.65, 3.5, Math.sin(la) * 0.65)
        leaf.rotation.z = Math.cos(la) * 1.08
        leaf.rotation.x = Math.sin(la) * 1.08
        palm.add(leaf)
      }
      palm.position.set(ix, -0.55, iz)
      group.add(palm)
    })

    // Cheerful drifting sky lanterns / balloons
    const balloons = []
    const balloonColors = [0xff4d6d, 0xfacc15, 0x38bdf8, 0xa855f7, 0xfb923c, 0x10b981]
    const balloonGeo = new THREE.SphereGeometry(0.45, 14, 12)
    const basketGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.2, 8)
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })

    for (let i = 0; i < 10; i += 1) {
      const ang = (i / 10) * Math.PI * 2
      const dist = boardRadius + 6.2 + (i % 3) * 2.8
      const bGroup = new THREE.Group()
      const col = balloonColors[i % balloonColors.length]
      const orb = new THREE.Mesh(
        balloonGeo,
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        }),
      )
      orb.scale.set(1, 1.18, 1)
      const basket = new THREE.Mesh(basketGeo, basketMat)
      basket.position.y = -0.7
      bGroup.add(orb, basket)
      const baseY = 3.0 + (i % 4) * 1.4
      bGroup.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist)
      group.add(bGroup)
      balloons.push({ mesh: bGroup, baseY, phase: i * 1.1 })
    }

    animators.push((elapsed) => {
      water.position.y = -1.32 + Math.sin(elapsed * 1.2) * 0.08
      sunHalo.scale.setScalar(1 + Math.sin(elapsed * 1.4) * 0.06)
      for (const b of balloons) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 0.95 + b.phase) * 0.55
        b.mesh.rotation.y = elapsed * 0.5 + b.phase
      }
    })
  }

  // Rising joyful confetti / sunlit sparkles (~120 particles)
  const particleCount = 120
  const positions = new Float32Array(particleCount * 3)
  const colors = new Float32Array(particleCount * 3)
  const palette =
    themeId === 'arcade'
      ? [
          new THREE.Color(0x67e8f9),
          new THREE.Color(0xf9a8d4),
          new THREE.Color(0xfde047),
          new THREE.Color(0x6ee7b7),
        ]
      : themeId === 'sunset'
        ? [
            new THREE.Color(0xfef08a),
            new THREE.Color(0x2dd4bf),
            new THREE.Color(0xff4d6d),
            new THREE.Color(0xffffff),
          ]
        : [
            new THREE.Color(0xfacc15),
            new THREE.Color(0xffffff),
            new THREE.Color(0x38bdf8),
            new THREE.Color(0xff4d6d),
          ]

  for (let i = 0; i < particleCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * (boardRadius * 3.4)
    positions[i * 3 + 1] = 0.3 + Math.random() * 10.5
    positions[i * 3 + 2] = (Math.random() - 0.5) * (boardRadius * 3.4)
    const c = palette[i % palette.length]
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  const particleGeo = new THREE.BufferGeometry()
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const particleMat = new THREE.PointsMaterial({
    size: 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  })
  const particles = new THREE.Points(particleGeo, particleMat)
  group.add(particles)

  animators.push((elapsed) => {
    particles.rotation.y = elapsed * 0.045
    particles.position.y = Math.sin(elapsed * 0.6) * 0.4
  })

  scene.add(group)

  return {
    group,
    update(elapsed) {
      for (const fn of animators) fn(elapsed)
    },
    dispose() {
      scene.remove(group)
      disposeTree(group)
    },
  }
}

export function createBurstSystem(scene) {
  const bursts = []
  const sparkGeo = new THREE.OctahedronGeometry(0.12, 0)

  function spawnBurst(worldPos, hexColor = 0xfacc15, count = 14) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const particles = []
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, mat)
      mesh.position.set(worldPos.x, worldPos.y + 0.35, worldPos.z)
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4
      const speed = 1.8 + Math.random() * 2.6
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.4 + Math.random() * 2.6,
        Math.sin(angle) * speed,
      )
      scene.add(mesh)
      particles.push({ mesh, vel })
    }

    bursts.push({ particles, mat, age: 0, lifetime: 0.68 })
  }

  function update(dt) {
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const b = bursts[i]
      b.age += dt
      const progress = Math.min(1, b.age / b.lifetime)
      b.mat.opacity = 1 - progress

      for (const p of b.particles) {
        p.vel.y -= 9.5 * dt
        p.mesh.position.addScaledVector(p.vel, dt)
        p.mesh.rotation.x += 5 * dt
        p.mesh.rotation.y += 6 * dt
        const s = Math.max(0.01, 1 - progress * 0.75)
        p.mesh.scale.setScalar(s)
      }

      if (b.age >= b.lifetime) {
        for (const p of b.particles) {
          scene.remove(p.mesh)
        }
        b.mat.dispose()
        bursts.splice(i, 1)
      }
    }
  }

  function dispose() {
    for (const b of bursts) {
      for (const p of b.particles) {
        scene.remove(p.mesh)
      }
      b.mat.dispose()
    }
    bursts.length = 0
    sparkGeo.dispose()
  }

  return { spawnBurst, update, dispose }
}
