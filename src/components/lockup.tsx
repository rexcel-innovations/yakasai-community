/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

/** The design system's "seal + name" lockup: the seal is decoration, because the name is written beside it. */
export const Lockup = ({ href, seal, name }: { href: string; seal: "zumunta" | "yaksa"; name: string }) => (
  <Link className="lockup" href={href}>
    <img src={`/brand/${seal}-160.webp`} alt="" width={seal === "yaksa" ? 160 : 144} height={160} />
    <span>{name}</span>
  </Link>
);
