const { withAppBuildGradle } = require('expo/config-plugins');

/** Tên các thuộc tính Gradle chứa khóa tải lên (upload key); giá trị đặt ngoài repo. */
const SIGNING_PROPERTIES = {
  storeFile: 'GYMBASE_UPLOAD_STORE_FILE',
  storePassword: 'GYMBASE_UPLOAD_STORE_PASSWORD',
  keyAlias: 'GYMBASE_UPLOAD_KEY_ALIAS',
  keyPassword: 'GYMBASE_UPLOAD_KEY_PASSWORD',
};

const DEBUG_SIGNING_BLOCK = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
const RELEASE_USES_DEBUG = /(release\s*\{[^{}]*?signingConfig\s+)signingConfigs\.debug/;

const releaseSigningBlock = ({ storeFile, storePassword, keyAlias, keyPassword }) => `
        release {
            if (project.hasProperty('${storeFile}')) {
                storeFile file(project.property('${storeFile}'))
                storePassword project.property('${storePassword}')
                keyAlias project.property('${keyAlias}')
                keyPassword project.property('${keyPassword}')
            }
        }`;

/**
 * Sửa `android/app/build.gradle` của template: thêm signingConfig `release` đọc từ thuộc tính Gradle và cho
 * buildType `release` dùng nó. Thiếu thuộc tính thì release vẫn ký bằng debug keystore để máy dev build thử được.
 * Không khớp mẫu của template (Expo đổi template) thì báo lỗi thay vì âm thầm bỏ qua.
 */
function addReleaseSigning(buildGradle, properties = SIGNING_PROPERTIES) {
  if (!DEBUG_SIGNING_BLOCK.test(buildGradle) || !RELEASE_USES_DEBUG.test(buildGradle)) {
    throw new Error(
      'with-release-signing: android/app/build.gradle không còn khớp mẫu, cần cập nhật plugin.',
    );
  }
  const signingConfig = `project.hasProperty('${properties.storeFile}') ? signingConfigs.release : signingConfigs.debug`;
  return buildGradle
    .replace(DEBUG_SIGNING_BLOCK, `$1${releaseSigningBlock(properties)}`)
    .replace(RELEASE_USES_DEBUG, `$1${signingConfig}`);
}

/**
 * Ký bản release bằng khóa tải lên thay cho debug keystore của template (Google Play từ chối bản ký debug).
 * Thư mục `android/` sinh lại ở mỗi lần prebuild nên phải sửa bằng plugin, không sửa tay.
 * Cách đặt khóa: docs/onboarding/build-android.md.
 */
const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (gradleConfig) => {
    gradleConfig.modResults.contents = addReleaseSigning(gradleConfig.modResults.contents);
    return gradleConfig;
  });

module.exports = withReleaseSigning;
module.exports.addReleaseSigning = addReleaseSigning;
module.exports.SIGNING_PROPERTIES = SIGNING_PROPERTIES;
