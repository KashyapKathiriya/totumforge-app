"use client";
import { ErrorPage } from "@/visual/pages/ErrorPage";

export default function Error({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorPage error={error} retry={retry} />;
}
