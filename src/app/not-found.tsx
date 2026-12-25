import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty-state not-found">
      <h1>There is no page here</h1>
      <p>The address may be wrong, or the tool may not exist yet.</p>
      <div className="row">
        <Link className="button primary" href="/tools">
          See all categories
        </Link>
      </div>
    </div>
  );
}
