import { describe, expect, it } from "vitest";
import { isSealed, openBackup, pack, remapRefs, sealBackup, unpack } from "@/engine/backup/container";
import { openBackupFile, packBackup, type Backup } from "@/visual/lib/backup";

const data = () => pack({ json: { manifest: { a: 1 } }, bytes: { "documents/x": new Uint8Array([1, 2, 3]) } });

describe("the .totum file", () => {
  it("packs and unpacks", () => {
    const parts = unpack(data());
    expect(parts.json.manifest).toEqual({ a: 1 });
    expect([...parts.bytes["documents/x"]!]).toEqual([1, 2, 3]);
  });
  it("seals in chunks, and refuses a wrong passphrase, a cut file and a changed one", async () => {
    const plain = data();
    const sealed = new Uint8Array(await (await sealBackup(plain, "correct horse", 50)).arrayBuffer());
    expect(isSealed(sealed)).toBe(true);
    expect(await openBackup(sealed, "correct horse", 50)).toEqual(plain);
    await expect(openBackup(sealed, "wrong horse", 50)).rejects.toThrow("passphrase");
    await expect(openBackup(sealed.slice(0, 39 + 66), "correct horse", 50)).rejects.toThrow();
    sealed[sealed.length - 1]! ^= 1;
    await expect(openBackup(sealed, "correct horse", 50)).rejects.toThrow("damaged");
  });
  it("points references at copies", () => {
    expect(remapRefs({ books: { old: { at: 1 } }, link: ["old", "older"] }, new Map([["old", "new"]]))).toEqual({ books: { new: { at: 1 } }, link: ["new", "older"] });
  });
  it("keeps files and documents, and leaves sharing links out unless sealed", async () => {
    const backup: Backup = {
      files: { folders: ["Work"], files: [{ id: "f1", kind: "latex", name: "Paper", folder: "Work", created: 1, updated: 2, size: 3, starred: false, content: { text: "x" } }] },
      documents: [{ info: { id: "d1", kind: "document", title: "Plan", updated: 1, role: "edit", synced: true, secret: "the-key" }, state: new Uint8Array([0, 0]) }],
    };
    const open = await openBackupFile(await packBackup(backup));
    expect(open.files).toEqual(backup.files);
    expect(open.documents![0]!.info.secret).toBeUndefined();
    const locked = await openBackupFile(await packBackup(backup, "correct horse"), "correct horse");
    expect(locked.documents![0]!.info.secret).toBe("the-key");
  });
  it("still opens the JSON exports of before", async () => {
    const old = new Blob([JSON.stringify({ app: "totumforge", version: 1, prefs: {} })]);
    expect(Object.keys(await openBackupFile(old))).toEqual(["prefs"]);
  });
});
