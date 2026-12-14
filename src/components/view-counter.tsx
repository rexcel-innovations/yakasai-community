"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Lives as long as the open document, so nothing is stored on the visitor's device.
let last: string | null = null;

/** A visit starts when the first page is opened from outside the site, and not by reloading or going back. */
function startsVisit() {
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return last === null && entry?.type === "navigate" && !document.referrer.startsWith(`${location.origin}/`);
}

export function ViewCounter() {
  const path = usePathname();
  useEffect(() => {
    if (path === last) return;
    const visit = startsVisit();
    last = path;
    navigator.sendBeacon?.("/api/view", JSON.stringify({ path, visit }));
  }, [path]);
  return null;
}
