// Nạp ảnh cho seed 02-lo-trinh.sql lên MinIO (bucket gymbase-files, cùng cấu hình appsettings.json của API).
// KHÔNG chạy trên production. Cách dùng (từ gốc repo, cần ffmpeg trong PATH và MinIO đang chạy):
//
//   node database/scripts/nap-anh-seed-lo-trinh.mjs
//
// Ảnh làm từ ba ảnh Pexels có sẵn trong apps/mobile/assets/images (xem NGUON-ANH.md): cắt và thu nhỏ bằng ffmpeg, nên chỉ
// là ảnh tạm để dựng giao diện. Mỗi dòng tep_tin cần một khóa S3 riêng, nên cùng một ảnh nguồn được tải lên nhiều khóa.
// Danh sách khóa phải khớp s3_key trong 02-lo-trinh.sql.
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

const PREFIX = '00000000-5eed-7000-8000-';
const id = (n) => `${PREFIX}${String(n).padStart(12, '0')}`;

// [khóa S3, ảnh nguồn, vùng cắt "rộng:cao:x:y", kích thước ra "rộng:cao"]
const DANH_SACH = [
  // Ảnh đại diện (ho_so_nguoi_dung): PT Minh Khôi và bốn học viên
  ...[
    [102, PT, '520:520:140:60'],
    [111, TAP, '520:520:100:80'],
    [112, PT, '520:520:200:420'],
    [117, PT, '520:520:100:300'],
    [118, TAP, '520:520:150:420'],
  ].map(([u, src, cat]) => [`avatar/seed/${id(u)}.jpg`, src, cat, '400:400']),

  // Ảnh bìa, bữa ăn, bài tập của hai lộ trình
  ['lo_trinh/seed/lt1-bia.jpg', AN, '800:400:0:300', '1200:600'],
  ['lo_trinh/seed/lt1-bua-sang.jpg', AN, '500:500:0:0', '600:600'],
  ['lo_trinh/seed/lt1-bua-trua.jpg', AN, '500:500:300:200', '600:600'],
  ['lo_trinh/seed/lt1-bua-toi.jpg', AN, '500:500:150:500', '600:600'],
  ['lo_trinh/seed/lt1-bai-tap-1.jpg', TAP, '500:500:150:150', '600:600'],
  ['lo_trinh/seed/lt1-bai-tap-2.jpg', TAP, '500:500:200:450', '600:600'],
  ['lo_trinh/seed/lt2-bia.jpg', TAP, '800:400:0:200', '1200:600'],
  ['lo_trinh/seed/lt2-bua-sang.jpg', AN, '500:500:300:0', '600:600'],
  ['lo_trinh/seed/lt2-bua-trua.jpg', AN, '500:500:0:300', '600:600'],
  ['lo_trinh/seed/lt2-bua-toi.jpg', AN, '500:500:250:450', '600:600'],
  ['lo_trinh/seed/lt2-bai-tap-1.jpg', TAP, '500:500:100:300', '600:600'],
  ['lo_trinh/seed/lt2-bai-tap-2.jpg', TAP, '500:500:250:100', '600:600'],

  // Ảnh check-in bữa trưa của Minh Quân (ngày thứ 9, 12, 15 của lộ trình)
  ['check_in/seed/lt1-d09.jpg', AN, '600:600:100:150', '800:800'],
  ['check_in/seed/lt1-d12.jpg', AN, '600:600:200:250', '800:800'],
  ['check_in/seed/lt1-d15.jpg', AN, '600:600:50:350', '800:800'],

  // Ảnh cơ thể theo mốc: Minh Quân (hai mốc), Mai Anh (cho PT xem), Khánh Vy (chỉ mình tôi)
  ['progress/seed/quan-d01.jpg', TAP, '600:800:100:100', '600:800'],
  ['progress/seed/quan-d14.jpg', TAP, '600:800:120:140', '600:800'],
  ['progress/seed/maianh-d01.jpg', PT, '600:800:150:100', '600:800'],
  ['progress/seed/khanhvy-d01.jpg', PT, '600:800:60:150', '600:800'],
];

const hex = (b) => b.toString('hex');
const sha256 = (d) => createHash('sha256').update(d).digest();
const hmac = (k, d) => createHmac('sha256', k).update(d).digest();

/** PUT một object bằng AWS Signature V4 (path-style), đủ cho MinIO dev. */
async function dua(key, body) {
  const url = new URL(`${URL_MINIO}/${BUCKET}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ngay = amzDate.slice(0, 8);
  const hash = hex(sha256(body));
  const headers = { host: url.host, 'content-type': 'image/jpeg', 'x-amz-content-sha256': hash, 'x-amz-date': amzDate };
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

const thuMuc = mkdtempSync(join(tmpdir(), 'gymbase-seed-anh-'));
try {
  let stt = 0;
  for (const [key, nguon, cat, ra] of DANH_SACH) {
    const tep = join(thuMuc, `${stt++}.jpg`);
    execFileSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', nguon, '-vf', `crop=${cat},scale=${ra}`, '-q:v', '3', tep],
      { stdio: 'inherit' },
    );
    await dua(key, readFileSync(tep));
    console.log(`đã nạp ${key}`);
  }
  console.log(`Xong ${DANH_SACH.length} ảnh vào ${BUCKET}.`);
} finally {
  rmSync(thuMuc, { recursive: true, force: true });
}
