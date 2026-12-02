import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { adsLib, homeBannerUnitId, startAds } from '../services/ads';
import { TIMING } from '../theme/motion';
import { SurfaceCard } from './ui/SurfaceCard';

/** Inner padding of the card around the banner. */
const PAD = 12;

export function HomeAd({ width }: { width: number }) {
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    startAds().then((ok) => alive && setReady(ok));
    return () => {
      alive = false;
    };
  }, []);

  const ads = adsLib();
  const unitId = homeBannerUnitId();
  if (!ready || failed || !ads || !unitId || width <= 0) return null;
  const { BannerAd, BannerAdSize } = ads;

  const banner = (
    <BannerAd
      unitId={unitId}
      size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
      width={width - PAD * 2 - 2}
      onAdLoaded={() => setLoaded(true)}
      onAdFailedToLoad={() => setFailed(true)}
    />
  );

  if (!loaded) {
    return (
      <View pointerEvents="none" style={{ position: 'absolute', opacity: 0, left: 0, top: 0 }}>
        {banner}
      </View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(TIMING.fade)}>
      <SurfaceCard style={{ padding: PAD }}>
        <Text className="text-subtle text-[11px] font-semibold uppercase tracking-wider mb-2">Sponsored</Text>
        <View className="items-center overflow-hidden" style={{ borderRadius: 10 }}>
          {banner}
        </View>
      </SurfaceCard>
    </Animated.View>
  );
}
