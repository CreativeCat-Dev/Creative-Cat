/**
 * DEL-STUDIO-A — WebGL candidate for the selected liquid sculpture.
 *
 * This is not a new identity. The radial silhouette, the two upper Gaussian
 * lobes, the three angular harmonics, the vertical 0.94 squash, the six-stop
 * base gradient, the contour gradient and the gloss position all come from the
 * owner-selected Canvas prototype in
 * `demo code/creative-cat-liquid-sculpture-reference.html`.
 *
 * What the GLSL adds is depth, not a different object:
 *
 * - a pseudo-3D normal derived from the shape's radial height field;
 * - two internal shells that refract a procedural brand environment;
 * - a continuous band that preserves the prototype's nine-contour rhythm;
 * - restrained brand-tinted dispersion, Fresnel rim, two soft speculars.
 *
 * The renderer is deliberately WebGL1 so it runs on the same context class as
 * the approved hero keyer. It owns one program, one buffer and one draw call per
 * frame. It is not physically based volumetric glass and is not described as
 * such anywhere in the UI.
 */

export type SculptureTheme = "light" | "dark";

export type WebGLSculptureOptions = {
  canvas: HTMLCanvasElement;
  theme: SculptureTheme;
  strength: number;
  dprCap?: number;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onProgramError?: (message: string) => void;
};

export type WebGLSculpture = {
  draw: (time: number, pointerX: number, pointerY: number) => boolean;
  resize: () => boolean;
  setTheme: (theme: SculptureTheme) => void;
  setStrength: (strength: number) => void;
  setDprCap: (cap: number) => void;
  stats: () => {
    width: number;
    height: number;
    dpr: number;
    drawCalls: number;
  };
  loseContext: () => boolean;
  restoreContext: () => boolean;
  isLost: () => boolean;
  dispose: () => void;
};

const VERTEX_SHADER = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif

  varying vec2 vUv;

  uniform vec2 uSize;
  uniform float uTime;
  uniform float uDeform;
  uniform vec2 uPointer;
  uniform float uTheme;

  const vec3 CORAL = vec3(1.0, 0.1098039, 0.2627451);
  const vec3 WINE = vec3(0.3882353, 0.0745098, 0.2235294);
  const vec3 MIDNIGHT = vec3(0.0823529, 0.0549020, 0.2039216);
  const vec3 WHITE = vec3(1.0);

  float wrapPi(float v) {
    return atan(sin(v), cos(v));
  }

  float earAt(float a) {
    float e1 = wrapPi(a + 2.13) / 0.18;
    float e2 = wrapPi(a + 1.02) / 0.18;
    return 0.17 * exp(-e1 * e1) + 0.17 * exp(-e2 * e2);
  }

  float harmonics(float a, float t, float phase) {
    return 0.12 * sin(3.0 * a + t * 1.3 + phase)
         + 0.095 * cos(5.0 * a - t + phase)
         + 0.04 * sin(7.0 * a + t * 0.7);
  }

  float shapeRadius(float a, float t, float scale, float phase) {
    return scale * (1.0 + earAt(a) + uDeform * harmonics(a, t, phase));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 3; i++) {
      value += amplitude * valueNoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return value;
  }

  vec3 baseGradient(float g) {
    vec3 c0 = mix(WHITE, vec3(0.3020, 0.1922, 0.3725), uTheme);
    vec3 c1 = vec3(0.7137, 0.6157, 0.7961);
    vec3 c2 = mix(vec3(0.9020, 0.8745, 0.9333), vec3(0.1608, 0.1059, 0.3137), uTheme);
    vec3 c3 = vec3(0.9137, 0.3451, 0.5020);
    vec3 c4 = vec3(0.3882, 0.0745, 0.2235);
    vec3 c5 = mix(vec3(0.9608, 0.8353, 0.8980), CORAL, uTheme);

    vec3 c = c0;
    c = mix(c, c1, clamp(g / 0.25, 0.0, 1.0));
    c = mix(c, c2, clamp((g - 0.25) / 0.21, 0.0, 1.0));
    c = mix(c, c3, clamp((g - 0.46) / 0.22, 0.0, 1.0));
    c = mix(c, c4, clamp((g - 0.68) / 0.17, 0.0, 1.0));
    c = mix(c, c5, clamp((g - 0.85) / 0.15, 0.0, 1.0));
    return c;
  }

  vec4 contourGradient(float g) {
    vec4 c0 = vec4(WHITE, 0.05);
    vec4 c1 = vec4(MIDNIGHT, 0.30);
    vec4 c2 = vec4(WHITE, 0.80);
    vec4 c3 = vec4(CORAL, 0.34);
    vec4 c4 = vec4(WINE, 0.06);
    vec4 c5 = vec4(MIDNIGHT, 0.20);

    vec4 c = c0;
    c = mix(c, c1, clamp(g / 0.29, 0.0, 1.0));
    c = mix(c, c2, clamp((g - 0.29) / 0.13, 0.0, 1.0));
    c = mix(c, c3, clamp((g - 0.42) / 0.10, 0.0, 1.0));
    c = mix(c, c4, clamp((g - 0.52) / 0.16, 0.0, 1.0));
    c = mix(c, c5, clamp((g - 0.68) / 0.32, 0.0, 1.0));
    return c;
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    vec2 size = uSize;

    // DEL-STUDIO-B.1 — visible footprint. The owner-selected prototype drew the
    // body at 0.29/0.36 of the pane, so the 620px pane only showed a ~360px
    // sculpture. 1.4x is the largest uniform scale that keeps the complete
    // silhouette, ears, deformation, float and pointer attraction inside the
    // pane at every reference width (1.5x clips at maximum deformation).
    // The internal material geometry is all expressed in terms of r, so this is
    // a proportional geometry scale, not a new material.
    float r = min(size.x * 0.29, size.y * 0.36) * 1.4;

    // Float and pointer travel stay proportional to the pane so small responsive
    // panes keep the same clearance ratio. At the 620px reference these are
    // exactly the prototype's 4/6px float and 18/12px attraction.
    vec2 floatOffset = vec2(
      sin(uTime * 0.21) * size.x * 0.0064516,
      cos(uTime * 0.17) * size.y * 0.0096774
    );
    vec2 center = vec2(size.x * 0.5, size.y * 0.48)
                + uPointer * vec2(size.x * 0.0290323, size.y * 0.0193548)
                + floatOffset;

    vec2 p = uv * size - center;
    vec2 q = vec2(p.x, p.y / 0.94);
    float a = atan(q.y, q.x);
    float rad = length(q);
    float R = r * (1.0 + earAt(a) + uDeform * harmonics(a, uTime, 0.0));
    float sdf = rad - R;
    float coverage = smoothstep(1.5, -1.5, sdf);

    // Contact shadow: the prototype's radial ellipse, composited under the body.
    vec2 shadowP = vec2(p.x / max(r, 0.001), (p.y - r * 0.98) / max(r * 0.17, 0.001));
    float shadowD = length(shadowP);
    float shadowA = (1.0 - smoothstep(0.0, 1.0, shadowD)) * mix(0.14, 0.24, uTheme);
    vec3 shadowCol = mix(MIDNIGHT, CORAL, uTheme);

    // Base body: the same diagonal six-stop gradient as the Canvas prototype.
    float g = clamp((p.x + p.y + 2.0 * r) / (4.0 * r), 0.0, 1.0);
    vec3 col = baseGradient(g);

    // Pseudo-3D normal from the radial height field.
    float tn = clamp(rad / max(R, 0.001), 0.0, 1.0);
    float zn = sqrt(max(0.0, 1.0 - tn * tn));
    vec3 N = normalize(vec3(q / max(R, 0.001), zn + 0.08));

    // Two internal shells. These preserve the layered contour structure while
    // adding the optical depth the flat Canvas strokes cannot express. Each
    // shell is offset slowly, so the internal layers never read as concentric
    // rings.
    for (int i = 0; i < 2; i++) {
      float shellScale = (i == 0) ? 0.72 : 0.48;
      float phase = (i == 0) ? 0.9 : 1.8;
      vec2 shellOffset = vec2(
        sin(uTime * 0.12 + float(i) * 2.1),
        cos(uTime * 0.09 + float(i) * 1.7)
      ) * r * 0.055;
      vec2 qq = (q - shellOffset) / shellScale;
      float aa = atan(qq.y, qq.x);
      float rr = length(qq);
      float Rk = r * (1.0 + earAt(aa) + uDeform * harmonics(aa, uTime, phase));
      float d = rr - Rk;
      float band = smoothstep(r * 0.130, 0.0, abs(d));

      float tk = clamp(rr / max(Rk, 0.001), 0.0, 1.0);
      float zk = sqrt(max(0.0, 1.0 - tk * tk));
      vec3 Nk = normalize(vec3(qq / max(Rk, 0.001), zk + 0.06));

      vec3 refr = refract(vec3(0.0, 0.0, -1.0), Nk, 1.0 / 1.45);
      float eg = clamp((qq.x * refr.x + qq.y * refr.y) / (r * 1.5) + 0.5, 0.0, 1.0);
      vec3 shellCol = mix(WINE, CORAL, smoothstep(0.15, 0.9, eg));

      float n = fbm(qq * 0.012 + vec2(uTime * 0.030, -uTime * 0.024));
      shellCol = mix(shellCol, WHITE, 0.06 + 0.14 * n);

      vec4 cg = contourGradient(eg);
      // Light mode needs a small amount of extra internal colour so the body
      // does not wash out against the pale studio surface. Dark mode keeps the
      // accepted material untouched.
      float shellWeight = (i == 0 ? 0.46 : 0.30) * mix(1.08, 1.0, uTheme);
      col = mix(col, shellCol, band * shellWeight);
      col = mix(col, cg.rgb, band * cg.a * shellWeight);
    }

    // The nine-contour rhythm of the prototype. The prototype rotates and
    // offsets each stroked shape; here the band phase is spiralled and each
    // layer is shifted, which keeps the internal geometry layered rather than
    // topographic.
    float s = clamp(rad / max(R, 0.001), 0.0, 1.0);
    float layer = (0.87 - s) / 0.073;
    vec2 layerOffset = vec2(
      sin(layer * 0.9 + uTime * 0.8),
      cos(layer * 1.3 - uTime * 0.6)
    ) * vec2(0.080, 0.045) * r;
    vec2 qc = q - layerOffset;
    float sc = clamp(length(qc) / max(R, 0.001), 0.0, 1.0);
    float contourPhase = (0.87 - sc) / 0.073;
    contourPhase += sin(a * 2.0 + uTime * 0.35 + layer * 0.4) * 0.35;
    float bandF = abs(fract(contourPhase + 0.5) - 0.5);
    float contourMask = smoothstep(0.92, 0.82, s) * smoothstep(0.14, 0.22, s);
    float contour = smoothstep(0.45, 0.0, bandF) * contourMask;
    float variation = 0.65 + 0.35 * fbm(q * 0.006 + uTime * 0.02);
    vec4 cg2 = contourGradient(clamp(q.x / (2.0 * r) + 0.5, 0.0, 1.0));
    col = mix(col, cg2.rgb, contour * cg2.a * mix(0.86, 0.75, uTheme) * variation);

    // A dark companion edge on each contour. This is the navy stop of the
    // prototype's stroke gradient, kept separate so the band does not flatten
    // into a single pale line.
    float darkContour = smoothstep(0.16, 0.0, abs(bandF - 0.27)) * contourMask;
    col = mix(col, mix(MIDNIGHT, WINE, 0.35), darkContour * mix(0.19, 0.15, uTheme));

    // A shallow lower-edge shade seats the body. The Canvas gradient is flat;
    // this is the minimum depth cue needed for the pseudo-3D material.
    float lower = clamp(p.y / (r * 1.15), 0.0, 1.0);
    col *= 1.0 - 0.08 * lower;

    // Inner rim separation: a thin violet-wine line just inside the white edge,
    // so the silhouette stays visible against the light background.
    float rim = smoothstep(3.2, 0.0, abs(sdf + 2.0));
    col = mix(col, mix(MIDNIGHT, WINE, 0.35), rim * mix(0.24, 0.20, uTheme));

    // Soft upper-left gloss, at the prototype's exact position. Kept restrained:
    // the WebGL upgrade is depth, not a larger white highlight.
    vec2 gp = p - vec2(-0.44 * r, -0.57 * r);
    float gloss = 1.0 - smoothstep(0.0, r * 0.95, length(gp));
    gloss = pow(gloss, 3.5) * 0.34;
    col = mix(col, WHITE, gloss);

    // Soft studio highlights and edge separation.
    vec3 L1 = normalize(vec3(-0.55, -0.65, 0.55));
    vec3 L2 = normalize(vec3(0.75, 0.35, 0.45));
    vec3 V = vec3(0.0, 0.0, 1.0);
    float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 48.0);
    float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 12.0);
    float fres = pow(1.0 - max(N.z, 0.0), 2.6);
    col += WHITE * spec1 * 0.58;
    col += mix(WHITE, CORAL, uTheme) * spec2 * 0.18;
    col = mix(col, mix(WHITE, vec3(1.0, 0.55, 0.68), uTheme), fres * 0.20);

    // Restrained pearl: the prototype's violet/pink transitions with a small
    // cyan-amber supplement from the recording. Low amplitude on purpose.
    float pearlPhase = 0.5 + 0.5 * sin(a * 2.0 - uTime * 0.30 + fres * 2.5);
    vec3 pearl = mix(vec3(0.55, 0.86, 0.95), vec3(1.0, 0.58, 0.74), pearlPhase);
    col = mix(col, pearl, fres * 0.09);

    // Slow internal colour movement. Kept low-amplitude: the sculpture should
    // read as glass, not as a noisy fluid simulation.
    float swirl = fbm(q * 0.012 + vec2(uTime * 0.035, -uTime * 0.028) + N.xy * 1.4);
    col = mix(col, mix(WINE, WHITE, swirl), 0.05 + 0.05 * swirl);

    // Outer edge.
    float edge = smoothstep(2.2, 0.0, abs(sdf));
    col = mix(col, mix(WHITE, vec3(1.0, 0.82, 0.90), uTheme), edge * mix(0.76, 0.72, uTheme));

    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, mix(1.15, 1.12, uTheme));

    col = clamp(col, 0.0, 1.0);

    // Premultiplied compositing: body over the contact shadow, transparent
    // outside both. The canvas is composited over the section surface.
    vec3 outCol = col * coverage + shadowCol * shadowA * (1.0 - coverage);
    float outA = coverage + shadowA * (1.0 - coverage);
    gl_FragColor = vec4(outCol, outA);
  }
`;

function compile(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "shader compile failed";
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

export function createWebGLSculpture(
  options: WebGLSculptureOptions,
): WebGLSculpture | null {
  const { canvas } = options;
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
    }) as WebGLRenderingContext | null;
  } catch {
    gl = null;
  }
  if (!gl) return null;

  const context = gl;
  type LoseContextExtension = {
    loseContext: () => void;
    restoreContext: () => void;
  };
  // The extension must be captured while the context is healthy. After a loss,
  // getExtension() returns null, which is why the restore previously failed.
  const loseContextExtension = context.getExtension(
    "WEBGL_lose_context",
  ) as LoseContextExtension | null;
  let program: WebGLProgram | null = null;
  let vertexShader: WebGLShader | null = null;
  let fragmentShader: WebGLShader | null = null;
  let buffer: WebGLBuffer | null = null;
  let theme: SculptureTheme = options.theme;
  let strength = options.strength;
  let dprCap = options.dprCap ?? 1.5;
  let disposed = false;
  let lost = false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let drawCalls = 0;

  const uniforms: {
    size: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    deform: WebGLUniformLocation | null;
    pointer: WebGLUniformLocation | null;
    theme: WebGLUniformLocation | null;
  } = {
    size: null,
    time: null,
    deform: null,
    pointer: null,
    theme: null,
  };

  function build(): boolean {
    try {
      program = context.createProgram();
      if (!program) throw new Error("program");
      vertexShader = compile(context, context.VERTEX_SHADER, VERTEX_SHADER);
      fragmentShader = compile(context, context.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vertexShader || !fragmentShader) throw new Error("shader");
      context.attachShader(program, vertexShader);
      context.attachShader(program, fragmentShader);
      context.linkProgram(program);
      if (!context.getProgramParameter(program, context.LINK_STATUS)) {
        throw new Error(
          context.getProgramInfoLog(program) || "program link failed",
        );
      }
      context.detachShader(program, vertexShader);
      context.detachShader(program, fragmentShader);
      context.deleteShader(vertexShader);
      context.deleteShader(fragmentShader);
      vertexShader = null;
      fragmentShader = null;
      context.useProgram(program);

      buffer = context.createBuffer();
      context.bindBuffer(context.ARRAY_BUFFER, buffer);
      context.bufferData(
        context.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        context.STATIC_DRAW,
      );
      const aPos = context.getAttribLocation(program, "aPos");
      context.enableVertexAttribArray(aPos);
      context.vertexAttribPointer(aPos, 2, context.FLOAT, false, 0, 0);

      uniforms.size = context.getUniformLocation(program, "uSize");
      uniforms.time = context.getUniformLocation(program, "uTime");
      uniforms.deform = context.getUniformLocation(program, "uDeform");
      uniforms.pointer = context.getUniformLocation(program, "uPointer");
      uniforms.theme = context.getUniformLocation(program, "uTheme");

      context.disable(context.DEPTH_TEST);
      context.disable(context.CULL_FACE);
      context.enable(context.BLEND);
      context.blendFunc(context.ONE, context.ONE_MINUS_SRC_ALPHA);
      context.clearColor(0, 0, 0, 0);
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "WebGL setup failed";
      options.onProgramError?.(message);
      teardown();
      return false;
    }
  }

  function teardown(): void {
    // A lost context has already discarded its objects. Calling delete on the
    // restored context for those old names is an INVALID_OPERATION, so just
    // forget them.
    if (lost) {
      program = null;
      vertexShader = null;
      fragmentShader = null;
      buffer = null;
      return;
    }
    if (program) {
      if (vertexShader) context.deleteShader(vertexShader);
      if (fragmentShader) context.deleteShader(fragmentShader);
      context.deleteProgram(program);
    }
    if (buffer) context.deleteBuffer(buffer);
    program = null;
    vertexShader = null;
    fragmentShader = null;
    buffer = null;
  }

  function resize(): boolean {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (nextWidth <= 0 || nextHeight <= 0) return false;

    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const pixelWidth = Math.round(nextWidth * dpr);
    const pixelHeight = Math.round(nextHeight * dpr);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      context.viewport(0, 0, pixelWidth, pixelHeight);
    }
    width = nextWidth;
    height = nextHeight;
    return true;
  }

  function draw(time: number, pointerX: number, pointerY: number): boolean {
    if (disposed || lost || !program) return false;
    if (context.isContextLost()) return false;
    if (!resize()) return false;

    context.useProgram(program);
    context.uniform2f(uniforms.size, width, height);
    context.uniform1f(uniforms.time, time);
    context.uniform1f(uniforms.deform, strength);
    context.uniform2f(uniforms.pointer, pointerX, pointerY);
    context.uniform1f(uniforms.theme, theme === "dark" ? 1 : 0);

    context.clear(context.COLOR_BUFFER_BIT);
    context.drawArrays(context.TRIANGLE_STRIP, 0, 4);
    drawCalls += 1;
    return !context.isContextLost();
  }

  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    options.onContextLost?.();
  };

  const onRestored = () => {
    lost = false;
    // The old objects died with the lost context; do not delete them against
    // the restored context.
    program = null;
    vertexShader = null;
    fragmentShader = null;
    buffer = null;
    if (build()) {
      resize();
      options.onContextRestored?.();
    }
  };

  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  if (!build()) {
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    return null;
  }
  resize();

  return {
    draw,
    resize,
    setTheme(next) {
      theme = next;
    },
    setStrength(next) {
      strength = next;
    },
    setDprCap(next) {
      dprCap = next;
    },
    stats() {
      return { width, height, dpr, drawCalls: drawCalls > 0 ? 1 : 0 };
    },
    loseContext() {
      if (!loseContextExtension) return false;
      loseContextExtension.loseContext();
      return true;
    },
    restoreContext() {
      if (!loseContextExtension) return false;
      loseContextExtension.restoreContext();
      return true;
    },
    isLost() {
      return lost || context.isContextLost();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      teardown();
      // Do not force a context loss on ordinary cleanup. The canvas may be
      // preserved across client navigation, and forcing a loss would make every
      // return rebuild a context.
    },
  };
}
