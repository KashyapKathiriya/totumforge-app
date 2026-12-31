import { describe, expect, it } from "vitest";
import { codeFor, fromCsv, lockVault, newEntry, suggestPassword, unlockVault } from "@/engine/vault/vault";

describe("password vault", () => {
  it("seals the entries, and opens them only with the password", async () => {
    const bytes = await lockVault([newEntry({ title: "Mail", password: "hunter2-secret" })], "a long password");
    expect(new TextDecoder().decode(bytes)).not.toContain("hunter2");
    expect((await unlockVault(bytes, "a long password"))[0]).toMatchObject({ title: "Mail", password: "hunter2-secret" });
    await expect(unlockVault(bytes, "a wrong password")).rejects.toThrow("wrong");
  }, 30_000);

  it("makes sign-in codes as RFC 6238 gives them", async () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(await codeFor(secret, 59_000)).toEqual({ code: "287082", left: 1 });
    expect((await codeFor(`otpauth://totp/x?secret=${secret}&digits=8`, 59_000))!.code).toBe("94287082");
    expect(await codeFor("not base32 !")).toBeNull();
  });

  it("reads another manager's CSV and suggests strong passwords", () => {
    expect(fromCsv("name,url,username,password\nMail,https://m.test,a@b.co,pw1")[0]).toMatchObject({ title: "Mail", user: "a@b.co", password: "pw1" });
    expect(() => fromCsv("a,b\n1,2")).toThrow("password column");
    const made = suggestPassword();
    expect(made).toHaveLength(20);
    expect(made).toMatch(/\d/);
  });
});
