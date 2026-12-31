// app.json holds the config. This adds Firebase (usage counts and crash reports) only when its config file is present: it's kept
// out of the public repo, so anyone building from the source still gets a working app, without analytics.
const fs = require('fs');
const path = require('path');

// Local Docker builds run on a copy of the project that leaves out git-ignored files, so the original
// folder (mounted at /app) is checked too.
const googleServicesFile = [path.join(__dirname, 'google-services.json'), '/app/google-services.json'].find((f) => fs.existsSync(f));

module.exports = ({ config }) =>
  googleServicesFile
    ? {
        ...config,
        android: { ...config.android, googleServicesFile },
        plugins: [...config.plugins, '@react-native-firebase/app', '@react-native-firebase/analytics', '@react-native-firebase/crashlytics'],
      }
    : config;
