"use client";
import { useState } from "react";
import { BODY_MAX, CHANNEL_LABELS, smsPages, smsProblems, smsText, type Channel } from "@/lib/messages";
import { sendBroadcast } from "@/server/actions/outbox";
import { ActionForm, SelectField, TextArea, TextField } from "./form";

type Props = { id: string; audience: string; label: string; counts: Record<Channel, number>; channels: Channel[]; quiet: boolean };

export function MessageForm({ id, audience, label, counts, channels, quiet }: Props) {
  const [channel, setChannel] = useState<Channel>(channels[0]);
  const [body, setBody] = useState("");
  const n = counts[channel];
  const pages = smsPages(body);
  const bad = smsProblems(body);
  const contacts = `${n} ${channel === "EMAIL" ? (n === 1 ? "address" : "addresses") : n === 1 ? "phone" : "phones"}`;
  return (
    <ActionForm action={sendBroadcast}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="audience" value={audience} />
      {channels.map((c) => <input key={c} type="hidden" name={`count-${c}`} value={counts[c]} />)}
      <SelectField name="channel" label="Send by" options={channels.map((c) => [c, `${CHANNEL_LABELS[c]} (${counts[c]})`])} value={channel} onChange={(e) => e.target.value && setChannel(e.target.value as Channel)} required />
      {channel === "EMAIL" && <TextField name="subject" label="Subject" maxLength={120} required />}
      <div>
        <TextArea
          name="body"
          label="Message"
          hint={channel === "WHATSAPP" ? "It goes inside your approved WhatsApp template, as one paragraph." : "Begin with YAKSA, so people know who it is from. Do not name a child or put private details in it."}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={BODY_MAX[channel]}
          required
        />
        {channel === "SMS" && body.trim() && (
          <div className="hint" style={{ marginTop: 8 }}>
            {bad.length > 0 ? <p className="err">An SMS cannot carry: {bad.slice(0, 10).join(" ")}</p> : (
              <>
                <p>{smsText(body).length} characters, about {pages} SMS each, {pages * n} in total. An apostrophe, quote mark, semicolon or bracket makes each SMS shorter and the bill higher.</p>
                {smsText(body) !== body.trim() && <p style={{ whiteSpace: "pre-line" }}>It will arrive as: {smsText(body)}</p>}
              </>
            )}
          </div>
        )}
      </div>
      {channel === "SMS" && quiet && <p className="note">MTN holds messages on this route from 8pm to 8am. Send after 8am to reach everyone.</p>}
      <fieldset>
        <legend>Try it first</legend>
        {/* A new key empties the box when it changes between a phone number and an address. */}
        <TextField key={channel === "EMAIL" ? "email" : "phone"} name="testTo" label={channel === "EMAIL" ? "Your email address" : "Your phone number"} type={channel === "EMAIL" ? "email" : "tel"} />
        <div><button className="btn line" name="intent" value="test">Send a test</button></div>
      </fieldset>
      <div>
        <button className="btn" name="intent" value="send" disabled={n === 0} data-confirm={`Send this to ${contacts}? Group: ${label}. It cannot be called back.`}>Send to {contacts}</button>
      </div>
    </ActionForm>
  );
}
