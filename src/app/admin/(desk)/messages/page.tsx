import type { Metadata } from "next";
import { formatDate } from "@/lib/i18n";
import { handleMessage } from "@/server/actions/admin";
import { requireAdmin } from "@/server/admin-auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Messages" };

export default async function Messages() {
  await requireAdmin("messages.view");
  const messages = await db.message.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 200 });
  return (
    <>
      <h1>Messages</h1>
      {messages.length === 0 && <p className="hint">No messages yet.</p>}
      {messages.map((m) => (
        <article key={m.id}>
          <div className="row"><h2>{m.name}</h2><span className={`tag ${m.handled ? "good" : "wait"}`}>{m.handled ? "Handled" : "To answer"}</span></div>
          <p className="when">{m.kind === "CORRECTION" ? `Correction to "${m.page}"` : "Contact form"} · {m.contact} · {formatDate(m.createdAt, "en")}</p>
          <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{m.body}</p>
          {!m.handled && <form action={handleMessage}><input type="hidden" name="id" value={m.id} /><button className="btn line small">Mark as handled</button></form>}
        </article>
      ))}
    </>
  );
}
