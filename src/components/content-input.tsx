import { CheckField, SelectField, TextArea, TextField, type Option } from "@/components/form";
import { AreaEditor } from "@/components/map-editors";
import { PhotoPicker } from "@/components/photo-picker";
import type { Field } from "@/lib/content-types";
import type { Point } from "@/lib/map";

/** The form control for one configured field. */
export function ContentInput({ field: f, value, photos = [] }: { field: Field; value: unknown; photos?: Option[] }) {
  const common = { name: f.name, label: f.label, hint: f.help, required: f.required };
  const text = value === null || value === undefined ? "" : String(value);
  switch (f.kind) {
    case "checkbox":
      return <CheckField name={f.name} label={f.label} defaultChecked={value === true} />;
    case "polygon":
      return <AreaEditor name={f.name} label={f.label} initial={(value ?? []) as Point[]} />;
    case "select":
      return <SelectField {...common} options={f.options ?? []} defaultValue={text} />;
    case "photo":
      return <PhotoPicker {...common} options={photos} initial={text} />;
    case "textarea":
      return <TextArea {...common} maxLength={f.max} defaultValue={text} />;
    case "markdown":
      return <TextArea {...common} hint="## makes a heading, - makes a list, **word** makes bold." className="tall" maxLength={f.max} defaultValue={text} />;
    case "date":
      return <TextField {...common} type="date" defaultValue={value instanceof Date ? value.toISOString().slice(0, 10) : ""} />;
    case "datetime":
      // Nigeria is UTC+1 all year.
      return <TextField {...common} type="datetime-local" defaultValue={value instanceof Date ? new Date(value.getTime() + 3_600_000).toISOString().slice(0, 16) : ""} />;
    default:
      return <TextField {...common} inputMode={f.kind === "int" ? "numeric" : f.kind === "float" ? "decimal" : undefined} maxLength={f.kind === "text" ? f.max : undefined} defaultValue={text} />;
  }
}
