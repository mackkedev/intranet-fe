// Module-level signal shared between api.ts and ProtectedLayout.
// Set to true when a SESSION_EXPIRED redirect is in flight, so ProtectedLayout
// does not navigate via React Router (which would mount LoginPage and consume
// the sessionStorage flag before the hard page reload gets a chance to).
export const authSignals = {
  sessionExpiredRedirectPending: false,
}
