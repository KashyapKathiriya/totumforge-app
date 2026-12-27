import { ToolError, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

const LONGEST = 200_000;

const fail = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

const ANSI: Record<string, string> = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", v: "\v", e: "\x1b" };

/** Splits a command the way a POSIX shell does, without expanding anything. */
function words(command: string): string[] {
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

type Data = { text: string } | { file: string; strip: boolean; name?: string; encode?: boolean };
interface Part {
  name: string;
  value: string;
  file: boolean;
  type?: string;
  /** The name to send for a file, when it is not the one on disk. */
  filename?: string;
}
interface Request {
  url: string;
  method: string;
  headers: [string, string][];
  data: Data[];
  form: Part[];
  user?: [string, string];
  insecure: boolean;
  follow: boolean;
  timeout?: number;
  upload?: string;
  notes: string[];
}

const SHORT: Record<string, string> = {
  X: "request",
  H: "header",
  d: "data",
  F: "form",
  u: "user",
  A: "user-agent",
  e: "referer",
  b: "cookie",
  G: "get",
  I: "head",
  L: "location",
  k: "insecure",
  o: "output",
  m: "max-time",
  x: "proxy",
  T: "upload-file",
  c: "cookie-jar",
  w: "write-out",
  D: "dump-header",
  E: "cert",
  K: "config",
  r: "range",
  s: "silent",
  S: "show-error",
  v: "verbose",
  i: "include",
  f: "fail",
  O: "remote-name",
  g: "globoff",
  N: "no-buffer",
  J: "remote-header-name",
  n: "netrc",
  "#": "progress-bar",
};

/** Flags that take the next word. */
const VALUED = new Set(
  "request header data data-ascii data-raw data-binary data-urlencode json form form-string user user-agent referer cookie output max-time connect-timeout proxy upload-file cookie-jar write-out dump-header cert key cacert capath config range url oauth2-bearer retry retry-delay retry-max-time resolve connect-to limit-rate interface proxy-user unix-socket aws-sigv4 max-redirs ciphers pass".split(
    " ",
  ),
);

/** Flags that change nothing about the request. */
const QUIET = new Set(
  "silent show-error verbose include fail fail-with-body remote-name remote-header-name no-buffer progress-bar no-progress-meter output write-out dump-header cookie-jar compressed globoff location-trusted http1.1 http2 create-dirs".split(
    " ",
  ),
);

const encode = (text: string) =>
  encodeURIComponent(text)
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+");

function read(command: string): Request {
  const list = words(command.trim().replace(/^\$\s+/, ""));
  if (!/^(.*\/)?curl(\.exe)?$/i.test(list[0] ?? "")) throw fail("This is not a curl command.", "Start with curl, followed by the address.");
  const request: Request = { url: "", method: "", headers: [], data: [], form: [], insecure: false, follow: false, notes: [] };
  const urls: string[] = [];
  const ignored: string[] = [];
  let get = false;
  let head = false;
  let json = false;
  const removed = new Set<string>();
  const header = (name: string, value: string) => request.headers.push([name, value]);

  const apply = (flag: string, value: string) => {
    switch (flag) {
      case "request":
        request.method = value.toUpperCase();
        break;
      case "url":
        urls.push(value);
        break;
      case "header": {
        const colon = value.indexOf(":");
        if (value.startsWith("@")) request.notes.push(`Headers from the file ${value.slice(1)} are not included`);
        else if (colon > 0) {
          const rest = value.slice(colon + 1).trim();
          // "Name:" with nothing after it takes a header away.
          if (rest) header(value.slice(0, colon).trim(), rest);
          else removed.add(value.slice(0, colon).trim().toLowerCase());
        } else if (value.endsWith(";")) header(value.slice(0, -1), "");
        else throw fail(`The header “${value.slice(0, 40)}” has no colon.`, "Write headers as Name: value.");
        break;
      }
      case "data":
      case "data-ascii":
      case "data-binary":
      case "json":
        json ||= flag === "json";
        request.data.push(value.startsWith("@") ? { file: value.slice(1), strip: flag === "data" || flag === "data-ascii" } : { text: value });
        break;
      case "data-raw":
        request.data.push({ text: value });
        break;
      case "data-urlencode": {
        const found = /^([^=@]*)([=@])([\s\S]*)$/.exec(value);
        if (!found) request.data.push({ text: encode(value) });
        else if (found[2] === "=") request.data.push({ text: `${found[1] ? `${found[1]}=` : ""}${encode(found[3])}` });
        else request.data.push({ file: found[3], strip: false, name: found[1], encode: true });
        break;
      }
      case "form":
      case "form-string": {
        const equals = value.indexOf("=");
        if (equals < 1) throw fail(`The form field “${value.slice(0, 40)}” has no “=”.`, "Write fields as name=value or name=@file.");
        const name = value.slice(0, equals);
        let text = value.slice(equals + 1);
        const file = flag === "form" && /^[@<]/.test(text);
        let type: string | undefined;
        let filename: string | undefined;
        if (flag === "form") {
          const typed = /;type=([^;]+)/.exec(text);
          if (typed) type = typed[1];
          filename = /;filename=("(?:\\.|[^"\\])*"|[^;]+)/.exec(text)?.[1].replace(/^"(.*)"$/, "$1").replace(/\\(.)/g, "$1");
          text = text.replace(/;(type|filename|headers)=[^;]*/g, "");
        }
        request.form.push({ name, value: file ? text.slice(1).replace(/^"(.*)"$/, "$1") : text, file, type, filename });
        break;
      }
      case "user": {
        const colon = value.indexOf(":");
        if (colon < 0) request.notes.push("curl would ask for the secret part of -u. It is left empty");
        request.user = colon < 0 ? [value, ""] : [value.slice(0, colon), value.slice(colon + 1)];
        break;
      }
      case "oauth2-bearer":
        header("Authorization", `Bearer ${value}`);
        break;
      case "user-agent":
        header("User-Agent", value);
        break;
      case "referer":
        header("Referer", value.replace(/;auto$/, ""));
        break;
      case "range":
        header("Range", `bytes=${value}`);
        break;
      case "cookie":
        if (value.includes("=")) header("Cookie", value);
        else request.notes.push(`Cookies from the file ${value} are not included`);
        break;
      case "get":
        get = true;
        break;
      case "head":
        head = true;
        break;
      case "location":
      case "location-trusted":
        request.follow = true;
        break;
      case "insecure":
        request.insecure = true;
        break;
      case "max-time":
        if (Number(value) > 0) request.timeout = Number(value);
        break;
      case "upload-file":
        request.upload = value;
        break;
      default:
        if (!QUIET.has(flag)) ignored.push(`--${flag}`);
    }
  };

  for (let i = 1; i < list.length; i++) {
    const word = list[i];
    const next = (flag: string) => {
      if (++i >= list.length) throw fail(`${flag} needs a value after it.`, "Add the value, or remove the flag.");
      return list[i];
    };
    if (word.startsWith("--") && word.length > 2) {
      const flag = word.slice(2);
      apply(flag, VALUED.has(flag) ? next(word) : "");
    } else if (word.startsWith("-") && word.length > 1) {
      // Short flags can be run together, as in -sSL or -XPOST.
      for (let j = 1; j < word.length; j++) {
        const flag = SHORT[word[j]];
        if (!flag) {
          ignored.push(`-${word[j]}`);
          continue;
        }
        if (!VALUED.has(flag)) apply(flag, "");
        else {
          apply(flag, j + 1 < word.length ? word.slice(j + 1) : next(`-${word[j]}`));
          break;
        }
      }
    } else urls.push(word);
  }

  if (!urls.length) throw fail("There is no address in this command.", "Add the address, such as https://example.com.");
  if (urls.length > 1) throw fail("There is more than one address.", "Keep one, and check that values with spaces are quoted.");
  request.url = /^[a-z][a-z\d+.-]*:\/\//i.test(urls[0]) ? urls[0] : `http://${urls[0]}`;
  if (request.data.length && request.form.length) throw fail("curl cannot send both -d and -F.", "Keep one of the two.");

  // A header that was taken away is not put back.
  if (removed.has("authorization")) delete request.user;
  const has = (name: string) => removed.has(name.toLowerCase()) || request.headers.some(([n]) => n.toLowerCase() === name.toLowerCase());
  if (get && request.data.length) {
    if (request.data.some((d) => "file" in d)) throw fail("-G with data from a file cannot be converted.", "Put the values in the command instead.");
    const [address, hash] = request.url.split(/#(.*)/s);
    const query = request.data.map((d) => ("text" in d ? d.text : "")).join("&");
    request.url = `${address}${address.includes("?") ? "&" : "?"}${query}${hash === undefined ? "" : `#${hash}`}`;
    request.data = [];
  }
  if (json) {
    if (!has("Content-Type")) header("Content-Type", "application/json");
    if (!has("Accept")) header("Accept", "application/json");
  } else if (request.data.length && !has("Content-Type")) header("Content-Type", "application/x-www-form-urlencoded");
  // The library writes its own, with the boundary.
  if (request.form.length) request.headers = request.headers.filter(([n, v]) => !(n.toLowerCase() === "content-type" && /^multipart\//i.test(v)));
  request.method ||= head ? "HEAD" : request.upload ? "PUT" : request.data.length || request.form.length ? "POST" : "GET";
  if (ignored.length) request.notes.push(`Not converted: ${[...new Set(ignored)].join(" ")}`);
  return request;
}

const q = (text: string) => JSON.stringify(text);
const sentName = (part: Part) => part.filename ?? part.value.split(/[\\/]/).pop()!;
const isAscii = (text: string) => /^[\x20-\x7e]*$/.test(text);

/** One header of each name, for the languages that take a plain map. */
function merged(headers: [string, string][]): [string, string][] {
  const map = new Map<string, [string, string]>();
  for (const [name, value] of headers) {
    const key = name.toLowerCase();
    const before = map.get(key);
    map.set(key, before ? [before[0], `${before[1]}${key === "cookie" ? "; " : ", "}${value}`] : [name, value]);
  }
  return [...map.values()];
}

/** curl joins several -d values with "&". --json joins them with nothing, which is the same for one. */
const jsonJoin = (r: Request) => (r.headers.some(([, v]) => v === "application/json") && r.data.length > 1 ? "" : "&");

function scriptBody(r: Request, imports: Set<string>, setup: string[]): string | null {
  const readFile = (path: string, encoding = "") => {
    imports.add('import { readFile } from "node:fs/promises";');
    return `await readFile(${q(path === "-" ? "/dev/stdin" : path)}${encoding})`;
  };
  if (r.upload) return readFile(r.upload);
  if (r.form.length) {
    setup.push("const form = new FormData();");
    for (const part of r.form)
      setup.push(
        part.file
          ? `form.append(${q(part.name)}, new Blob([${readFile(part.value)}]${part.type ? `, { type: ${q(part.type)} }` : ""}), ${q(sentName(part))});`
          : `form.append(${q(part.name)}, ${q(part.value)});`,
      );
    return "form";
  }
  if (!r.data.length) return null;
  const pieces = r.data.map((d) => {
    if ("text" in d) return q(d.text);
    const content = readFile(d.file, ', "utf8"');
    if (d.encode) return `${d.name ? `${q(`${d.name}=`)} + ` : ""}encodeURIComponent(${content})`;
    return d.strip ? `(${content}).replace(/[\\r\\n]/g, "")` : content;
  });
  return pieces.join(` + ${q(jsonJoin(r))} + `);
}

const object = (rows: [string, string][], pad: string) =>
  `{\n${rows.map(([k, v]) => `${pad}  ${/^[A-Za-z_]\w*$/.test(k) ? k : q(k)}: ${v},`).join("\n")}\n${pad}}`;

function toFetch(r: Request) {
  const imports = new Set<string>();
  const setup: string[] = [];
  const headers = merged(r.headers).map(([k, v]): [string, string] => [k, q(v)]);
  if (r.user) {
    const pair = `${r.user[0]}:${r.user[1]}`;
    const value = isAscii(pair) ? `"Basic " + btoa(${q(pair)})` : `"Basic " + Buffer.from(${q(pair)}).toString("base64")`;
    headers.push(["Authorization", value]);
  }
  const body = scriptBody(r, imports, setup);
  const rows: [string, string][] = [];
  if (r.method !== "GET") rows.push(["method", q(r.method)]);
  if (headers.length) rows.push(["headers", object(headers, "  ")]);
  if (body) rows.push(["body", body]);
  if (r.timeout) rows.push(["signal", `AbortSignal.timeout(${Math.round(r.timeout * 1000)})`]);
  if (body && (r.method === "GET" || r.method === "HEAD"))
    setup.push(`// fetch refuses a body with ${r.method}. Use another library for this request.`);
  if (r.insecure) setup.push("// curl skipped the certificate check (-k). fetch has no setting for that.");
  const call = `const response = await fetch(${q(r.url)}${rows.length ? `, ${object(rows, "")}` : ""});`;
  const after = r.method === "HEAD" ? "console.log(response.status, response.headers);" : "console.log(response.status, await response.text());";
  return [[...imports].join("\n"), setup.join("\n"), `${call}\n${after}`].filter(Boolean).join("\n\n");
}

function toAxios(r: Request) {
  const imports = new Set(['import axios from "axios";']);
  const setup: string[] = [];
  const headers = merged(r.headers).map(([k, v]): [string, string] => [k, q(v)]);
  const body = scriptBody(r, imports, setup);
  const rows: [string, string][] = [
    ["method", q(r.method.toLowerCase())],
    ["url", q(r.url)],
  ];
  if (headers.length) rows.push(["headers", object(headers, "  ")]);
  if (r.user)
    rows.push([
      "auth",
      object(
        [
          ["username", q(r.user[0])],
          ["password", q(r.user[1])],
        ],
        "  ",
      ),
    ]);
  if (body) rows.push(["data", body]);
  if (r.timeout) rows.push(["timeout", String(Math.round(r.timeout * 1000))]);
  if (!r.follow) rows.push(["maxRedirects", "0"]);
  if (r.insecure) {
    imports.add('import https from "node:https";');
    rows.push(["httpsAgent", "new https.Agent({ rejectUnauthorized: false })"]);
  }
  // Without this, axios throws on 4xx and 5xx, where curl just shows the answer.
  rows.push(["validateStatus", "() => true"]);
  const call = `const response = await axios(${object(rows, "")});`;
  return [[...imports].join("\n"), setup.join("\n"), `${call}\nconsole.log(response.status, response.data);`].filter(Boolean).join("\n\n");
}

function toPython(r: Request) {
  const setup: string[] = [];
  const args = [q(r.method), q(r.url)];
  const stdlib: string[] = [];
  const headers = merged(r.headers);
  if (headers.length) {
    setup.push(`headers = {\n${headers.map(([k, v]) => `    ${q(k)}: ${q(v)},`).join("\n")}\n}`);
    args.push("headers=headers");
  }
  const readFile = (path: string) => (path === "-" ? "sys.stdin.buffer.read()" : `open(${q(path)}, "rb").read()`);
  let usesStdin = r.upload === "-";
  if (r.upload) args.push(`data=${readFile(r.upload)}`);
  else if (r.form.length) {
    const rows = r.form.map((part) => {
      if (!part.file) return `    (${q(part.name)}, (None, ${q(part.value)})),`;
      const name = q(sentName(part));
      return `    (${q(part.name)}, (${name}, open(${q(part.value)}, "rb")${part.type ? `, ${q(part.type)}` : ""})),`;
    });
    setup.push(`files = [\n${rows.join("\n")}\n]`);
    args.push("files=files");
  } else if (r.data.length) {
    let needsQuote = false;
    const pieces = r.data.map((d) => {
      if ("text" in d) return isAscii(d.text.replace(/[\r\n\t]/g, "")) ? q(d.text) : `${q(d.text)}.encode()`;
      usesStdin ||= d.file === "-";
      const content = readFile(d.file);
      if (d.encode) {
        needsQuote = true;
        return `${d.name ? `${q(`${d.name}=`)}.encode() + ` : ""}quote_plus(${content}).encode()`;
      }
      return d.strip ? `${content}.replace(b"\\r", b"").replace(b"\\n", b"")` : content;
    });
    const anyBytes = pieces.some((p) => !p.startsWith('"') || p.endsWith(".encode()"));
    const text = anyBytes ? pieces.map((p) => (p.startsWith('"') && !p.endsWith(".encode()") && !p.includes("+ ") ? `${p}.encode()` : p)) : pieces;
    setup.push(`data = ${text.join(` + ${anyBytes ? "b" : ""}${q(jsonJoin(r))} + `)}`);
    if (needsQuote) stdlib.push("from urllib.parse import quote_plus");
    args.push("data=data");
  }
  if (r.user) args.push(`auth=(${q(r.user[0])}, ${q(r.user[1])})`);
  if (r.timeout) args.push(`timeout=${r.timeout}`);
  if (r.insecure) args.push("verify=False");
  if (!r.follow && r.method !== "HEAD") args.push("allow_redirects=False");
  if (r.follow && r.method === "HEAD") args.push("allow_redirects=True");
  const one = `response = requests.request(${args.join(", ")})`;
  const call = one.length <= 100 ? one : `response = requests.request(\n${args.map((a) => `    ${a},`).join("\n")}\n)`;
  if (usesStdin) stdlib.unshift("import sys");
  const imports = [stdlib.join("\n"), "import requests"].filter(Boolean).join("\n\n");
  return [imports, ...setup, `${call}\nprint(response.status_code, response.text)`].join("\n\n");
}

function toGo(r: Request) {
  const imports = new Set(["fmt", "io", "net/http"]);
  const setup: string[] = [];
  const check = "if err != nil {\n\t\tpanic(err)\n\t}";
  let files = 0;
  const readFile = (path: string) => {
    imports.add("os");
    const name = `file${++files}`;
    setup.push(path === "-" ? `${name}, err := io.ReadAll(os.Stdin)\n\t${check}` : `${name}, err := os.ReadFile(${q(path)})\n\t${check}`);
    return name;
  };
  let body = "nil";
  let multipart = false;
  if (r.upload) {
    imports.add("bytes");
    body = `bytes.NewReader(${readFile(r.upload)})`;
  } else if (r.form.length) {
    imports.add("bytes").add("mime/multipart");
    multipart = true;
    setup.push("body := &bytes.Buffer{}\n\tform := multipart.NewWriter(body)");
    r.form.forEach((part, i) => {
      if (!part.file) return setup.push(`form.WriteField(${q(part.name)}, ${q(part.value)})`);
      const content = readFile(part.value);
      const name = q(sentName(part));
      if (!part.type)
        return setup.push(`part${i + 1}, err := form.CreateFormFile(${q(part.name)}, ${name})\n\t${check}\n\tpart${i + 1}.Write(${content})`);
      imports.add("net/textproto");
      const disposition = `form-data; name="${part.name}"; filename="${sentName(part).replace(/["\\]/g, "\\$&")}"`;
      return setup.push(
        `part${i + 1}, err := form.CreatePart(textproto.MIMEHeader{\n\t\t"Content-Disposition": {${q(disposition)}},\n\t\t"Content-Type":        {${q(part.type)}},\n\t})\n\t${check}\n\tpart${i + 1}.Write(${content})`,
      );
    });
    setup.push("form.Close()");
    body = "body";
  } else if (r.data.length) {
    imports.add("strings");
    const pieces = r.data.map((d) => {
      if ("text" in d) return q(d.text);
      const content = `string(${readFile(d.file)})`;
      if (d.encode) {
        imports.add("net/url");
        return `${d.name ? `${q(`${d.name}=`)} + ` : ""}url.QueryEscape(${content})`;
      }
      return d.strip ? `strings.NewReplacer("\\r", "", "\\n", "").Replace(${content})` : content;
    });
    body = `strings.NewReader(${pieces.join(` + ${q(jsonJoin(r))} + `)})`;
  }
  setup.push(`req, err := http.NewRequest(${q(r.method)}, ${q(r.url)}, ${body})\n\t${check}`);
  for (const [name, value] of r.headers)
    setup.push(name.toLowerCase() === "host" ? `req.Host = ${q(value)}` : `req.Header.Add(${q(name)}, ${q(value)})`);
  if (multipart) setup.push('req.Header.Set("Content-Type", form.FormDataContentType())');
  if (r.user) setup.push(`req.SetBasicAuth(${q(r.user[0])}, ${q(r.user[1])})`);

  const client: string[] = [];
  if (r.timeout) {
    imports.add("time");
    client.push(`Timeout:${r.insecure ? "   " : " "}${Math.round(r.timeout * 1000)} * time.Millisecond,`);
  }
  if (r.insecure) {
    imports.add("crypto/tls");
    client.push("Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}},");
  }
  if (!r.follow) client.push("CheckRedirect: func(*http.Request, []*http.Request) error {\n\t\t\treturn http.ErrUseLastResponse\n\t\t},");
  setup.push(`client := &http.Client{${client.length ? `\n\t\t${client.join("\n\t\t")}\n\t` : ""}}`);
  setup.push(`res, err := client.Do(req)\n\t${check}\n\tdefer res.Body.Close()`);
  setup.push(`answer, err := io.ReadAll(res.Body)\n\t${check}\n\tfmt.Println(res.Status, string(answer))`);
  const list = [...imports]
    .sort()
    .map((name) => `\t${q(name)}`)
    .join("\n");
  return `package main\n\nimport (\n${list}\n)\n\nfunc main() {\n\t${setup.join("\n\t")}\n}\n`;
}

const WRITERS: Record<string, (request: Request) => string> = { fetch: toFetch, axios: toAxios, python: toPython, go: toGo };

export const run: RunTool = (inputs, options) => {
  const command = String(inputs.command ?? "");
  if (command.length > LONGEST)
    throw new ToolError("too_large", "The command is longer than 200,000 characters.", { fix: "Shorten the data in it." });
  const request = read(command);
  const facts = [request.method, count(request.headers.length + (request.user ? 1 : 0), "header"), ...request.notes];
  if (options.target === "fetch" && !request.follow) facts.push("fetch follows redirects, curl does only with -L");
  return textOutput(WRITERS[String(options.target)](request), facts);
};
