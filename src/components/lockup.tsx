/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

const WIDTH = { zumunta: 144, yaksa: 160, rexcel: 141 };

/** The design system's "seal + name" lockup: the seal is decoration, because the name is written beside it. Without `href` it is not a link; a full web address links off the site. */
export function Lockup({ href, seal, name }: { href?: string; seal: keyof typeof WIDTH; name: string }) {
  const inner = (
    <>
      <img src={`/brand/${seal}-160.webp`} alt="" width={WIDTH[seal]} height={160} />
      <span>{name}</span>
    </>
  );
  if (!href) return <span className="lockup">{inner}</span>;
  if (/^https?:\/\//.test(href)) return <a className="lockup" href={href}>{inner}</a>;
  return <Link className="lockup" href={href}>{inner}</Link>;
}
