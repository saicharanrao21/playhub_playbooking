# Flutter Mobile Applications TRD (Customer & Partner)

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Customer & Partner Mobile Apps TRD |
| **Purpose** | Technical build configuration, Riverpod state management, GoRouter navigation, and Android/iOS build requirements |
| **Owner** | Lead Mobile Architect |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Backend TRD](01_BACKEND_TRD.md), [Developer Setup Guide](../07_DEVELOPMENT_GUIDES/01_DEVELOPER_SETUP_GUIDE.md) |
| **Scope** | `apps/customer/`, `apps/partner/`, `packages/*` |
| **References** | `apps/customer/pubspec.yaml`, `apps/partner/pubspec.yaml` |

---

## Android Build Baseline (Flutter 3.47+)
- **Gradle Wrapper**: `8.14` (`gradle-8.14-all.zip`)
- **Android Gradle Plugin**: `8.11.1`
- **Kotlin**: `2.2.20`
- **Java Toolchain**: `VERSION_17`
- **Compile SDK**: `36` (required by modern `geolocator_android`, `image_picker_android`, `shared_preferences_android`)
- **Application IDs**: `com.playhub.customer` (PlayHub) and `com.playhub.partner` (PlayHub Partner)

## Networking & Token Isolation
- Each app namespaces its secure storage (`playhub_customer`, `playhub_partner`) in `PlayHubTokenStore`.
- `PlayHubApiClient` configures `60s` connect/receive/send timeouts to accommodate Render free-tier cold starts and implements a single-flight `/auth/refresh` mutex lock on HTTP `401`.
- Partner API client automatically attaches the persisted `x-organization-id` header across all `/organizations/:orgId/*` requests.
