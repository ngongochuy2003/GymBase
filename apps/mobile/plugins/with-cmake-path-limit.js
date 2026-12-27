const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/** Thuộc tính Gradle của Expo quyết định `CMAKE_OBJECT_PATH_MAX`; `0` là giữ mặc định của CMake theo hệ điều hành. */
const OBJECT_PATH_MAX_PROPERTY = 'expo.android.cmakeObjectPathMax';
/** Thuộc tính Gradle để máy có đường dẫn repo dài tự chỉ thư mục build C++ ngắn hơn, ví dụ `C:/cxx`. */
const CXX_DIR_PROPERTY = 'gymbase.cxxBuildDir';
const CXX_DIR_NAME = '.cxx';

/** Gốc workspace (nơi có `pnpm-workspace.yaml`); không tìm thấy thì dùng chính thư mục dự án. */
function findWorkspaceRoot(projectRoot) {
  let dir = projectRoot;
  while (path.dirname(dir) !== dir) {
    if (fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) return dir;
    dir = path.dirname(dir);
  }
  return projectRoot;
}

/** Dòng Gradle đặt thư mục build C++ của app; `defaultDir` tính tương đối từ `android/app`. */
const cxxBuildDirLine = (defaultDir) =>
  `\n// Thư mục build C++ đặt ở đường dẫn ngắn (giới hạn 260 ký tự của Windows), xem plugins/with-cmake-path-limit.js\n` +
  `android.externalNativeBuild.cmake.buildStagingDirectory = file(findProperty('${CXX_DIR_PROPERTY}') ?: '${defaultDir}')\n`;

/**
 * Giữ bản build C++ trong giới hạn 260 ký tự đường dẫn của Windows mà không cần bật long paths (cần quyền admin):
 * 1. Expo nâng `CMAKE_OBJECT_PATH_MAX` lên 1024, nhưng Ninja đi kèm CMake 3.22.1 không mở được đường dẫn dài, build dừng
 *    với "Filename longer than 260 characters". Trả về mặc định của CMake (250 trên Windows) để CMake tự rút gọn tên tệp.
 * 2. CMake chỉ rút gọn được khi thư mục build đủ ngắn, nên chuyển nó từ `apps/mobile/android/app/.cxx` ra `.cxx` ở gốc
 *    repo. Repo nằm ở đường dẫn dài thì đặt `gymbase.cxxBuildDir` trong `~/.gradle/gradle.properties`.
 */
const withCmakePathLimit = (config) => {
  const withProperty = withGradleProperties(config, (gradleConfig) => {
    gradleConfig.modResults = [
      ...gradleConfig.modResults.filter(
        (item) => item.type !== 'property' || item.key !== OBJECT_PATH_MAX_PROPERTY,
      ),
      { type: 'property', key: OBJECT_PATH_MAX_PROPERTY, value: '0' },
    ];
    return gradleConfig;
  });

  return withAppBuildGradle(withProperty, (gradleConfig) => {
    const { projectRoot, platformProjectRoot } = gradleConfig.modRequest;
    const cxxDir = path.join(findWorkspaceRoot(projectRoot), CXX_DIR_NAME);
    const relative = path.relative(path.join(platformProjectRoot, 'app'), cxxDir);
    gradleConfig.modResults.contents += cxxBuildDirLine(relative.split(path.sep).join('/'));
    return gradleConfig;
  });
};

module.exports = withCmakePathLimit;
