import { baseConfig, restrictImports } from '../eslint.base.mjs';

/** Khớp import tương đối đi vào một trong các thư mục tầng, ví dụ `../ui/button` hoặc `../hooks`. */
const intoLayers = (...layers) => ({ regex: `^\\.{1,2}/(.*/)?(${layers.join('|')})(/|$)` });

export default [
  ...baseConfig,
  // Tầng hạ tầng (api, auth, config, lib) không biết giao diện.
  restrictImports(
    ['src/{api,auth,config,lib}/**/*.{ts,tsx}'],
    intoLayers('ui', 'components', 'hooks'),
    'api, auth, config, lib là tầng hạ tầng: không import ui, components, hooks.',
  ),
  // ui là thành phần thuần hiển thị: không gọi API, không đọc phiên.
  restrictImports(
    ['src/ui/**/*.{ts,tsx}'],
    intoLayers('api', 'auth', 'components', 'hooks'),
    'ui chỉ hiển thị: không import api, auth, components, hooks.',
  ),
];
