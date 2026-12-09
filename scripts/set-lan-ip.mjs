// Đổi IP LAN của máy dev khi chuyển mạng: apps/mobile/.env, user-secret Storage:PublicServiceUrl (MinIO), user-secret
// LiveKit:Url và LIVEKIT_NODE_IP trong deploy/development/.env (rồi tạo lại container livekit nếu đang chạy).
// Cách dùng: node scripts/set-lan-ip.mjs 192.168.1.45
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';

const API_PORT = 5020;
const MINIO_PORT = 9000;
const LIVEKIT_PORT = 7880;

const ip = (process.argv[2] ?? '').trim();
if (!isIPv4(ip)) {
  console.error(`IP không hợp lệ: "${ip}". Nhập dạng 192.168.1.45 (xem dòng IPv4 Address của ipconfig).`);
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));

// Chỉ thay đúng dòng EXPO_PUBLIC_API_URL, các biến khác giữ nguyên.
const envPath = `${root}apps/mobile/.env`;
const line = `EXPO_PUBLIC_API_URL=http://${ip}:${API_PORT}`;
const pattern = /^EXPO_PUBLIC_API_URL=[^\r\n]*/m;
const env = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
const eol = env.includes('\r\n') ? '\r\n' : '\n';
const separator = env === '' || env.endsWith('\n') ? '' : eol;
writeFileSync(envPath, pattern.test(env) ? env.replace(pattern, line) : `${env}${separator}${line}${eol}`);
console.log(`apps/mobile/.env: ${line}`);

execFileSync(
  'dotnet',
  ['user-secrets', 'set', 'Storage:PublicServiceUrl', `http://${ip}:${MINIO_PORT}`, '--project', 'src/Host/GymBase.API'],
  { cwd: `${root}apps/api`, stdio: 'inherit' },
);

// LiveKit: app và API cùng dùng ws://<IP>:7880 (API đổi ws thành http để gọi Twirp), và LiveKit phải quảng bá đúng IP này cho media.
execFileSync(
  'dotnet',
  ['user-secrets', 'set', 'LiveKit:Url', `ws://${ip}:${LIVEKIT_PORT}`, '--project', 'src/Host/GymBase.API'],
  { cwd: `${root}apps/api`, stdio: 'inherit' },
);

const devDir = `${root}deploy/development`;
const devEnvPath = `${devDir}/.env`;
if (existsSync(devEnvPath)) {
  const devEnv = readFileSync(devEnvPath, 'utf8');
  const devEol = devEnv.includes('\r\n') ? '\r\n' : '\n';
  const nodeLine = `LIVEKIT_NODE_IP=${ip}`;
  const nodePattern = /^LIVEKIT_NODE_IP=[^\r\n]*/m;
  const devSep = devEnv === '' || devEnv.endsWith('\n') ? '' : devEol;
  writeFileSync(devEnvPath, nodePattern.test(devEnv) ? devEnv.replace(nodePattern, nodeLine) : `${devEnv}${devSep}${nodeLine}${devEol}`);
  console.log(`deploy/development/.env: ${nodeLine}`);

  // Chỉ tạo lại khi container livekit của compose dev đang chạy; không tự bật khi bạn chưa dùng.
  try {
    const running = execFileSync('docker', ['compose', 'ps', '--status', 'running', '--services'], { cwd: devDir, encoding: 'utf8' });
    if (running.split(/\r?\n/).includes('livekit')) {
      execFileSync('docker', ['compose', 'up', '-d', '--force-recreate', 'livekit'], { cwd: devDir, stdio: 'inherit' });
    }
  } catch {
    console.log('Không tạo lại được livekit (Docker chưa chạy?). Chạy tay: cd deploy/development && docker compose up -d --force-recreate livekit');
  }
} else {
  console.log('Chưa có deploy/development/.env nên bỏ qua LIVEKIT_NODE_IP.');
}

console.log('Xong. Chạy lại API và Expo (xóa cache) để nhận địa chỉ mới. Nếu build dev client trước đó, app đọc IP từ apps/mobile/.env lúc bundle nên không cần build lại.');
