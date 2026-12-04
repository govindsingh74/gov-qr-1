# Project memory

## Product intent & audience

- BioQR: digital biodata / contact-sharing platform with public profile pages (/p/:publicId, /s/:token), QR sharing, a web dashboard, and a companion Expo (React Native + TypeScript + Expo Router) Android app in `mobile/`.
- Audiences: individuals creating biodata profiles on the website, and mobile-app users generating/sharing profiles via QR.

## Brand personality & voice

- Professional yet modern; production-grade polish, not template-like.
- Concise UI copy; friendly, clear error messages.

## Visual design & UX direction

- Web: lime-and-black theme, Tailwind + Lucide icons, `@/` path alias, mobile-first to 360px.
- Dashboard: Basic Info (completion %, square avatar), Social Links, Education, Work Experience (15-entry max); all section tabs stay mounted to avoid data loss.
- Download page: "How to install" accordion, SHA-256 verify section, 3-card "How it works", iOS email-notify input.
- Mobile app: clean modern style, large touch targets, light/dark mode; core UI kit (Button, Card, Screen, Toast, Loader) in `core/ui/`.

## Decisions, constraints & rationale

- Web module rules: own folder + migration, registered in moduleRegistry.ts, import only from core/; cross-module reuse via registry slot pattern.
- Supabase backend with RLS; public-profile RPC callable without login; `app_releases` (public select where is_published), `get_latest_release()` RPC for anon, public "apk" bucket, `ios_waitlist` (anon insert only).
- Dashboard: per-section draft cache; DB write only on explicit Save; PDF opens in new tab; QR tokens last 10 years on web.
- Embed mode (`?embed=1`): hides action bar/share/create links, zero margins for WebView.
- Mobile app lives in `mobile/`; modules: auth, home, show-qr, scan-qr (placeholder), viewer (placeholder), updates; each with index.ts + README; imports only from core/ and itself; screens in src/app compose modules.
- Mobile config in `src/core/config.ts` (EXPO_PUBLIC_ vars): SUPABASE_URL/ANON_KEY, WEB_URL (placeholder `https://bioqr.app`), APP_SCHEME "bioqr".
- Supabase JS client with SecureStore session persistence (chunked >2KB), autoRefreshToken, AppState-driven refresh; auth gate Login→Home; accounts created on website only; reset email redirects to WEB_URL/reset-password.
- Home: greeting from profiles row, two main buttons, menu (edit profile on website, logout, version), offline banner via core/hooks/useOnline.
- Show QR (updated): in-app QR generation restored. Three share levels (Contact / Short bio / Full resume), each with a one-line description. One shared set of expiry options for all levels: **1 hour, 24 hours, 7 days, Permanent**; Permanent (10-year token, matching website) is the default. Level choice remembered.
- Show QR flow: "Generate QR" button creates code and opens it full screen (bright QR, name, level badge, countdown shown as "Permanent" for long-lived links, Copy/Share link, Revoke). Existing tokens listed with Show QR / Revoke; RPC create_share_token(p_level, p_ttl_minutes); QR encodes {WEB_URL}/s/{token}; brightness raised + keep-awake while open, restored on exit.
- Offline Quick QR: Contact tokens cached (core/utils/qrCache.ts), shown offline labelled "Works offline"; bio/resume need internet; cache cleared on logout/revoke; never cache bio/resume tokens.
- Updates module: checks get_latest_release vs expo-application nativeBuildVersion; dismissible update card or blocking screen; links to WEB_URL/download.
- TS, lint, and builds pass cleanly; auth provider separated from hook to avoid Fast Refresh warning.
- Next phase: paid templates — awaiting user's payment provider choice (Razorpay INR vs Stripe USD).

## Open questions & assumptions

- Avatar size/type limits live server-side; values unknown.
- Field-level vs profile-level visibility toggle scope not detailed.
- iOS app not built; waitlist only. Android package is placeholder `com.yourcompany.bioqr`; icon/splash are dark placeholders; WEB_URL in mobile/.env needs the real deployed URL.
- Payment provider (Razorpay vs Stripe) undecided for paid templates phase.