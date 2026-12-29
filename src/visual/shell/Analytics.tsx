"use client";
import { Analytics } from "@vercel/analytics/next";

/**
 * Counts page views with Vercel Web Analytics. Only the path is reported: what follows ? or # can hold
 * a tool's settings or the key of a shared document.
 */
export const PageViews = () => <Analytics beforeSend={(event) => ({ ...event, url: event.url.split(/[?#]/)[0] })} />;
