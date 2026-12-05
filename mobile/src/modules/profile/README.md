# profile

In-app profile editing so users can create and update their biodata without
leaving the app. A single clean form writes straight to the `profiles` row.

## Public API

- `EditProfileScreen({ onBack })` — loads the signed-in user's profile, lets
  them edit every field, saves on demand.
