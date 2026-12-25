/** Patterns for credentials that should not be passed on. Shared by the text redactor and the HAR cleaner. */

/** Each pattern marks the secret itself. A group named "keep" stays in front of it. */
export const SECRET_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{0,20000}?-----END [A-Z ]*PRIVATE KEY-----/g,
  // JSON web tokens.
  /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g,
  // Keys with a known prefix: AWS, GitHub, Slack, Stripe, Google and common "sk-" keys.
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g,
  /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/g,
  /\bsk-[A-Za-z0-9_-]{20,}/g,
  /\bAIza[0-9A-Za-z_-]{35}/g,
  /(?<keep>\bBearer[ \t]+)[A-Za-z0-9._~+/=-]{12,}/gi,
  // A value that follows a telling name, as in api_key=... or "password": "...".
  /(?<keep>\b[\w.-]{0,40}(?:password|passwd|secret|token|api[_-]?key|access[_-]?key)[\w.-]{0,20}["']?[ \t]*[:=][ \t]*["']?)(?!\[|Bearer\b)[^\s"',;&<>]{4,}/gi,
];

const SENSITIVE_NAME =
  /^(?:authorization|proxy-authorization|cookie2?|set-cookie2?|sid|code|key|sig|signature|auth|jwt|otp|pin)$|token|secret|passw|pwd|session|api[_-]?key|access[_-]?key|credential|csrf|xsrf|x-amz-signature|x-goog-signature/i;

/** True for a header, cookie or parameter whose value is likely to be a credential. */
export const isSensitiveName = (name: string) => SENSITIVE_NAME.test(name);

/** The parts of a text that hold a credential. */
export function findSecrets(text: string): { start: number; end: number }[] {
  const found: { start: number; end: number }[] = [];
  for (const pattern of SECRET_PATTERNS)
    for (const match of text.matchAll(pattern))
      found.push({ start: match.index + (match.groups?.keep?.length ?? 0), end: match.index + match[0].length });
  return found;
}
