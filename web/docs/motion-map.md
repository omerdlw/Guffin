# Motion haritası

Tek sayfa. `src/motion/` dört katmandan oluşur; aşağıdan yukarıya doğru
okunur. Ayrıntılı sözleşme: [`design/06-motion.md`](design/06-motion.md).

```
        sayfa (theme.tsx)  ── "ne zaman, ne hareket etsin" yazar
              │
 ┌────────────▼─────────────┐
 │ 2  choreography/         │  sözlük + derleyici: roller → CSS
 └────────────┬─────────────┘
 ┌────────────▼─────────────┐   ┌──────────────────────────┐
 │ 1  core/                 │   │ 3  effects/  (kendi saati)│
 │ saat, fizik, scene       │◄──┤ 4  webgl/    (kendi saati)│
 └──────────────────────────┘   └──────────────────────────┘
```

Altın kural: **bileşenler rolünü söyler, sayfa hareketi yazar.** Hareket
JavaScript'te değil, sayfaya özel derlenmiş bir CSS'tedir; JS yalnızca
tetikleyiciyi (`data-play`, `data-seen`) koyar.

---

## Hız: tek düğme, sayfa başına karakter

`src/motion/choreography/beat.ts` içindeki **`TEMPO`** her sayfanın girişlerini
birlikte hızlandırır veya yavaşlatır (1 = yazıldığı gibi; 1.25 = hepsi %25
yavaş). Her sayfanın vuruşu `PULSE`'taki karakteri × `TEMPO`'dur
(home 0.5, kişi 0.42, hesap 0.32, film/dizi altın merdivenin birim saniyesi 1).
Sayfalar arası oranlar korunur; eli izleyen şeyler (hover, press, follow,
`pace.ts` spring'leri) TEMPO ile değişmez.

Üç ayrı şey, üç ayrı yerde:

| Ne | Nerede |
| --- | --- |
| Ne kadar hızlı? | `TEMPO` (tek sayı) |
| Sayfa nasıl hissettirir? | `PULSE` (oranlar) |
| Liste nasıl girer? | `shelf.ts` (anchor / shelf / column) |

Sinematik sayfalar (home, film, dizi, kişi) kendi koreografilerini yazar.
Resmi sayfa (hesap) tek bir `FADE` kullanır: harf harf yazı, blur, dönme,
sayaç yok.

---

## 1. `core/` — motor (hareketin altındaki zemin)

Görsel bir şey çizmez; saat, matematik ve fizik verir.

| Dosya | Ne var |
| --- | --- |
| [`engine.ts`](../src/motion/core/engine.ts) | Paylaşılan `Engine`: `clock` (read/update/render fazları), `scroll`, `viewport`, `pointer`, `reduced`. `afterPaint`, `REDUCED_MOTION_QUERY` |
| [`react.tsx`](../src/motion/core/react.tsx) | `useEngine`, `useHydratedReducedMotion` |
| [`scene.ts`](../src/motion/core/scene.ts) | `mountScene`: canvas için döngü (görünür değilken durur) |
| [`lattice.ts`](../src/motion/core/lattice.ts) | `tone(q, n)`: ele/imlece uyan yaylar (stiffness/damping elle yazılmaz) |
| [`math.ts`](../src/motion/core/math.ts) | `oscillate()` (yayın tam çözümü), `bezier()` |

**Ne zaman buraya inersin:** kendi `requestAnimationFrame` döngün gerekirse
yazma; `mountScene` ya da `engine.clock.add(...)` kullan (ESLint,
`scripts/design-rules.mjs` içindeki `ANIMATION_LOOPS` dışında döngüye izin
vermez).

## 2. `choreography/` — sözlük ve derleyici (sayfaların kullandığı katman)

Bir sayfanın açılışını yazdığın yer burası. Çıktı: `[data-choreo=scope]`
kapsamlı tek stylesheet.

| Dosya | Ne var |
| --- | --- |
| [`pace.ts`](../src/motion/choreography/pace.ts) | **Tek doğruluk kaynağı.** `SPRINGS` (touch/snappy/smooth/heavy), `STAGGER`, `OPENING`, malzemeler: `deal` `land` `riseLines` `settle` `draw` `expose`; film açılışı `TITLES` + `premiere` `emerge` `letters` `words` `focus` `rack` `tally` `unveil` `unfold` `aperture` `flick` `gather` `fan` `grow` |
| [`stage.tsx`](../src/motion/choreography/stage.tsx) | `defineStage(...)` → `StageRoot`, `Part`, `Section`, `Text`, `Header`, `Count`, `Swap`, `Deck`, `WallStage`, `usePart`. Tetikleyiciler (IntersectionObserver, `data-play`) |
| [`choreo.ts`](../src/motion/choreography/choreo.ts) | Tipler (`Moves`, `Enter`, `Look`) + `KINDS` / `SLOTS` listeleri + CSS derleme |
| [`shapes.ts`](../src/motion/choreography/shapes.ts) | Süresiz şekiller: `rise` `slide` `rack` `bloom` `wipe` `grow` `rule` `masked` `dark` `deal` `CURVES` |
| [`shelf.ts`](../src/motion/choreography/shelf.ts) | Listelerin ortak girişi (`anchor` / `shelf` / `column`) |
| [`beat.ts`](../src/motion/choreography/beat.ts) | **`TEMPO`** (tek hız düğmesi), `PULSE` (her sayfanın karakteri), `pulse(sayfa)`, `beats(x)`, `golden(n)`; süreler sayfanın ızgarasında olmalı |
| [`score.ts`](../src/motion/choreography/score.ts) | Cue'lar (`"title.text"` gibi adlarla göreli başlangıç) → düz `delay` |
| [`arrival.ts`](../src/motion/choreography/arrival.ts) | `data-arriving`: giriş bitmeden hover beklesin |
| [`writes.ts`](../src/motion/choreography/writes.ts) | Gözlemci kararlarını karede tek yazmada toplar |
| [`hand-off.ts`](../src/motion/choreography/hand-off.ts) | Posterin sayfalar/dock arasında uçuşu (WAAPI) |

Sahne dosyaları (her biri `defineStage` çağırır):

| scope | Dosya |
| --- | --- |
| `home` | `src/discover/home/theme.tsx` (şablon) |
| `detail` | `src/screen/detail/theme.tsx` |
| `person` | `src/screen/person/theme.tsx` |
| `account` | `src/social/account/theme.tsx` |
| `company` | `src/screen/company/theme.tsx` (küçük, kopyalamaya uygun) |
| `search` | `src/discover/search/theme.tsx` |
| `surface` | `src/design/dock/surface.tsx` |
| `legal` | `src/app/(legal)/_content/theme.tsx` |
| `salon` | `src/discover/top-100/shell.tsx` |

## 3. `effects/` — kendi saati olan küçük etkiler

Sayfa sözleşmesinin dışında; her biri izole.

| Dosya | Ne yapar |
| --- | --- |
| [`cursor.tsx`](../src/motion/effects/cursor.tsx) / `.css` | İmleç ve reticle, cam şekle uyar |
| [`tilt.tsx`](../src/motion/effects/tilt.tsx) | Kartlarda tek dinleyiciyle eğilme (`.cine-card`); `Tilt` tek nesne için |
| [`lean.tsx`](../src/motion/effects/lean.tsx) | Home posterlerinde imleç konumu (`--tx/--ty`) |
| [`scroll.tsx`](../src/motion/effects/scroll.tsx), [`inertia.ts`](../src/motion/effects/inertia.ts) | Tekerlek ataleti / kaydırma |
| [`glow.tsx`](../src/motion/effects/glow.tsx) | Evin ışığı: `Glow` + `Lamp src` |
| [`grain.tsx`](../src/motion/effects/grain.tsx) | Film greni (`projection` / `titles` / `fine`) |
| [`read.tsx`](../src/motion/effects/read.tsx) | `Read`: paragrafı kaydırırken kelime kelime aydınlatır |

## 4. `webgl/` — arka plan projektörü

| Dosya | Ne var |
| --- | --- |
| [`projection.tsx`](../src/motion/webgl/projection.tsx) | React sarmalayıcı (`useScrollY`, portre medya sorgusu) |
| [`projector.ts`](../src/motion/webgl/projector.ts) | Shader: açılış odak çekimi, kamera nefesi, derinlik paralaksı, `GRADE`; `PROJECTION_PREMIERE` |
| [`gl.ts`](../src/motion/webgl/gl.ts) | Program/doku yardımcıları, pozlama |

Kullanıcıları: `design/primitives/backdrop.tsx`, `media-card.tsx`,
`discover/top-100/tunnel.ts`. Resim burada sahnelenir; CSS katmanı yalnızca
fade eder (WebGL'siz tarayıcının gördüğü budur).

---

## Yeni bir bölümün animasyonunu ekleme

Mevcut bir sayfada yeni bir bölüm (ör. company'ye "awards" rafı) için:

1. **Rolü adlandır.** Sahnenin `theme.tsx`'inde `sections: [..., "awards"]`
   (ve içindeki parçalar için `parts: [..., "award"]`) ekle. Roller tiplidir;
   yazmadığın rol hareketsiz kalır.
2. **Malzeme seç, sayı yazma.** `pace.ts`'ten birini al:
   - kart/poster rafı → `deal()`; portre → `land()`; başlık → `riseLines()`
   - paragraf → `settle()`; çizgi/logo → `draw()`; grafik → `grow()`
   - Gerekirse önce `pace.ts`'e yeni malzeme ekle, sonra kullan.
3. **Hareketi yaz.**
   ```tsx
   motion: {
     sections: { awards: soft },                       // bölüm bir kez girer
     parts: {
       award: { enter: deal({ stagger: STAGGER }) },   // öğeler sırayla
       header: { enter: settle(), slots: { rule: { enter: draw() } } },
     },
   }
   ```
   Fold altındaki her şey `on: "view"` olmalı (`on: "load"` ekran dışında
   harcanır). Carousel'de bölüm girer, öğeler `along: "section"` kullanır.
4. **Bileşende yalnızca adı ver.**
   ```tsx
   <CompanySection cue="awards">
     <CompanyHeader title="Awards" />
     {items.map((a, i) => (
       <CompanyPart key={a.id} name="award" index={i}>…</CompanyPart>
     ))}
   </CompanySection>
   ```
   (`CompanyPart/Section/Header` zaten `theme.tsx`'ten dışa açılıyor.)
5. **Yeni slot/kind gerekiyorsa** `choreo.ts` içindeki `KINDS` / `SLOTS`'a ekle.
6. **Kurallar.** CSS'te süre/eğri yazma (token kullan), `transition-*` /
   `animate-*` sınıfı yok, blur yalnızca film açılışı malzemelerinde,
   sayfadan `useDockActions().navigate` ile çık. Testler `npm test`
   (`tests/motion.test.ts`) pace.ts ile CSS token eşitliğini ve beat ızgarasını
   tutar.
7. **Doğrula.** Gerçek tarayıcıda zamanlı ekran görüntüsü; aynı sahneyi paylaşan
   tüm sayfaları ve reduced-motion'ı kontrol et (reduced'da yalnızca opacity,
   ≤0.3s). Dev'de stage dosyası değişince SSR eski modülü bir süre servis
   edebilir: hydration hatasını hemen kovalama.

### Tamamen yeni bir sayfa

`company/theme.tsx`'i kopyala: yeni `scope`, `defineStage`, `StageRoot`
sarmalayıcısı, `Part/Section/Header` dışa aktarımları → sayfanın kökünü
`<XStage>` ile sar. Sayfa izlenen türdense (film/dizi/kişi) `TITLES` zaman
çizelgesindeki malzemeleri kullan; araç sayfalarıysa 6.6'daki malzemelerde kal.

### Hangi katmana dokunacağım?

| İstek | Katman |
| --- | --- |
| Bir bölüm/sayfa girişi | **2** — sahnenin `theme.tsx`'i |
| Yeni bir giriş "malzemesi" | **2** — `pace.ts` |
| Elle takip eden etki (imleç, eğilme) | **3** — `effects/` + `core/lattice.ts` yayları |
| Resmin ışığı, kamera, shader | **4** — `webgl/projector.ts` |
| Yeni döngü/sahne (canvas) | **1** — `mountScene`, `engine.clock` |
