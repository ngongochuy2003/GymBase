const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/** Backend chạy `http://` (máy dev, mạng nội bộ) thì bản release mới cần được phép gọi HTTP không mã hóa. */
const needsCleartextTraffic = (apiUrl) => /^http:\/\//i.test((apiUrl ?? '').trim());

/**
 * Cho phép HTTP không mã hóa trong bản release. Android chặn mặc định; chỉ bật khi địa chỉ API là `http://`,
 * bản phát hành thật dùng `https://` nên không bật.
 */
const withCleartextTraffic = (config) =>
  withAndroidManifest(config, (manifestConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifestConfig.modResults);
    application.$['android:usesCleartextTraffic'] = 'true';
    return manifestConfig;
  });

module.exports = withCleartextTraffic;
module.exports.needsCleartextTraffic = needsCleartextTraffic;
