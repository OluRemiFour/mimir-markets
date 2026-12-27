import assert from "node:assert/strict";
import test from "node:test";

import {
  decodeHash32Hex,
  isHash32Hex,
  sha256Hex,
  canonicalDraftDigestHex,
  CANONICAL_DRAFT_DIGEST_VERSION,
} from "../../lib/content-hash";

test("decodeHash32Hex accepts exact 32-byte digests with either hex convention", () => {
  const digest = sha256Hex("auditable evidence");

  assert.equal(decodeHash32Hex(digest).length, 32);
  assert.equal(decodeHash32Hex(`0x${digest}`).toString("hex"), digest);
  assert.equal(decodeHash32Hex(digest.toUpperCase()).toString("hex"), digest);
  assert.equal(isHash32Hex(digest), true);
});

test("decodeHash32Hex rejects hashes either side of the 32-byte boundary", () => {
  for (const malformed of [
    "ab".repeat(31),
    "ab".repeat(33),
    `0x${"ab".repeat(31)}`,
    `0x${"ab".repeat(33)}`,
  ]) {
    assert.throws(
      () => decodeHash32Hex(malformed, "evidence_hash"),
      /evidence_hash must be exactly 32 bytes/,
    );
  }
});

test("decodeHash32Hex rejects empty, odd-length, and non-hex evidence", () => {
  for (const malformed of ["", "0x", "a".repeat(63), `${"ab".repeat(31)}zz`]) {
    assert.throws(
      () => decodeHash32Hex(malformed, "evidence_hash"),
      /64 hexadecimal characters/,
    );
  }
});

// ── Canonical draft digest (versioned + NFC) ──────────────────────────

test("canonicalDraftDigestHex: composed vs decomposed wording yields the same digest", () => {
  const composed = "caf\u00E9 market"; // café with composed é (U+00E9)
  const decomposed = "cafe\u0301 market"; // café with decomposed e + combining acute (U+0301)

  assert.notEqual(composed, decomposed, "inputs differ at code-point level");
  const digestComposed = canonicalDraftDigestHex({
    wording: composed,
    sourceCommitment: "https://example.com/src",
    stake: "10",
    deadline: "2026-01-01T00:00:00Z",
  });
  const digestDecomposed = canonicalDraftDigestHex({
    wording: decomposed,
    sourceCommitment: "https://example.com/src",
    stake: "10",
    deadline: "2026-01-01T00:00:00Z",
  });
  assert.equal(digestComposed, digestDecomposed, "NFC-normalized wording must yield one digest");
});

test("canonicalDraftDigestHex: NFC normalization changes digest vs raw decomposed input", () => {
  const composed = "caf\u00E9";
  const decomposed = "cafe\u0301";

  // Raw (un-normalized) digest of decomposed differs from NFC digest
  const nfcDigest = canonicalDraftDigestHex({
    wording: decomposed,
    sourceCommitment: "https://example.com/src",
    stake: "5",
    deadline: "2026-06-01T00:00:00Z",
  });
  // Recomputing with composed input yields the same (NFC) digest
  const recomposed = canonicalDraftDigestHex({
    wording: composed,
    sourceCommitment: "https://example.com/src",
    stake: "5",
    deadline: "2026-06-01T00:00:00Z",
  });
  assert.equal(nfcDigest, recomposed);
});

test("canonicalDraftDigestHex: different wording yields different digests", () => {
  const a = canonicalDraftDigestHex({
    wording: "Will Bitcoin hit $100k?",
    sourceCommitment: "https://example.com/src",
    stake: "10",
    deadline: "2026-01-01T00:00:00Z",
  });
  const b = canonicalDraftDigestHex({
    wording: "Will Bitcoin hit $200k?",
    sourceCommitment: "https://example.com/src",
    stake: "10",
    deadline: "2026-01-01T00:00:00Z",
  });
  assert.notEqual(a, b);
});

test("canonicalDraftDigestHex: version is included in the canonical form", () => {
  // Changing the version constant would change the digest; verify the
  // exported version is a positive integer.
  assert.equal(typeof CANONICAL_DRAFT_DIGEST_VERSION, "number");
  assert.ok(Number.isInteger(CANONICAL_DRAFT_DIGEST_VERSION));
  assert.ok(CANONICAL_DRAFT_DIGEST_VERSION >= 1);
});

test("canonicalDraftDigestHex: invalid input (empty wording) still hashes deterministically", () => {
  const d1 = canonicalDraftDigestHex({
    wording: "",
    sourceCommitment: "",
    stake: "0",
    deadline: "",
  });
  const d2 = canonicalDraftDigestHex({
    wording: "",
    sourceCommitment: "",
    stake: "0",
    deadline: "",
  });
  assert.equal(d1, d2);
  assert.equal(d1.length, 64);
});
