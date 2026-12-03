# Project memory

## Product intent & audience

- BioQR: digital biodata / contact-sharing platform with public profile pages (/p/:publicId, /s/:token), QR sharing, a web dashboard, and a companion Expo (React Native + TypeScript + Expo Router) Android app in `mobile/`.
- Audiences: individuals creating biodata profiles on the website, and mobile-app users consuming/sharing profiles via QR.

## Brand personality & voice

- Professional yet modern; production-grade polish, not template-like.
- Concise UI copy; friendly, clear error messages.

## Visual design & UX direction

- Web: lime-and-black theme, Tailwind + Lucide icons, `@/` path alias, mobile-first to 360px.
- Dashboard: Basic Info (completion %, square avatar), Social Links, Education, Work Experience (15-entry max); all section tabs stay mounted to avoid data loss.
- Download page: "How to install" accordion, SHA-256 verify section, 3-card "How it works", iOS email-notify input.
- Mobile app: clean modern style, large touch targets, light/dark mode, small-screen friendly; core UI kit (Button, Card, Screen, Toast, Loader) in `core/ui/`.

## Decisions, constraints & rationale

- Web module rules: own folder + migration, registered in moduleRegistry.ts, import only from core/; cross-module reuse via registry slot pattern.
- Supabase backend with RLS; public-profile RPC callable without login; `app_releases` (public select where is_published, manually inserted), `get_latest_release()` RPC for anon, public "apk" bucket, `ios_waitlist` (anon insert only).
- Dashboard: per-section draft cache; DB write only on explicit Save; PDF opens in new tab (web container blocks programmatic download); QR tokens last 10 years on web, prompt to regenerate after edits.
- Embed mode (`?embed=1`): hides action bar/share/create links, zero margins for WebView.
- Mobile app lives in `mobile/` beside the web app; modules: auth, home, show-qr, scan-qr (placeholder), viewer (placeholder), updates; each with index.ts + README; imports only from core/ and itself; screens in src/app compose modules.
- Mobile config in `src/core/config.ts` (EXPO_PUBLIC_ vars): SUPABASE_URL/ANON_KEY, WEB_URL (placeholder `https://bioqr.app`, user must set), APP_SCHEME "bioqr".
- Supabase JS client with SecureStore session persistence (chunked >2KB), autoRefreshToken, AppState-driven refresh; auth gate Login→Home; accounts created on website only; reset email redirects to WEB_URL/reset-password.
- Home: greeting from profiles row, exactly two main buttons, menu (edit profile on website, logout, version), offline banner via core/hooks/useOnline (netinfo).
- Show QR: levels Contact/Short bio/Full resume (last choice remembered); expiry 1/7/30 days for Contact (default 30), 15min/1h/24h for bio/resume (default 15min for resume); RPC create_share_token(p_level, p_ttl_minutes); QR encodes {WEB_URL}/s/{token}; brightness raised + keep-awake while open, restored on exit; expired state with regenerate; Copy/Share link, Revoke now; Active shares list with per-token revoke.
- Offline Quick QR: Contact tokens cached (core/utils/qrCache.ts); shown immediately offline labelled "Works offline"; bio/resume cards disabled offline; cache cleared on logout/revoke; never cache bio/resume tokens.
- Updates module: checks get_latest_release vs expo-application nativeBuildVersion; dismissible update card or blocking screen; links to WEB_URL/download.
- QR expiry windows in app intentionally differ from website's permanent 10-year tokens — flagged to user; may change if requested.
- TS, lint, and builds pass cleanly; auth provider separated from hook to avoid Fast Refresh warning.

## Open questions & assumptions

- Whether app QR tokens should also be permanent like the website's (currently time-limited per spec).
- Avatar size/type limits live server-side; values unknown.
- Field-level vs profile-level visibility toggle scope not detailed.
- iOS app not built; waitlist only. Android package is placeholder `com.yourcompany.bioqr`; icon/splash are dark placeholders; WEB_URL in mobile/.env needs the real deployed URL.