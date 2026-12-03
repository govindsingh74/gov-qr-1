# Project memory

## Product intent & audience

- BioQR: digital biodata / contact-sharing platform with public profile pages (/p/:publicId, /s/:token), QR sharing, and a companion Android app.
- Two audiences: individuals creating shareable biodata profiles, and mobile-app users consuming profiles via embedded WebView.
- Public `/download` page distributes the Android APK with device-aware UX (Android install flow, desktop QR, iOS waitlist).

## Brand personality & voice

- Professional yet modern; production-grade polish, not template-like.
- Concise UI copy; errors surfaced clearly to users.

## Visual design & UX direction

- Theme: lime-and-black palette.
- Tailwind CSS + Lucide React icons only; no extra UI theme/icon packages.
- Path alias `@/` → `src/`; avoid deep relative imports.
- Dashboard sections: Basic Info (profile completion %, square avatar uploads), Social Links (URL hints, reordering), Education, Work Experience (15-entry max).
- Dashboard shell keeps all section tabs mounted (no remount data loss); responsive, mobile-first down to 360px.
- Download page patterns: "How to install" accordion (4 steps), SHA-256 verify section, 3-card "How it works", email-notify input for iOS.

## Decisions, constraints & rationale

- Module rules: each feature gets its own folder + migration file, registers in moduleRegistry.ts, imports only from core/ (cross-module reuse via registry slot pattern, e.g. DownloadAppBanner in Share QR tab).
- Supabase backend with RLS; ownership policies on tables; anon privileges locked down; public-profile RPC callable without login (accepted warning).
- `.env` with Vite Supabase URL/anon key created (values not stored in memory).
- Dashboard edits cached in a local draft cache per section; written to DB only on explicit Save; Save clears that section's cache. Cache survives tab switches and page refresh.
- PDF download: programmatic download click blocked in web container → falls back to opening PDF in a new browser tab.
- QR share tokens last 10 years (no 24h limit); when profile data changed since QR generation, user is prompted to generate an updated QR; active QR restored after page refresh.
- Embed mode (`?embed=1`, hook `core/hooks/useEmbedMode.ts`): hides sticky action bar, Save Contact, Download PDF, Share, "Create your own" links; keeps template, social buttons, AdBanner; zero outer margins for WebView edge-to-edge.
- App-download module: `app_releases` table (RLS: public select where is_published; owner adds rows manually in Supabase dashboard), `get_latest_release()` RPC granted to anon, public "apk" storage bucket (read-only), `ios_waitlist` (anon insert only, no reads).
- Auth provider separated from exported hook to avoid Fast Refresh warning; shared model type layer; TS, lint, and production build pass cleanly.

## Open questions & assumptions

- Exact avatar size/type limits live server-side; specific values not in context.
- Field-level vs profile-level visibility toggle scope still not detailed.
- App releases are manually inserted; no admin UI planned.
- iOS app not yet built — waitlist only.