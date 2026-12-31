import { ToolError } from "./contract";

const fail = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

const ANSI: Record<string, string> = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", v: "\v", e: "\x1b" };

/** Splits a command the way a POSIX shell does, without expanding anything. */
export function words(command: string): string[] {
  const out: string[] = [];
  let word: string | null = null;
  let i = 0;
  const unclosed = () => fail("A quote is never closed.", "Add the missing quote at the end of that value.");
  while (i < command.length) {
    const char = command[i];
    if (char === "'") {
      const end = command.indexOf("'", i + 1);
      if (end < 0) throw unclosed();
      word = (word ?? "") + command.slice(i + 1, end);
      i = end + 1;
    } else if (char === '"') {
      word ??= "";
      for (i++; command[i] !== '"'; i++) {
        if (i >= command.length) throw unclosed();
        if (command[i] === "\\" && '"\\$`\n'.includes(command[i + 1] ?? "x")) {
          if (command[++i] !== "\n") word += command[i];
        } else word += command[i];
      }
      i++;
    } else if (char === "$" && command[i + 1] === "'") {
      word ??= "";
      for (i += 2; command[i] !== "'"; i++) {
        if (i >= command.length) throw unclosed();
        if (command[i] !== "\\") word += command[i];
        else {
          // \xc3\xa9 and \303\251 are bytes, which together make one letter.
          const bytes = /(?:\\x[\da-fA-F]{1,2}|\\[0-7]{1,3})+/y;
          bytes.lastIndex = i;
          const run = bytes.exec(command)?.[0];
          const code = /^u([\da-fA-F]{1,4})/.exec(command.slice(i + 1, i + 6));
          if (run) {
            const numbers = run.split("\\").slice(1);
            word += new TextDecoder().decode(Uint8Array.from(numbers, (n) => (n[0] === "x" ? parseInt(n.slice(1), 16) : parseInt(n, 8))));
            i += run.length - 1;
          } else if (code) {
            word += String.fromCharCode(parseInt(code[1], 16));
            i += code[0].length;
          } else {
            const next = command[++i] ?? "";
            word += ANSI[next] ?? `\\${next}`;
          }
        }
      }
      i++;
    } else if (char === "\\") {
      const next = command[i + 1] ?? "";
      if (next === "\r" && command[i + 2] === "\n") i += 3;
      else {
        if (next !== "\n") word = (word ?? "") + next;
        i += 2;
      }
    } else if (/\s/.test(char)) {
      if (word !== null) out.push(word);
      word = null;
      i++;
    } else if (/[|;<>&]/.test(char)) {
      // The command ends here. What follows belongs to the shell.
      break;
    } else {
      word = (word ?? "") + char;
      i++;
    }
  }
  if (word !== null) out.push(word);
  return out;
}
