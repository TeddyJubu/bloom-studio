// Adapted from Canvas UI's Retro Dither (canvas-ui, retro-dither-react). The original dithers live HTML through the
// experimental HTML-in-Canvas API, which ordinary browsers don't have; this version dithers the agent page's sky
// photo itself, so it works everywhere and never touches the interface. A lens follows the cursor, leaves a fading
// trail, and a click sends out a ripple. Without WebGL2 it draws nothing and the CSS photo stays.
// On touch screens, with reduced data or data saver (liteBackdrop) it draws at 1x; only a mouse sends ripples
// and only a mouse or pen moves the lens, so scrolling with a finger never starts a redraw.
import { useEffect, useRef } from "react"
import { liteBackdrop } from "@/lib/lite"

// The "Untitled blend" gradient, rendered once to a picture: it never moves, so the 450 KB generator isn't shipped.
const SKY = `${import.meta.env.BASE_URL}backgrounds/agent-blend.jpg`

// The settings picked in the Canvas UI demo, with 4px pixels instead of 2 so they survive the chat pane's light blur.
// opacity: how strongly a dithered pixel replaces the picture under it (1 = fully).
const LOOK = { opacity: 0.5, radius: 0.5, softness: 1, strength: 0.75, trail: 0.4, pixelSize: 4, levels: 4, colorize: 0.1, contrast: 0.6, brightness: 0, degauss: 0.8, followSpeed: 3 }
const TRAIL_N = 24
const RIPPLE_N = 3

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main () { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uImage;
uniform vec2 uResolution, uCover, uPointer;
uniform float uPixelSize, uLevels, uRadius, uSoftness, uActive, uColorize, uContrast, uBrightness, uStrength;
uniform vec3 uTrail[${TRAIL_N}];
uniform vec4 uRipples[${RIPPLE_N}];

float bayer (ivec2 p) {
  int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(b[(p.y % 4) * 4 + (p.x % 4)]) + 0.5) / 16.0;
}

// The photo, fitted like CSS background-size: cover.
vec4 sky (vec2 uv) {
  vec2 t = (uv - 0.5) * uCover + 0.5;
  return texture(uImage, vec2(t.x, 1.0 - t.y));
}

void main () {
  vec2 uv = vUv;
  float aspect = uResolution.x / uResolution.y;

  float rippleReveal = 0.0;
  vec2 rippleWarp = vec2(0.0);
  for (int i = 0; i < ${RIPPLE_N}; i++) {
    float amp = uRipples[i].w;
    if (amp <= 0.001) continue;
    vec2 toUv = (uv - uRipples[i].xy) * vec2(aspect, 1.0);
    float band = exp(-pow((length(toUv) - uRipples[i].z) / 0.07, 2.0)) * amp;
    rippleReveal = max(rippleReveal, band);
    rippleWarp += normalize(toUv + 1e-5) * band * 0.012 / vec2(aspect, 1.0);
  }
  uv = clamp(uv + rippleWarp, 0.0, 1.0);

  vec4 content = sky(uv);
  vec2 cell = floor(uv * uResolution / uPixelSize);
  vec4 pixel = sky(clamp((cell + 0.5) * uPixelSize / uResolution, 0.001, 0.999));
  float lum = clamp((dot(pixel.rgb, vec3(0.299, 0.587, 0.114)) - 0.5) * uContrast + 0.5 + uBrightness, 0.0, 1.0);
  float x = lum * uLevels;
  float q = floor(x + step(bayer(ivec2(cell)), fract(x))) / uLevels;

  vec3 keepHue = pixel.rgb * (q / max(lum, 0.001));
  vec3 dithered = mix(keepHue, vec3(q), clamp(uColorize, 0.0, 1.0));
  dithered *= 1.0 + rippleReveal * vec3(0.22, -0.06, 0.3);

  float radius = max(uRadius * uActive, 1e-4);
  float dist = length((uv - uPointer) * vec2(aspect, 1.0));
  float lens = (1.0 - smoothstep(radius * (1.0 - uSoftness), radius, dist)) * uActive;

  float ghost = 0.0;
  for (int i = 0; i < ${TRAIL_N}; i++) {
    float amp = uTrail[i].z;
    if (amp <= 0.001) continue;
    float tr = max(uRadius * 0.8, 1e-4);
    float td = length((uv - uTrail[i].xy) * vec2(aspect, 1.0));
    ghost = max(ghost, (1.0 - smoothstep(tr * 0.2, tr, td)) * amp);
  }

  float mask = max(clamp(max(lens, ghost), 0.0, 1.0) * uStrength, rippleReveal);
  outColor = vec4(mix(content.rgb, dithered, step(bayer(ivec2(cell)), mask) * ${LOOK.opacity.toFixed(2)}), 1.0);
}`

/** Draws behind the agent page; listens for the pointer on its parent, the studio shell. */
export function SkyDither() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    const gl = canvas?.getContext("webgl2", { alpha: false, depth: false, stencil: false, antialias: false })
    if (!canvas || !host || !gl) return

    const compile = (type: number, text: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      return shader
    }
    const vert = compile(gl.VERTEX_SHADER, VERT)
    const frag = compile(gl.FRAGMENT_SHADER, FRAG)
    const program = gl.createProgram()!
    gl.attachShader(program, vert)
    gl.attachShader(program, frag)
    gl.linkProgram(program)
    // A driver that can't build the shader leaves the CSS photo in place.
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn("SkyDither: shader failed", gl.getProgramInfoLog(program) || gl.getShaderInfoLog(frag))
      gl.deleteProgram(program)
      return
    }
    const u = (name: string) => gl.getUniformLocation(program, name)
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)

    let image: HTMLImageElement | null = null
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, active: 0, target: 0 }
    const trail: { x: number; y: number; t: number }[] = []
    const ripples: { x: number; y: number; t: number }[] = []
    const trailData = new Float32Array(TRAIL_N * 3)
    const rippleData = new Float32Array(RIPPLE_N * 4)
    let raf = 0
    let last = 0
    let running = false

    const lite = liteBackdrop()
    const size = () => {
      const dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
    }

    // Trail points and ripples, aged; returns whether any are still visible.
    const effects = (now: number) => {
      let alive = false
      if (LOOK.trail > 0 && pointer.active > 0.1 && !reduced.matches && (!trail.length || now - trail[trail.length - 1].t >= 0.04)) {
        trail.push({ x: pointer.x, y: pointer.y, t: now })
        if (trail.length > TRAIL_N) trail.shift()
      }
      trailData.fill(0)
      for (let i = trail.length - 1; i >= 0; i--) {
        const age = now - trail[i].t
        const s = LOOK.trail * Math.exp(-age * 2.2) * Math.min(Math.max((0.95 - age) / 0.25, 0), 1)
        if (s < 0.005) { trail.splice(0, i + 1); break }
        trailData.set([trail[i].x, trail[i].y, s], i * 3)
        alive = true
      }
      rippleData.fill(0)
      for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].t > 0.9) ripples.splice(i, 1)
      ripples.forEach((r, i) => {
        const age = now - r.t
        rippleData.set([r.x, r.y, age * 1.2, LOOK.degauss * (1 - age / 0.9)], i * 4)
        alive = true
      })
      return alive
    }

    const render = () => {
      if (!image) return
      const view = canvas.width / canvas.height
      const photo = image.naturalWidth / image.naturalHeight
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(program)
      gl.uniform1i(u("uImage"), 0)
      gl.uniform2f(u("uResolution"), canvas.width, canvas.height)
      gl.uniform2f(u("uCover"), view > photo ? 1 : view / photo, view > photo ? photo / view : 1)
      gl.uniform2f(u("uPointer"), pointer.x, pointer.y)
      gl.uniform1f(u("uPixelSize"), LOOK.pixelSize * (canvas.width / Math.max(canvas.clientWidth, 1)))
      gl.uniform1f(u("uLevels"), LOOK.levels)
      gl.uniform1f(u("uRadius"), LOOK.radius)
      gl.uniform1f(u("uSoftness"), LOOK.softness)
      gl.uniform1f(u("uActive"), pointer.active)
      gl.uniform1f(u("uColorize"), LOOK.colorize)
      gl.uniform1f(u("uContrast"), LOOK.contrast)
      gl.uniform1f(u("uBrightness"), LOOK.brightness)
      gl.uniform1f(u("uStrength"), LOOK.strength)
      gl.uniform3fv(u("uTrail[0]"), trailData)
      gl.uniform4fv(u("uRipples[0]"), rippleData)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    // Runs only while something moves, then stops until the next pointer event.
    const frame = (now: number) => {
      const delta = Math.min((now - last) / 1000, 1 / 30)
      last = now
      const ease = reduced.matches ? 1 : 1 - Math.exp(-delta * LOOK.followSpeed)
      pointer.x += (pointer.tx - pointer.x) * ease
      pointer.y += (pointer.ty - pointer.y) * ease
      pointer.active += (pointer.target - pointer.active) * ease
      const alive = effects(now / 1000)
      render()
      const settled = Math.abs(pointer.tx - pointer.x) < 5e-4 && Math.abs(pointer.ty - pointer.y) < 5e-4 && Math.abs(pointer.target - pointer.active) < 1e-3
      if (settled && !alive) { running = false; return }
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (running || !image || gl.isContextLost()) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return { x: (e.clientX - r.left) / Math.max(r.width, 1), y: 1 - (e.clientY - r.top) / Math.max(r.height, 1) }
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return
      const p = at(e)
      pointer.tx = p.x
      pointer.ty = p.y
      pointer.target = 1
      start()
    }
    const onLeave = () => { pointer.target = 0; start() }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reduced.matches || LOOK.degauss <= 0) return
      ripples.push({ ...at(e), t: performance.now() / 1000 })
      if (ripples.length > RIPPLE_N) ripples.shift()
      start()
    }

    const img = new Image()
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      image = img
      size()
      render()
      canvas.dataset.ready = ""
    }
    img.src = SKY

    const resize = new ResizeObserver(() => { size(); render() })
    resize.observe(canvas)
    host.addEventListener("pointermove", onMove, { passive: true })
    host.addEventListener("pointerleave", onLeave, { passive: true })
    host.addEventListener("pointerdown", onDown, { passive: true })

    return () => {
      img.onload = null
      cancelAnimationFrame(raf)
      resize.disconnect()
      host.removeEventListener("pointermove", onMove)
      host.removeEventListener("pointerleave", onLeave)
      host.removeEventListener("pointerdown", onDown)
      gl.deleteTexture(texture)
      gl.deleteBuffer(quad)
      gl.deleteProgram(program)
      gl.deleteShader(vert)
      gl.deleteShader(frag)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="sky-dither" />
}
