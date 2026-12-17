function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") {
      console.error(gl.getShaderInfoLog(shader));
    }
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const FULLSCREEN_VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

export function createProgram(
  gl: WebGL2RenderingContext,
  fragment: string,
  vertex = FULLSCREEN_VERTEX,
) {
  const vs = compile(gl, gl.VERTEX_SHADER, vertex);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

export function bindFullscreen(
  gl: WebGL2RenderingContext,
  ...programs: WebGLProgram[]
) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  for (const program of programs) {
    const location = gl.getAttribLocation(program, "aPosition");
    if (location < 0) continue;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  }
}

export function uniforms<T extends string>(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: readonly T[],
) {
  return Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<T, WebGLUniformLocation | null>;
}

export function fitCanvas(canvas: HTMLCanvasElement, cap: number) {
  const ratio = Math.min(window.devicePixelRatio || 1, cap);
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

export const readable = (src: string) =>
  `${src}${src.includes("?") ? "&" : "?"}gl`;

export function sampleClamped(
  gl: WebGL2RenderingContext,
  min: number = gl.LINEAR,
  target: number = gl.TEXTURE_2D,
) {
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, min);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export const EXPOSURE_KEY = 0.3;

const EXPOSURE_FLOOR = 0.8;

const EXPOSURE_KNEE = 0.72;

export const exposureGain = (key: number) =>
  Math.min(
    1,
    Math.max(EXPOSURE_FLOOR, Math.sqrt(EXPOSURE_KEY / Math.max(key, 1e-3))),
  );

export const EXPOSURE_GLSL = `
const float EXPOSURE_KEY = ${EXPOSURE_KEY.toFixed(3)};
const float EXPOSURE_FLOOR = ${EXPOSURE_FLOOR.toFixed(3)};
const float EXPOSURE_KNEE = ${EXPOSURE_KNEE.toFixed(3)};

float exposureGain(float key) {
  return clamp(sqrt(EXPOSURE_KEY / max(key, 0.001)), EXPOSURE_FLOOR, 1.0);
}

vec3 shoulder(vec3 color) {
  float peak = max(color.r, max(color.g, color.b));
  if (peak <= EXPOSURE_KNEE) return color;
  float room = 1.0 - EXPOSURE_KNEE;
  float rolled = EXPOSURE_KNEE + room * (1.0 - exp(-(peak - EXPOSURE_KNEE) / room));
  return color * (rolled / peak);
}
`;

const READ_W = 32;

const READ_H = 18;

export function pictureKey(picture: CanvasImageSource): number | null {
  const canvas = document.createElement("canvas");
  canvas.width = READ_W;
  canvas.height = READ_H;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  if (!paint) return null;
  paint.drawImage(picture, 0, 0, READ_W, READ_H);
  let data: Uint8ClampedArray;
  try {
    data = paint.getImageData(0, 0, READ_W, READ_H).data;
  } catch {
    return null;
  }
  let sum = 0;
  for (let at = 0; at < data.length; at += 4)
    sum +=
      0.299 * (data[at] ?? 0) +
      0.587 * (data[at + 1] ?? 0) +
      0.114 * (data[at + 2] ?? 0);
  return sum / (data.length / 4) / 255;
}
