import { ToolError, type InputValues, type RunTool } from "../../core/contract";
import { count, textOutput } from "../../core/text";

type Data = Record<string, unknown>;
const bad = (message: string, fix: string) => new ToolError("invalid_input", message, { fix });

export const run: RunTool = (inputs: InputValues, options) => {
  const value = (id: string) => String(inputs[id] ?? "").trim();
  const need = (id: string, label: string) => {
    if (!value(id)) throw bad(`${label} is missing.`, `Fill in ${label.toLowerCase()}.`);
    return value(id);
  };
  const url = (id: string, label: string, text = value(id)) => {
    if (!text) return undefined;
    try {
      if (/^https?:\/\//i.test(text) && new URL(text).hostname) return text;
    } catch {}
    throw bad(`${label} is not a full web address.`, "Start it with https://, for example https://example.com/page.");
  };
  const date = (id: string, label: string, text = value(id)) => {
    if (!text) return undefined;
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(text);
    const day = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (!day || day.getUTCMonth() !== +m![2] - 1 || day.getUTCDate() !== +m![3])
      throw bad(`${label} is not a date.`, "Write it as 2026-03-09, or 2026-03-09T19:30+01:00.");
    return text;
  };
  const number = (id: string, label: string) => {
    const text = value(id);
    if (!text) return undefined;
    if (!/^\d+(\.\d+)?$/.test(text)) throw bad(`${label} is not a number.`, "Use digits with a dot for decimals, such as 24.50.");
    return text;
  };
  const list = (id: string) =>
    value(id)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  const pairs = (id: string, label: string) =>
    list(id).map((line, i) => {
      const at = line.indexOf("|");
      const [left, right] = [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      if (at < 0 || !left || !right) throw bad(`Line ${i + 1} of ${label} needs two parts.`, "Write the two parts with | between them.");
      return [left, right] as const;
    });

  const type = String(options.type);
  const data: Data = { "@context": "https://schema.org", "@type": type };
  /** Properties that search engines recommend, in the words shown to the user. */
  const recommended: [string, unknown][] = [];
  const set = (key: string, item: unknown) => {
    if (item !== undefined && item !== "" && !(Array.isArray(item) && !item.length)) data[key] = item;
  };
  const extra = (label: string, key: string, item: unknown) => {
    recommended.push([label, item || undefined]);
    set(key, item);
  };

  if (type === "FAQPage") {
    const questions = pairs("questions", "Questions");
    if (!questions.length) throw bad("There are no questions.", "Write one question and answer on each line.");
    set(
      "mainEntity",
      questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
    );
  } else if (type === "BreadcrumbList") {
    const crumbs = pairs("crumbs", "Trail");
    if (crumbs.length < 2) throw bad("A trail needs at least two steps.", "Write one step on each line, as Name | address.");
    set(
      "itemListElement",
      crumbs.map(([name, link], i) => ({ "@type": "ListItem", position: i + 1, name, item: url("crumbs", `Address on line ${i + 1}`, link) })),
    );
  } else {
    const title = need("name", type === "Article" ? "Headline" : "Name");
    set(type === "Article" ? "headline" : "name", title);
    const image = url("image", "Image address");
    if (type === "Organization") {
      extra("web address", "url", url("url", "Web address"));
      extra("logo", "logo", image);
      set("description", value("description"));
      set(
        "sameAs",
        list("sameAs").map((link, i) => url("sameAs", `Profile on line ${i + 1}`, link)),
      );
    } else {
      set("description", value("description"));
      set("url", url("url", "Web address"));
    }
    if (type === "Article") {
      extra("image", "image", image);
      extra("publish date", "datePublished", date("date", "Publish date"));
      set("dateModified", date("endDate", "Changed date"));
      extra("author", "author", value("author") && { "@type": "Person", name: value("author") });
      if (title.length > 110) recommended.push(["a headline under 110 characters", undefined]);
    }
    if (type === "Product") {
      need("image", "Image address");
      set("image", image);
      set("brand", value("brand") && { "@type": "Brand", name: value("brand") });
      extra("SKU", "sku", value("sku"));
      const price = number("price", "Price");
      const currency = value("currency").toUpperCase();
      if (price) {
        if (!/^[A-Z]{3}$/.test(currency)) throw bad("A price needs a currency code.", "Use three letters such as EUR or USD.");
        set("offers", { "@type": "Offer", price, priceCurrency: currency, availability: `https://schema.org/${options.stock}` });
      }
      const rating = number("rating", "Rating");
      const reviews = number("reviews", "Number of ratings");
      if (rating || reviews) {
        if (!rating || !reviews || Number(rating) < 1 || Number(rating) > 5 || !/^[1-9]\d*$/.test(reviews))
          throw bad("A rating needs a score from 1 to 5 and a whole number of ratings.", "Fill in both, or neither.");
        set("aggregateRating", { "@type": "AggregateRating", ratingValue: rating, ratingCount: reviews });
      }
      if (!price && !rating) throw bad("A product needs a price or a rating to show in search.", "Fill in the price and currency.");
    }
    if (type === "Event" || type === "LocalBusiness") {
      const parts = {
        streetAddress: value("street"),
        addressLocality: value("city"),
        postalCode: value("postcode"),
        addressCountry: value("country"),
      };
      const present = Object.fromEntries(Object.entries(parts).filter(([, v]) => v));
      if (!Object.keys(present).length) throw bad("The address is missing.", "Fill in at least the street or the city.");
      const address = { "@type": "PostalAddress", ...present };
      extra("image", "image", image);
      if (type === "LocalBusiness") {
        set("address", address);
        extra("telephone", "telephone", value("telephone"));
        extra("opening hours", "openingHours", list("hours"));
        extra("price range", "priceRange", value("priceRange"));
      } else {
        const start = date("date", "Start date", need("date", "Start date"))!;
        const end = date("endDate", "End date");
        // A day without a time lasts until midnight, and only times that both name their zone can be compared across zones.
        const zoned = [start, end ?? ""].every((text) => /T.*(Z|[+-]\d\d:\d\d)$/.test(text));
        const length = start.includes("T") && end?.includes("T") ? 16 : 10;
        if (end && (zoned ? new Date(end) < new Date(start) : end.slice(0, length) < start.slice(0, length)))
          throw bad("The event ends before it starts.", "Check the two dates.");
        set("startDate", start);
        extra("end date", "endDate", end);
        set("location", { "@type": "Place", name: value("venue") || undefined, address });
      }
    }
    if (type === "Recipe") {
      need("image", "Image address");
      set("image", image);
      extra("author", "author", value("author") && { "@type": "Person", name: value("author") });
      extra("ingredients", "recipeIngredient", list("ingredients"));
      extra(
        "steps",
        "recipeInstructions",
        list("steps").map((text) => ({ "@type": "HowToStep", text })),
      );
      const minutes = number("minutes", "Total minutes");
      extra("total time", "totalTime", minutes && `PT${Math.round(Number(minutes))}M`);
    }
    if (type === "Person") {
      extra("job title", "jobTitle", value("jobTitle"));
      set("image", image);
      set(
        "sameAs",
        list("sameAs").map((link, i) => url("sameAs", `Profile on line ${i + 1}`, link)),
      );
    }
  }

  // "<" is escaped so that no text can close the script element early.
  const json = JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
  const code = options.wrap ? `<script type="application/ld+json">\n${json}\n</script>` : json;
  const missing = recommended.filter(([, item]) => item === undefined || (Array.isArray(item) && !item.length)).map(([label]) => label);
  const facts = [type, count(Object.keys(data).length - 2, "property", "properties")];
  facts.push(missing.length ? `Recommended: add ${missing.join(", ")}` : "Required parts are filled in");
  return textOutput(code, facts, options.wrap ? "plain" : "json");
};
