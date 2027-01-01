package com.gymbasestudio.quyencuocgoi

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Hai quyền để màn gọi đến hiện toàn màn hình mà React Native không đọc được: hiển thị trên ứng dụng khác, và thông báo toàn
 * màn hình (Android 14 trở lên mới tắt được). Cả hai chỉ người dùng bật được, ở trang cài đặt riêng.
 */
class QuyenCuocGoiModule : Module() {
    private val context: Context
        get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

    override fun definition() = ModuleDefinition {
        Name("QuyenCuocGoi")

        Function("layTrangThai") {
            mapOf(
                "hienTrenUngDungKhac" to Settings.canDrawOverlays(context),
                // null: bản Android này không có công tắc, quyền luôn có.
                "thongBaoToanManHinh" to
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        context
                            .getSystemService(NotificationManager::class.java)
                            .canUseFullScreenIntent()
                    } else {
                        null
                    },
            )
        }

        Function("moHienTrenUngDungKhac") { moTrang(Settings.ACTION_MANAGE_OVERLAY_PERMISSION) }

        Function("moThongBaoToanManHinh") {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE &&
                moTrang(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
        }
    }

    /** `false` khi hãng bỏ trang cài đặt này. */
    private fun moTrang(action: String): Boolean =
        try {
            context.startActivity(
                Intent(action, Uri.parse("package:${context.packageName}"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
            true
        } catch (_: ActivityNotFoundException) {
            false
        }
}
