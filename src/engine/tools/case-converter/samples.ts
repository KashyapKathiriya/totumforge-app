import type { Sample } from "../../core/contract";

const to = (style: string, text: string, expect: string): Sample => ({
  name: `${style}: ${text.slice(0, 30)}`,
  inputs: { text },
  options: { case: style },
  expect,
});

const samples: Sample[] = [
  to("upper", "straße ok", "STRASSE OK"),
  to("lower", "ÉTÉ Now", "été now"),
  to("title", "the art of the PDF: a guide to it", "The Art of the PDF: A Guide to It"),
  to("title", "SHOUTING IN THE HALL", "Shouting in the Hall"),
  to("sentence", "HELLO THERE. how are you? i am fine", "Hello there. How are you? I am fine"),
  to("sentence", "Read The PDF Now", "Read the PDF now"),
  to("capital", "don't stop", "Don't Stop"),
  to("toggle", "aBc", "AbC"),
  to("camel", "user ID from JSONData", "userIdFromJsonData"),
  to("pascal", "hello-world_again", "HelloWorldAgain"),
  to("snake", "userID2Name", "user_id2_name"),
  to("constant", "max retry count", "MAX_RETRY_COUNT"),
  to("kebab", "  Don't Panic\nSecond Line", "  dont-panic\nsecond-line"),
  to("train", "content type", "Content-Type"),
  to("dot", "App Main", "app.main"),
  to("path", "App Main", "app/main"),
  to("snake", "naïve Überfall", "naïve_überfall"),
  to("camel", "", ""),
  to("camel", "!!!", ""),
  {
    name: "handles a long text",
    inputs: { text: "some words here\n".repeat(50_000) },
    options: { case: "snake" },
    expect: "some_words_here\n".repeat(50_000),
  },
  to("title", "the iPhone at 5pm in 3D with HTML5", "The iPhone at 5pm in 3D with HTML5"),
  to("sentence", "iPhone sales. eBay too", "iPhone sales. eBay too"),
];
export default samples;
