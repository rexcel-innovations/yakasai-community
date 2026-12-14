import type { InstitutionKind } from "@/generated/prisma/enums";
import { tr, type Lang } from "@/lib/i18n";
import type { Area } from "@/lib/map";
import { getAreas, getMappedPlaces } from "@/server/content";
import { MapView } from "./map-view";

const KINDS: Record<InstitutionKind, [en: string, ha: string, page: string]> = {
  SCHOOL: ["Schools", "Makarantu", "education"],
  QURANIC_SCHOOL: ["Qur'anic schools", "Makarantun Allo", "islamic-scholarship"],
  ISLAMIYYA: ["Islamiyya schools", "Makarantun Islamiyya", "islamic-scholarship"],
  MOSQUE: ["Mosques", "Masallatai", "mosques"],
  CLINIC: ["Clinics", "Asibitoci", "health"],
  MARKET: ["Markets", "Kasuwanni", "economy"],
  LANDMARK: ["Landmarks", "Sanannun wurare", "geography"],
};

export async function CommunityMap({ lang }: { lang: Lang }) {
  const t = tr(lang);
  const [areas, places] = await Promise.all([getAreas(), getMappedPlaces()]);
  if (!areas.length && !places.length) return <p className="hint">{t("The map opens once the first places are checked on site.", "Za a buɗe taswira da zarar an duba wuraren farko.")}</p>;
  return (
    <section className="group">
      <h2>{t("Map of Yakasai", "Taswirar Yakasai")}</h2>
      <MapView
        lang={lang}
        areas={areas.map((a) => ({ name: a.name, kind: a.kind, points: a.points as Area["points"] }))}
        places={places.map((p) => ({ name: p.name, group: t(KINDS[p.kind][0], KINDS[p.kind][1]), href: `/${lang}/${KINDS[p.kind][2]}`, at: [p.latitude!, p.longitude!] }))}
      />
      {places.length > 0 && (
        // The same places as text, for anyone who cannot use the map.
        <details style={{ marginTop: 16 }}>
          <summary>{t("Places on the map", "Wuraren da ke taswirar")}</summary>
          <ul>{places.map((p) => <li key={p.id}>{p.name}, {t(KINDS[p.kind][0], KINDS[p.kind][1]).toLowerCase()}{p.location && `, ${p.location}`}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
