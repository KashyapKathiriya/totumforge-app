import { createServer, type Server } from "node:http";
import { expect, open, test } from "./setup";

/** Stands in for a model server on this computer. It remembers what reached it. */
let server: Server;
let address = "";
const seen: { path: string; key: string; body: string }[] = [];

test.beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
    if (request.method === "OPTIONS") return void response.writeHead(204).end();
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      seen.push({ path: request.url!, key: request.headers.authorization ?? "", body });
      if (request.url === "/v1/models") {
        response.writeHead(200, { "Content-Type": "application/json" });
        return response.end(JSON.stringify({ data: [{ id: "stand-in" }] }));
      }
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      for (const content of ["Measure ", "twice, ", "cut once."])
        response.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      response.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((done) => server.listen(0, "localhost", done));
  address = `http://localhost:${(server.address() as { port: number }).port}/v1`;
});
test.afterAll(() => void server.close());

// The browser reports the request that the page is not allowed to make, which the test makes on purpose.
test.use({ refused: /Content.Security.Policy|Refused to connect|Failed to load resource/ });

test("an AI tool sends nothing until the user agrees, and only its worker can reach the model", async ({ page }) => {
  seen.length = 0;
  await open(page, "/tools/translate-text");
  await page.getByRole("textbox", { name: "Address" }).fill(address);
  await page.getByLabel("API key, if it needs one").fill("secret-key");
  expect(seen).toEqual([]);
  await page.getByRole("button", { name: "Test connection" }).click();
  await expect(page.getByText("Connected. 1 model found.")).toBeVisible();
  await page.getByRole("button", { name: "Save connection" }).click();

  await page.getByRole("button", { name: "Try a sample" }).click();
  await expect(page.getByRole("button", { name: "Translate" })).toBeDisabled();
  expect(seen.map((request) => request.path)).toEqual(["/v1/models"]);

  await page.getByRole("button", { name: "I understand, continue" }).click();
  await page.getByRole("button", { name: "Translate" }).click();
  await expect(page.getByRole("region", { name: "Output" })).toHaveText("Measure twice, cut once.");
  expect(seen.at(-1)).toMatchObject({ path: "/v1/chat/completions", key: "Bearer secret-key" });
  expect(seen.at(-1)!.body).toContain("Mesurez");

  // The page itself still cannot send anything to another address.
  const before = seen.length;
  const reached = await page.evaluate(
    (url) =>
      fetch(`${url}/models`).then(
        () => "reached",
        () => "blocked",
      ),
    address,
  );
  expect(reached).toBe("blocked");
  expect(seen).toHaveLength(before);

  await page.goto("/tools/model-chat");
  await page.getByRole("textbox", { name: "Message" }).fill("A motto, please");
  await page.getByRole("textbox", { name: "Message" }).press("Enter");
  await expect(page.getByRole("log", { name: "Chat" })).toContainText("Measure twice, cut once.");
});
