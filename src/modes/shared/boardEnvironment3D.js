import * as THREE from 'three'
import { scenery } from './ToyWorld'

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
    ctx.font = `900 ${Math.round(58 * s)}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`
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
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const r = size / 2
  const fill = ctx.createRadialGradient(r*.8,r*.35,0,r,r,r*1.08)
  fill.addColorStop(0,accent)
  fill.addColorStop(.6,bg)
  fill.addColorStop(1,shadeHex(bg,-34))
  ctx.fillStyle=fill
  ctx.fillRect(0,0,size,size)
  ctx.lineWidth=7
  ctx.strokeStyle='#ffffffaa'
  ctx.beginPath()
  ctx.arc(r,r,r-17,0,Math.PI*2)
  ctx.stroke()
  const labels = { lucky:'✦', unlucky:'!', item:'?', chanceTime:'↔', phantom:'◉', bowser:'!!' }
  const text = labels[tileType] || tag
  ctx.font = '900 ' + (text.length > 3 ? 66 : text.length === 3 ? 83 : 119) + 'px sans-serif'
  ctx.lineWidth = 14
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#132550'
  ctx.fillStyle = '#fff'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.strokeText(text,r,r+6,size*.78)
  ctx.fillText(text,r,r+6,size*.78)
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

export function buildBoardEnvironment(scene, themeId, fallback) {
  return scenery(scene, themeId === 'arcade' ? 'candy' : themeId === 'sunset' ? 'sea' : fallback)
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
