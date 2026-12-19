import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import {
  Image as RNImage,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

// Pass `{ uri }` without hardcoded `width`/`height` (matching remote `https://` / `file://` URIs)
// so `SourceMap.createGlideOptions()` does not call Glide `.override(sourceWidth, sourceHeight)`
// and `expo-image`'s `allowDownscaling` (`ContentFitDownsampleStrategy`) actually runs.
function toUriSource(assetModule) {
  const resolved = RNImage.resolveAssetSource(assetModule);
  return { uri: resolved.uri };
}

// 24 unique 1440x2560 static images encoded identically in both JPEG and static AVIF (ftyp: avif/mif1, 1 frame).
const AVIF_CARDS = [
  require('./assets/avif/card-01.avif'),
  require('./assets/avif/card-02.avif'),
  require('./assets/avif/card-03.avif'),
  require('./assets/avif/card-04.avif'),
  require('./assets/avif/card-05.avif'),
  require('./assets/avif/card-06.avif'),
  require('./assets/avif/card-07.avif'),
  require('./assets/avif/card-08.avif'),
  require('./assets/avif/card-09.avif'),
  require('./assets/avif/card-10.avif'),
  require('./assets/avif/card-11.avif'),
  require('./assets/avif/card-12.avif'),
  require('./assets/avif/card-13.avif'),
  require('./assets/avif/card-14.avif'),
  require('./assets/avif/card-15.avif'),
  require('./assets/avif/card-16.avif'),
  require('./assets/avif/card-17.avif'),
  require('./assets/avif/card-18.avif'),
  require('./assets/avif/card-19.avif'),
  require('./assets/avif/card-20.avif'),
  require('./assets/avif/card-21.avif'),
  require('./assets/avif/card-22.avif'),
  require('./assets/avif/card-23.avif'),
  require('./assets/avif/card-24.avif'),
].map(toUriSource);

const JPG_CARDS = [
  require('./assets/jpg/card-01.jpg'),
  require('./assets/jpg/card-02.jpg'),
  require('./assets/jpg/card-03.jpg'),
  require('./assets/jpg/card-04.jpg'),
  require('./assets/jpg/card-05.jpg'),
  require('./assets/jpg/card-06.jpg'),
  require('./assets/jpg/card-07.jpg'),
  require('./assets/jpg/card-08.jpg'),
  require('./assets/jpg/card-09.jpg'),
  require('./assets/jpg/card-10.jpg'),
  require('./assets/jpg/card-11.jpg'),
  require('./assets/jpg/card-12.jpg'),
  require('./assets/jpg/card-13.jpg'),
  require('./assets/jpg/card-14.jpg'),
  require('./assets/jpg/card-15.jpg'),
  require('./assets/jpg/card-16.jpg'),
  require('./assets/jpg/card-17.jpg'),
  require('./assets/jpg/card-18.jpg'),
  require('./assets/jpg/card-19.jpg'),
  require('./assets/jpg/card-20.jpg'),
  require('./assets/jpg/card-21.jpg'),
  require('./assets/jpg/card-22.jpg'),
  require('./assets/jpg/card-23.jpg'),
  require('./assets/jpg/card-24.jpg'),
].map(toUriSource);

const SOURCE_WIDTH = 1440;
const SOURCE_HEIGHT = 2560;
const VIEW_DP_WIDTH = 100;
const VIEW_DP_HEIGHT = 178;

function rgbaMb(width, height) {
  return (width * height * 4) / (1024 * 1024);
}

export default function App() {
  const density = PixelRatio.get();
  const targetPxW = Math.round(VIEW_DP_WIDTH * density);
  const targetPxH = Math.round(VIEW_DP_HEIGHT * density);

  const [jpgLoad, setJpgLoad] = useState(null);
  const [avifLoad, setAvifLoad] = useState(null);
  const [loadAsyncResult, setLoadAsyncResult] = useState({ jpg: null, avif: null });
  const [gridMode, setGridMode] = useState('none'); // 'none' | 'jpg' | 'avif'
  const [gridStats, setGridStats] = useState({});

  useEffect(() => {
    let cancelled = false;

    async function runLoadAsyncCheck() {
      try {
        const [jpgRef, avifRef] = await Promise.all([
          Image.loadAsync(JPG_CARDS[0], { maxWidth: 200, maxHeight: 356 }),
          Image.loadAsync(AVIF_CARDS[0], { maxWidth: 200, maxHeight: 356 }),
        ]);
        if (cancelled) return;
        const summary = {
          jpg: { width: jpgRef.width, height: jpgRef.height, isAnimated: jpgRef.isAnimated },
          avif: { width: avifRef.width, height: avifRef.height, isAnimated: avifRef.isAnimated },
        };
        setLoadAsyncResult(summary);
        console.log('[AVIF-REPRO] loadAsync(max 200x356):', JSON.stringify(summary));
      } catch (err) {
        console.warn('[AVIF-REPRO] loadAsync failed:', err);
      }
    }

    runLoadAsyncCheck();
    return () => {
      cancelled = true;
    };
  }, []);

  const gridItems = gridMode === 'avif' ? AVIF_CARDS : gridMode === 'jpg' ? JPG_CARDS : [];

  const gridSummary = useMemo(() => {
    const entries = Object.values(gridStats);
    const totalMb = entries.reduce((sum, item) => sum + rgbaMb(item.width, item.height), 0);
    const unscaledCount = entries.filter(
      (item) => item.width >= SOURCE_WIDTH && item.height >= SOURCE_HEIGHT
    ).length;
    return { count: entries.length, totalMb, unscaledCount };
  }, [gridStats]);

  async function switchGrid(nextMode) {
    setGridMode('none');
    setGridStats({});
    await Image.clearMemoryCache();
    if (nextMode !== 'none') {
      setGridMode(nextMode);
    }
  }

  return (
    <View style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>expo-image Static AVIF Downscaling Repro</Text>
        <Text style={styles.subtitle}>
          Platform: {Platform.OS} | PixelRatio: {density.toFixed(2)}x | Source: {SOURCE_WIDTH}×
          {SOURCE_HEIGHT} (14.06 MB RGBA) | Target view: {VIEW_DP_WIDTH}×{VIEW_DP_HEIGHT} dp (~
          {targetPxW}×{targetPxH} px)
        </Text>

        {/* 1. Side-by-side <Image allowDownscaling={true} /> test */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. &lt;Image allowDownscaling=&#123;true&#125; /&gt; onLoad</Text>
          <View style={styles.row}>
            <View style={styles.compareCol}>
              <Text style={styles.colLabel}>JPEG (Control)</Text>
              <Image
                source={JPG_CARDS[0]}
                style={styles.preview}
                contentFit="cover"
                allowDownscaling={true}
                cachePolicy="none"
                onLoad={(e) => {
                  setJpgLoad(e.source);
                  console.log('[AVIF-REPRO] <Image> JPEG onLoad:', JSON.stringify(e.source));
                }}
              />
              {jpgLoad ? (
                <View style={styles.metrics}>
                  <Text style={styles.metricLine}>
                    decoded: {jpgLoad.width}×{jpgLoad.height}
                  </Text>
                  <Text style={styles.metricLine}>
                    RGBA: {rgbaMb(jpgLoad.width, jpgLoad.height).toFixed(2)} MB
                  </Text>
                  <Text style={styles.metricLine}>
                    isAnimated: {String(jpgLoad.isAnimated)}
                  </Text>
                  <Text
                    style={[
                      styles.badge,
                      jpgLoad.width < SOURCE_WIDTH ? styles.badgeOk : styles.badgeBug,
                    ]}
                  >
                    {jpgLoad.width < SOURCE_WIDTH ? 'DOWNSCALED' : 'UNSCALED (BUG)'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.metricLine}>Loading…</Text>
              )}
            </View>

            <View style={styles.compareCol}>
              <Text style={styles.colLabel}>Static AVIF (1 frame)</Text>
              <Image
                source={AVIF_CARDS[0]}
                style={styles.preview}
                contentFit="cover"
                allowDownscaling={true}
                cachePolicy="none"
                onLoad={(e) => {
                  setAvifLoad(e.source);
                  console.log('[AVIF-REPRO] <Image> AVIF onLoad:', JSON.stringify(e.source));
                }}
              />
              {avifLoad ? (
                <View style={styles.metrics}>
                  <Text style={styles.metricLine}>
                    decoded: {avifLoad.width}×{avifLoad.height}
                  </Text>
                  <Text style={styles.metricLine}>
                    RGBA: {rgbaMb(avifLoad.width, avifLoad.height).toFixed(2)} MB
                  </Text>
                  <Text style={styles.metricLine}>
                    isAnimated: {String(avifLoad.isAnimated)}
                  </Text>
                  <Text
                    style={[
                      styles.badge,
                      avifLoad.width < SOURCE_WIDTH ? styles.badgeOk : styles.badgeBug,
                    ]}
                  >
                    {avifLoad.width < SOURCE_WIDTH ? 'DOWNSCALED' : 'UNSCALED (BUG)'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.metricLine}>Loading…</Text>
              )}
            </View>
          </View>
        </View>

        {/* 2. Image.loadAsync(source, { maxWidth: 200, maxHeight: 356 }) test */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Image.loadAsync(src, &#123; maxWidth: 200, maxHeight: 356 &#125;)</Text>
          <Text style={styles.mono}>
            JPEG:{' '}
            {loadAsyncResult.jpg
              ? `${loadAsyncResult.jpg.width}×${loadAsyncResult.jpg.height} (${rgbaMb(
                  loadAsyncResult.jpg.width,
                  loadAsyncResult.jpg.height
                ).toFixed(2)} MB)`
              : 'Loading…'}
          </Text>
          <Text style={styles.mono}>
            AVIF:{' '}
            {loadAsyncResult.avif
              ? `${loadAsyncResult.avif.width}×${loadAsyncResult.avif.height} (${rgbaMb(
                  loadAsyncResult.avif.width,
                  loadAsyncResult.avif.height
                ).toFixed(2)} MB)`
              : 'Loading…'}
          </Text>
        </View>

        {/* 3. 24-card grid memory/GPU stress comparison */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. 24-Card Feed Stress Test (dumpsys meminfo / gfxinfo)</Text>
          <View style={styles.buttonRow}>
            <Pressable
              style={[styles.button, gridMode === 'jpg' && styles.buttonActive]}
              onPress={() => switchGrid('jpg')}
            >
              <Text style={styles.buttonText}>Load 24 JPEGs</Text>
            </Pressable>
            <Pressable
              style={[styles.button, gridMode === 'avif' && styles.buttonActiveBug]}
              onPress={() => switchGrid('avif')}
            >
              <Text style={styles.buttonText}>Load 24 AVIFs</Text>
            </Pressable>
            <Pressable style={styles.button} onPress={() => switchGrid('none')}>
              <Text style={styles.buttonText}>Clear</Text>
            </Pressable>
          </View>

          {gridMode !== 'none' && (
            <>
              <Text style={styles.mono}>
                Mode: {gridMode.toUpperCase()} | Loaded: {gridSummary.count}/24 | Unscaled:{' '}
                {gridSummary.unscaledCount} | Est. decoded RGBA: {gridSummary.totalMb.toFixed(1)} MB
              </Text>
              <View style={styles.grid}>
                {gridItems.map((src, idx) => (
                  <Image
                    key={`${gridMode}-${idx}`}
                    source={src}
                    style={styles.gridCard}
                    contentFit="cover"
                    allowDownscaling={true}
                    cachePolicy="memory"
                    onLoad={(e) => {
                      const { width, height } = e.source;
                      setGridStats((prev) => ({
                        ...prev,
                        [idx]: { width, height },
                      }));
                    }}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#111827',
    paddingTop: Platform.OS === 'android' ? 36 : 54,
  },
  container: {
    padding: 16,
    gap: 16,
  },
  title: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 17,
  },
  section: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  sectionTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 12,
  },
  compareCol: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  colLabel: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '600',
  },
  preview: {
    width: VIEW_DP_WIDTH,
    height: VIEW_DP_HEIGHT,
    borderRadius: 8,
    backgroundColor: '#374151',
  },
  metrics: {
    alignItems: 'center',
    gap: 2,
  },
  metricLine: {
    color: '#D1D5DB',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
  },
  badgeOk: {
    backgroundColor: '#065F46',
    color: '#A7F3D0',
  },
  badgeBug: {
    backgroundColor: '#991B1B',
    color: '#FECACA',
  },
  mono: {
    color: '#E5E7EB',
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    flex: 1,
    backgroundColor: '#374151',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: '#047857',
  },
  buttonActiveBug: {
    backgroundColor: '#B91C1C',
  },
  buttonText: {
    color: '#F9FAFB',
    fontSize: 12,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  gridCard: {
    width: VIEW_DP_WIDTH,
    height: VIEW_DP_HEIGHT,
    borderRadius: 6,
    backgroundColor: '#374151',
  },
});
