/** Whether the user agreed to a tool's first download. The browser keeps the downloaded files itself. */
const key = (slug: string) => `totumforge:download:${slug}`;

export const hasAgreed = (slug: string) => {
  try {
    return localStorage.getItem(key(slug)) === "yes";
  } catch {
    return false;
  }
};
export const agree = (slug: string) => {
  try {
    localStorage.setItem(key(slug), "yes");
  } catch {
    // It asks again next time.
  }
};
