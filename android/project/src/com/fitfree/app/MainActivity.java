package com.fitfree.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.util.Locale;

/**
 * 自在练 FitFree 的 Android 离线壳：整站已打包进 assets，
 * 用 WebView 加载 file:///android_asset/index.html，无需网络、无需后端。
 *
 * v4.5：WebView 本身没有 Web Speech 语音合成（window.speechSynthesis 不存在），
 * 教练讲解在 APK 里会完全没声音。这里用系统 TextToSpeech 做一个桥：
 *   JS 侧 window.FitTTS.speak(id, text, rate, pitch, volume) / stop() / ready()
 *   回调 window.FitTTSNative.ready(ok) / ev(id, 'start'|'end'|'error')
 * 讲解文字仍由网页按句切好，只把朗读交给系统普通话引擎。
 */
public class MainActivity extends Activity {

    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;

    private class TtsBridge {
        @JavascriptInterface
        public boolean ready() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(final int id, final String text, final float rate, final float pitch, final float volume) {
            if (tts == null || !ttsReady || text == null || text.length() == 0) {
                emit(id, "error");
                return;
            }
            try {
                Bundle params = new Bundle();
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
                tts.setSpeechRate(Math.max(0.5f, Math.min(2.0f, rate)));
                tts.setPitch(Math.max(0.5f, Math.min(2.0f, pitch)));
                int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, String.valueOf(id));
                if (r != TextToSpeech.SUCCESS) emit(id, "error");
            } catch (Exception e) {
                emit(id, "error");
            }
        }

        @JavascriptInterface
        public void stop() {
            try { if (tts != null) tts.stop(); } catch (Exception e) { }
        }
    }

    private void emit(final int id, final String type) {
        final String js = "window.FitTTSNative&&window.FitTTSNative.ev(" + id + ",'" + type + "')";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) {
                    try { web.evaluateJavascript(js, null); } catch (Exception e) { }
                }
            }
        });
    }

    private void notifyReady(final boolean ok) {
        final String js = "window.FitTTSNative&&window.FitTTSNative.ready(" + (ok ? "true" : "false") + ")";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) {
                    try { web.evaluateJavascript(js, null); } catch (Exception e) { }
                }
            }
        });
    }

    private void setupTts() {
        try {
            tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    boolean ok = false;
                    if (status == TextToSpeech.SUCCESS && tts != null) {
                        try {
                            int r = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                                r = tts.setLanguage(Locale.CHINESE);
                            }
                            ok = !(r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED);
                            if (ok) {
                                tts.setSpeechRate(1.0f);
                                tts.setPitch(1.0f);
                            }
                        } catch (Exception e) { ok = false; }
                    }
                    ttsReady = ok;
                    notifyReady(ok);
                }
            });
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {
                    try { emit(Integer.parseInt(utteranceId), "start"); } catch (Exception e) { }
                }

                @Override
                public void onDone(String utteranceId) {
                    try { emit(Integer.parseInt(utteranceId), "end"); } catch (Exception e) { }
                }

                @Override
                @SuppressWarnings("deprecation")
                public void onError(String utteranceId) {
                    try { emit(Integer.parseInt(utteranceId), "error"); } catch (Exception e) { }
                }

                @Override
                public void onStop(String utteranceId, boolean interrupted) {
                    try { emit(Integer.parseInt(utteranceId), "end"); } catch (Exception e) { }
                }
            });
        } catch (Exception e) { tts = null; ttsReady = false; }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(Color.parseColor("#090b0e"));
            getWindow().setNavigationBarColor(Color.parseColor("#090b0e"));
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#090b0e"));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);            // localStorage：训练记录 / 设置
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (Build.VERSION.SDK_INT >= 17) {
            s.setMediaPlaybackRequiresUserGesture(false); // 倒计时提示音 / 讲解语音 / 伴奏
        }
        // 站外链接交给系统浏览器，站内（file://）留在 WebView
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
                    return true;
                }
                return false;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new TtsBridge(), "FitTTS");
        setupTts();
        web.loadUrl("file:///android_asset/index.html");
    }

    /** 返回键先交给网页收起弹层 / 暂停训练，网页返回 false 才真正退出 */
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript(
            "(function(){try{return !!(window.FitFreeBack && window.FitFreeBack())}catch(e){return false}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (!"true".equals(value)) finish();
                }
            });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
        try { if (tts != null) tts.stop(); } catch (Exception e) { }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        try {
            if (tts != null) { tts.stop(); tts.shutdown(); }
        } catch (Exception e) { }
        tts = null;
        super.onDestroy();
    }
}
