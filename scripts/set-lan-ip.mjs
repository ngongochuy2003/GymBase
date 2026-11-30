// Đổi IP LAN của máy dev khi chuyển mạng: apps/mobile/.env và user-secret Storage:PublicServiceUrl (MinIO).
// Cách dùng: node scripts/set-lan-ip.mjs 192.168.1.45
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';

const API_PORT = 5020;
const MINIO_PORT = 9000;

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

console.log('Xong. Chạy lại API và Expo (xóa cache) để nhận địa chỉ mới.');
