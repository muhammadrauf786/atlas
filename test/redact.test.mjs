// Secret masking in page source: a quoted passphrase contains spaces and must still be masked,
// while ordinary strings and environment references stay readable.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRedactor } from "../skills/atlas/redact.mjs";

test("a quoted passphrase with spaces is masked, in any quote style", () => {
  const redact = makeRedactor();
  assert.equal(redact('const password = "correct horse battery staple";'),
    'const password = "[secret removed]";');
  assert.equal(redact("const token = 'two words here ok';"),
    "const token = '[secret removed]';");
  assert.equal(redact("const apiKey = `four word key phrase`;"),
    "const apiKey = `[secret removed]`;");
  assert.equal(redact.count, 3);
});

test("ordinary strings and environment references are left alone", () => {
  const redact = makeRedactor();
  const src = 'const greeting = "hello there friend";\nconst apiKey = "process.env.API_KEY";';
  assert.equal(redact(src), src);
  assert.equal(redact.count, 0);
});

test("text and code with spaces stay readable; a literal Bearer credential doesn't", () => {
  const redact = makeRedactor();
  const keep = [
    'author: "Ada Lovelace and friends",',                    // "author" is not "auth"
    'const AUTHOR_NAME = "Sam Smith Jones";',
    'passwordHint: "Kept in the macOS keychain",',            // UI text under a secret-looking name
    'privateKeyHint: "OpenSSH format, starting with -----",',
    'headers: { Authorization: `Bearer ${session.token}` },', // code, not a credential
    'const password = "$(openssl rand -hex 16)";',
  ];
  for (const line of keep) assert.equal(redact(line), line);
  assert.equal(redact.count, 0);
  assert.equal(redact('headers: { Authorization: "Bearer abcd1234efgh5678" },'), 'headers: { Authorization: "[secret removed]" },');
  assert.equal(redact('const auth_token = "two words here ok";'), 'const auth_token = "[secret removed]";');
  assert.equal(redact('const authorization = "abcd1234efgh5678";'), 'const authorization = "[secret removed]";'); // one word: masked as before
  assert.equal(redact.count, 3);
});
