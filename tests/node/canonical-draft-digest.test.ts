import assert from "node:assert/strict";
import test from "node:test";

import {
  canonicalizeMarketDraft,
  computeMarketDraftDigest,
  isApprovedDraftUnchanged,
  MARKET_DRAFT_DIGEST_VERSION,
} from "../../lib/claimDrafts";

// ── NFC normalization in a versioned canonical draft digest ──────────

test("computeMarketDraftDigest: composed vs decomposed claimText yields the same digest", async () => {
  const composed = "caf\u00E9 market"; // composed é (U+00E9)
  const decomposed = "cafe\u0301 market"; // e + combining acute (U+0301)

  assert.notEqual(composed, decomposed, "inputs differ at code-point level");

  const fieldsComposed = {
    claimText: composed,
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  };
  const fieldsDecomposed = {
    claimText: decomposed,
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  };

  const digestComposed = await computeMarketDraftDigest(fieldsComposed);
  const digestDecomposed = await computeMarketDraftDigest(fieldsDecomposed);
  assert.equal(digestComposed, digestDecomposed, "NFC-normalized wording must yield one digest");
});

test("computeMarketDraftDigest: version is included in the canonical form", async () => {
  const digest = await computeMarketDraftDigest({
    claimText: "Will Bitcoin hit $100k?",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });
  assert.equal(typeof digest, "string");
  assert.equal(digest.length, 64);
  assert.ok(Number.isInteger(MARKET_DRAFT_DIGEST_VERSION));
  assert.ok(MARKET_DRAFT_DIGEST_VERSION >= 1);
});

test("computeMarketDraftDigest: different claimText yields different digests", async () => {
  const a = await computeMarketDraftDigest({
    claimText: "Will Bitcoin hit $100k?",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });
  const b = await computeMarketDraftDigest({
    claimText: "Will Bitcoin hit $200k?",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });
  assert.notEqual(a, b);
});

test("canonicalizeMarketDraft: NFC normalization produces identical canonical string", () => {
  const composed = "caf\u00E9";
  const decomposed = "cafe\u0301";

  const a = canonicalizeMarketDraft({
    claimText: composed,
    sourceUrl: "https://example.com/src",
    stake: 5,
    deadlineAt: "2026-06-01T00:00:00.000Z",
  });
  const b = canonicalizeMarketDraft({
    claimText: decomposed,
    sourceUrl: "https://example.com/src",
    stake: 5,
    deadlineAt: "2026-06-01T00:00:00.000Z",
  });
  assert.equal(a, b, "NFC normalization yields identical canonical string");
  assert.ok(a.includes('"version":1'), "canonical form includes version");
});

test("isApprovedDraftUnchanged: returns true for matching composed/decomposed wording", async () => {
  const approvedDigest = await computeMarketDraftDigest({
    claimText: "caf\u00E9 market",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });

  const unchanged = await isApprovedDraftUnchanged(approvedDigest, {
    claimText: "cafe\u0301 market",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });
  assert.equal(unchanged, true, "decomposed wording should match approved composed digest");
});

test("isApprovedDraftUnchanged: returns false when wording changes", async () => {
  const approvedDigest = await computeMarketDraftDigest({
    claimText: "Will Bitcoin hit $100k?",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });

  const changed = await isApprovedDraftUnchanged(approvedDigest, {
    claimText: "Will Bitcoin hit $200k?",
    sourceUrl: "https://example.com/src",
    stake: 10,
    deadlineAt: "2026-01-01T00:00:00.000Z",
  });
  assert.equal(changed, false);
});

test("canonicalizeMarketDraft: throws on invalid stake", () => {
  assert.throws(
    () =>
      canonicalizeMarketDraft({
        claimText: "test",
        sourceUrl: "https://example.com/src",
        stake: -1,
        deadlineAt: "2026-01-01T00:00:00.000Z",
      }),
    /stake must be a non-negative safe integer/,
  );
  assert.throws(
    () =>
      canonicalizeMarketDraft({
        claimText: "test",
        sourceUrl: "https://example.com/src",
        stake: 1.5,
        deadlineAt: "2026-01-01T00:00:00.000Z",
      }),
    /stake must be a non-negative safe integer/,
  );
});