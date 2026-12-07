/* global __dirname */
const fs = require('fs');
const path = require('path');

/**
 * Bỏ qua `android.googleServicesFile` khi máy dev chưa có `google-services.json`
 * (tránh lỗi parse Expo config khi chạy Expo Go / iOS / Web).
 */
module.exports = ({ config }) => {
  const googleServicesPath = path.join(__dirname, 'google-services.json');
  if (!fs.existsSync(googleServicesPath) && config.android?.googleServicesFile) {
    const { googleServicesFile: _omitted, ...android } = config.android;
    return { ...config, android };
  }
  return config;
};
