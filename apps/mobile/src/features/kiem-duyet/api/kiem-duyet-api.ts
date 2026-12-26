import { getMobClient } from '@/core/api/mobile-client';
import type {
  BaoCaoDto,
  KhieuNaiKetQuaDto,
  TaoBaoCaoRequest,
  TrangThaiKiemDuyetDto,
} from '../types';

export async function layTrangThaiKiemDuyet(fileId: string): Promise<TrangThaiKiemDuyetDto> {
  const res = await getMobClient().get<TrangThaiKiemDuyetDto>(`/files/${fileId}/status`);
  return res.data;
}

export async function guiKhieuNaiKiemDuyet(
  fileId: string,
  lyDo: string,
): Promise<KhieuNaiKetQuaDto> {
  const res = await getMobClient().post<KhieuNaiKetQuaDto>(`/files/${fileId}/appeal`, {
    ly_do: lyDo,
  });
  return res.data;
}

export async function guiBaoCaoViPham(payload: TaoBaoCaoRequest): Promise<BaoCaoDto> {
  const res = await getMobClient().post<BaoCaoDto>('/bao-cao', payload);
  return res.data;
}
