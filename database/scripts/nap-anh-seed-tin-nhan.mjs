// Nạp ảnh, video và ghi âm cho seed 04-tin-nhan.sql lên MinIO (bucket gymbase-files, cùng cấu hình appsettings.json của API).
// KHÔNG chạy trên production. Cách dùng (từ gốc repo, cần ffmpeg trong PATH và MinIO đang chạy):
//
//   node database/scripts/nap-anh-seed-tin-nhan.mjs
//
// Ảnh cắt từ ba ảnh Pexels trong apps/mobile/assets/images (xem NGUON-ANH.md); video là đoạn zoom 4 giây dựng từ ảnh; ghi âm là
// âm sine 3 giây. Chỉ là dữ liệu tạm để dựng giao diện. Danh sách khóa phải khớp s3_key trong 04-tin-nhan.sql.
// Đổi cấu hình bằng biến môi trường: MINIO_URL, MINIO_BUCKET, MINIO_ACCESS_KEY, MINIO_SECRET_KEY.

import { createHash, createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const URL_MINIO = process.env.MINIO_URL ?? 'http://localhost:9000';
const BUCKET = process.env.MINIO_BUCKET ?? 'gymbase-files';
const ACCESS = process.env.MINIO_ACCESS_KEY ?? 'minioadmin';
const SECRET = process.env.MINIO_SECRET_KEY ?? 'minioadmin';
const REGION = 'us-east-1';

const ANH = resolve(import.meta.dirname, '../../apps/mobile/assets/images');
const TAP = join(ANH, 'welcome-tap-luyen.jpg');
const AN = join(ANH, 'welcome-dinh-duong.jpg');
const PT = join(ANH, 'welcome-huan-luyen-vien.jpg');

// [khóa S3, ảnh nguồn, vùng cắt "rộng:cao:x:y", kích thước ra "rộng:cao"]
const ANH_TIN = [
  ['c1-4', TAP, '600:750:100:150', '900:1125'],
  ['c3-2', TAP, '700:700:50:200', '900:900'],
  ['c3-5', AN, '700:700:100:200', '900:900'],
  ['c5-3', PT, '700:700:50:150', '900:900'],
].map(([ten, nguon, cat, ra]) => [`tin_nhan/seed/${ten}.jpg`, nguon, cat, ra]);

// [khóa S3, ảnh nguồn, vùng cắt dọc 9:16]
const VIDEO_TIN = [
  ['tin_nhan/seed/c2-3.mp4', AN, '540:960:100:50'],
  ['tin_nhan/seed/c5-6.mp4', TAP, '540:960:120:30'],
];

const GHI_AM = ['tin_nhan/seed/c1-6.m4a'];

const hex = (b) => b.toString('hex');
const sha256 = (d) => createHash('sha256').update(d).digest();
const hmac = (k, d) => createHmac('sha256', k).update(d).digest();

/** PUT một object bằng AWS Signature V4 (path-style), đủ cho MinIO dev. */
async function dua(key, body, loai) {
  const url = new URL(`${URL_MINIO}/${BUCKET}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ngay = amzDate.slice(0, 8);
  const hash = hex(sha256(body));
  const headers = { host: url.host, 'content-type': loai, 'x-amz-content-sha256': hash, 'x-amz-date': amzDate };
  const ten = Object.keys(headers).sort();
  const canonical = [
    'PUT',
    url.pathname.split('/').map(encodeURIComponent).join('/'),
    '',
    `${ten.map((h) => `${h}:${headers[h]}`).join('\n')}\n`,
    ten.join(';'),
    hash,
  ].join('\n');
  const scope = `${ngay}/${REGION}/s3/aws4_request`;
  const chuoi = ['AWS4-HMAC-SHA256', amzDate, scope, hex(sha256(canonical))].join('\n');
  const khoa = hmac(hmac(hmac(hmac(`AWS4${SECRET}`, ngay), REGION), 's3'), 'aws4_request');
  const chuKy = hex(hmac(khoa, chuoi));
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers,
      authorization: `AWS4-HMAC-SHA256 Credential=${ACCESS}/${scope}, SignedHeaders=${ten.join(';')}, Signature=${chuKy}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`PUT ${key} lỗi ${res.status}: ${await res.text()}`);
}

const thuMuc = mkdtempSync(join(tmpdir(), 'gymbase-seed-tin-nhan-'));
const ffmpeg = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
try {
  let stt = 0;
  for (const [key, nguon, cat, ra] of ANH_TIN) {
    const tep = join(thuMuc, `${stt++}.jpg`);
    ffmpeg(['-i', nguon, '-vf', `crop=${cat},scale=${ra}`, '-q:v', '3', tep]);
    await dua(key, readFileSync(tep), 'image/jpeg');
    console.log(`đã nạp ${key}`);
  }
  for (const [key, nguon, cat] of VIDEO_TIN) {
    const tep = join(thuMuc, `${stt++}.mp4`);
    ffmpeg([
      '-loop', '1', '-framerate', '25', '-i', nguon, '-t', '4',
      '-vf', `crop=${cat},scale=1080:1920,zoompan=z='min(zoom+0.0015,1.2)':d=1:s=540x960:fps=25,format=yuv420p`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-movflags', '+faststart', tep,
    ]);
    await dua(key, readFileSync(tep), 'video/mp4');
    console.log(`đã nạp ${key}`);
  }
  for (const key of GHI_AM) {
    const tep = join(thuMuc, `${stt++}.m4a`);
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:a', 'aac', '-b:a', '48k', tep]);
    await dua(key, readFileSync(tep), 'audio/mp4');
    console.log(`đã nạp ${key}`);
  }
  console.log(`Xong ${ANH_TIN.length} ảnh, ${VIDEO_TIN.length} video và ${GHI_AM.length} ghi âm vào ${BUCKET}.`);
} finally {
  rmSync(thuMuc, { recursive: true, force: true });
}
