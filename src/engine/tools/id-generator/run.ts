import { sha3 } from "hash-wasm";
import { ToolError, type RunTool } from "../../core/contract";
import { randomBelow } from "../../core/random";
import { count, textOutput } from "../../core/text";

// The 64 characters of the nanoid library.
const URL_SAFE = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
const BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz";

const nanoid = (alphabet: string[], size: number) => Array.from({ length: size }, () => alphabet[randomBelow(alphabet.length)]).join("");

const noise = (size: number) => Array.from({ length: size }, () => BASE36[randomBelow(36)]).join("");

/** SHA3-512 written in base 36. The first character is dropped, as it is not evenly spread. */
const hash = async (text: string) =>
  BigInt(`0x${await sha3(text, 512)}`)
    .toString(36)
    .slice(1);

function objectIds(total: number): string[] {
  const random = [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, "0")).join("");
  let counter = randomBelow(2 ** 24);
  const time = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0");
  return Array.from({ length: total }, () => {
    counter = (counter + 1) % 2 ** 24;
    return time + random + counter.toString(16).padStart(6, "0");
  });
}

export const run: RunTool = async (_, options, context) => {
  const total = Number(options.count);
  let ids: string[];
  const facts = [count(total, "ID")];

  if (options.kind === "objectid") ids = objectIds(total);
  else if (options.kind === "cuid2") {
    const size = Number(options.length);
    // Stands for this browser tab, so that two machines are unlikely to make the same id.
    const fingerprint = (await hash(noise(32) + Object.keys(globalThis).join(""))).slice(0, 32);
    let counter = randomBelow(476_782_367);
    ids = [];
    for (let i = 0; i < total; i++) {
      context.signal.throwIfAborted();
      const letter = BASE36[10 + randomBelow(26)];
      const mixed = await hash(`${Date.now().toString(36)}${noise(size)}${(counter++).toString(36)}${fingerprint}`);
      ids.push(letter + mixed.slice(1, size));
    }
  } else {
    const alphabet = [...(String(options.alphabet) || URL_SAFE)];
    if (alphabet.length < 2 || alphabet.length > 256 || new Set(alphabet).size !== alphabet.length)
      throw new ToolError("invalid_input", "The alphabet needs 2 to 256 characters, each used once.", {
        fix: "Remove repeated characters, or empty the box to use the usual ones.",
      });
    const size = Number(options.size);
    ids = Array.from({ length: total }, () => nanoid(alphabet, size));
    facts.push(`${Math.floor(size * Math.log2(alphabet.length))} random bits each`);
  }
  return textOutput(ids.join("\n"), facts);
};
