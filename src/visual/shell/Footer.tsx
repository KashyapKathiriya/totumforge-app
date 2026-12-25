import { Laptop } from "lucide-react";
import Link from "next/link";
import { tools } from "@/bridge";
import { categories } from "@/visual/lib/categories";
import { Logo } from "./Logo";

const PRODUCT = [
  ["/tools", "All tools"],
  ["/pipelines", "Pipelines"],
  ["/custom-tools", "Custom tools"],
  ["/history", "History"],
];

export function Footer() {
  const half = Math.ceil(categories.length / 2);
  return (
    <footer className="site-foot">
      <div className="about">
        <Link href="/" className="logo">
          <Logo />
          <span>TotumForge</span>
        </Link>
        <p>{tools.length} tools that run in your browser. No account.</p>
        <p className="local">
          <Laptop aria-hidden />
          Your files stay on your device
        </p>
      </div>
      {[categories.slice(0, half), categories.slice(half)].map((list, i) => (
        <nav key={i} aria-label={i ? "More categories" : "Categories"}>
          <h2>{i ? "More categories" : "Categories"}</h2>
          {list.map(({ id, name }) => (
            <Link key={id} href={`/category/${id}`}>
              {name}
            </Link>
          ))}
        </nav>
      ))}
      <nav aria-label="Product">
        <h2>Product</h2>
        {PRODUCT.map(([href, name]) => (
          <Link key={href} href={href}>
            {name}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
