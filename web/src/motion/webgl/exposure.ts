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
