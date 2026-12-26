/** Facts about this site that more than one page states. Change them here. */
export const SITE = {
  contact: "mesnalysis2011@gmail.com",
  host: { name: "Vercel", privacy: "https://vercel.com/legal/privacy-policy" },
};

/** Where the site is published. Canonical links and the sitemap start from here. */
export const SITE_URL = "https://totumforge-app.vercel.app";

/**
 * Visit counting with Wakeline. It is on only in a build that has both values,
 * and the script, the security policy and the privacy page all follow from this.
 */
export const VISITS = {
  collector: process.env.NEXT_PUBLIC_WAKELINE_URL ?? "",
  site: process.env.NEXT_PUBLIC_WAKELINE_SITE ?? "",
  on: Boolean(process.env.NEXT_PUBLIC_WAKELINE_URL && process.env.NEXT_PUBLIC_WAKELINE_SITE),
};
