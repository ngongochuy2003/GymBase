import { requireOptionalNativeModule } from 'expo';
import { layThuVienHeThong } from '@/features/cuoc-goi/services/he-thong-cuoc-goi';

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));

const mockThuVien = jest.fn(() => ({}));
jest.mock('expo-callkit-telecom', () => mockThuVien(), { virtual: true });

describe('layThuVienHeThong', () => {
  it('thiếu module native (Expo Go) thì trả null và không nạp thư viện', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null);

    expect(layThuVienHeThong()).toBeNull();
    expect(mockThuVien).not.toHaveBeenCalled();
  });

  it('có module native (dev build) thì nạp thư viện', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue({});

    expect(layThuVienHeThong()).not.toBeNull();
    expect(mockThuVien).toHaveBeenCalled();
  });
});
