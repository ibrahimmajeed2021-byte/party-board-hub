import * as THREE from 'three'
import { getThemeConfig } from '../../config/themes'

function createSkylineWindowTexture(accentHex, secondaryHex) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#0f1428'
  ctx.fillRect(0, 0, 128, 256)

  // Subtle vertical building ribs
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  ctx.fillRect(0, 0, 10, 256)
  ctx.fillRect(118, 0, 10, 256)

  // Lit neon window grid
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const lit = Math.random() > 0.34
      if (!lit) continue
      ctx.fillStyle =
        Math.random() > 0.72
          ? secondaryHex
          : Math.random() > 0.25
            ? accentHex
            : '#e0f2fe'
      ctx.globalAlpha = 0.55 + Math.random() * 0.42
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

  // Subtle concentric arena rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'
  ctx.lineWidth = 2
  for (const r of [90, 150, 210]) {
    ctx.beginPath()
    ctx.arc(256, 256, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createSunsetSkyTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#130e1c')
  grad.addColorStop(0.45, '#2b182e')
  grad.addColorStop(0.75, '#6b2c3b')
  grad.addColorStop(0.92, '#c85a47')
  grad.addColorStop(1, '#f59e56')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createRichTileTexture({
  size = 256,
  tileNumber = null,
  tileType = 'normal',
  bg = '#1e232e',
  accent = '#64748b',
  tag = '',
}) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const s = size / 256

  // Rich subtle gradient base
  const grad = ctx.createLinearGradient(0, 0, size, size)
  grad.addColorStop(0, bg)
  grad.addColorStop(1, '#12151e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Subtle diagonal sheen bands so even standard tiles feel sculpted
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.032)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(size * 0.65, 0)
  ctx.lineTo(0, size * 0.65)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Subtle micro-dot pattern on normal tiles
  if (tileType === 'normal') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.055)'
    for (let x = 44; x <= 212; x += 42) {
      for (let y = 44; y <= 212; y += 42) {
        ctx.beginPath()
        ctx.arc(x * s, y * s, 2.6 * s, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // Crisp bevelled outer + inner frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 6 * s
  ctx.strokeRect(8 * s, 8 * s, 240 * s, 240 * s)

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.lineWidth = 3 * s
  ctx.strokeRect(14 * s, 14 * s, 228 * s, 228 * s)

  // Corner micro-rivets
  ctx.fillStyle =
    tileType === 'normal' ? 'rgba(255,255,255,0.16)' : accent
  const rivetPos = [
    [22, 22],
    [234, 22],
    [22, 234],
    [234, 234],
  ]
  for (const [rx, ry] of rivetPos) {
    ctx.beginPath()
    ctx.arc(rx * s, ry * s, 3.6 * s, 0, Math.PI * 2)
    ctx.fill()
  }

  // Special tile top accent bar + bespoke subtle motifs
  if (tileType !== 'normal') {
    ctx.fillStyle = accent
    ctx.fillRect(14 * s, 14 * s, 228 * s, 12 * s)
  }

  // Checkerboard flourish on Start / Finish
  if (tileType === 'start' || tileType === 'finish') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
    for (let i = 0; i < 6; i += 1) {
      if (i % 2 === 0) {
        ctx.fillRect((20 + i * 36) * s, 214 * s, 36 * s, 18 * s)
      }
    }
  }

  // Warning chevrons on Unlucky / Bowser
  if (tileType === 'unlucky' || tileType === 'bowser') {
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.28
    ctx.lineWidth = 8 * s
    ctx.beginPath()
    ctx.moveTo(40 * s, 218 * s)
    ctx.lineTo(128 * s, 194 * s)
    ctx.lineTo(216 * s, 218 * s)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // Coin ring emblem on Blue / Red
  if (tileType === 'blue' || tileType === 'red') {
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.25
    ctx.lineWidth = 7 * s
    ctx.beginPath()
    ctx.arc(128 * s, 146 * s, 60 * s, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // Sparkle burst on Lucky / Safe
  if (tileType === 'lucky' || tileType === 'safe') {
    ctx.fillStyle = accent
    ctx.globalAlpha = 0.2
    ctx.beginPath()
    ctx.moveTo(128 * s, 64 * s)
    ctx.lineTo(148 * s, 126 * s)
    ctx.lineTo(210 * s, 146 * s)
    ctx.lineTo(148 * s, 166 * s)
    ctx.lineTo(128 * s, 226 * s)
    ctx.lineTo(108 * s, 166 * s)
    ctx.lineTo(46 * s, 146 * s)
    ctx.lineTo(108 * s, 126 * s)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1
  }

  // Awning stripes on Shop
  if (tileType === 'shop') {
    ctx.fillStyle = 'rgba(45, 212, 191, 0.22)'
    for (let i = 0; i < 5; i += 1) {
      if (i % 2 === 0) {
        ctx.fillRect((20 + i * 44) * s, 26 * s, 44 * s, 20 * s)
      }
    }
  }

  // Ribbon cross on Item Space
  if (tileType === 'item') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)'
    ctx.fillRect(118 * s, 26 * s, 20 * s, 214 * s)
    ctx.fillRect(16 * s, 136 * s, 224 * s, 20 * s)
  }

  // Tile number (top-left, Snakes & Ladders)
  if (tileNumber !== null && tileNumber !== undefined) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)'
    ctx.font = `800 ${Math.round(42 * s)}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(String(tileNumber), 26 * s, 32 * s)
  }

  // Center bold tag
  if (tag) {
    ctx.fillStyle = accent
    const fontPx =
      tag.length <= 2
        ? Math.round(64 * s)
        : tag.length <= 4
          ? Math.round(48 * s)
          : Math.round(36 * s)
    ctx.font = `800 ${fontPx}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(tag, 128 * s, (tileNumber !== null ? 156 : 136) * s)
  }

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
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.5,
      }),
    )
    group.add(gem)
    created = true
  } else if (tileType === 'item') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scale, 0.24 * scale, 0.24 * scale),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.35,
      }),
    )
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.26 * scale, 0.06 * scale, 0.26 * scale),
      new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
      }),
    )
    group.add(box, ribbon)
    created = true
  } else if (tileType === 'chanceTime') {
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xd97706,
        emissiveIntensity: 0.6,
        roughness: 0.2,
        metalness: 0.7,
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
        emissive: 0x991b1b,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    )
    crown.rotation.x = Math.PI / 2
    group.add(crown)
    created = true
  } else if (tileType === 'finish') {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.18,
        metalness: 0.8,
      }),
    )
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32 * scale, 0.03 * scale, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe28a }),
    )
    group.add(star, ring)
    created = true
  }

  if (!created) return null

  // Offset slightly to tile back-right corner so pawns & tile numbers never collide visually
  const offset = tileType === 'finish' ? 0 : 0.42 * scale
  const baseY = boardTopY + (tileType === 'finish' ? 0.82 * scale : 0.44 * scale)
  group.position.set(worldPos.x + offset, baseY, worldPos.z - offset)
  return {
    mesh: group,
    baseY,
    phase: Math.random() * Math.PI * 2,
  }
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
    new THREE.BoxGeometry(stepWidth, 0.46, stepWidth),
    new THREE.MeshStandardMaterial({
      color: cfg.plinthColor,
      roughness: 0.7,
      metalness: 0.24,
    }),
  )
  underStep.position.y = -1.02
  underStep.receiveShadow = true
  group.add(underStep)

  // Glowing accent trim strip wrapping the base pedestal
  const trimStrip = new THREE.Mesh(
    new THREE.BoxGeometry(stepWidth + 0.2, 0.09, stepWidth + 0.2),
    new THREE.MeshStandardMaterial({
      color: cfg.lanternColor,
      emissive: cfg.lanternColor,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    }),
  )
  trimStrip.position.y = -0.78
  group.add(trimStrip)

  // Miniature perimeter apron flags / posts around the board edge
  const postMat = new THREE.MeshStandardMaterial({
    color: cfg.pillarColor,
    roughness: 0.5,
    metalness: 0.3,
  })
  const flagMat = new THREE.MeshStandardMaterial({
    color: cfg.lanternColor,
    emissive: cfg.lanternColor,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  })
  const apronDist = boardRadius + 0.15
  const apronFlags = []
  for (const side of [-1, 1]) {
    for (const offset of [-boardRadius * 0.48, boardRadius * 0.48]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8),
        postMat,
      )
      pole.position.set(offset, 0.18, side * apronDist)
      group.add(pole)

      const pennant = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.42, 4),
        flagMat,
      )
      pennant.rotation.z = -Math.PI / 2
      pennant.position.set(offset + 0.2, 0.55, side * apronDist)
      group.add(pennant)
      apronFlags.push({ mesh: pennant, phase: offset + side })
    }
  }

  animators.push((elapsed) => {
    for (const f of apronFlags) {
      f.mesh.rotation.y = Math.sin(elapsed * 3.1 + f.phase) * 0.24
    }
  })

  if (themeId === 'arcade') {
    // ===== MIDNIGHT ARCADE: radial glow arena, 14-tower neon skyline, sweeping beams, star buoys & confetti =====
    const floorTex = createRadialArenaFloorTexture('#1b1540', '#10122c', '#090b19')
    const arenaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(68, 48),
      new THREE.MeshBasicMaterial({ map: floorTex }),
    )
    arenaFloor.rotation.x = -Math.PI / 2
    arenaFloor.position.y = -1.35
    group.add(arenaFloor)

    // 14-Tower 3D Neon Skyline encircling the arena
    const winTexCyan = createSkylineWindowTexture('#38bdf8', '#f472b6')
    const winTexMint = createSkylineWindowTexture('#3ecf8e', '#f5b82e')
    const towerMatA = new THREE.MeshStandardMaterial({
      map: winTexCyan,
      emissiveMap: winTexCyan,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.55,
    })
    const towerMatB = new THREE.MeshStandardMaterial({
      map: winTexMint,
      emissiveMap: winTexMint,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.55,
    })
    const capColors = [0x38bdf8, 0x3ecf8e, 0xf472b6, 0xf5b82e]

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

      // Glowing neon roof trim cap
      const capCol = capColors[i % capColors.length]
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.16, 0.24, w + 0.16),
        new THREE.MeshBasicMaterial({ color: capCol }),
      )
      roof.position.set(Math.cos(ang) * dist, h - 1.32, Math.sin(ang) * dist)
      roof.rotation.y = -ang
      group.add(roof)
    }

    // 3 Sweeping Volumetric Spotlight Beams panning across the sky
    const beamGeo = new THREE.ConeGeometry(4.2, 26, 20, 1, true)
    const beamConfigs = [
      { x: -12, z: -(boardRadius + 10), color: 0x38bdf8, phase: 0 },
      { x: 0, z: -(boardRadius + 12), color: 0xf472b6, phase: 2.1 },
      { x: 12, z: -(boardRadius + 10), color: 0x3ecf8e, phase: 4.2 },
    ]
    const beams = beamConfigs.map((bc) => {
      const mat = new THREE.MeshBasicMaterial({
        color: bc.color,
        transparent: true,
        opacity: 0.085,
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

    // Floating rotating neon rings & star spheres around the corners
    const floaters = []
    const buoyDist = boardRadius + 5.6
    const buoySpots = [
      [-buoyDist, -buoyDist, 0x38bdf8],
      [buoyDist, -buoyDist, 0xf472b6],
      [-buoyDist, buoyDist, 0x3ecf8e],
      [buoyDist, buoyDist, 0xf5b82e],
    ]
    buoySpots.forEach(([bx, bz, col], idx) => {
      const fGroup = new THREE.Group()
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.6,
          roughness: 0.25,
          metalness: 0.5,
        }),
      )
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.06, 8, 28),
        new THREE.MeshBasicMaterial({ color: col }),
      )
      fGroup.add(orb, ring)
      fGroup.position.set(bx, 2.8, bz)
      group.add(fGroup)
      floaters.push({ mesh: fGroup, ring, phase: idx * 1.5 })
    })

    animators.push((elapsed) => {
      for (const b of beams) {
        b.pivot.rotation.z = Math.sin(elapsed * 0.55 + b.phase) * 0.42
        b.pivot.rotation.x = 0.22 + Math.cos(elapsed * 0.4 + b.phase) * 0.14
      }
      for (const f of floaters) {
        f.mesh.position.y = 2.8 + Math.sin(elapsed * 1.4 + f.phase) * 0.5
        f.mesh.rotation.y = elapsed * 0.7 + f.phase
        f.ring.rotation.x = elapsed * 1.1 + f.phase
      }
    })
  } else if (themeId === 'obsidian') {
    // ===== OBSIDIAN LOUNGE: curved marble terrace, golden arch colonnade, swaying chandelier orbs =====
    const floorTex = createRadialArenaFloorTexture('#211e24', '#14161e', '#0c0d12')
    const terrace = new THREE.Mesh(
      new THREE.CircleGeometry(64, 48),
      new THREE.MeshBasicMaterial({ map: floorTex }),
    )
    terrace.rotation.x = -Math.PI / 2
    terrace.position.y = -1.35
    group.add(terrace)

    // Glowing golden terrace trim ring
    const terraceRing = new THREE.Mesh(
      new THREE.RingGeometry(boardRadius + 4.4, boardRadius + 4.75, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf5b82e,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
      }),
    )
    terraceRing.rotation.x = -Math.PI / 2
    terraceRing.position.y = -1.28
    group.add(terraceRing)

    // Curved golden arch colonnade behind & flanking the tabletop
    const colMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f2b,
      roughness: 0.45,
      metalness: 0.35,
    })
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.72,
    })

    const archCount = 7
    const chandeliers = []
    for (let i = 0; i < archCount; i += 1) {
      const ang = -Math.PI * 0.92 + (i / (archCount - 1)) * Math.PI * 0.84
      const dist = boardRadius + 10.5
      const ax = Math.cos(ang) * dist
      const az = Math.sin(ang) * dist

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.62, 6.2, 8),
        colMat,
      )
      pillar.position.set(ax, 1.8, az)
      group.add(pillar)

      const goldBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.08, 8, 18),
        goldMat,
      )
      goldBand.rotation.x = Math.PI / 2
      goldBand.position.set(ax, 4.7, az)
      group.add(goldBand)

      // Hanging chandelier orb suspended from top
      const orbGroup = new THREE.Group()
      orbGroup.position.set(ax * 0.86, 5.2, az * 0.86)
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 14, 12),
        new THREE.MeshStandardMaterial({
          color: 0xffe28a,
          emissive: 0xf5b82e,
          emissiveIntensity: 0.85,
          roughness: 0.15,
        }),
      )
      orb.position.y = -0.9
      orbGroup.add(orb)
      group.add(orbGroup)
      chandeliers.push({ mesh: orbGroup, phase: i * 0.95 })
    }

    // Golden arch beams connecting the colonnade
    const bigArch = new THREE.Mesh(
      new THREE.TorusGeometry(boardRadius + 10.5, 0.22, 10, 48, Math.PI * 0.84),
      goldMat,
    )
    bigArch.rotation.x = Math.PI / 2
    bigArch.rotation.z = -Math.PI * 0.92
    bigArch.position.y = 4.95
    group.add(bigArch)

    animators.push((elapsed) => {
      for (const c of chandeliers) {
        c.mesh.rotation.z = Math.sin(elapsed * 1.15 + c.phase) * 0.12
      }
    })
  } else if (themeId === 'sunset') {
    // ===== SUNSET RESORT: glowing sunset sky dome, sparkling dusk ocean, palm islets & sky lanterns =====
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(62, 24, 18),
      new THREE.MeshBasicMaterial({
        map: createSunsetSkyTexture(),
        side: THREE.BackSide,
        fog: false,
      }),
    )
    group.add(skyDome)

    const water = new THREE.Mesh(
      new THREE.CircleGeometry(62, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1b2940,
        emissive: 0x2d1724,
        emissiveIntensity: 0.42,
        roughness: 0.18,
        metalness: 0.72,
      }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.y = -1.32
    water.receiveShadow = true
    group.add(water)

    // Glowing sunset sun + halo
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 24, 20),
      new THREE.MeshBasicMaterial({ color: 0xff945e, fog: false }),
    )
    sun.position.set(0, 5.2, -(boardRadius + 28))
    group.add(sun)

    const sunHalo = new THREE.Mesh(
      new THREE.RingGeometry(6.7, 9.8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    )
    sunHalo.position.copy(sun.position)
    group.add(sunHalo)

    // Coastal rock islets + palm tree clusters
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x45313a,
      roughness: 0.88,
      flatShading: true,
    })
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c2e,
      roughness: 0.9,
    })
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1f7a63,
      roughness: 0.7,
      flatShading: true,
    })

    const isletAngles = [-2.6, -2.0, -1.2, -0.5, 0.5, 2.5]
    isletAngles.forEach((ang, idx) => {
      const dist = boardRadius + 7.2 + (idx % 2) * 3.2
      const ix = Math.cos(ang) * dist
      const iz = Math.sin(ang) * dist

      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.0 + (idx % 3) * 0.6, 0),
        rockMat,
      )
      rock.scale.set(1.35, 0.58, 1.2)
      rock.position.set(ix, -1.1, iz)
      group.add(rock)

      const palm = new THREE.Group()
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 3.6, 6),
        trunkMat,
      )
      trunk.position.y = 1.6
      trunk.rotation.z = idx % 2 === 0 ? 0.16 : -0.16
      palm.add(trunk)

      for (let f = 0; f < 5; f += 1) {
        const leaf = new THREE.Mesh(
          new THREE.ConeGeometry(0.36, 1.85, 4),
          leafMat,
        )
        const la = (f / 5) * Math.PI * 2
        leaf.position.set(Math.cos(la) * 0.6, 3.3, Math.sin(la) * 0.6)
        leaf.rotation.z = Math.cos(la) * 1.08
        leaf.rotation.x = Math.sin(la) * 1.08
        palm.add(leaf)
      }
      palm.position.set(ix, -0.55, iz)
      group.add(palm)
    })

    // Gently drifting glowing sky lanterns
    const lanterns = []
    const lanternGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.44, 8)
    const skyLanternMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 })
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2
      const dist = boardRadius + 5.8 + (i % 3) * 2.5
      const l = new THREE.Mesh(lanternGeo, skyLanternMat)
      const baseY = 2.4 + (i % 4) * 1.4
      l.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist)
      group.add(l)
      lanterns.push({ mesh: l, baseY, phase: i * 1.1 })
    }

    animators.push((elapsed) => {
      water.position.y = -1.32 + Math.sin(elapsed * 1.1) * 0.08
      sunHalo.scale.setScalar(1 + Math.sin(elapsed * 1.4) * 0.05)
      for (const l of lanterns) {
        l.mesh.position.y = l.baseY + Math.sin(elapsed * 0.9 + l.phase) * 0.55
        l.mesh.rotation.y = elapsed * 0.5 + l.phase
      }
    })
  }

  // Rising multicolor / themed ambient sparkle motes (~120 particles)
  const particleCount = 120
  const positions = new Float32Array(particleCount * 3)
  const colors = new Float32Array(particleCount * 3)
  const palette =
    themeId === 'arcade'
      ? [new THREE.Color(0x38bdf8), new THREE.Color(0x3ecf8e), new THREE.Color(0xf472b6), new THREE.Color(0xf5b82e)]
      : themeId === 'sunset'
        ? [new THREE.Color(0xfdba74), new THREE.Color(0x2dd4bf), new THREE.Color(0xf26457)]
        : [new THREE.Color(0xf5b82e), new THREE.Color(0xffe28a), new THREE.Color(0xffffff)]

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
    size: 0.18,
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

  function spawnBurst(worldPos, hexColor = 0xf5b82e, count = 14) {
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
