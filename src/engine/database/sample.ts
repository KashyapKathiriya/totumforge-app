export const SAMPLE_SQL = `-- A small shop. Press Run, then change the query.
CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, month TEXT, item TEXT, quantity INTEGER, price REAL);

DELETE FROM orders;
INSERT INTO orders (month, item, quantity, price) VALUES
  ('2026-01', 'Shelf', 4, 45.00),
  ('2026-01', 'Stool', 2, 60.00),
  ('2026-02', 'Shelf', 7, 45.00),
  ('2026-02', 'Table', 1, 240.00),
  ('2026-03', 'Stool', 5, 60.00),
  ('2026-03', 'Table', 2, 240.00);

SELECT month, sum(quantity * price) AS revenue
FROM orders
GROUP BY month
ORDER BY month;
`;
