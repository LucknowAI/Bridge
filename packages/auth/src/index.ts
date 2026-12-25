export {
  getAuthConfig,
  getSessionConfig,
  getOtpConfig,
  isGoogleSignInEnabled,
  type AuthConfig,
  type SessionConfig,
  type OtpConfig,
} from "./config";

export {
  sealSession,
  unsealSession,
  sealStored,
  unsealStored,
  sessionCookieOptions,
  sealOAuthState,
  unsealOAuthState,
  OAUTH_COOKIE_NAME,
  OAUTH_COOKIE_MAX_AGE,
  type Session,
  type OAuthState,
} from "./session";

export {
  discover,
  createPkce,
  randomUrlSafe,
  buildAuthorizationUrl,
  exchangeCodeForTokens,
  verifyIdToken,
  buildLogoutUrl,
  ensureUser,
  subjectFor,
  findUserByEmail,
  isUserEnabled,
  setUserEnabled,
  logoutUser,
  deleteUser,
  resetCaches,
  type Pkce,
  type TokenSet,
  type IdTokenClaims,
} from "./keycloak";

export {
  CODE_LENGTH,
  generateCode,
  testCodeFor,
  generateToken,
  hashSecret,
  issueChallenge,
  verifyCode,
  verifyToken,
  RateLimitError,
  type IssuedChallenge,
  type VerifyResult,
  type VerifyFailure,
} from "./otp";
export { isSessionActive } from "./session-state";
export { matchTotp, newTotpSecret, totpCode, totpUri } from "./totp";
