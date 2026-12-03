export type OAuthProvider = "google" | "github";

export const OAUTH_PROVIDERS: readonly OAuthProvider[] = Object.freeze([
  "google",
  "github",
]);

export const AUTH_COOKIE_PREFIX = "guffin";
