import * as matchers from '@testing-library/jest-dom/matchers';
import type {} from '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Đăng ký bộ so khớp DOM vào đúng `expect` của lần chạy này (không dựa vào import phụ của thư viện).
expect.extend(matchers);

afterEach(cleanup);
