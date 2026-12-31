import jsQR from "jsqr";
import { ToolError, type EngineFile, type RunTool } from "../../core/contract";
import { sniffFile } from "../../core/files";
import { makeCanvas, openImage } from "../../core/image";
import { textOutput } from "../../core/text";
import { base32, hotp } from "../../core/otp";

const invalid = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

async function readCode(file: EngineFile): Promise<string> {
  if ((await sniffFile(file.blob)) === "text/plain") return (await file.blob.slice(0, 5000).text()).trim();
  const image = await openImage(file);
  const factor = Math.min(1, 1600 / Math.max(image.width, image.height));
  const [width, height] = [Math.round(image.width * factor), Math.round(image.height * factor)];
  const [, context] = makeCanvas(width, height, file.name);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  image.close();
  const found = jsQR(context.getImageData(0, 0, width, height).data, width, height);
  if (!found) throw invalid("No QR code was found in the picture.", "Crop close around the code and try again.");
  return found.data;
}

export const run: RunTool = async (inputs, options) => {
  const text = typeof inputs.secret === "object" ? await readCode(inputs.secret as EngineFile) : String(inputs.secret ?? "").trim();
  if (!text) throw invalid("There is no secret yet.", "Paste a Base32 secret or an otpauth:// link, or open a picture of its QR code.");
  if (text.length > 2000) throw invalid("This is too long to be a secret.", "Paste only the secret or the link.");

  let secret = text;
  let type = String(options.type);
  let digits = Number(options.digits);
  let period = Number(options.period);
  let counter = Number(options.counter);
  let hash = String(options.algorithm);
  let account = "";
  if (/^otpauth:/i.test(text)) {
    // A link says everything itself, so it wins over the options.
    const url = URL.parse(text);
    if (!url || !/^(totp|hotp)$/i.test(url.hostname))
      throw invalid("This otpauth link cannot be read.", "It should start with otpauth://totp/ or otpauth://hotp/.");
    const get = (name: string) => url.searchParams.get(name);
    type = url.hostname.toLowerCase();
    secret = get("secret") ?? "";
    digits = Number(get("digits") ?? 6);
    period = Number(get("period") ?? 30);
    counter = Number(get("counter") ?? 0);
    hash = (get("algorithm") ?? "SHA1").toUpperCase().replace(/^SHA-?/, "SHA-");
    try {
      account = decodeURIComponent(url.pathname.slice(1));
    } catch {
      account = url.pathname.slice(1);
    }
    if (
      ![6, 7, 8].includes(digits) ||
      !Number.isInteger(period) ||
      period < 1 ||
      !Number.isSafeInteger(counter) ||
      counter < 0 ||
      !/^SHA-(1|256|512)$/.test(hash)
    )
      throw invalid("This link has settings that this tool does not know.", "Check digits, period, counter and algorithm.");
  }
  const key = base32(secret);
  const facts = [type.toUpperCase(), `${digits} digits`, hash, "Nothing is stored"];
  const head = account ? [`Account: ${account}`] : [];

  if (type === "hotp") {
    const codes = await Promise.all([0, 1, 2].map((i) => hotp(key, counter + i, digits, hash)));
    return textOutput([...head, `Code: ${codes[0]}   (counter ${counter})`, `Next: ${codes[1]}`, `Then: ${codes[2]}`].join("\n"), facts);
  }
  const written = String(options.time).trim();
  const seconds = written ? Number(written) : Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(seconds) || seconds < 0) throw invalid("The time is not a number of seconds.", "Leave it empty for the time now.");
  const step = Math.floor(seconds / period);
  const [before, now, next] = await Promise.all([step - 1, step, step + 1].map((s) => hotp(key, Math.max(0, s), digits, hash)));
  return textOutput(
    [...head, `Code: ${now}`, `Valid for ${period - (seconds % period)} more seconds`, `Previous: ${before}`, `Next: ${next}`].join("\n"),
    facts,
  );
};
