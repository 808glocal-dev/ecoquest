package kr.ecoquest.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

/**
 * 뽀송별(EcoQuest) 앱 껍데기.
 *
 * eco-quest.kr 을 WebView 로 띄우는 Capacitor 하이브리드 앱입니다.
 * 3D(WebGL) 렌더링과 안드로이드 뒤로가기를 위해 아래 설정을 명시합니다.
 *
 * 구글·애플·카카오 간편 로그인: 구글·애플·카카오 모두 앱 웹뷰 안의 OAuth 를 막거나(disallowed_useragent) SDK 가 없어서,
 * 로그인은 바깥 창(크롬 커스텀 탭 또는 iOS ASWebAuthenticationSession)에서 합니다.
 *  · 구글·애플: https://eco-quest.kr/app-auth.html → kr.ecoquest.app://auth?provider=…&id_token=…
 *  · 카카오    : https://eco-quest.kr/api/kakao-login?start=1 → 카카오 → https://eco-quest.kr/kakao-auth.html →
 *                kr.ecoquest.app://auth?provider=kakao&custom_token=…
 * 여기서는 그 복귀 링크의 값을 그대로 웹뷰 페이지에 넘겨 Firebase 세션을 만들게 합니다(웹 쪽 game/data.js 의 completeAppLogin).
 */
public class MainActivity extends BridgeActivity {

    private static final String TAG = "PposongAuth";
    private static final String AUTH_SCHEME = "kr.ecoquest.app";
    private static final String AUTH_HOST = "auth";
    private static final String UA_SUFFIX = "PposongApp/1.0";

    /** 웹뷰가 아직 준비되지 않았을 수 있어, 넣을 로그인 결과를 잠시 들고 다시 시도합니다. */
    private final Handler authHandler = new Handler(Looper.getMainLooper());
    private String pendingAuthJson = null;
    private int injectAttempt = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applyWebSettings();
    }

    private void applyWebSettings() {
        WebView webView = this.getBridge() != null ? this.getBridge().getWebView() : null;
        if (webView == null) {
            return;
        }

        WebSettings settings = webView.getSettings();

        // 3D/WebGL 렌더링에 필요한 기본 설정
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);          // localStorage(가방/꾸미기 저장)
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true); // '음악 켜기' 버튼을 누른 뒤에만 재생
        settings.setSupportZoom(false);               // 게임 화면 확대/축소 방지
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(false);
        settings.setUseWideViewPort(false);
        settings.setAllowFileAccess(false);           // 파일 접근 최소화
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);        // 위치 수집 없음

        // 웹사이트가 '앱 껍데기 안'인지 알아볼 수 있게 표시를 남깁니다(웹은 window.Capacitor 도 함께 확인).
        String ua = settings.getUserAgentString();
        if (ua != null && !ua.contains(UA_SUFFIX)) {
            settings.setUserAgentString(ua + " " + UA_SUFFIX);
        }
    }

    /**
     * 안드로이드 뒤로가기: 웹 히스토리가 있으면 뒤로, 없으면 앱을 백그라운드로 보냄.
     */
    @Override
    public void onBackPressed() {
        WebView webView = this.getBridge() != null ? this.getBridge().getWebView() : null;
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        moveTaskToBack(true);
    }

    /**
     * 커스텀 탭(크롬)에서 로그인을 마치고 kr.ecoquest.app://auth 로 돌아올 때 여기로 들어옵니다.
     * 앱이 꺼져 있다가 이 링크로 켜진 경우에도 BridgeActivity 가 onCreate 안에서 이 메서드를 부릅니다.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent == null) {
            return;
        }
        setIntent(intent);
        handleAuthIntent(intent);
    }

    private void handleAuthIntent(Intent intent) {
        Uri data = intent.getData();
        if (data == null) {
            return;
        }
        if (!AUTH_SCHEME.equals(data.getScheme()) || !AUTH_HOST.equals(data.getHost())) {
            return;
        }

        String idToken = data.getQueryParameter("id_token");
        String customToken = data.getQueryParameter("custom_token");
        if ((idToken == null || idToken.isEmpty()) && (customToken == null || customToken.isEmpty())) {
            Log.w(TAG, "로그인 복귀 링크에 id_token·custom_token 이 없습니다.");
            return;
        }

        try {
            JSONObject payload = new JSONObject();
            for (String key : new String[]{"provider", "id_token", "access_token", "custom_token", "state", "nickname"}) {
                String value = data.getQueryParameter(key);
                if (value != null && !value.isEmpty()) payload.put(key, value);
            }
            pendingAuthJson = payload.toString();
            injectAttempt = 0;
            injectAuthToWebView();
        } catch (Exception e) {
            Log.w(TAG, "로그인 결과를 읽지 못했습니다.", e);
        }
    }

    /**
     * 웹뷰의 game/data.js 에 로그인 결과를 넘깁니다.
     *  - window.__pposongAuthQueue 에 쌓아 두면 웹 모듈이 (늦게) 준비돼도 이어서 처리합니다.
     *  - 이미 준비돼 있으면 __pposongAuthHandle 로 바로 넘깁니다.
     * 페이지가 교체 중이면 넣은 값이 사라지므로, 페이지가 받았다는 표시(__pposongAuthDone)가
     * 보일 때까지 몇 번 다시 넣습니다(같은 토큰은 웹 쪽에서 한 번만 처리).
     */
    private void injectAuthToWebView() {
        final WebView webView = this.getBridge() != null ? this.getBridge().getWebView() : null;
        if (webView == null || pendingAuthJson == null) {
            return;
        }

        String js = "(function(p){try{"
                + "var q=window.__pposongAuthQueue=window.__pposongAuthQueue||[];"
                + "q.push(p);window.__pposongAuthDone=true;"
                + "if(typeof window.__pposongAuthHandle==='function'){window.__pposongAuthHandle(p);}"
                + "}catch(e){}})(" + pendingAuthJson + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));

        injectAttempt++;
        authHandler.postDelayed(this::checkAuthDelivered, Math.min(700L * injectAttempt, 3000L));
    }

    private void checkAuthDelivered() {
        final WebView webView = this.getBridge() != null ? this.getBridge().getWebView() : null;
        if (webView == null || pendingAuthJson == null || injectAttempt > 8) {
            return;
        }
        webView.evaluateJavascript("(window.__pposongAuthDone===true)?'1':'0'", value -> {
            if (value != null && value.contains("1")) {
                pendingAuthJson = null;
                Log.d(TAG, "로그인 결과를 웹뷰에 전달했습니다.");
                return;
            }
            injectAuthToWebView();
        });
    }
}
