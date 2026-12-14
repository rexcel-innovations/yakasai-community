"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { tr, type Lang } from "@/lib/i18n";
import { type Area, COLOURS, CREDIT, type Place, TILES, YAKASAI } from "@/lib/map";

/** Opens on request, so people on small data plans only pay for the map if they want it. */
export function MapView({ lang, areas, places }: { lang: Lang; areas: Area[]; places: Place[] }) {
  const t = tr(lang);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || !box.current) return;
    let map: LeafletMap | undefined;
    let gone = false;
    void import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false }).setView(YAKASAI, 15);
      L.tileLayer(TILES, { attribution: CREDIT, maxZoom: 19 }).addTo(map);
      // Names come from the database, so they are added as text and never as HTML.
      const label = (text: string, href?: string) => {
        const el = document.createElement(href ? "a" : "strong");
        el.textContent = text;
        if (href) (el as HTMLAnchorElement).href = href;
        return el;
      };
      const bounds = L.latLngBounds([]);
      for (const a of areas) {
        const main = a.kind === "BOUNDARY";
        const shape = L.polygon(a.points, { color: main ? COLOURS.dark : a.kind === "WARD" ? COLOURS.main : COLOURS.warm, weight: main ? 3 : 2, fillOpacity: main ? 0.04 : 0.12 }).addTo(map);
        shape.bindPopup(label(a.name));
        bounds.extend(shape.getBounds());
      }
      const groups = new Map<string, ReturnType<typeof L.layerGroup>>();
      for (const p of places) {
        const group = groups.get(p.group) ?? L.layerGroup().addTo(map);
        groups.set(p.group, group);
        L.marker(p.at, { title: p.name, alt: p.name, icon: L.divIcon({ className: "pin", iconSize: [20, 20] }) }).bindPopup(label(p.name, p.href)).addTo(group);
        bounds.extend(p.at);
      }
      if (groups.size > 1) {
        const choices: Record<string, ReturnType<typeof L.layerGroup>> = {};
        for (const [name, layer] of groups) {
          const safe = document.createElement("span");
          safe.textContent = name;
          choices[safe.innerHTML] = layer;
        }
        L.control.layers(undefined, choices, { collapsed: false }).addTo(map);
      }
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
    });
    return () => {
      gone = true;
      map?.remove();
    };
  }, [open, areas, places]);

  return (
    <div ref={box} className={open ? "map open" : "map"} role="region" aria-label={t("Map of Yakasai", "Taswirar Yakasai")}>
      {!open && (
        <div>
          <button type="button" className="btn" onClick={() => setOpen(true)}>{t("Open the map", "Buɗe taswira")}</button>
          <p className="hint" style={{ margin: "12px 0 0" }}>{t("Uses about 1 MB of data.", "Yana cin kusan 1 MB na data.")}</p>
        </div>
      )}
    </div>
  );
}
