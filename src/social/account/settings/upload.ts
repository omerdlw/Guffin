import {
  MEDIA_KINDS,
  MEDIA_UPLOAD_URL,
  type MediaKind,
} from "@/social/account/media";

const QUALITY = 0.86;

function encode(
  canvas: HTMLCanvasElement,
  type: string,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/**
 * Shrinks a picture in the browser before it is sent: an avatar is cropped to
 * a centred square, and both are capped at the kind's longest edge and
 * re-encoded, which also drops the photo's location and camera data.
 */
export async function prepareImage(file: File, kind: MediaKind): Promise<Blob> {
  const { maxEdge, square } = MEDIA_KINDS[kind];
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  try {
    let sx = 0;
    let sy = 0;
    let sw = bitmap.width;
    let sh = bitmap.height;
    if (square) {
      const side = Math.min(sw, sh);
      sx = (sw - side) / 2;
      sy = (sh - side) / 2;
      sw = side;
      sh = side;
    }
    const scale = Math.min(1, maxEdge / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser can't prepare the image");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const webp = await encode(canvas, "image/webp");
    if (webp?.type === "image/webp") return webp;
    const jpeg = await encode(canvas, "image/jpeg");
    if (!jpeg) throw new Error("This browser can't prepare the image");
    return jpeg;
  } finally {
    bitmap.close();
  }
}

export async function uploadImage(
  kind: MediaKind,
  image: Blob,
): Promise<{ url: string } | { error: string }> {
  const response = await fetch(`${MEDIA_UPLOAD_URL}?kind=${kind}`, {
    body: image,
    headers: { "content-type": image.type },
    method: "POST",
  }).catch(() => null);
  const payload: { error?: unknown; url?: unknown } | null = response
    ? await response.json().catch(() => null)
    : null;
  if (response?.ok && typeof payload?.url === "string") {
    return { url: payload.url };
  }
  return {
    error:
      typeof payload?.error === "string"
        ? payload.error
        : "Couldn't upload your image. Please try again",
  };
}
