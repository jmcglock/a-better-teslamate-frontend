import { afterEach, describe, expect, it, vi } from "vitest";
import { cacheClear, cached } from "@/lib/cache";

afterEach(() => cacheClear());

describe("cache", () => {
  it("stores and returns", async () => {
    let n = 0;
    const a = await cached("k", 60_000, async () => {
      n += 1;
      return 42;
    });
    const b = await cached("k", 60_000, async () => {
      n += 1;
      return 99;
    });
    expect(a).toBe(42);
    expect(b).toBe(42);
    expect(n).toBe(1);
  });

  it("expires", async () => {
    await cached("x", -1, async () => "old");
    expect(await cached("x", 60_000, async () => "new")).toBe("new");
  });

  it("serves a stale value while refreshing once in the background", async () => {
    await cached("swr", -1, async () => "old");
    let n = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refresh = async () => {
      n += 1;
      await gate;
      return "new";
    };
    expect(await cached("swr", 60_000, refresh, { staleMs: 60_000 })).toBe("old");
    expect(await cached("swr", 60_000, refresh, { staleMs: 60_000 })).toBe("old");
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await cached("swr", 60_000, refresh, { staleMs: 60_000 })).toBe("new");
    expect(n).toBe(1);
  });

  it("keeps the stale value when a background refresh fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await cached("swr-fail", -1, async () => "old");
    const fail = async (): Promise<string> => {
      throw new Error("nope");
    };
    expect(await cached("swr-fail", 60_000, fail, { staleMs: 60_000 })).toBe("old");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await cached("swr-fail", 60_000, fail, { staleMs: 60_000 })).toBe("old");
    log.mockRestore();
  });

  it("joins in-flight calls", async () => {
    let n = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fn = async () => {
      n += 1;
      await gate;
      return "ok";
    };
    const a = cached("inflight", 60_000, fn);
    const b = cached("inflight", 60_000, fn);
    release();
    await expect(Promise.all([a, b])).resolves.toEqual(["ok", "ok"]);
    expect(n).toBe(1);
    expect(await cached("inflight", 60_000, async () => "later")).toBe("ok");
  });

  it("does not cache failures", async () => {
    let n = 0;
    await expect(
      cached("fail", 60_000, async () => {
        n += 1;
        throw new Error("nope");
      }),
    ).rejects.toThrow("nope");
    await expect(cached("fail", 60_000, async () => {
      n += 1;
      return 1;
    })).resolves.toBe(1);
    expect(n).toBe(2);
  });
});
