/* global __dirname */
const fs = require('fs');
const path = require('path');

const withCleartextTraffic = require('./plugins/with-cleartext-traffic');
const withCmakePathLimit = require('./plugins/with-cmake-path-limit');
const withReleaseSigning = require('./plugins/with-release-signing');

/**
 * Bỏ qua `android.googleServicesFile` khi máy chưa có `google-services.json`
 * (tránh lỗi parse Expo config khi chạy Expo Go / iOS / Web).
 */
function withoutMissingGoogleServices(config) {
  const googleServicesPath = path.join(__dirname, 'google-services.json');
  if (fs.existsSync(googleServicesPath) || !config.android?.googleServicesFile) return config;
  const { googleServicesFile: _omitted, ...android } = config.android;
  return { ...config, android };
}

module.exports = ({ config }) => {
  const base = withCmakePathLimit(withReleaseSigning(withoutMissingGoogleServices(config)));
  return withCleartextTraffic.needsCleartextTraffic(process.env.EXPO_PUBLIC_API_URL)
    ? withCleartextTraffic(base)
    : base;
};
