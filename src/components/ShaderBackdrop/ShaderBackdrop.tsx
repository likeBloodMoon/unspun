import { useEffect, useRef } from 'react';

interface ShaderBackdropProps {
  palette: [string, string, string, string];
  reducedMotion?: boolean;
  intensity?: number;
  speed?: number;
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Domain-warped organic silk/aurora fluid mesh shader
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec3 u_c0;
  uniform vec3 u_c1;
  uniform vec3 u_c2;
  uniform vec3 u_c3;
  uniform float u_intensity;

  // Classic 2D simplex noise
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * snoise(p);
      p = rot * p * 1.9 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 st = v_uv;
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    vec2 p = (st - 0.5) * vec2(aspect, 1.0) * 1.55;

    float t = u_time * 0.16;

    // Two layers of domain warping for lush silk ribbons
    vec2 q = vec2(
      fbm(p + vec2(0.0, 0.0) + t * 0.45),
      fbm(p + vec2(4.2, 1.3) - t * 0.35)
    );

    vec2 r = vec2(
      fbm(p + 2.4 * q + vec2(1.7, 9.2) + t * 0.28),
      fbm(p + 2.1 * q + vec2(8.3, 2.8) - t * 0.24)
    );

    float f = fbm(p + 1.8 * r);
    float ridge = pow(clamp(1.0 - abs(f), 0.0, 1.0), 2.4);

    // Blend base + 3 expressive accent colors
    vec3 col = u_c0;
    float m1 = smoothstep(-0.55, 0.65, q.x + f * 0.45);
    float m2 = smoothstep(-0.35, 0.72, r.y * 0.85 + 0.2);
    float m3 = smoothstep(0.15, 0.92, ridge * 0.9 + length(q) * 0.22);

    col = mix(col, u_c2, m1 * 0.72 * u_intensity);
    col = mix(col, u_c3, m2 * 0.62 * u_intensity);
    col = mix(col, u_c1, m3 * 0.44 * u_intensity);

    // Subtle radial bloom & vignette to keep foreground typography ultra-legible
    float dist = length(st - vec2(0.5, 0.46));
    col += u_c1 * exp(-dist * 3.1) * 0.11 * u_intensity;
    float vig = smoothstep(1.12, 0.22, dist);
    col = mix(u_c0 * 0.75, col, mix(0.55, 1.0, vig));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function ShaderBackdrop({
  palette,
  reducedMotion = false,
  intensity = 1.0,
  speed = 1.0,
}: ShaderBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetColorsRef = useRef(palette.map(hexToRgbNorm));
  const currentColorsRef = useRef(palette.map(hexToRgbNorm));
  const reducedMotionRef = useRef(reducedMotion);
  const speedRef = useRef(speed);
  const intensityRef = useRef(intensity);

  useEffect(() => {
    targetColorsRef.current = palette.map(hexToRgbNorm);
  }, [palette]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    speedRef.current = speed;
    intensityRef.current = intensity;
  }, [reducedMotion, speed, intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    if (!gl) return;

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uC0 = gl.getUniformLocation(program, 'u_c0');
    const uC1 = gl.getUniformLocation(program, 'u_c1');
    const uC2 = gl.getUniformLocation(program, 'u_c2');
    const uC3 = gl.getUniformLocation(program, 'u_c3');
    const uInt = gl.getUniformLocation(program, 'u_intensity');

    const resize = () => {
      // Cap DPR at 1.25 for silky 60fps on 4K displays
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let simTime = 3.2;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!reducedMotionRef.current) {
        simTime += dt * speedRef.current;
      }

      // Smoothly lerp palette colors for fluid cross-slide transitions
      const lerpRate = Math.min(1, dt * 3.8);
      for (let i = 0; i < 4; i++) {
        for (let ch = 0; ch < 3; ch++) {
          currentColorsRef.current[i][ch] +=
            (targetColorsRef.current[i][ch] - currentColorsRef.current[i][ch]) * lerpRate;
        }
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(uTime, simTime);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform3fv(uC0, currentColorsRef.current[0]);
      gl.uniform3fv(uC1, currentColorsRef.current[1]);
      gl.uniform3fv(uC2, currentColorsRef.current[2]);
      gl.uniform3fv(uC3, currentColorsRef.current[3]);
      gl.uniform1f(uInt, intensityRef.current);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  // CSS gradient fallback underneath canvas
  const fallbackBg = `radial-gradient(circle at 20% 20%, ${palette[2]}66 0%, transparent 55%), radial-gradient(circle at 80% 75%, ${palette[3]}55 0%, transparent 55%), radial-gradient(circle at 50% 45%, ${palette[1]}25 0%, ${palette[0]} 75%)`;

  return (
    <>
      <div
        className="fixed inset-0 -z-20 transition-colors duration-700"
        style={{ background: fallbackBg, backgroundColor: palette[0] }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 -z-10 h-full w-full block pointer-events-none"
      />
      <div className="grain-overlay" aria-hidden="true" />
    </>
  );
}
