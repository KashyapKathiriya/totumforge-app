/**
 * Page order for a folded booklet: each pair is one side of a sheet, left then right.
 * Null is a blank page added to reach a multiple of four.
 */
export function bookletOrder(total: number): (number | null)[] {
  const size = Math.ceil(total / 4) * 4;
  const page = (i: number) => (i < total ? i : null);
  const order: (number | null)[] = [];
  for (let low = 0, high = size - 1; low < high; low += 2, high -= 2) order.push(page(high), page(low), page(low + 1), page(high - 1));
  return order;
}
