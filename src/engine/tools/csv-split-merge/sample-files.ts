const file = (name: string, text: string) => ({ name, blob: new Blob([text], { type: "text/plain" }) });

export const sampleFiles = async () => [
  file("orders-march.csv", "order,city,total\n1001,Leeds,42.50\n1002,York,9.00\n1003,Leeds,13.20\n"),
  file("orders-april.csv", "order,total,city\n1004,77.00,Hull\n1005,8.40,York\n"),
];
