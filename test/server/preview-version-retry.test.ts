import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOURLY_RETRY_MS, parseSourceFailure, shouldBlockSourceFailure, writeSourceFailure } from "../../src/server/preview-version";

const SHA1 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const SHA2 = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

describe("preview-next hourly retry and 2-failure alert", () => {
  test("blocks webhook re-runs, retries on hourly check at most once an hour, and alerts after 2 failures in a row", () => {
    const dir = mkdtempSync(join(tmpdir(), "md3io-preview-retry-"));
    try {
      const marker = join(dir, ".md3io-next-material-failure");
      const t0 = 1_700_000_000_000;

      const f1 = writeSourceFailure(marker, SHA1, "material-source", "100", t0);
      expect(f1).toEqual({ count: 1, shouldAlert: false });

      const parsed1 = parseSourceFailure(`${SHA1}\tmaterial-source\t100\t1\t${t0}\n`);
      expect(shouldBlockSourceFailure(parsed1, SHA1, 100n, { allowHourlyRetry: false, nowMs: t0 + HOURLY_RETRY_MS + 1000 })).toBe("material-source");
      expect(shouldBlockSourceFailure(parsed1, SHA1, 100n, { allowHourlyRetry: true, nowMs: t0 + HOURLY_RETRY_MS - 1000 })).toBe("material-source");
      expect(shouldBlockSourceFailure(parsed1, SHA1, 100n, { allowHourlyRetry: true, nowMs: t0 + HOURLY_RETRY_MS })).toBe("");

      const f2 = writeSourceFailure(marker, SHA1, "material-source", "100", t0 + HOURLY_RETRY_MS);
      expect(f2).toEqual({ count: 2, shouldAlert: true });

      const f3 = writeSourceFailure(marker, SHA2, "material-source", "200", t0 + HOURLY_RETRY_MS + 5000);
      expect(f3).toEqual({ count: 1, shouldAlert: false });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
