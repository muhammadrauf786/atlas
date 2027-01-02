// Masks secret-looking values (keys, tokens, private keys, passwords in URLs) in code that goes into a page.
// Shared by the atlas build (source.json, diffs.json) and the flow build (function bodies).
const SECRET_RES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{10,}/g, /\bsk-[A-Za-z0-9_-]{20,}/g, /\bgh[pousr]_[A-Za-z0-9]{30,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g, /\bxox[abprs]-[A-Za-z0-9-]{10,}/g, /\bAIza[0-9A-Za-z_-]{35}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@\/"'`]+:[^\s@\/"'`]+@/gi,
];
// name = "value" where the name looks secret. "auth" is not "author" (authorization still counts). A value may hold
// spaces (a passphrase) but never a newline, and an escaped quote doesn't end it.
const SECRET_KV = /((?<![a-z])((?:api[_-]?key|secret|token|passw(?:or)?d|private[_-]?key|client[_-]?secret|auth(?!or(?!iz)))[\w-]*)["'`]?\s*[:=]\s*)(?:"((?:\\.|[^"\\\n]){8,})"|'((?:\\.|[^'\\\n]){8,})'|`((?:\\.|[^`\\\n]){8,})`)/gi;
// A value with spaces is usually text (passwordHint: "Kept in the keychain") or code (`Bearer ${token}`), so it is masked
// only when the name is the secret word itself (password, apiKey, token...) or it is a literal "Bearer <credential>".
const SECRET_NAME = /^(?:api[_-]?key|secret|token|passw(?:or)?d|private[_-]?key|client[_-]?secret|auth(?:[_-]?token)?)s?$/i;
const CREDENTIAL = /^(?:Bearer|Basic|Token|Client-ID)\s+\S{8,}$/i;

// redact(text) -> text with secrets replaced; redact.count is how many were masked so far.
export function makeRedactor() {
  const redact = (t) => {
    for (const re of SECRET_RES) t = t.replace(re, () => (redact.count++, "[secret removed]"));
    return t.replace(SECRET_KV, (m, k, name, dq, sq, bq) => {
      const v = dq ?? sq ?? bq, q = m[k.length];
      if (/^(process\.env|import\.meta|\$\{)/.test(v)) return m;
      if (/\s/.test(v) && (/\$\{|\$\(/.test(v) || !(SECRET_NAME.test(name) || CREDENTIAL.test(v)))) return m;
      return redact.count++, `${k}${q}[secret removed]${q}`;
    });
  };
  redact.count = 0;
  return redact;
}
