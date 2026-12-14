"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { SelectField, type Option } from "@/components/form";

/** Chooses a gallery photo and shows which one it is, since captions can be alike. */
export function PhotoPicker({ name, label, hint, options, initial }: { name: string; label: string; hint?: string; options: readonly Option[]; initial: string }) {
  const [id, setId] = useState(initial);
  return (
    <div>
      <SelectField name={name} label={label} hint={hint} options={options} value={id} onChange={(e) => setId(e.target.value)} />
      {id && <img src={`/admin/media/${id}`} alt="The chosen photo" style={{ display: "block", maxWidth: 240, marginTop: 12 }} />}
    </div>
  );
}
