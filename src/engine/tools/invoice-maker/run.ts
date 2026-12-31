import { ToolError, type RunTool } from "../../core/contract";
import { isEngineFile, safeName } from "../../core/files";
import { makeSheet, write } from "../../core/pdf-sheet";
import { PAPER, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { addressLines, amountOf, heading, isoDate, money, parseItems, percent, sums, table, totals } from "../../core/trade-doc";

export const run: RunTool = async (inputs, options, { signal }) => {
  const quote = options.kind === "quote";
  const what = quote ? "quote" : "invoice";
  const currency = money(String(options.currency));
  const items = parseItems(String(inputs.items ?? ""), currency);
  const taxRate = percent(String(options.tax), "The tax");
  const discountRate = percent(String(options.discount), "The discount");
  const client = addressLines(String(inputs.client ?? ""));
  if (!client.length) throw new ToolError("invalid_input", `Who is the ${what} for?`, { fix: "Type the customer's name, then the address." });
  const number = String(inputs.number ?? "").trim();
  if (!number) throw new ToolError("invalid_input", `The ${what} has no number.`, { fix: "Type one, such as INV-2027-001." });
  const date = isoDate(String(inputs.date ?? ""));
  const dueText = String(inputs.due ?? "").trim();
  const due = dueText ? isoDate(dueText) : "";
  if (due && due < date) throw new ToolError("invalid_input", quote ? "The quote stops being valid before its date." : "The due date is before the invoice date.", { fix: "Choose a later date." });

  const sheet = await makeSheet(PAPER[String(options.paper)], 48, String(options.color));
  await heading(sheet, {
    title: quote ? "QUOTE" : "INVOICE",
    sender: addressLines(String(options.sender)),
    logo: isEngineFile(inputs.logo) ? inputs.logo : undefined,
    details: [
      ["Number", number],
      ["Date", date],
      [quote ? "Valid until" : "Due", due],
    ],
  });
  signal.throwIfAborted();
  write(sheet, quote ? "Quote for" : "Bill to", { font: sheet.bold, color: sheet.accent });
  client.forEach((text) => write(sheet, text, { width: sheet.room * 0.6 }));
  sheet.y -= 16;

  const sum = totals(items, taxRate, discountRate);
  const taxed = items.some((item) => (item.tax ?? taxRate) !== taxRate);
  table(
    sheet,
    [
      { title: "Description", share: 46 },
      { title: "Qty", share: 10, right: true },
      { title: "Price", share: 18, right: true },
      ...(taxed ? [{ title: "Tax", share: 9, right: true }] : []),
      { title: "Amount", share: 18, right: true },
    ],
    items.map((item) => [
      item.name,
      String(item.quantity),
      currency.unit(item.price),
      ...(taxed ? [`${item.tax ?? taxRate}%`] : []),
      currency.format(amountOf(item)),
    ]),
  );
  sheet.y -= 4;
  const label = String(options.taxName).trim() || "Tax";
  sums(sheet, [
    ["Subtotal", currency.format(sum.subtotal)],
    ...(sum.discount ? [[`Discount ${discountRate}%`, currency.format(-sum.discount)] as [string, string]] : []),
    ...sum.taxes.map(({ rate, amount }): [string, string] => [`${label} ${rate}%`, currency.format(amount)]),
    [`Total ${currency.code}`, currency.format(sum.total)],
  ]);
  const notes = String(inputs.notes ?? "").trim();
  if (notes) {
    sheet.y -= 14;
    sheet.need(40);
    write(sheet, "Notes", { font: sheet.bold, color: sheet.accent });
    write(sheet, notes);
  }
  return pdfResult(sheet.pdf, `${safeName(number)}.pdf`, [`Total ${currency.format(sum.total)}`, count(items.length, "item")]);
};
