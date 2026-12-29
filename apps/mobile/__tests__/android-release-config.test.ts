import { needsCleartextTraffic } from '../plugins/with-cleartext-traffic';
import { addReleaseSigning, SIGNING_PROPERTIES } from '../plugins/with-release-signing';

const TEMPLATE = `
android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}`;

describe('addReleaseSigning', () => {
  const patched = addReleaseSigning(TEMPLATE);

  it('thêm signingConfig release đọc khóa từ thuộc tính Gradle', () => {
    for (const property of Object.values(SIGNING_PROPERTIES)) {
      expect(patched).toContain(`project.property('${property}')`);
    }
  });

  it('chỉ đổi chữ ký của buildType release, debug giữ nguyên', () => {
    const [, debugType, releaseType] = patched.split(/\n {8}(?=debug \{|release \{)/).slice(-3);
    expect(debugType).toContain('signingConfig signingConfigs.debug');
    expect(releaseType).toContain(
      `project.hasProperty('${SIGNING_PROPERTIES.storeFile}') ? signingConfigs.release : signingConfigs.debug`,
    );
  });

  it('báo lỗi khi template không còn khớp mẫu', () => {
    expect(() => addReleaseSigning('android { }')).toThrow('không còn khớp mẫu');
  });
});

describe('needsCleartextTraffic', () => {
  it('bật cho địa chỉ http, tắt cho https và khi chưa đặt', () => {
    expect(needsCleartextTraffic('http://192.168.1.10:5020')).toBe(true);
    expect(needsCleartextTraffic(' HTTP://10.0.2.2:5020')).toBe(true);
    expect(needsCleartextTraffic('https://api.example.com')).toBe(false);
    expect(needsCleartextTraffic(undefined)).toBe(false);
  });
});
