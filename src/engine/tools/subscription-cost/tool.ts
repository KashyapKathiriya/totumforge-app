import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "subscription-cost",
  ref: "CAL-21",
  name: "Subscription cost",
  description: "Add up subscriptions by month, year and group",
  category: "calculate",
  aliases: ["recurring costs", "monthly bills", "budget", "expenses"],
  layout: "transform",
  network: "none",
  inputs: [
    {
      id: "list",
      kind: "text",
      label: "Subscriptions",
      placeholder: "Name, price, period, category",
      sample:
        "Music, 10.99, monthly, Fun\nFilms, 15.49, monthly, Fun\nCloud storage, 99, yearly, Work\nGym, 35, monthly, Health\nDomain, 14, yearly, Work",
      format: "code",
    },
  ],
  options: [],
});
