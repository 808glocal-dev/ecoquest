import SwiftUI
import UIKit
import Capacitor
import AuthenticationServices

/// 뽀송별 iOS 앱의 웹뷰 호스트.
/// 부팅 직후 커스텀 플러그인(AppAuthSession)을 브리지에 직접 등록합니다.
public class AppBridgeViewController: CAPBridgeViewController {
    public override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(AppAuthSessionPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AppBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// 구글 로그인을 iOS 의 ASWebAuthenticationSession 으로 엽니다.
/// SFSafariViewController(@capacitor/browser)는 kr.ecoquest.app:// 같은 사용자 지정 스킴으로의
/// 복귀를 놓치는 일이 있어, 로그인 콜백 주소(id_token 포함)를 JS 로 직접 돌려줍니다.
@objc(AppAuthSessionPlugin)
public class AppAuthSessionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppAuthSessionPlugin"
    public let jsName = "AppAuthSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise)
    ]

    private var authSession: ASWebAuthenticationSession?

    @objc func start(_ call: CAPPluginCall) {
        guard let urlString = call.getString("url"), let url = URL(string: urlString) else {
            call.reject("로그인 주소가 올바르지 않아요")
            return
        }
        let callbackScheme = call.getString("callbackScheme") ?? "kr.ecoquest.app"
        DispatchQueue.main.async { [weak self] in
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: callbackScheme) { [weak self] callbackURL, error in
                self?.authSession = nil
                if let callbackURL = callbackURL {
                    call.resolve(["url": callbackURL.absoluteString])
                } else if let error = error {
                    let nsError = error as NSError
                    // ASWebAuthenticationSessionErrorCodeCanceledLogin = 1
                    if nsError.domain == "com.apple.AuthenticationServices.WebAuthenticationSession" && nsError.code == 1 {
                        call.reject("로그인을 취소했어요", "CANCELED", error)
                    } else {
                        call.reject(error.localizedDescription, "AUTH_FAILED", error)
                    }
                } else {
                    call.reject("로그인 결과를 받지 못했어요", "AUTH_FAILED")
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self?.authSession = session
            if !session.start() {
                self?.authSession = nil
                call.reject("로그인 창을 열지 못했어요", "AUTH_FAILED")
            }
        }
    }
}

extension AppAuthSessionPlugin: ASWebAuthenticationPresentationContextProviding {
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            if let window = scene.windows.first(where: { $0.isKeyWindow }) {
                return window
            }
        }
        if let window = scenes.flatMap({ $0.windows }).first {
            return window
        }
        return ASPresentationAnchor()
    }
}
