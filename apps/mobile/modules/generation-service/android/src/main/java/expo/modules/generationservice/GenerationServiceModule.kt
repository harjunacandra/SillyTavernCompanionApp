package expo.modules.generationservice

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Starts/stops [GenerationForegroundService] on behalf of the JS generation effect.
 */
class GenerationServiceModule : Module() {

  override fun definition() = ModuleDefinition {
    Name("GenerationService")

    /** Start (or refresh) the foreground service. Returns false if it cannot be started. */
    Function("start") { text: String ->
      val context = appContext.reactContext ?: return@Function false
      val intent = Intent(context, GenerationForegroundService::class.java).apply {
        action = GenerationForegroundService.ACTION_START
        putExtra(GenerationForegroundService.EXTRA_TEXT, text)
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
        true
      } catch (_: Throwable) {
        false
      }
    }

    /** Stop the foreground service (no-op when it is not running). */
    Function("stop") {
      val context = appContext.reactContext
      if (context != null) {
        try {
          context.stopService(Intent(context, GenerationForegroundService::class.java))
        } catch (_: Throwable) {
          // already gone
        }
      }
    }
  }
}
