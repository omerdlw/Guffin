import type { RefObject } from "react";
import { cancelFrame, frame } from "motion/react";
import { hexRgb, PAGE_NEUTRAL } from "@/design/tokens/colour";
import { tone } from "../core/lattice";
import {
  afterPaint,
  pointerFromCentre,
  pointerSample,
  watchPointer,
} from "../core/engine";
import { oscillate } from "../core/math";
import {
  bindFullscreen,
  createProgram,
  EXPOSURE_GLSL,
  EXPOSURE_KEY,
  exposureGain,
  fitCanvas,
  pictureKey,
  readable,
  sampleClamped,
  uniforms,
} from "./gl";
import type { useScrollY } from "./projection";

interface Mass {
  vx: number;
  vy: number;
  x: number;
  y: number;
}

interface Reel {
  gain: number;
  halo: WebGLTexture;
  levels: WebGLTexture[];
  size: [number, number];
  src: string;
  streak: WebGLTexture;
  texture: WebGLTexture;
}

type Rgb = readonly [number, number, number];

const PROJECTION_GROUND_NEUTRAL: Rgb = hexRgb(PAGE_NEUTRAL);

function watchGround(onChange: (rgb: Rgb) => void): () => void {
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const paint = swatch.getContext("2d", { willReadFrequently: true });
  let waiting = 0;
  let task = 0;
  let last = "";
  const read = () => {
    task = 0;
    const colour = getComputedStyle(document.body).backgroundColor;
    if (!paint || colour === last) return;
    last = colour;
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = colour;
    paint.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = paint.getImageData(0, 0, 1, 1).data;
    onChange([r / 255, g / 255, b / 255]);
  };
  const schedule = () => {
    if (waiting || task) return;
    waiting = requestAnimationFrame(() => {
      waiting = 0;
      task = window.setTimeout(read, 0);
    });
  };
  const palette = new MutationObserver(schedule);
  palette.observe(document.documentElement, {
    attributeFilter: ["style"],
    attributes: true,
  });
  schedule();
  return () => {
    palette.disconnect();
    cancelAnimationFrame(waiting);
    clearTimeout(task);
  };
}

export interface Projector {
  preload: (src: string) => void;
  show: (src: string) => void;
  stop: () => void;
}

interface ProjectionOptions {
  cut: number;
  defocusAt: RefObject<((y: number) => number) | undefined>;
  focus: [number, number];
  foot: [number, number];
  halation: number;
  scrim: [number, number];
  onCut?: (src: string) => void;
  onFail: () => void;
  onLive: (live: boolean) => void;
  onRestore: () => void;
  /** The slow opening: the picture's own light brings it up. */
  premiere: boolean;
  reduced: boolean;
  /** The picture was already on screen without the projector. */
  shown: RefObject<boolean>;
  scrollY: ReturnType<typeof useScrollY>;
  src: string;
  wipe?: boolean;
}

const PROJECTION_STREAK_GAIN = 2.5;

const PROJECTION_AWAY_SOFT = 0.32;

const PROJECTION_LEVEL_WIDTHS = [960, 320, 110] as const;

const PROJECTION_HALO_WIDTH = 320;

const PROJECTION_HALO_FROM = 0.62;

const PROJECTION_BLUR_ROUNDS = 2;

const PROJECTION_UNIFORMS = [
  "uImage",
  "uLevel1",
  "uLevel2",
  "uLevel3",
  "uHalo",
  "uImageB",
  "uLevelB1",
  "uLevelB2",
  "uLevelB3",
  "uHaloB",
  "uStreak",
  "uCanvas",
  "uImageSize",
  "uImageSizeB",
  "uCut",
  "uWipe",
  "uFocus",
  "uWeave",
  "uParallax",
  "uPool",
  "uPoolTrail",
  "uMotion",
  "uRack",
  "uDefocus",
  "uFoot",
  "uGround",
  "uVelocity",
  "uHalation",
  "uGain",
  "uScrim",
  "uGrain",
  "uTime",
  "uFx",
  "uIntro",
  "uPremiere",
  "uRim",
] as const;

const PROJECTION_GRAIN = 0.09;

const PROJECTION_FRAME_MS = 1000 / 24;

const PROJECTION_INTRO = 1.618;

const PROJECTION_PREMIERE = 4;

const PROJECTION_CAMERA = tone(1, 5);

const PROJECTION_LENS = tone(4);

const PROJECTION_LINGER = 4000;

const PROJECTION_EXPOSURE = 0.58;

const PROJECTION_EXPOSURE_MAX = 1.6;

const PROJECTION_LENS_EXPOSURE = 0.12;

const PROJECTION_TRAIL_MAX = 0.32;

const PROJECTION_MAX_TEXTURE = 3840;

const PROJECTION_DEVICE_CAP = 2;

/*
 * Pixels the shader may fill a frame. The picture is soft, grained and
 * graded: past this a sharper canvas is not seen, only paid for, and at a
 * full retina screen the shader alone took ~7ms of every frame on the GPU,
 * where scrolling and the glass also have to fit.
 */
const PROJECTION_PIXEL_BUDGET = 2_400_000;

const PROJECTION_DEFOCUS_LAG = 0.16;

const PROJECTION_FAST = 4200;

const PROJECTION_SETTLING_MS = 9000;

const PROJECTION_UNPROJECTED: Projector = {
  preload: () => {},
  show: () => {},
  stop: () => {},
};

function pull(
  mass: Mass,
  tx: number,
  ty: number,
  dt: number,
  stiffness: number,
  damping: number,
) {
  const tone = { stiffness, damping };
  [mass.x, mass.vx] = oscillate(mass.x, mass.vx, tx, tone, dt);
  [mass.y, mass.vy] = oscillate(mass.y, mass.vy, ty, tone, dt);
}

const dissolve = (progress: number) => progress * progress * (3 - 2 * progress);

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uLevel1;
uniform sampler2D uLevel2;
uniform sampler2D uLevel3;
uniform sampler2D uHalo;
uniform sampler2D uImageB;
uniform sampler2D uLevelB1;
uniform sampler2D uLevelB2;
uniform sampler2D uLevelB3;
uniform sampler2D uHaloB;
uniform sampler2D uStreak;
uniform vec2 uCanvas;
uniform vec2 uImageSize;
uniform vec2 uImageSizeB;
uniform float uCut;
uniform float uWipe;
uniform vec2 uFocus;
uniform vec2 uWeave;
uniform vec2 uParallax;
uniform vec2 uPool;
uniform vec2 uPoolTrail;
uniform vec2 uMotion;
uniform float uRack;
uniform float uDefocus;
uniform vec2 uFoot;
uniform vec3 uGround;
uniform float uVelocity;
uniform float uHalation;
uniform vec2 uGain;
uniform vec2 uScrim;
uniform float uGrain;
uniform float uTime;
uniform float uFx;
uniform float uIntro;
uniform float uPremiere;
uniform float uRim;
in vec2 vUv;
out vec4 outColor;

const float OVERSCAN = 1.05;
const float DRAIN = 0.94;
const float GROUND_TINT = 0.6;
const float AWAY_SOFT = ${PROJECTION_AWAY_SOFT.toFixed(2)};
const float STREAK_GAIN = ${PROJECTION_STREAK_GAIN.toFixed(1)};
${EXPOSURE_GLSL}
const vec2 SCRIM_REACH = vec2(0.42, 0.3);
// On a phone the titles fill the width and start higher up.
const vec2 SCRIM_REACH_TALL = vec2(1.1, 0.42);
const float SCRIM_RISE = 0.06;
const float SCRIM_GAIN = 1.3;
const float INTRO_BLUR = 0.62;
const float INTRO_PUSH = 0.07;
const float INTRO_DARK = 0.2;
const float PREMIERE_PUSH = 0.24;
const float PREMIERE_FLARE = 5.0;
const float GRADE = 0.1;
const vec3 GRADE_SHADE = vec3(0.42, 0.72, 1.0);
const vec3 GRADE_LIGHT = vec3(1.0, 0.86, 0.66);

float push() {
  return mix(uIntro * INTRO_PUSH, pow(uIntro, 2.6) * PREMIERE_PUSH, uPremiere);
}

vec2 cover(vec2 uv, vec2 imageSize) {
  float canvasAspect = uCanvas.x / uCanvas.y;
  float imageAspect = imageSize.x / imageSize.y;
  vec2 visible = canvasAspect > imageAspect
    ? vec2(1.0, imageAspect / canvasAspect)
    : vec2(canvasAspect / imageAspect, 1.0);
  float dolly = 1.0 + uFx * 0.034 * (0.5 - 0.5 * cos(uTime * 0.224));
  visible /= OVERSCAN * (1.0 + uRack * 0.012) * dolly * (1.0 + push());
  return uFocus * (1.0 - visible) + uv * visible;
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec2 slopeX;
vec2 slopeY;

vec3 look(sampler2D source, vec2 st) {
  return textureGrad(source, st, slopeX, slopeY).rgb;
}

vec3 reel(
  sampler2D image,
  sampler2D level1,
  sampler2D level2,
  sampler2D level3,
  vec2 st,
  float defocus
) {
  float p = defocus * 3.0;
  if (p < 0.002) return look(image, st);
  if (p < 1.0) return mix(look(image, st), look(level1, st), p);
  if (p < 2.0) return mix(look(level1, st), look(level2, st), p - 1.0);
  return mix(look(level2, st), look(level3, st), min(p - 2.0, 1.0));
}

vec3 pic(vec2 st, float defocus) {
  return reel(uImage, uLevel1, uLevel2, uLevel3, st, defocus);
}

vec2 framed(vec2 turn, float z) {
  float aspect = uCanvas.x / uCanvas.y;
  vec2 drift = uFx * 0.0025 * vec2(sin(uTime * 0.11), cos(uTime * 0.083));
  vec2 hand = uFx * 0.0035 * vec2(
    vnoise(vec2(uTime * 0.42, 3.7)) - 0.5,
    vnoise(vec2(uTime * 0.37, 9.1)) - 0.5
  );
  float roll = uFx * 0.004 * (vnoise(vec2(uTime * 0.29, 5.3)) - 0.5);
  vec2 centred = vUv + uWeave / uCanvas - 0.5 + drift + hand;
  centred *= vec2(aspect, 1.0);
  centred = vec2(
    centred.x * cos(roll) - centred.y * sin(roll),
    centred.x * sin(roll) + centred.y * cos(roll)
  ) / vec2(aspect, 1.0);
  centred /= 1.0 + dot(centred, turn * vec2(0.07, 0.05));
  float distant = smoothstep(0.1, 0.7, length((vUv - vec2(0.5, 0.42)) * vec2(1.0, 1.25)));
  float depth = mix(0.35, 1.0, vUv.y) * (0.7 + 0.6 * z) * (0.82 + 0.36 * distant);
  float breath = 0.5 - 0.5 * cos(uTime * 0.224);
  centred *= 1.0 - uFx * 0.01 * breath * (depth - 0.6);
  return centred + 0.5 - turn * depth * vec2(0.03, 0.018);
}

void main() {
  float z = dot(
    texture(uLevel2, cover(vUv, uImageSize)).rgb,
    vec3(0.299, 0.587, 0.114)
  );
  if (uCut > 0.0) {
    float zB = dot(
      texture(uLevelB2, cover(vUv, uImageSizeB)).rgb,
      vec3(0.299, 0.587, 0.114)
    );
    z = mix(z, zB, uCut);
  }
  vec2 uv = framed(uParallax, z);
  vec2 st = cover(uv, uImageSize);
  vec2 stB = cover(uv, uImageSizeB);
  slopeX = dFdx(st);
  slopeY = dFdy(st);

  float aspect = uCanvas.x / uCanvas.y;
  vec2 here = (vUv - uPool) * vec2(aspect, 1.0);
  float reach = length(here);
  vec2 trail = -uPoolTrail * vec2(aspect, 1.0);
  float run = dot(trail, trail);
  float caught = run > 1e-8
    ? length(here - trail * clamp(dot(here, trail) / run, 0.0, 1.0))
    : reach;
  float away = smoothstep(0.1, 0.6, reach) * uRack;
  float pool = (1.0 - smoothstep(0.0, 0.58, caught)) * uRack
    / (1.0 + sqrt(run) * 1.5);

  float foot = uFoot.y * smoothstep(uFoot.x, 1.0, vUv.y);
  float opened = 1.0 - uIntro;
  float unsharp = mix(
    uIntro * INTRO_BLUR,
    1.0 - smoothstep(0.1, 0.7, opened),
    uPremiere
  );
  float focus = min(uDefocus + away * AWAY_SOFT + foot + unsharp, 1.0);
  float rack = uWipe * sin(uCut * 3.14159265);
  float focusOut = min(focus + uWipe * uCut * 0.55, 1.0);

  vec2 motion = st - cover(framed(uParallax - uMotion, z), uImageSize);
  float smear = length(motion / max(abs(vec2(slopeX.x, slopeY.y)), vec2(1e-6)));
  vec3 color;
  if (smear > 0.75) {
    float taps = clamp(ceil(smear / 2.5) + 2.0, 3.0, 10.0);
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float total = 0.0;
    color = vec3(0.0);
    for (int i = 0; i < 10; i++) {
      if (float(i) >= taps) break;
      float t = (float(i) + start) / taps - 0.5;
      float w = 1.0 - t * t * 2.0;
      color += pic(st + motion * t, focusOut) * w;
      total += w;
    }
    color /= total;
  } else {
    color = pic(st, focusOut);
  }

  float split = uVelocity * 0.007 + length(motion) * 0.3;
  if (split > 0.0002) {
    vec2 outward = st - vec2(0.5);
    color.r = pic(st + outward * split, focusOut).r;
    color.b = pic(st - outward * split, focusOut).b;
  }

  vec3 haloRgb = texture(uHalo, st).rgb;
  vec3 mood = texture(uLevel3, vec2(0.5)).rgb;
  vec3 soft = texture(uLevel2, st).rgb;

  vec2 stIn = stB;
  float w = 0.0;
  if (uCut > 0.0) {
    w = uCut;
    float focusIn = focus;
    if (uWipe > 0.5) {
      stIn = cover((uv - 0.5) / (1.0 + 0.04 * (1.0 - uCut)) + 0.5, uImageSizeB);
      float light = dot(texture(uLevelB2, stIn).rgb, vec3(0.299, 0.587, 0.114));
      float grain = vnoise(vUv * vec2(2.2, 3.4) + uTime * 0.04);
      float late = clamp(0.75 * (1.0 - light) + 0.25 * grain, 0.0, 1.0);
      w = smoothstep(late * 0.45, late * 0.45 + 0.55, uCut);
      focusIn = min(focus + (1.0 - uCut) * 0.55, 1.0);
      color *= 1.0 + rack * 0.06;
    }
    vec3 next = reel(uImageB, uLevelB1, uLevelB2, uLevelB3, stIn, focusIn)
      * (1.0 + rack * 0.06);
    color = mix(color, next, w);
    haloRgb = mix(haloRgb, texture(uHaloB, stIn).rgb, w);
    mood = mix(mood, texture(uLevelB3, vec2(0.5)).rgb, w);
    soft = mix(soft, texture(uLevelB2, stIn).rgb, w);
  }
  float halo = dot(haloRgb, vec3(0.3333));
  const vec3 WARM = vec3(1.0, 0.36, 0.16);
  float exposure = mix(uGain.x, uGain.y, w);
  vec3 moodTone = mood / max(max(mood.r, max(mood.g, mood.b)), 0.05);
  float warmth = clamp((moodTone.r - moodTone.b) * 1.4, 0.0, 1.0);
  float warmShare = 0.5 * (1.0 - warmth);
  float glare = mix(0.55, 1.0, (exposure - EXPOSURE_FLOOR) / (1.0 - EXPOSURE_FLOOR));
  vec3 hue = haloRgb / max(max(haloRgb.r, max(haloRgb.g, haloRgb.b)), 0.04);
  color += mix(hue, WARM, warmShare) * halo * uHalation * glare
    * (1.0 + away * 0.9 + pool * 0.6);

  if (pool > 0.002) {
    float lit = texture(uStreak, st).r / STREAK_GAIN;
    color += vec3(0.32, 0.6, 1.0) * lit * pool * pool * 7.0;
  }

  float calm = uFx * (1.0 - uDefocus);
  if (calm > 0.01) {
    vec3 moodHue = mood / max(max(mood.r, max(mood.g, mood.b)), 0.05);
    vec3 glowCol = mix(moodHue, WARM, 0.4 * (1.0 - warmth));

    color += max(soft - 0.5, 0.0) * 0.8 * calm;

    vec2 leakAt = vec2(0.94 + 0.05 * sin(uTime * 0.13), 0.12 + 0.1 * cos(uTime * 0.1));
    float leakD = length((vUv - leakAt) * vec2(aspect, 1.0));
    float leak = exp(-leakD * leakD * 4.0) * (0.6 + 0.4 * sin(uTime * 0.37));
    color = 1.0 - (1.0 - color) * (1.0 - glowCol * leak * 0.22 * calm);

    vec2 mp = vUv * vec2(aspect, 1.0) * vec2(1.6, 2.4) + uParallax * 0.3
      + vec2(uTime * 0.012, -uTime * 0.004);
    float fog = vnoise(mp) * 0.65 + vnoise(mp * 2.3 + 9.0) * 0.35;
    fog = smoothstep(0.38, 0.85, fog);
    float band = exp(-pow((vUv.y - 0.34) * 2.6, 2.0));
    vec3 mist = mix(texture(uLevel3, st).rgb, texture(uLevelB3, stIn).rgb, w)
      * 1.3 + 0.05;
    color = mix(color, mist, fog * band * 0.18 * calm);

    float dust = 0.0;
    for (int k = 0; k < 3; k++) {
      float cells = k == 0 ? 36.0 : (k == 1 ? 17.0 : 7.0);
      float slide = k == 0 ? 0.6 : (k == 1 ? 1.5 : 3.4);
      float size = k == 0 ? 0.022 : (k == 1 ? 0.036 : 0.075);
      float gain = k == 0 ? 0.6 : (k == 1 ? 0.36 : 0.08);
      float rare = k == 0 ? 0.55 : (k == 1 ? 0.68 : 0.88);
      vec2 dp = vUv * vec2(aspect, 1.0) * cells
        + vec2(sin(uTime * 0.05 + float(k)) * 0.6, uTime * (0.03 + 0.015 * float(k)))
        + uParallax * slide;
      vec2 dc = floor(dp);
      float dh = hash(dc + float(k) * 31.0);
      if (dh > rare) {
        vec2 at = vec2(hash(dc + 7.7), hash(dc + 3.1)) * 0.5 + 0.25;
        at += 0.2 * vec2(
          sin(uTime * 0.31 + dh * 40.0) + 0.5 * sin(uTime * 0.77 + dh * 13.0),
          cos(uTime * 0.27 + dh * 25.0) + 0.5 * cos(uTime * 0.61 + dh * 7.0)
        );
        vec2 off = fract(dp) - at;
        float r = size * (0.6 + hash(dc + 1.3) * 0.9);
        float tumble = 0.5 + 0.5 * sin(uTime * (0.6 + dh * 1.4) + dh * 50.0);
        float glint = 0.35 + 0.65 * pow(tumble, 6.0);
        dust += exp(-dot(off, off) / (r * r)) * glint * gain;
      }
    }
    float beam = smoothstep(0.12, 0.65, dot(soft, vec3(0.299, 0.587, 0.114)));
    float lit = beam * beam;
    color += mix(vec3(1.0, 0.93, 0.82), glowCol, 0.3) * dust * calm * (0.1 + 1.6 * lit);

    float rim = length((vUv - 0.5 + uParallax * 0.035) * vec2(aspect * 0.8, 1.0));
    color *= 1.0 - smoothstep(0.38, 1.0, rim) * 0.3 * calm;
  }

  float unlit = 0.0;
  if (uPremiere > 0.5 && uIntro > 0.0) {
    /* The brightest areas light first and the rest follows by brightness. */
    const vec3 EYE = vec3(0.299, 0.587, 0.114);
    float level = dot(texture(uLevel3, st).rgb, EYE);
    float lead = smoothstep(0.12, 0.78, level / (level + dot(mood, EYE) + 0.02));
    float late = 0.7 * (1.0 - lead)
      + 0.2 * vnoise(vUv * vec2(aspect * 2.0, 2.0) + 2.0)
      + 0.1 * length((vUv - vec2(0.5, 0.45)) * vec2(aspect * 0.6, 1.0));
    float lit = smoothstep(late * 0.46, late * 0.46 + 0.54, opened / 0.82);
    unlit = 1.0 - lit;
    color *= lit * (1.0 + 1.4 * lit * unlit);

    /* Light drawn sideways by an anamorphic lens, there before the picture. */
    float flare = smoothstep(0.02, 0.2, opened) * (1.0 - smoothstep(0.24, 0.72, opened));
    float streak = texture(uStreak, st).r / STREAK_GAIN;
    color += mix(vec3(0.32, 0.6, 1.0), hue, 0.45) * streak * flare * PREMIERE_FLARE;
  }

  color = shoulder(color * exposure * (1.0 - (1.0 - uPremiere) * uIntro * INTRO_DARK));

  float shade = dot(color, vec3(0.299, 0.587, 0.114));
  vec3 grade = mix(
    mix(moodTone, GRADE_SHADE, 0.6),
    mix(moodTone, GRADE_LIGHT, 0.6),
    smoothstep(0.12, 0.7, shade)
  );
  grade /= max(dot(grade, vec3(0.299, 0.587, 0.114)), 0.05);
  color *= mix(vec3(1.0), grade, GRADE * (1.0 - uDefocus));

  if (uScrim.y > 0.0) {
    float phone = uPremiere * step(uCanvas.x, uCanvas.y);
    vec2 reach = mix(SCRIM_REACH, SCRIM_REACH_TALL, phone);
    float at = length((vUv - vec2(0.5, uScrim.x - SCRIM_RISE * phone)) / reach);
    float depth = uScrim.y * mix(1.0, SCRIM_GAIN, phone);
    color *= 1.0 - depth * (1.0 - smoothstep(0.0, 1.0, at));
  }

  float grey = dot(color, vec3(0.299, 0.587, 0.114));
  float groundLuma = max(dot(uGround, vec3(0.299, 0.587, 0.114)), 0.0001);
  vec3 drained = mix(
    vec3(grey),
    clamp(uGround * (grey / groundLuma), 0.0, 1.0),
    GROUND_TINT
  );
  color = mix(color, drained, uDefocus * DRAIN + away * 0.16);

  float lift = pool * pool;
  color *= 1.0 + lift * 0.2 - (uRack - pool) * 0.07;
  color += vec3(1.0, 0.5, 0.2) * grey * lift * 0.05;

  /* Before the picture there is the page's own ground, and it goes down. */
  color += uGround * unlit * (1.0 - smoothstep(0.0, 0.45, opened));

  vec2 cell = floor(gl_FragCoord.xy);
  float n = hash(cell) * 0.7 + hash(floor(cell / 2.0) + 17.0) * 0.3 - 0.5;
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color += n * uGrain * (0.6 + 0.4 * (1.0 - abs(luma * 2.0 - 1.0)));

  vec2 rim = min(gl_FragCoord.xy, uCanvas - gl_FragCoord.xy);
  float keep = step(uRim, min(rim.x, rim.y));
  outColor = vec4(color * keep, keep);
}`;

const BLUR = `#version 300 es
precision mediump float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uThreshold;
in vec2 vUv;
out vec4 outColor;

vec3 read(vec2 uv) {
  vec3 c = texture(uSource, uv).rgb;
  return uThreshold >= 0.0 ? max(c - uThreshold, 0.0) : c;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 c = read(uv) * 0.2270270270;
  c += (read(uv + uStep * 1.3846153846) + read(uv - uStep * 1.3846153846)) * 0.3162162162;
  c += (read(uv + uStep * 3.2307692308) + read(uv - uStep * 3.2307692308)) * 0.0702702703;
  outColor = vec4(c, 1.0);
}`;

const STREAK = `#version 300 es
precision highp float;
uniform sampler2D uSource;
in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 streak = vec3(0.0);
  float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float f = float(i) / 12.0;
    float w = exp(-abs(f) * 3.0);
    streak += texture(uSource, uv + vec2(f * 0.24, 0.0)).rgb * w;
    total += w;
  }
  float lit = dot(streak / total, vec3(0.3333)) * ${PROJECTION_STREAK_GAIN.toFixed(1)};
  outColor = vec4(vec3(lit), 1.0);
}`;

async function decodeAside(
  src: string,
  width: number,
  height: number,
): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const response = await fetch(src, { mode: "cors" });
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob(), {
      resizeHeight: height,
      resizeQuality: "high",
      resizeWidth: width,
    });
  } catch {
    return null;
  }
}

async function decodeWhole(src: string): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const response = await fetch(src, { mode: "cors" });
    if (!response.ok) return null;
    const blob = await response.blob();
    const whole = await createImageBitmap(blob);
    if (whole.width <= PROJECTION_MAX_TEXTURE) return whole;
    const height = Math.round(
      (whole.height * PROJECTION_MAX_TEXTURE) / whole.width,
    );
    whole.close();
    return await createImageBitmap(blob, {
      resizeHeight: height,
      resizeQuality: "high",
      resizeWidth: PROJECTION_MAX_TEXTURE,
    });
  } catch {
    return null;
  }
}

export function project(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  {
    cut: cutRun,
    defocusAt,
    focus,
    foot,
    halation,
    scrim,
    onCut,
    onFail,
    onLive,
    onRestore,
    premiere,
    reduced,
    scrollY,
    shown,
    src,
    wipe = false,
  }: ProjectionOptions,
): Projector {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
    stencil: false,
  });
  if (!gl) {
    onFail();
    return PROJECTION_UNPROJECTED;
  }
  const program = createProgram(gl, FRAGMENT);
  if (!program) {
    onFail();
    return PROJECTION_UNPROJECTED;
  }
  gl.useProgram(program);
  const mainVao = gl.createVertexArray();
  gl.bindVertexArray(mainVao);
  bindFullscreen(gl, program);
  const u = uniforms(gl, program, PROJECTION_UNIFORMS);
  const samplers = [
    u.uImage,
    u.uLevel1,
    u.uLevel2,
    u.uLevel3,
    u.uHalo,
    u.uImageB,
    u.uLevelB1,
    u.uLevelB2,
    u.uLevelB3,
    u.uHaloB,
    u.uStreak,
  ];
  samplers.forEach((location, unit) => gl.uniform1i(location, unit));

  let current: Reel | null = null;
  let next: Reel | null = null;
  let loading: string | null = null;
  let pending: string | null = null;
  let spare: Reel | null = null;
  let spareLoading: string | null = null;
  let cut = 0;
  let cutFrom: number | null = null;
  let ready = false;
  let disposed = false;
  let lost = false;
  let visible = true;
  let running = false;
  let resized = true;
  let tick = -1;
  let clock = 0;
  let weave: [number, number] = [0, 0];
  let parallax: [number, number] = [0, 0];
  let shutter: [number, number] = [0, 0];
  let rack = 0;
  let poolAt: [number, number] = [0.5, 0.5];
  let trail: [number, number] = [0, 0];
  let scrolled = scrollY.get();
  const camera: Mass = { vx: 0, vy: 0, x: 0, y: 0 };
  const lens: Mass = { vx: 0, vy: 0, x: 0, y: 0 };
  let lensSeen = false;
  let velocity = 0;
  let defocus = -1;
  let intro = 0;
  let introFrom: number | null = null;
  let ground: Rgb = PROJECTION_GROUND_NEUTRAL;
  const bindReel = (reel: Reel, unit: number) => {
    [reel.texture, ...reel.levels, reel.halo].forEach((target, index) => {
      gl.activeTexture(gl.TEXTURE0 + unit + index);
      gl.bindTexture(gl.TEXTURE_2D, target);
    });
  };

  const drop = (reel: Reel | null) => {
    if (!reel) return;
    [reel.texture, ...reel.levels, reel.halo, reel.streak].forEach((target) =>
      gl.deleteTexture(target),
    );
  };

  let cssWidth = 0;
  let bounds: DOMRect | null = null;
  let boundsAt = Number.NaN;
  let settling = 0;
  let recheck: (() => void) | null = null;
  const measure = () => {
    if (rack <= 0.001) return;
    const y = scrollY.get();
    if (!bounds || y !== boundsAt) {
      bounds = canvas.getBoundingClientRect();
      boundsAt = y;
      return;
    }
    /*
     * While the page settles around the canvas it is looked at again, but
     * just after a paint, where its place is already laid out: read here,
     * in the frame, it lays the arriving page out again every frame.
     */
    if (performance.now() > settling || recheck) return;
    recheck = afterPaint(() => {
      recheck = null;
      if (!running || !bounds || scrollY.get() !== boundsAt) return;
      bounds = canvas.getBoundingClientRect();
    });
  };

  const draw = () => {
    if (resized) {
      /* Read on resize only: a per-frame read forces the style pass mid-scroll. */
      cssWidth = canvas.clientWidth;
      const area = cssWidth * canvas.clientHeight;
      const budget =
        area > 0
          ? Math.sqrt(PROJECTION_PIXEL_BUDGET / area)
          : PROJECTION_DEVICE_CAP;
      fitCanvas(canvas, Math.max(1, Math.min(PROJECTION_DEVICE_CAP, budget)));
      resized = false;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!current) return;
    const incoming = next ?? current;
    bindReel(current, 0);
    bindReel(incoming, 5);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D, current.streak);
    gl.uniform2f(u.uCanvas, canvas.width, canvas.height);
    gl.uniform2f(u.uImageSize, current.size[0], current.size[1]);
    gl.uniform2f(u.uImageSizeB, incoming.size[0], incoming.size[1]);
    gl.uniform1f(u.uCut, next ? dissolve(cut) : 0);
    gl.uniform1f(u.uWipe, wipe ? 1 : 0);
    gl.uniform2f(u.uFocus, focus[0], focus[1]);
    gl.uniform2f(u.uWeave, weave[0], weave[1]);
    gl.uniform2f(u.uParallax, parallax[0], parallax[1]);
    if (rack > 0.001) {
      const { height, left, top, width } =
        bounds ?? canvas.getBoundingClientRect();
      poolAt = [(lens.x - left) / width, (lens.y - top) / height];
      const [tx, ty] = [
        (lens.vx * PROJECTION_LENS_EXPOSURE) / width,
        (lens.vy * PROJECTION_LENS_EXPOSURE) / height,
      ];
      const length = Math.hypot((tx * width) / height, ty);
      const keep =
        length > PROJECTION_TRAIL_MAX ? PROJECTION_TRAIL_MAX / length : 1;
      trail = [tx * keep, ty * keep];
    }
    gl.uniform2f(u.uPool, poolAt[0], poolAt[1]);
    gl.uniform2f(u.uPoolTrail, trail[0], trail[1]);
    gl.uniform2f(u.uMotion, shutter[0], shutter[1]);
    gl.uniform1f(u.uRack, rack);
    gl.uniform1f(u.uDefocus, Math.max(0, defocus));
    gl.uniform2f(u.uFoot, foot[0], foot[1]);
    gl.uniform3f(u.uGround, ground[0], ground[1], ground[2]);
    gl.uniform1f(u.uVelocity, velocity);
    gl.uniform1f(u.uHalation, halation);
    gl.uniform2f(u.uGain, current.gain, incoming.gain);
    gl.uniform2f(u.uScrim, scrim[0], scrim[1]);
    gl.uniform1f(u.uGrain, PROJECTION_GRAIN);
    gl.uniform1f(u.uRim, (canvas.width / Math.max(1, cssWidth)) * 2 + 1);
    gl.uniform1f(u.uTime, clock);
    gl.uniform1f(u.uFx, reduced ? 0 : 1);
    gl.uniform1f(u.uIntro, intro);
    gl.uniform1f(u.uPremiere, premiere ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const step = ({ delta, timestamp }: { delta: number; timestamp: number }) => {
    if (!ready) return;
    let dirty = resized;
    clock = timestamp / 1000;

    const target = reduced ? 0 : (defocusAt.current?.(scrollY.get()) ?? 0);
    if (Math.abs(target - defocus) > 0.0005) {
      const ease =
        defocus < 0
          ? 1
          : 1 - Math.exp(-Math.min(delta / 1000, 0.1) / PROJECTION_DEFOCUS_LAG);
      const nextDefocus = defocus + (target - defocus) * ease;
      defocus = Math.abs(target - nextDefocus) < 0.0005 ? target : nextDefocus;
      dirty = true;
    }

    if (!reduced) {
      const now = Math.floor(timestamp / PROJECTION_FRAME_MS);
      if (now !== tick) {
        tick = now;
        const settled = Math.abs(scrollY.getVelocity()) < 40 && defocus < 0.05;
        const amount = settled ? 1 : 0;
        weave = [
          weave[0] * 0.55 + (Math.random() - 0.5) * 0.9 * amount,
          weave[1] * 0.55 + (Math.random() - 0.5) * 0.6 * amount,
        ];
        if (!settled && Math.abs(weave[0]) + Math.abs(weave[1]) < 0.01) {
          weave = [0, 0];
        }
        dirty = dirty || defocus < 0.98;
      }

      const dt = Math.min(delta / 1000, 1 / 30);
      const sample = pointerSample();
      const [px, py] = pointerFromCentre();

      pull(
        camera,
        px,
        py,
        dt,
        PROJECTION_CAMERA.stiffness,
        PROJECTION_CAMERA.damping,
      );
      const [ax, ay] = [
        Math.max(-1.15, Math.min(1.15, camera.x)),
        Math.max(-1.15, Math.min(1.15, camera.y)),
      ];
      const swing = Math.abs(camera.vx) + Math.abs(camera.vy);
      const nextShutter: [number, number] = [
        Math.max(
          -PROJECTION_EXPOSURE_MAX,
          Math.min(PROJECTION_EXPOSURE_MAX, camera.vx * PROJECTION_EXPOSURE),
        ),
        Math.max(
          -PROJECTION_EXPOSURE_MAX,
          Math.min(PROJECTION_EXPOSURE_MAX, camera.vy * PROJECTION_EXPOSURE),
        ),
      ];
      if (
        Math.abs(ax - parallax[0]) + Math.abs(ay - parallax[1]) > 1e-5 ||
        swing > 1e-3 ||
        shutter[0] !== 0 ||
        shutter[1] !== 0
      ) {
        parallax = [ax, ay];
        shutter =
          Math.abs(nextShutter[0]) + Math.abs(nextShutter[1]) < 0.015
            ? [0, 0]
            : nextShutter;
        dirty = true;
      }

      if (sample.present && !lensSeen) {
        lens.x = sample.x;
        lens.y = sample.y;
        lensSeen = true;
      }
      const alive = sample.present && timestamp - sample.at < PROJECTION_LINGER;
      if (lensSeen && sample.present) {
        pull(
          lens,
          sample.x,
          sample.y,
          dt,
          PROJECTION_LENS.stiffness,
          PROJECTION_LENS.damping,
        );
      }
      const nextRack =
        rack +
        ((alive ? 1 : 0) - rack) * (1 - Math.exp(-dt * (alive ? 3.4 : 1.1)));
      const nowScrolled = scrollY.get();
      if (
        Math.abs(nextRack - rack) > 5e-4 ||
        (rack > 0.001 &&
          (Math.abs(lens.vx) + Math.abs(lens.vy) > 0.05 ||
            nowScrolled !== scrolled))
      ) {
        rack = nextRack < 0.002 && !alive ? 0 : nextRack;
        dirty = true;
      }
      scrolled = nowScrolled;

      const speed = Math.min(
        1,
        Math.abs(scrollY.getVelocity()) / PROJECTION_FAST,
      );
      const nextVelocity = velocity + (speed - velocity) * 0.18;
      if (Math.abs(nextVelocity - velocity) > 1e-4 || nextVelocity > 0.002) {
        velocity = nextVelocity < 0.002 ? 0 : nextVelocity;
        dirty = true;
      }
    }

    if (intro > 0) {
      introFrom ??= timestamp;
      const t = Math.min(
        1,
        (timestamp - introFrom) /
          ((premiere ? PROJECTION_PREMIERE : PROJECTION_INTRO) * 1000),
      );
      intro = t >= 1 ? 0 : premiere ? 1 - t : (1 - t) ** 2.2;
      dirty = true;
    }

    if (next) {
      cutFrom ??= timestamp;
      cut =
        cutRun > 0 ? Math.min(1, (timestamp - cutFrom) / (cutRun * 1000)) : 1;
      dirty = true;
      if (cut >= 1) {
        drop(current);
        current = next;
        next = null;
        cut = 0;
        cutFrom = null;
        queueMicrotask(drain);
      }
    }

    if (dirty) draw();
  };

  const run = () => {
    const should = ready && visible && !document.hidden;
    if (should && !running) {
      running = true;
      frame.read(measure, true);
      frame.render(step, true);
    } else if (!should && running) {
      running = false;
      bounds = null;
      recheck?.();
      recheck = null;
      cancelFrame(measure);
      cancelFrame(step);
    }
  };

  const bake = (texture: WebGLTexture, size: readonly [number, number]) => {
    const blur = createProgram(gl, BLUR);
    if (!blur) return null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.useProgram(blur);
    bindFullscreen(gl, blur);
    const b = uniforms(gl, blur, ["uSource", "uStep", "uThreshold"] as const);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.uniform1i(b.uSource, 0);
    gl.activeTexture(gl.TEXTURE0);

    const made: WebGLTexture[] = [];
    const empty = (width: number, height: number) => {
      const target = gl.createTexture();
      made.push(target);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      sampleClamped(gl);
      return target;
    };
    const pass = (
      from: WebGLTexture,
      to: WebGLTexture,
      width: number,
      height: number,
      along: [number, number],
      threshold: number,
    ) => {
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        to,
        0,
      );
      gl.viewport(0, 0, width, height);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform2f(b.uStep, along[0] / width, along[1] / height);
      gl.uniform1f(b.uThreshold, threshold);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const soften = (
      from: WebGLTexture,
      width: number,
      keep: number,
    ): WebGLTexture => {
      const height = Math.max(1, Math.round((width * size[1]) / size[0]));
      const a = empty(width, height);
      const c = empty(width, height);
      let source = from;
      let threshold = keep;
      for (let round = 0; round < PROJECTION_BLUR_ROUNDS; round++) {
        pass(source, a, width, height, [1, 0], threshold);
        pass(a, c, width, height, [0, 1], -1);
        source = c;
        threshold = -1;
      }
      return c;
    };

    const drawOut = (from: WebGLTexture): WebGLTexture | null => {
      const width = Math.min(PROJECTION_HALO_WIDTH, size[0]);
      const height = Math.max(1, Math.round((width * size[1]) / size[0]));
      const streak = createProgram(gl, STREAK);
      if (!streak) return null;
      const target = empty(width, height);
      const strip = gl.createVertexArray();
      gl.bindVertexArray(strip);
      gl.useProgram(streak);
      bindFullscreen(gl, streak);
      gl.uniform1i(gl.getUniformLocation(streak, "uSource"), 0);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        target,
        0,
      );
      gl.viewport(0, 0, width, height);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteProgram(streak);
      gl.deleteVertexArray(strip);
      return target;
    };

    const levels: WebGLTexture[] = [];
    let from = texture;
    for (const width of PROJECTION_LEVEL_WIDTHS) {
      from = soften(from, Math.min(width, size[0]), -1);
      levels.push(from);
    }
    const halo = soften(
      levels[0],
      Math.min(PROJECTION_HALO_WIDTH, size[0]),
      PROJECTION_HALO_FROM,
    );

    const streak = drawOut(halo);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(framebuffer);
    gl.bindVertexArray(mainVao);
    gl.useProgram(program);
    gl.deleteProgram(blur);
    gl.deleteVertexArray(vao);
    if (!streak) {
      for (const target of made) gl.deleteTexture(target);
      return null;
    }
    const kept = new Set([...levels, halo, streak]);
    for (const target of made) if (!kept.has(target)) gl.deleteTexture(target);
    return { halo, levels, streak };
  };

  const develop = async (image: HTMLImageElement, name: string) => {
    try {
      await image.decode();
    } catch {
      return null;
    }
    if (disposed || !image.naturalWidth) return null;
    const width = Math.min(image.naturalWidth, PROJECTION_MAX_TEXTURE);
    const source: ImageBitmap | HTMLImageElement =
      (await decodeAside(
        image.currentSrc || image.src,
        width,
        Math.round((image.naturalHeight * width) / image.naturalWidth),
      )) ?? image;
    return expose(source, name);
  };

  const expose = (source: ImageBitmap | HTMLImageElement, name: string) => {
    if (disposed || lost || gl.isContextLost()) {
      if (source instanceof ImageBitmap) source.close();
      return null;
    }
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    sampleClamped(gl, gl.LINEAR_MIPMAP_LINEAR);
    const size: [number, number] = [source.width, source.height];
    const gain = exposureGain(pictureKey(source) ?? EXPOSURE_KEY);
    if (source instanceof ImageBitmap) source.close();
    const baked = bake(texture, size);
    if (!baked || lost || gl.isContextLost()) {
      gl.deleteTexture(texture);
      return null;
    }
    return { ...baked, gain, size, src: name, texture } satisfies Reel;
  };

  const upload = async () => {
    const reel = await develop(image, src);
    if (disposed) return drop(reel);
    if (!reel) return onFail();
    current = reel;
    resized = true;
    ready = true;
    settling = performance.now() + PROJECTION_SETTLING_MS;
    defocus = reduced ? 0 : (defocusAt.current?.(scrollY.get()) ?? 0);
    intro = reduced || shown.current ? 0 : 1;
    draw();
    onLive(true);
    run();
    drain();
  };

  const fetchReel = async (name: string) => {
    /*
     * A picture off the page is decoded once, aside. Going through an <img>
     * first decoded a full-size copy only to read its width, then decoded it
     * again for the texture: twice the work and memory at every cut.
     */
    const bitmap = await decodeWhole(readable(name));
    if (bitmap) return expose(bitmap, name);
    if (disposed) return null;
    const picture = new Image();
    picture.crossOrigin = "anonymous";
    picture.decoding = "async";
    picture.src = readable(name);
    return develop(picture, name);
  };

  const begin = (reel: Reel) => {
    next = reel;
    cut = 0;
    cutFrom = null;
    onCut?.(reel.src);
    run();
  };

  const show = (name: string) => {
    if (!current || next || loading !== null) {
      pending = name;
      return;
    }
    if (name === current.src) {
      onCut?.(name);
      return;
    }
    if (spare?.src === name) {
      const reel = spare;
      spare = null;
      begin(reel);
      return;
    }
    loading = name;
    void (spareLoading === name ? waitSpare(name) : fetchReel(name)).then(
      (reel) => {
        loading = null;
        if (disposed) return drop(reel);
        if (!reel) return drain();
        begin(reel);
      },
    );
  };

  let spareWait: Promise<Reel | null> | null = null;
  const waitSpare = async (name: string) => {
    await spareWait;
    if (spare?.src !== name) return fetchReel(name);
    const reel = spare;
    spare = null;
    return reel;
  };

  const preload = (name: string) => {
    if (disposed || lost) return;
    if (spare?.src === name || spareLoading === name) return;
    if (current?.src === name || next?.src === name) return;
    spareLoading = name;
    spareWait = fetchReel(name).then((reel) => {
      if (spareLoading === name) spareLoading = null;
      if (disposed || spareLoading !== null) {
        drop(reel);
        return null;
      }
      drop(spare);
      spare = reel;
      return reel;
    });
  };

  function drain() {
    const name = pending;
    pending = null;
    if (name !== null) show(name);
  }

  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  });
  sight.observe(canvas);
  const box = new ResizeObserver(() => {
    resized = true;
    bounds = null;
    if (ready && !running) draw();
  });
  box.observe(canvas);
  const onVisibility = () => run();
  document.addEventListener("visibilitychange", onVisibility);
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    ready = false;
    run();
    onLive(false);
  };
  const onRestored = () => onRestore();
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  const releasePointer = reduced ? () => {} : watchPointer();
  const releaseGround = watchGround((rgb) => {
    ground = rgb;
    if (ready && !running) draw();
  });

  void upload();

  const stop = () => {
    disposed = true;
    ready = false;
    run();
    sight.disconnect();
    box.disconnect();
    releasePointer();
    releaseGround();
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    drop(current);
    drop(next);
    drop(spare);
    gl.deleteProgram(program);
    gl.deleteVertexArray(mainVao);
  };

  return { preload, show, stop };
}
