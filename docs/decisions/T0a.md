# T0a – skeleton

- Mobile is outside the npm workspaces and reads packages/* as source (pattern from Mundfuld).
- The fatal-error alert shows raw text only with EXPO_PUBLIC_DIAGNOSTICS=1 (SPEC 0.1: the store
  build never shows a raw error text).
- Simulator run is manual (`workflow_dispatch`) to save macOS minutes; the GitHub billing API needs
  a scope we do not have, so remaining minutes are unknown.
- First API address: the Vercel project's own address (read from the CLI output).
