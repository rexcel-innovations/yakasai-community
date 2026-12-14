"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { tr, type Lang } from "@/lib/i18n";

export type GalleryItem = { id: string; caption: string; detail: string; videoUrl: string | null; width: number; height: number };

export function Gallery({ lang, items }: { lang: Lang; items: GalleryItem[] }) {
  const t = tr(lang);
  const modal = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<GalleryItem | null>(null);
  return (
    <>
      <ul className="gallery">
        {items.map((p) => {
          const image = <img src={`/media/${p.id}/small`} alt={p.caption} loading="lazy" width={480} height={360} />;
          return (
            <li key={p.id}>
              {p.videoUrl ? (
                <a className="open" href={p.videoUrl} target="_blank" rel="noopener noreferrer">{image}<span className="vh">{t("Watch on YouTube", "Kalla a YouTube")}</span></a>
              ) : (
                <button type="button" onClick={() => { setShown(p); modal.current?.showModal(); }}>{image}</button>
              )}
              <p>{p.caption}</p>
              <p className="when">{p.videoUrl && `${t("Video on YouTube", "Bidiyo a YouTube")}${p.detail && " · "}`}{p.detail}</p>
            </li>
          );
        })}
      </ul>
      <dialog ref={modal} className="viewer" aria-label={t("Photo", "Hoto")} onClose={() => setShown(null)}>
        {shown && (
          <>
            <img src={`/media/${shown.id}/large`} alt={shown.caption} width={shown.width} height={shown.height} />
            <p>{shown.caption}{shown.detail && <><br /><small>{shown.detail}</small></>}</p>
          </>
        )}
        <button type="button" className="btn line" onClick={() => modal.current?.close()}>{t("Close", "Rufe")}</button>
      </dialog>
    </>
  );
}
