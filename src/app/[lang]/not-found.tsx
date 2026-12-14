import Link from "next/link";

export default function NotFound() {
  return (
    <section className="band">
      <div>
        <h1>Ba a sami shafin ba</h1>
        <p>This page was not found. It may have moved.</p>
        <p><Link className="btn" href="/">Yakasai</Link></p>
      </div>
    </section>
  );
}
