/**
 * Loads a page from the browser until it shows what was just changed. The
 * first visit after a change still gets the old copy, so this takes that turn
 * before a visitor does. False after 15 loads, a second apart.
 */
export async function waitForPage(
  path: string,
  isReady: (page: { status: number; html: string }) => boolean,
): Promise<boolean> {
  for (let load = 0; load < 15; load++) {
    if (load) await new Promise((again) => setTimeout(again, 1000));
    try {
      const page = await fetch(path, {
        cache: "no-store",
        // A forwarded address answers with status 0 and no page.
        redirect: "manual",
      });
      if (isReady({ status: page.status, html: await page.text() }))
        return true;
    } catch {
      // Offline for a moment: the next load may work.
    }
  }
  return false;
}
