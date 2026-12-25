import { ToolError, type RunTool } from "../../core/contract";
import { isEngineFile, safeName } from "../../core/files";
import { makeSheet, rule, write } from "../../core/pdf-sheet";
import { MM, PAPER, pdfResult } from "../../core/pdf-tools";
import { count } from "../../core/text";
import { addressLines, amountOf, heading, isoDate, money, parseItems, percent, sums, table, totals, type Item } from "../../core/trade-doc";

/** A receipt printer roll is 80 mm wide. The page is made as long as the items need. */
const roll = (items: Item[]): [number, number] => [80 * MM, Math.min(14000, 360 + items.length * 40)];

export const run: RunTool = async (inputs, options, { signal }) => {
  const packing = options.kind === "packing";
  const currency = money(String(options.currency));
  const items = parseItems(String(inputs.items ?? ""), currency, !packing);
  const taxRate = packing ? 0 : percent(String(options.tax), "The tax");
  const number = String(inputs.number ?? "").trim();
  if (!number) throw new ToolError("invalid_input", "There is no number.", { fix: "Type a receipt or order number." });
  const date = isoDate(String(inputs.date ?? ""));
  const customer = addressLines(String(inputs.client ?? ""));
  if (packing && !customer.length) throw new ToolError("invalid_input", "Where is the parcel going?", { fix: "Type the name and address." });

  const small = !packing && options.paper === "roll";
  const paper = String(options.paper);
  const sheet = await makeSheet(small ? roll(items) : PAPER[paper === "roll" ? "a5" : paper], small ? 14 : 40, String(options.color));
  const title = packing ? "PACKING SLIP" : "RECEIPT";
  await heading(
    sheet,
    {
      title,
      sender: addressLines(String(options.sender)),
      logo: isEngineFile(inputs.logo) ? inputs.logo : undefined,
      details: [
        [packing ? "Order" : "Number", number],
        ["Date", date],
        ["Paid by", packing ? "" : String(options.method)],
      ],
    },
    small,
  );
  signal.throwIfAborted();
  const size = small ? 8.5 : 10;
  if (customer.length) {
    write(sheet, packing ? "Ship to" : "Received from", { font: sheet.bold, color: sheet.accent, size });
    customer.forEach((text) => write(sheet, text, { size: packing ? 12 : size }));
    sheet.y -= small ? 8 : 16;
  }

  let fact: string;
  if (packing) {
    table(
      sheet,
      [
        { title: "Item", share: 70 },
        { title: "Qty", share: 12, right: true },
        { title: "Packed", share: 18, right: true },
      ],
      items.map((item) => [item.name, String(item.quantity), "[   ]"]),
    );
    const units = items.reduce((sum, item) => sum + item.quantity, 0);
    fact = `${+units.toFixed(3)} to pack`;
    write(sheet, `Total quantity: ${+units.toFixed(3)}`, { font: sheet.bold, align: "right" });
  } else {
    table(
      sheet,
      [
        { title: "Item", share: small ? 40 : 52 },
        { title: "Qty", share: small ? 13 : 10, right: true },
        ...(small ? [] : [{ title: "Price", share: 18, right: true }]),
        { title: "Amount", share: small ? 30 : 20, right: true },
      ],
      items.map((item) => [item.name, String(item.quantity), ...(small ? [] : [currency.format(item.price)]), currency.format(amountOf(item))]),
      size,
    );
    const sum = totals(items, taxRate);
    const label = String(options.taxName).trim() || "Tax";
    sums(
      sheet,
      [
        ...(sum.taxes.length ? [["Subtotal", currency.format(sum.subtotal)] as [string, string]] : []),
        ...sum.taxes.map(({ rate, amount }): [string, string] => [`${label} ${rate}%`, currency.format(amount)]),
        [`Paid ${currency.code}`, currency.format(sum.total)],
      ],
      size,
      small ? 0.85 : 0.5,
    );
    fact = `Total ${currency.format(sum.total)}`;
  }
  const notes = String(inputs.notes ?? "").trim();
  if (notes) {
    sheet.y -= 8;
    rule(sheet);
    sheet.y -= 8;
    write(sheet, notes, { size, align: small ? "center" : "left" });
  }
  const file = `${packing ? "packing-slip" : "receipt"}-${safeName(number)}.pdf`;
  return pdfResult(sheet.pdf, file, [fact, count(items.length, "item")]);
};
