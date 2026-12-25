import { NotFoundActions } from "./NotFoundActions";

/** The words are drawn on the server, so that they are there without any script. */
export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <h1>There is no page here</h1>
      <p className="lead">The address may be wrong, or the tool may have moved.</p>
      <NotFoundActions />
    </div>
  );
}
