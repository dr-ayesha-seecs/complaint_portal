import fs from "fs";
import path from "path";
import { beforeAll, describe, expect, it } from "vitest";
import { LOCKOUT_MESSAGE } from "../src/lib/rate-limit";
import { inspectFile } from "../src/lib/files";

const dbPath = path.join(process.cwd(), "data", "vitest-ratelimit.db");

beforeAll(async () => {
  process.env.TURSO_DATABASE_URL = `file:${dbPath}`;
  const { resetClient } = await import("../src/lib/db");
  await resetClient();
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(dbPath + suffix, { force: true });
});

async function statusOf(promise: Promise<unknown>): Promise<number> {
  try {
    await promise;
    return 200;
  } catch (error) {
    return (error as { status?: number }).status ?? 500;
  }
}

describe("public submission rate limits", () => {
  it("allows 5 invalid complaint attempts per IP per hour, then locks out with a message, without creating complaints", async () => {
    const { submitComplaint } = await import("../src/lib/complaints");
    const { getClient } = await import("../src/lib/db");
    const ctx = { ip: "192.0.2.10", appUrl: "http://localhost:3000" };
    for (let i = 0; i < 5; i += 1) {
      expect(await statusOf(submitComplaint({}, [], ctx))).toBe(400);
    }
    let message = "";
    try {
      await submitComplaint({}, [], ctx);
    } catch (error) {
      message = (error as Error).message;
      expect((error as { status?: number }).status).toBe(429);
    }
    expect(message).toBe(LOCKOUT_MESSAGE);
    // Another IP is not affected.
    expect(await statusOf(submitComplaint({}, [], { ...ctx, ip: "192.0.2.11" }))).toBe(400);
    const count = await getClient().execute("SELECT COUNT(*) AS n FROM complaints");
    expect(Number(count.rows[0]?.n)).toBe(0);
  });

  it("allows 5 invalid feedback attempts per IP per hour, then locks out", async () => {
    const { submitFeedback } = await import("../src/lib/feedback");
    const ctx = { ip: "192.0.2.20", appUrl: "http://localhost:3000" };
    for (let i = 0; i < 5; i += 1) {
      expect(await statusOf(submitFeedback({}, ctx))).toBe(400);
    }
    expect(await statusOf(submitFeedback({}, ctx))).toBe(429);
  });

  it("limits tracking lookups per IP", async () => {
    const { trackComplaint } = await import("../src/lib/complaints");
    for (let i = 0; i < 12; i += 1) {
      expect(await statusOf(trackComplaint("MNS-2026-AAAAAAAA", "wrong", "192.0.2.30"))).toBe(404);
    }
    expect(await statusOf(trackComplaint("MNS-2026-AAAAAAAA", "wrong", "192.0.2.30"))).toBe(429);
  });

  it("limits login attempts per IP", async () => {
    const { POST } = await import("../src/app/api/auth/login/route");
    const login = () =>
      POST(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": "192.0.2.40", host: "localhost:3000" },
          body: JSON.stringify({ email: "nobody.ratelimit@mnsuam.invalid", password: "WrongPassword_99" }),
        }),
      );
    const seen: number[] = [];
    for (let i = 0; i < 12; i += 1) seen.push((await login()).status);
    expect(seen.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(seen[11]).toBe(429);
    const last = await login();
    expect((await last.json()).error).toBe(LOCKOUT_MESSAGE);
  });
});

describe("attachment file names", () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  it("rejects path separators and parent-directory references", () => {
    for (const name of ["../../../../probe.jpg", "../probe.jpg", "..\\probe.jpg", "public/probe.jpg", "/etc/passwd.jpg", "a..b.jpg", "x\u0000.jpg"]) {
      expect(() => inspectFile(name, jpg), name).toThrow(/file name is not allowed/);
    }
  });
  it("still accepts ordinary names", () => {
    expect(inspectFile("evidence photo.jpg", jpg).filename).toBe("evidence photo.jpg");
    expect(inspectFile("scan.v2.jpg", jpg).mime).toBe("image/jpeg");
  });
});
