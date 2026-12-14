const SIX_HOURS = 6 * 3_600_000;

/** Runs once when the server starts. Old records are then checked for as long as it runs. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { cleanUp } = await import("./server/retention");
  // Dev reloads run this again, so keep one timer.
  const g = globalThis as unknown as { cleanUpTimer?: NodeJS.Timeout };
  clearInterval(g.cleanUpTimer);
  g.cleanUpTimer = setInterval(cleanUp, SIX_HOURS);
  g.cleanUpTimer.unref();
  void cleanUp();
}
