# `expo-image` Android Static AVIF Downscaling Repro

Minimal reproducible example demonstrating that **`expo-image` on Android ignores `allowDownscaling={true}` (and `Image.loadAsync` `maxWidth`/`maxHeight`) for static `.avif` images**, decoding them at full source resolution instead of target view dimensions.

Reproduces on both **Expo SDK 58 (`expo-image@58.0.19`)** and **Expo SDK 55 (`expo-image@55.0.6`)**.

## What This App Tests

The repo bundles 24 unique `1440×2560` static images encoded identically as:
- **JPEG** (`assets/jpg/card-01.jpg` … `card-24.jpg`) — control baseline
- **Static AVIF** (`assets/avif/card-01.avif` … `card-24.avif`) — single-frame static AVIF (`ftyp: avif/mif1/miaf/MA1B`, `nb_frames=1`, **not** animated `avis`)

Each image is passed as `{ uri }` (matching remote `https://` / `file://` URIs without hardcoded source dimensions) to identical `100×178 dp` `<Image allowDownscaling={true} contentFit="cover" />` views.

The screen shows three checks:
1. **Side-by-side `<Image allowDownscaling={true} />` `onLoad`**: compares decoded `event.source.width × height`, estimated RGBA size, and `event.source.isAnimated`.
2. **`Image.loadAsync(src, { maxWidth: 200, maxHeight: 356 })`**: compares returned `ImageRef.width × height`.
3. **24-Card Feed Stress Test**: toggles 24 unique JPEGs vs 24 unique static AVIFs so you can measure real RAM, GPU memory, Vulkan staging `Buffer Object`s, and janky frames via `adb shell dumpsys meminfo` and `adb shell dumpsys gfxinfo`.

## How to Run

```bash
npm install
npx expo run:android --variant release
# (Also reproduces in debug / dev builds: npx expo run:android)
```

To measure RAM, GPU memory, Vulkan staging buffers, and jank on a connected Android device:

```bash
# After tapping "Load 24 JPEGs" (or "Load 24 AVIFs") and scrolling the grid:
adb shell dumpsys meminfo com.example.expoimageavifrepro | grep -E "Native Heap:|Graphics:|TOTAL PSS:"
adb shell dumpsys gfxinfo com.example.expoimageavifrepro | grep -E "Total frames|Janky frames|percentile|Slow bitmap|Max resource|Buffer Object|Total GPU"
```

## Verified Results (Pixel 8 Pro, Android 16, `expo-image@58.0.19`, Release Build)

Fresh cold-start comparison (`100×178 dp` = `~225×401 px` target cards, `PixelRatio = 2.25`):

| Metric (`onLoad` / `dumpsys meminfo` / `gfxinfo`) | 24 JPEGs (Control, downscaled) | 24 Static AVIFs (Bug, unscaled) | Excess Cost / Savings When Fixed |
| --- | ---: | ---: | ---: |
| **Decoded size per `<Image>` (`onLoad`)** | `226×401 px` (`0.35 MB`) | **`1440×2560 px` (`14.06 MB`)** | **40.2× larger (-97.5% pixels)** |
| **`onLoad` `source.isAnimated`** | `false` | **`true`** (`penfeizhou` `AVIFDrawable`) | Wrongly treated as animated |
| **`Image.loadAsync(..., {maxWidth:200, maxHeight:356})`** | `200×356 px` (`0.27 MB`) | **`1440×2560 px` (`14.06 MB`)** | **52.1× larger (-98.1% pixels)** |
| **Est. decoded RGBA (24 cards)** | `8.3 MB` | **`337.5 MB`** | **+329.2 MB (-97.5%)** |
| **TOTAL PSS RAM (`meminfo`)** | `174.5 MB` (`178,695 KB`) | **`1,239.3 MB` (`1,268,996 KB`)** | **+1,064.7 MB (-85.9% RAM)** |
| **Native Heap PSS** | `37.6 MB` (`38,512 KB`) | **`366.9 MB` (`375,716 KB`)** | **+329.3 MB (-89.7%)** |
| **Graphics PSS** | `98.0 MB` (`100,372 KB`) | **`840.2 MB` (`860,392 KB`)** | **+742.2 MB (-88.3%)** |
| **Total GPU memory (`gfxinfo`)** | `78.10 MB` (`10.08 MB` purgeable) | **`797.62 MB` (`0.00 B` purgeable)** | **+719.5 MB (-90.2% GPU mem)** |
| **Vulkan staging `Buffer Object`** | `1.48 MB` (`13` entries) | **`400.54 MB` (`31` entries)** | **+399.1 MB (271× / -99.6% staging)** |
| **Janky frames (4 scroll swipes)** | `0.18%` (`1 / 571` frames) | **`100.00%` (`57 / 57` frames)** | **-99.8% jank (10× frame throughput)** |
| **Frame time `p50 / p95 / p99`** | `5 / 6 / 7 ms` | **`121 / 200 / 250 ms`** | **-95.9% to -97.2% latency** |
| **GPU frame `p50 / p95 / p99`** | `2 / 3 / 4 ms` | **`4950 / 4950 / 4950 ms`** | **Eliminates HWUI Vulkan stalls** |
| **Slow bitmap uploads** | `0` (`0%`) | **`57` (`100%` of frames)** | **-100%** |

## Root Cause

Two stacked bugs in `packages/expo-image/android`:
1. **`com.github.penfeizhou.android.animation:glide-plugin:3.0.5`** registers `GlideAnimationModule` via 3-arg `registry.prepend(...)` (`"legacy_prepend_all"`), intercepting **static** `.avif` files (`mif1`/`avif`) and wrapping them in an unscaled `AVIFDrawable` (`FrameAnimationDrawable`, which implements `Animatable` — hence `isAnimated: true`), bypassing Glide's `Downsampler` and `ContentFitDownsampleStrategy`.
2. **`com.github.bumptech.glide:avif-integration:5.0.5`** (`AvifByteBufferBitmapDecoder.decode`) ignores `width`, `height`, and `DownsampleStrategy.OPTION`, always decoding full-resolution bitmaps even when `penfeizhou` does not match.
