package de.drya.dojoday.localnet

import android.app.Activity
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.Permission
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/**
 * Requests the local network permission (Android 17+, API 37). `@TauriPlugin` registers the
 * class with Tauri; `permissions` maps the Android permission to the alias "localNetwork", which
 * the inherited `checkPermissions` and `requestPermissions` use.
 */
@TauriPlugin(
    permissions = [
        Permission(strings = [LocalNetworkPlugin.ACCESS_LOCAL_NETWORK], alias = "localNetwork")
    ]
)
class LocalNetworkPlugin(private val activity: Activity) : Plugin(activity) {

    companion object {
        // As a string instead of Manifest.permission.ACCESS_LOCAL_NETWORK so the code also
        // compiles with older SDK versions.
        const val ACCESS_LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
        private const val API_ANDROID_17 = 37
    }

    /** Before Android 17 there is no restriction; INTERNET is enough. */
    private fun notRequired(): Boolean = Build.VERSION.SDK_INT < API_ANDROID_17

    private fun resolveGranted(invoke: Invoke) {
        val ret = JSObject()
        ret.put("localNetwork", "granted")
        invoke.resolve(ret)
    }

    /** Current state without asking. */
    @Command
    fun status(invoke: Invoke) {
        if (notRequired()) resolveGranted(invoke) else checkPermissions(invoke)
    }

    /** Asks if needed and returns the new state. */
    @Command
    fun request(invoke: Invoke) {
        if (notRequired()) resolveGranted(invoke) else requestPermissions(invoke)
    }
}
