"use client";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { COLOURS, CREDIT, type Point, TILES, YAKASAI } from "@/lib/map";
import { TextField, useField } from "./form";

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** A map that reports clicks and redraws whenever the points change. */
function ClickMap({ points, polygon, onClick }: { points: Point[]; polygon: boolean; onClick: (p: Point) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const click = useRef(onClick);
  const [view, setView] = useState<{ L: typeof import("leaflet"); map: LeafletMap; layer: LayerGroup } | null>(null);
  const first = useRef(points);

  useEffect(() => {
    click.current = onClick;
  });
  useEffect(() => {
    let map: LeafletMap | undefined;
    let gone = false;
    void import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      map = L.map(box.current).setView(first.current[0] ?? YAKASAI, 16);
      if (first.current.length > 1) map.fitBounds(L.latLngBounds(first.current), { padding: [20, 20] });
      L.tileLayer(TILES, { attribution: CREDIT, maxZoom: 19 }).addTo(map);
      map.on("click", (e) => click.current([round(e.latlng.lat), round(e.latlng.lng)]));
      setView({ L, map, layer: L.layerGroup().addTo(map) });
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, []);
  useEffect(() => {
    if (!view) return;
    view.layer.clearLayers();
    if (polygon && points.length > 1) view.L.polygon(points, { color: COLOURS.main, weight: 2, fillOpacity: 0.1, interactive: false }).addTo(view.layer);
    for (const p of points) view.L.circleMarker(p, { radius: polygon ? 4 : 9, color: COLOURS.dark, fillColor: COLOURS.main, fillOpacity: 1, weight: 2, interactive: false }).addTo(view.layer);
  }, [view, points, polygon]);

  return <div ref={box} className="map open small" role="application" aria-label="Map. Click to place a point." />;
}

/** Latitude and longitude boxes, filled in by clicking the map. */
export function CoordinatePicker({ lat, lng }: { lat: number | null; lng: number | null }) {
  const [at, setAt] = useState<[string, string]>([lat?.toString() ?? "", lng?.toString() ?? ""]);
  const valid = at.every((v) => v.trim() !== "" && Number.isFinite(Number(v)));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p className="hint" style={{ margin: 0 }}>Click the exact spot on the map, or type coordinates taken on site with a phone.</p>
      <ClickMap polygon={false} points={valid ? [[Number(at[0]), Number(at[1])]] : []} onClick={([a, b]) => setAt([String(a), String(b)])} />
      <div className="two">
        <TextField name="latitude" label="Latitude" inputMode="decimal" value={at[0]} onChange={(e) => setAt([e.target.value, at[1]])} />
        <TextField name="longitude" label="Longitude" inputMode="decimal" value={at[1]} onChange={(e) => setAt([at[0], e.target.value])} />
      </div>
    </div>
  );
}

export function AreaEditor({ name, label, initial }: { name: string; label: string; initial: Point[] }) {
  const [points, setPoints] = useState(initial);
  const { error } = useField(name);
  return (
    <div className="field">
      <span className="label">{label}</span>
      <p className="hint">Click each corner in order, going round the edge. {points.length} points so far.</p>
      <ClickMap polygon points={points} onClick={(p) => setPoints([...points, p])} />
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="btn line small" disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>Undo last point</button>
        <button type="button" className="btn line small" disabled={!points.length} onClick={() => setPoints([])}>Start again</button>
      </div>
      <input type="hidden" name={name} value={points.length ? JSON.stringify(points) : ""} />
      {error}
    </div>
  );
}
