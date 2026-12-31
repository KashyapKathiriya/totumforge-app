import type { EngineFile, Output, Sample } from "../../core/contract";
import { seal } from "../../core/seal";

const PASS = "correct horse battery staple";

const samples = async (): Promise<Sample[]> => {
  const sealed = await seal(new TextEncoder().encode("oak and ash"), "", PASS);
  const file = await seal(new Uint8Array([1, 2, 3]), "a.bin", PASS);
  const changed = sealed.slice();
  changed[changed.length - 1] ^= 1;
  const asFile = (bytes: Uint8Array<ArrayBuffer>): EngineFile => ({ name: "x.tfenc", blob: new Blob([bytes]) });
  const decrypt = { mode: "decrypt" };
  return [
    {
      name: "encrypts text to a file",
      inputs: { data: "oak", passphrase: PASS },
      expect: async (output: Output) => {
        if (output.kind !== "file" || !(await output.file.blob.text()).startsWith("TFENC1")) throw new Error("No header");
      },
    },
    { name: "decrypts text", inputs: { data: asFile(sealed), passphrase: PASS }, options: decrypt, expect: "oak and ash" },
    {
      name: "restores a file with its name",
      inputs: { data: asFile(file), passphrase: PASS },
      options: decrypt,
      expect: async (output: Output) => {
        if (output.kind !== "file" || output.file.name !== "a.bin" || output.file.blob.size !== 3) throw new Error("Wrong file");
      },
    },
    { name: "wrong passphrase", inputs: { data: asFile(sealed), passphrase: "wrong wrong" }, options: decrypt, error: "password_required" },
    { name: "changed file", inputs: { data: asFile(changed), passphrase: PASS }, options: decrypt, error: "password_required" },
    { name: "not ours", inputs: { data: "hello there", passphrase: PASS }, options: decrypt, error: "unsupported_format" },
    { name: "short passphrase", inputs: { data: "a", passphrase: "abc" }, error: "invalid_input" },
    { name: "no passphrase", inputs: { data: "a", passphrase: "" }, error: "password_required" },
    { name: "nothing", inputs: { data: "", passphrase: PASS }, error: "invalid_input" },
  ];
};
export default samples;
