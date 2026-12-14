import type { Metadata } from "next";
import Link from "next/link";
import { ViewChart } from "@/components/view-chart";
import { formatDate } from "@/lib/i18n";
import { RANGES, share } from "@/lib/stats";
import { requireAdmin } from "@/server/admin-auth";
import { visitorStats } from "@/server/stats";

export const metadata: Metadata = { title: "Visitors" };

const n = (v: number) => v.toLocaleString("en-NG");
const NAMES = { 7: "7 days", 30: "30 days", 90: "90 days", 365: "12 months" } as const;

function Change({ now, before, period }: { now: number; before: number | undefined; period: string }) {
  if (!before) return null;
  const percent = Math.round(((now - before) / before) * 100);
  return <small>{percent === 0 ? "Same as" : `${n(Math.abs(percent))}% ${percent > 0 ? "more" : "fewer"} than`} the {period} before</small>;
}

export default async function Visitors({ searchParams }: PageProps<"/admin/visitors">) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = RANGES.find((r) => r === asked) ?? 30;
  const s = await visitorStats(days);
  const period = NAMES[days];
  const title = `Page views, last ${period}`;
  return (
    <>
      <h1>Visitors</h1>
      <p>Daily totals for the public pages. No cookies are used, and nothing about the visitor is kept. A visit starts when someone arrives from outside the site, so one person can make several.</p>
      <nav className="row" aria-label="Period">
        {RANGES.map((r) => <Link key={r} className={r === days ? "btn small" : "btn line small"} aria-current={r === days ? "page" : undefined} href={`/admin/visitors?days=${r}`}>Last {NAMES[r]}</Link>)}
      </nav>
      {s.views === 0 ? <p className="hint">No page views in this period.</p> : (
        <>
          <ul className="facts" style={{ justifyContent: "start" }}>
            <li><b>{n(s.visits)}</b><span>{s.visits === 1 ? "visit" : "visits"}</span><br /><Change now={s.visits} before={s.earlier?.visits} period={period} /></li>
            <li><b>{n(s.views)}</b><span>{s.views === 1 ? "page view" : "page views"}</span><br /><Change now={s.views} before={s.earlier?.views} period={period} /></li>
            <li><b>{share(s.hausa, s.views)}%</b><span>of views in Hausa</span></li>
          </ul>
          <section>
            <h2 style={{ marginBottom: 24 }}>{title}</h2>
            <ViewChart bars={s.bars} title={title} />
            <details style={{ marginTop: 16 }}>
              <summary>Show the numbers</summary>
              <div className="scroll" style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>{days === 365 ? "Month" : "Day"}</th><th className="num">Visits</th><th className="num">Page views</th></tr></thead>
                  <tbody>{s.bars.toReversed().map((b) => <tr key={b.label}><td>{b.label}</td><td className="num">{n(b.visits)}</td><td className="num">{n(b.views)}</td></tr>)}</tbody>
                </table>
              </div>
            </details>
          </section>
          <section>
            <h2 style={{ marginBottom: 16 }}>Most opened pages</h2>
            <div className="scroll">
              <table>
                <thead><tr><th>Page</th><th className="num">Views</th><th className="num">In Hausa</th><th className="num">In English</th></tr></thead>
                <tbody>{s.pages.map((p) => <tr key={p.path}><td>{p.title}</td><td className="num">{n(p.total)}</td><td className="num">{n(p.ha)}</td><td className="num">{n(p.en)}</td></tr>)}</tbody>
              </table>
            </div>
            {s.pageCount > s.pages.length && <p className="hint" style={{ marginTop: 12 }}>The top {s.pages.length} of {s.pageCount} pages opened.</p>}
          </section>
        </>
      )}
      {s.since && <p className="hint">Counting began on {formatDate(s.since, "en", "UTC")}. Most search robots are left out. Visits by the team are included.</p>}
    </>
  );
}
