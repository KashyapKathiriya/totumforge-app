package io.github.kashyapkathiriya.totumforge

import android.content.res.Configuration
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import android.graphics.Color
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import kotlin.math.roundToInt

private const val ORIGIN = "https://tauri.localhost"

// Older web views do not tell the page about the system bars, and before version 139 do not make room for the keyboard.
private const val APPLY_INSETS = """(function () {
  var sizes = JSON.parse(TotumShell.insets()), style = document.documentElement.style;
  for (var side in sizes) style.setProperty("--android-safe-" + side, sizes[side] + "px");
})()"""

class MainActivity : TauriActivity() {
  private var page: WebView? = null

  @Volatile private var insets = "{}"

  override fun onCreate(savedInstanceState: Bundle?) {
    val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    drawBars(night)
    super.onCreate(savedInstanceState)
  }

  // Both bars are see-through and the page shows behind them. The icons follow the page, not the phone's theme:
  // an explicit style also stops Android from putting its own grey scrim behind the three-button bar.
  private fun drawBars(dark: Boolean) {
    val style = if (dark) SystemBarStyle.dark(Color.TRANSPARENT) else SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
    enableEdgeToEdge(style, style)
  }

  // The page draws behind the system bars and keeps its controls clear of them (styles/insets.css).
  override fun onWebViewCreate(webView: WebView) {
    page = webView
    webView.settings.textZoom = (resources.configuration.fontScale * 100).roundToInt()
    val version = WebViewCompat.getCurrentWebViewPackage(this)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0
    // It gives four numbers and takes one yes or no, so it does no harm that every frame can see it.
    webView.addJavascriptInterface(object {
      @android.webkit.JavascriptInterface
      fun insets(): String = this@MainActivity.insets

      // The page says whether it is dark, so the clock and the gesture handle can be told apart from it.
      @android.webkit.JavascriptInterface
      fun bars(dark: Boolean) {
        runOnUiThread { drawBars(dark) }
      }
    }, "TotumShell")
    if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
      WebViewCompat.addDocumentStartJavaScript(webView, APPLY_INSETS, setOf(ORIGIN))
    }
    ViewCompat.setOnApplyWindowInsetsListener(webView) { view, all ->
      val bars = all.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val keyboard = if (version < 139) all.getInsets(WindowInsetsCompat.Type.ime()).bottom else 0
      val density = view.resources.displayMetrics.density
      fun css(px: Int) = (px / density).roundToInt()
      insets = JSONObject()
        .put("top", css(bars.top))
        .put("right", css(bars.right))
        .put("bottom", css(maxOf(bars.bottom, keyboard)))
        .put("left", css(bars.left))
        .toString()
      webView.evaluateJavascript(APPLY_INSETS, null)
      // The web view is given them too: from version 144 it also sets env(safe-area-inset-*).
      ViewCompat.onApplyWindowInsets(view, all)
    }
    // After the plugins have added theirs, so that this one is asked first.
    webView.post {
      onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val callback = this
          webView.evaluateJavascript("!!(window.totumBack && window.totumBack())") { handled ->
            if (handled != "true") {
              callback.isEnabled = false
              onBackPressedDispatcher.onBackPressed()
              callback.isEnabled = true
            }
          }
        }
      })
    }
  }

  // The activity stays as it is when the text size changes, so the new size is handed to the page.
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    page?.settings?.textZoom = (newConfig.fontScale * 100).roundToInt()
  }
}
