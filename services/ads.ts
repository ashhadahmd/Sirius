import { Platform, TurboModuleRegistry } from 'react-native';

const HOME_BANNER_UNIT_ID = Platform.select<string>({
  android: process.env.EXPO_PUBLIC_ADMOB_HOME_BANNER_ANDROID ?? '',
  ios: process.env.EXPO_PUBLIC_ADMOB_HOME_BANNER_IOS ?? '',
  default: '',
});

type AdsLib = typeof import('react-native-google-mobile-ads');

let lib: AdsLib | null | undefined;
export function adsLib(): AdsLib | null {
  if (lib === undefined) {
    lib = null;
    if (TurboModuleRegistry.get('RNGoogleMobileAdsModule')) {
      try {
        lib = (require('react-native-google-mobile-ads') as AdsLib) ?? null;
      } catch {
        lib = null;
      }
    }
  }
  return lib;
}

export function homeBannerUnitId(): string | null {
  const ads = adsLib();
  if (!ads) return null;
  return __DEV__ || !HOME_BANNER_UNIT_ID ? ads.TestIds.ADAPTIVE_BANNER : HOME_BANNER_UNIT_ID;
}

let started: Promise<boolean> | null = null;

export function startAds(): Promise<boolean> {
  if (!started) {
    started = (async () => {
      const ads = adsLib();
      if (!ads) return false;
      try {
        const consent = await ads.AdsConsent.gatherConsent().catch(() => null);
        if (consent && !consent.canRequestAds) return false;
        await ads.default().initialize();
        return true;
      } catch {
        return false;
      }
    })();
  }
  return started;
}
