import QRCode from "qrcode";
import { tr, type Lang } from "@/lib/i18n";

type Props = { lang: Lang; name: string; memberNo: string; line: string; qrText: string };

export async function MemberCard({ lang, name, memberNo, line, qrText }: Props) {
  const svg = await QRCode.toString(qrText, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const t = tr(lang);
  return (
    <div className="card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="org"><img src="/brand/yaksa-480.webp" alt="" width={480} height={480} /><span>{t("Yakasai Students Association", "Ƙungiyar Ɗaliban Yakasai")}</span></div>
      <div className="who"><b>{name}</b><em>{memberNo}</em><br />{line}</div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="qr"><img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} alt={t("QR code to check this card", "Lambar QR domin duba wannan kati")} /></div>
    </div>
  );
}
