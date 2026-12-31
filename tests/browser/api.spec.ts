import { createHash } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "./setup";

// One request here goes to a closed port on purpose, and browsers log that.
test.use({ refused: /localhost:65530|Could not connect|ERR_CONNECTION_REFUSED/ });

test("a request is written, sent, read, kept and listed in Files", async ({ page }) => {
  await page.goto("/edit/apiclient#f=new");
  await page.getByRole("button", { name: "Edit variables" }).click();
  await page.getByRole("button", { name: "New environment" }).click();
  await page.getByRole("textbox", { name: "Variable 1 name" }).fill("base");
  await page.getByRole("textbox", { name: "Variable 1 value" }).fill("http://localhost:3100");
  await page.getByRole("button", { name: "Done" }).click();

  await page.getByRole("textbox", { name: "Address" }).fill("{{base}}/request-worker.js");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".api-status")).toContainText("200");
  await expect(page.getByLabel("Response body")).toContainText("API client");
  await page.getByRole("button", { name: /^Headers \(\d+\)/ }).last().click();
  await expect(page.locator(".api-headers")).toContainText("connect-src http: https: ws: wss:");

  await page.getByRole("button", { name: "Import cURL" }).click();
  await page.getByRole("textbox", { name: "cURL command" }).fill("curl http://localhost:65530/nothing -H 'X-A: 1'");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".api-failed")).toContainText("could not read an answer");

  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/files");
  await page.getByRole("link", { name: "Untitled API collection" }).click();
  await expect(page.getByRole("navigation", { name: "Requests" })).toContainText("From cURL");
});

/** A WebSocket server that answers one short message with the same words. */
async function echo() {
  const server = createServer();
  server.on("upgrade", (request, socket) => {
    const accept = createHash("sha1").update(`${request.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.on("data", (frame: Buffer) => {
      // A close frame ends it. A text frame under 126 bytes comes masked.
      if ((frame[0]! & 0x0f) === 8) return socket.end(Buffer.from([0x88, 2, 0x03, 0xe8]));
      const length = frame[1]! & 0x7f;
      const text = Buffer.from(frame.subarray(6, 6 + length).map((byte, i) => byte ^ frame[2 + (i % 4)]!));
      socket.write(Buffer.concat([Buffer.from([0x81, length]), text]));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { url: `ws://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}

test("a WebSocket is opened, written to and closed", async ({ page }) => {
  const server = await echo();
  await page.goto("/tools/api-client");
  await page.getByRole("combobox", { name: "Method" }).click();
  await page.getByRole("option", { name: "WebSocket" }).click();
  await page.getByRole("textbox", { name: "Address" }).fill(server.url);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  const log = page.getByRole("list", { name: "Log" });
  await expect(log).toContainText("Connected");
  await page.getByRole("textbox", { name: "Message" }).fill("ping");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(log.getByRole("listitem").filter({ hasText: "Received" })).toContainText("ping");
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(log).toContainText("Closed (1000)");
  server.close();
});
