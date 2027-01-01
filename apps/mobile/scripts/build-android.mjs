#!/usr/bin/env node
/**
 * Dựng bản phát hành Android: AAB để đưa lên Google Play, thêm `--apk` để có APK cài thẳng lên máy thử.
 * Chạy: `pnpm mobile:build:android [-- --apk] [--skip-prebuild] [--allow-debug-signing] [--allow-no-push]`.
 * Điều kiện và cách đặt khóa ký: docs/onboarding/build-android.md.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { parseProjectEnv } = require('@expo/env');
const { SIGNING_PROPERTIES } = require('../plugins/with-release-signing');

/**
 * Đường dẫn thật của dự án. Repo mở qua junction hoặc symlink thì Node (codegen) thấy đường dẫn thật còn Gradle thấy
 * đường dẫn liên kết, và build dừng với lỗi "different roots"; chạy mọi thứ từ đường dẫn thật để hai bên khớp nhau.
 */
const PROJECT_ROOT = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
const ANDROID_DIR = join(PROJECT_ROOT, 'android');
const OUTPUT_DIR = join(PROJECT_ROOT, 'release');
const IS_WINDOWS = process.platform === 'win32';
/** cmd.exe không tìm tệp .bat trong thư mục hiện tại nên Windows phải gọi bằng đường dẫn đầy đủ. */
const GRADLEW = IS_WINDOWS ? `"${join(ANDROID_DIR, 'gradlew.bat')}"` : './gradlew';
const flags = new Set(process.argv.slice(2));

/** Mỗi loại tệp: tác vụ Gradle sinh ra nó và nơi Gradle đặt kết quả. */
const ARTIFACTS = {
  aab: { task: 'bundleRelease', path: 'app/build/outputs/bundle/release/app-release.aab' },
  apk: { task: 'assembleRelease', path: 'app/build/outputs/apk/release/app-release.apk' },
};

function fail(message) {
  console.error(`\n[build-android] ${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  console.log(`\n[build-android] ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { stdio: 'inherit', shell: IS_WINDOWS, ...options });
  if (result.status !== 0)
    fail(`Lệnh thất bại (mã ${result.status}): ${command} ${args.join(' ')}`);
}

/** Biến của bản phát hành lấy từ `.env.production` (và `.env`), biến hệ thống đặt sẵn thì thắng. */
function readReleaseEnv() {
  const { env } = parseProjectEnv(PROJECT_ROOT, { mode: 'production', silent: true });
  return { ...env, ...process.env, NODE_ENV: 'production' };
}

function checkApiUrl(env) {
  const apiUrl = env.EXPO_PUBLIC_API_URL?.trim();
  if (!apiUrl)
    fail('Thiếu EXPO_PUBLIC_API_URL: tạo apps/mobile/.env.production từ .env.production.example.');
  if (!/^https:\/\//i.test(apiUrl)) {
    console.warn(
      `[build-android] CẢNH BÁO: API là ${apiUrl} (không phải https). Bản này chỉ để thử trong mạng nội bộ.`,
    );
  }
  return apiUrl;
}

/** Thiếu tệp cấu hình Firebase thì app vẫn dựng được nhưng không nhận thông báo đẩy và không đổ chuông khi tắt app. */
function checkGoogleServices() {
  const file = join(PROJECT_ROOT, 'google-services.json');
  if (existsSync(file)) return;
  if (!flags.has('--allow-no-push')) {
    fail(
      `Thiếu ${file}: bản này sẽ không nhận được thông báo đẩy. Tải tệp từ Firebase console ` +
        '(docs/onboarding/thong-bao-fcm.md, mục 7); chỉ để thử thì thêm --allow-no-push.',
    );
  }
  console.warn('[build-android] CẢNH BÁO: thiếu google-services.json, bản này không có thông báo đẩy.');
}

/** SDK lấy từ ANDROID_HOME, không đặt thì thử vị trí mặc định của Android Studio trên từng hệ điều hành. */
function resolveAndroidSdk(env) {
  const candidates = [
    env.ANDROID_HOME,
    env.ANDROID_SDK_ROOT,
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ];
  const sdk = candidates.find((dir) => dir && existsSync(dir));
  if (!sdk)
    fail('Không thấy Android SDK: đặt ANDROID_HOME (xem docs/onboarding/build-android.md).');
  return sdk;
}

/** Khóa ký nằm trong `gradle.properties` của người dùng hoặc biến môi trường `ORG_GRADLE_PROJECT_*`. */
function hasUploadKey(env) {
  const property = SIGNING_PROPERTIES.storeFile;
  if (env[`ORG_GRADLE_PROJECT_${property}`]) return true;
  const userProperties = join(
    env.GRADLE_USER_HOME ?? join(homedir(), '.gradle'),
    'gradle.properties',
  );
  return (
    existsSync(userProperties) && readFileSync(userProperties, 'utf8').includes(`${property}=`)
  );
}

function collect(kind, version) {
  const source = join(ANDROID_DIR, ARTIFACTS[kind].path);
  if (!existsSync(source)) fail(`Gradle chạy xong nhưng không thấy ${source}.`);
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const target = join(OUTPUT_DIR, `gymbase-${version}.${kind}`);
  copyFileSync(source, target);
  return target;
}

const env = readReleaseEnv();
const apiUrl = checkApiUrl(env);
checkGoogleServices();
env.ANDROID_HOME = resolveAndroidSdk(env);
if (!hasUploadKey(env) && !flags.has('--allow-debug-signing')) {
  fail(
    'Chưa đặt khóa ký (GYMBASE_UPLOAD_*). Google Play không nhận bản ký debug; ' +
      'chỉ để thử thì thêm --allow-debug-signing.',
  );
}

const { expo } = JSON.parse(readFileSync(join(PROJECT_ROOT, 'app.json'), 'utf8'));
const version = `${expo.version}-${expo.android.versionCode}`;
const kinds = flags.has('--apk') ? ['aab', 'apk'] : ['aab'];

if (!flags.has('--skip-prebuild')) {
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
    cwd: PROJECT_ROOT,
    env,
  });
}
run(
  GRADLEW,
  kinds.map((kind) => ARTIFACTS[kind].task),
  {
    cwd: ANDROID_DIR,
    env,
  },
);

console.log(`\n[build-android] Xong. API: ${apiUrl}. Phiên bản ${version}.`);
for (const kind of kinds) console.log(`  ${collect(kind, version)}`);
