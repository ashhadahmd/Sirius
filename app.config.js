module.exports = ({ config }) => ({
  ...config,
  plugins: config.plugins.map((plugin) =>
    Array.isArray(plugin) && plugin[0] === 'react-native-google-mobile-ads'
      ? [
          plugin[0],
          {
            ...plugin[1],
            androidAppId: process.env.ADMOB_ANDROID_APP_ID || plugin[1].androidAppId,
            iosAppId: process.env.ADMOB_IOS_APP_ID || plugin[1].iosAppId,
          },
        ]
      : plugin,
  ),
});
