# Motion haritası

Tek sayfa. `src/motion/` dört katmandan oluşur; aşağıdan yukarıya doğru
okunur. Ayrıntılı sözleşme: [`design/06-motion.md`](design/06-motion.md).

```
        sayfa (theme.tsx)  ── yalnızca rollerini ve resminin hareketini adlandırır
              │
 ┌────────────▼─────────────┐
 │ 2  choreography/         │  sözlük + derleyici: roller → CSS
 └────────────┬─────────────┘
 ┌────────────▼─────────────┐   ┌──────────────────────────┐
 │ 1  core/                 │   │ 3  effects/  (kendi saati)│
 │ saat, fizik, scene       │◄──┤ 4  webgl/    (kendi saati)│
 └──────────────────────────┘   └──────────────────────────┘
```

Altın kural: **hareket etmenin tek yolu var.** Sayfanın içeriği çizildiği an
oradadır: hiçbir şey girmez, sayfaların kendi ritmi yoktur. Yalnızca iki şey
hareket eder: sayfanın arkasındaki resim (yüklenince gelir, kaydırırken kayar)
ve elin dokunduğu şey (adlı bir yay ile cevap verir, her sayfada aynı: `HAND`).

## 1. `core/` — motor

| Dosya                                       | Ne var                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [`engine.ts`](../src/motion/core/engine.ts) | Paylaşılan `Engine`: `clock`, `scroll`, `viewport`, `pointer`, `reduced`. `afterPaint`, `REDUCED_MOTION_QUERY` |
| [`react.tsx`](../src/motion/core/react.tsx) | `useEngine`, `useHydratedReducedMotion`                                                                        |
| [`scene.ts`](../src/motion/core/scene.ts)   | `mountScene`: canvas için döngü (görünür değilken durur)                                                       |
| [`math.ts`](../src/motion/core/math.ts)     | `feel({ duration, bounce })` → stiffness/damping, `oscillate()` (yayın tam çözümü), `bezier()`                 |

Kendi `requestAnimationFrame` döngünü yazma; `mountScene` ya da
`engine.clock.add(...)` kullan (`ANIMATION_LOOPS`, `scripts/design-rules.mjs`).

## 2. `choreography/` — sözlük ve derleyici

| Dosya                                                   | Ne var                                                                                                                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`pace.ts`](../src/motion/choreography/pace.ts)         | `SPRINGS` (touch/snappy/smooth/heavy, `{ duration, bounce }`), `spring()`, `exit()`, `EASE_LIGHT`, `EASE_EXIT`, `STAGGER`, `PAN_TIME`; resmin girişleri `premiere()`, `expose()` ve tüm hareketi `backdrop()` |
| [`stage.tsx`](../src/motion/choreography/stage.tsx)     | `defineStage(...)` → `StageRoot`, `Part`, `Section`, `Text`, `Header`, `Count`, `Swap`, `Deck`, `WallStage`, `usePart`; sayfanın ışığı (`useStageLight`)                                                      |
| [`choreo.ts`](../src/motion/choreography/choreo.ts)     | Tipler (`Moves`, `Enter`, `Look`) + `KINDS` / `SLOTS` + CSS derleme                                                                                                                                           |
| [`hand-off.ts`](../src/motion/choreography/hand-off.ts) | Posterin sayfadan dock'a uçuşu (WAAPI)                                                                                                                                                                        |
| [`../motion.ts`](../src/motion/motion.ts)               | `HAND`: her sayfanın paylaştığı dokunuş (yalnızca adlı yaylar)                                                                                                                                                |

Sahne dosyaları: chapter 6.1'deki tablo.

## 3. `effects/` — kendi saati olan küçük etkiler

| Dosya                                                     | Ne yapar                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`cursor.tsx`](../src/motion/effects/cursor.tsx) / `.css` | İmleç ve reticle, cam şekle uyar; sayfalar ona yalnızca `cursorProps()` ile konuşur |
| [`tilt.tsx`](../src/motion/effects/tilt.tsx)              | Kartlarda tek dinleyiciyle eğilme (`.cine-card`); `Tilt` tek nesne için             |
| [`lean.tsx`](../src/motion/effects/lean.tsx)              | Home posterlerinde imleç konumu (`--tx/--ty`)                                       |
| [`grain.tsx`](../src/motion/effects/grain.tsx)            | Film greni (`projection` / `titles` / `fine`)                                       |
| [`read.tsx`](../src/motion/effects/read.tsx)              | `Read`: paragrafı kaydırırken kelime kelime aydınlatır                              |

## 4. `webgl/` — arka plan projektörü

| Dosya                                                  | Ne var                                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [`projection.tsx`](../src/motion/webgl/projection.tsx) | React sarmalayıcı                                                                             |
| [`projector.ts`](../src/motion/webgl/projector.ts)     | Shader: açılış odak çekimi, kamera nefesi, derinlik paralaksı, `GRADE`; `PROJECTION_PREMIERE` |
| [`gl.ts`](../src/motion/webgl/gl.ts)                   | Program/doku yardımcıları, pozlama                                                            |

## Yeni bir sayfa

`company/theme.tsx`'i kopyala: yeni `scope`, `parts`, resim varsa
`backdrop: backdrop(premiere())`. Bileşenler yalnızca rolün adını verir
(`<XPart name="…">`). Yeni bir dokunuş gerekiyorsa adlı bir yayla yaz
(`...spring("touch")`); süreyi veya eğriyi elle yazma.

| İstek                                | Katman                                                |
| ------------------------------------ | ----------------------------------------------------- |
| Bir parçanın hover/press'i           | **2** — sahnenin `theme.tsx`'i, adlı yayla            |
| Resmin girişi                        | **2** — `pace.ts` (`premiere`, `expose`)              |
| Elle takip eden etki (imleç, eğilme) | **3** — `effects/`, `{ duration, bounce }` yaylarıyla |
| Resmin ışığı, kamera, shader         | **4** — `webgl/projector.ts`                          |
| Yeni döngü/sahne (canvas)            | **1** — `mountScene`, `engine.clock`                  |
