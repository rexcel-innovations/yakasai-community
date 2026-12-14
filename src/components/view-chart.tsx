"use client";
import { useState } from "react";
import { axisTop, type Bucket } from "@/lib/stats";

const n = (v: number) => v.toLocaleString("en-NG");

/** Page views over time. Point at a bar, or focus the chart and use the arrow keys, for its numbers. */
export function ViewChart({ bars, title }: { bars: Bucket[]; title: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = axisTop(Math.max(...bars.map((b) => b.views)));
  const shown = at === null ? null : bars[at];
  const every = bars.length <= 12 ? 1 : Math.ceil(bars.length / 5);
  return (
    <div
      className="chart"
      role="img"
      aria-label={`${title}. Highest: ${n(Math.max(...bars.map((b) => b.views)))}. The numbers are in the table below.`}
      tabIndex={0}
      onFocus={() => setAt((i) => i ?? bars.length - 1)}
      onBlur={() => setAt(null)}
      onPointerLeave={() => setAt(null)}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        setAt((i) => Math.min(bars.length - 1, Math.max(0, (i ?? bars.length) + step)));
      }}
    >
      <div className="plot">
        {[top, top / 2, 0].map((v) => <span className="tick" key={v} style={{ bottom: `${(v / top) * 100}%` }}><span>{n(v)}</span></span>)}
        <div className="bars">
          {bars.map((b, i) => (
            <div key={i} className={i === at ? "slot on" : "slot"} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
              <i style={{ height: `${(b.views / top) * 100}%` }} />
            </div>
          ))}
        </div>
        {shown && (
          <div className="tip" style={{ left: `clamp(80px, ${((at! + 0.5) / bars.length) * 100}%, calc(100% - 80px))` }}>
            <strong>{n(shown.views)} {shown.views === 1 ? "view" : "views"}</strong>
            <span>{n(shown.visits)} {shown.visits === 1 ? "visit" : "visits"}</span>
            <span>{shown.label}</span>
          </div>
        )}
      </div>
      <div className="dates">{bars.map((b, i) => <span key={i}>{i % every === 0 && <span>{b.short}</span>}</span>)}</div>
    </div>
  );
}
