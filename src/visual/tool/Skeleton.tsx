/** The shape of a tool while it loads, so that the page does not start blank and then jump. */
export function ToolSkeleton() {
  return (
    <section className="tool skeleton" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the tool
      </p>
      <div className="bone bone-crumbs" />
      <div className="bone bone-title" />
      <div className="bone bone-panel" />
    </section>
  );
}
