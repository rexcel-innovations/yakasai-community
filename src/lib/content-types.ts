import { z } from "zod";
import type { Permission } from "./permissions";

export type Field = {
  name: string;
  label: string;
  kind: "text" | "textarea" | "markdown" | "select" | "int" | "float" | "date" | "datetime" | "checkbox" | "polygon" | "photo";
  required?: boolean;
  max?: number;
  min?: number;
  options?: readonly (readonly [value: string, label: string])[];
  help?: string;
  /** Stored when the field is left empty. Default null. */
  empty?: string | number;
  /** The value must match this. */
  match?: RegExp;
};

type ContentConfig = {
  label: string;
  one: string;
  model: "page" | "post" | "profile" | "leadershipRole" | "institution" | "project" | "galleryPhoto" | "mapArea" | "election";
  title: string;
  /** Needs the editorial board to publish. */
  board: boolean;
  /** Publishing needs this permission instead. */
  publish?: Permission;
  /** Items cannot be added or deleted. */
  fixed: boolean;
  fields: Field[];
};

const pair = (name: string, label: string, kind: Field["kind"] = "text", max = 160, required = true): Field[] => [
  { name: `${name}En`, label: `${label} (English)`, kind, max, required },
  { name: `${name}Ha`, label: `${label} (Hausa)`, kind, max, required },
];
const ORGS = [
  ["COMMUNITY", "Yakasai community"],
  ["ZUMUNTA", "Zumunta Association"],
  ["YAKSA", "YAKSA"],
  ["YAKSA_BOT", "YAKSA Board of Trustees"],
  ["Y_GIGA", "Y-GIGA"],
] as const;
const CONSENT: Field = {
  name: "consentDate",
  label: "Date consent was given",
  kind: "date",
  help: "From the person, or from the family if they have died. Nothing is published without it.",
};
const PHOTO: Field = {
  name: "photoId",
  label: "Photo",
  kind: "photo",
  help: "Upload it in the gallery first. The public sees it only once the photo itself is approved there.",
};
const SORT: Field = { name: "sort", label: "Order on the page", kind: "int", min: 0, max: 9999, empty: 0 };

export const CONTENT_TYPES = {
  pages: {
    label: "Pages",
    one: "page",
    model: "page",
    title: "titleEn",
    board: true,
    fixed: true,
    fields: [
      ...pair("title", "Title"),
      ...pair("summary", "Summary", "textarea", 400),
      { name: "bodyEn", label: "Text (English)", kind: "markdown", max: 60000, empty: "" },
      { name: "bodyHa", label: "Text (Hausa)", kind: "markdown", max: 60000, empty: "" },
      PHOTO,
      { name: "editorNotes", label: "Notes for reviewers (never public)", kind: "textarea", max: 5000 },
    ],
  },
  posts: {
    label: "News and events",
    one: "post",
    model: "post",
    title: "titleEn",
    board: false,
    fixed: false,
    fields: [
      {
        name: "kind",
        label: "Kind",
        kind: "select",
        required: true,
        options: [["NEWS", "News or announcement"], ["EVENT", "Event"], ["OPPORTUNITY", "Scholarship or opportunity"], ["CONDOLENCE", "Condolence"]],
      },
      { name: "organisation", label: "Posted by", kind: "select", required: true, options: ORGS },
      ...pair("title", "Title", "text", 200),
      ...pair("body", "Text", "markdown", 20000),
      PHOTO,
      { name: "happensAt", label: "Event start, or deadline (Nigerian time)", kind: "datetime" },
      { name: "location", label: "Place", kind: "text", max: 200 },
      { name: "registration", label: "Event: let YAKSA members register for it", kind: "checkbox" },
      { name: "capacity", label: "Event: number of places", kind: "int", min: 1, max: 100000, help: "Leave empty for no limit." },
      { name: "membersOnly", label: "Show only to signed-in YAKSA members", kind: "checkbox" },
    ],
  },
  elections: {
    label: "Elections",
    one: "election",
    model: "election",
    title: "titleEn",
    board: true,
    publish: "elections.publish",
    fixed: false,
    fields: [
      ...pair("title", "Title"),
      ...pair("notice", "Notice: offices open, who may stand and who may vote", "markdown", 20000),
      { name: "nominationsClose", label: "Nominations close (Nigerian time)", kind: "datetime" },
      { name: "heldAt", label: "Election starts (Nigerian time)", kind: "datetime", required: true },
      { name: "location", label: "Place", kind: "text", max: 200 },
      {
        name: "stage",
        label: "What members can see once this is published",
        kind: "select",
        required: true,
        options: [["NOTICE", "The notice"], ["CANDIDATES", "The notice and the candidates"], ["RESULTS", "The notice, the candidates and the results"]],
      },
    ],
  },
  profiles: {
    label: "People",
    one: "profile",
    model: "profile",
    title: "name",
    board: true,
    fixed: false,
    fields: [
      {
        name: "group",
        label: "Group",
        kind: "select",
        required: true,
        options: [
          ["BUSINESS", "Business leader"],
          ["SCHOLAR", "Scholar"],
          ["PROFESSIONAL", "Professional"],
          ["PUBLIC_OFFICE", "Public office holder"],
          ["TITLE_HOLDER", "Traditional title holder"],
          ["WARD_HEAD", "Ward Head"],
        ],
      },
      { name: "name", label: "Name", kind: "text", max: 160, required: true },
      ...pair("role", "Title or office", "text", 200),
      ...pair("bio", "Short profile", "markdown", 5000, false),
      PHOTO,
      { name: "deceased", label: "This person has died", kind: "checkbox" },
      CONSENT,
      { name: "consentNote", label: "Who gave consent, and how", kind: "text", max: 300 },
      { name: "editorNotes", label: "Notes for reviewers (never public)", kind: "textarea", max: 2000 },
      SORT,
    ],
  },
  leadership: {
    label: "Leadership",
    one: "office holder",
    model: "leadershipRole",
    title: "holder",
    board: true,
    fixed: false,
    fields: [
      { name: "organisation", label: "Organisation", kind: "select", required: true, options: ORGS },
      { name: "holder", label: "Name", kind: "text", max: 160, required: true },
      ...pair("office", "Office", "text", 120),
      { name: "startYear", label: "Year started", kind: "int", min: 1900, max: 2100 },
      { name: "endYear", label: "Year ended", kind: "int", min: 1900, max: 2100, help: "Leave empty while they hold the office." },
      ...pair("note", "Note, such as school at the time", "text", 300, false),
      PHOTO,
      CONSENT,
      SORT,
    ],
  },
  institutions: {
    label: "Places",
    one: "place",
    model: "institution",
    title: "name",
    board: true,
    fixed: false,
    fields: [
      {
        name: "kind",
        label: "Kind",
        kind: "select",
        required: true,
        options: [
          ["SCHOOL", "School"],
          ["QURANIC_SCHOOL", "Qur'anic school"],
          ["ISLAMIYYA", "Islamiyya school"],
          ["MOSQUE", "Mosque"],
          ["CLINIC", "Clinic"],
          ["MARKET", "Market"],
          ["LANDMARK", "Landmark"],
        ],
      },
      { name: "name", label: "Name", kind: "text", max: 160, required: true },
      { name: "schoolType", label: "School type", kind: "select", options: [["PUBLIC", "Public"], ["PRIVATE", "Private"], ["COMMUNITY", "Community and voluntary"]] },
      { name: "location", label: "Location", kind: "text", max: 200 },
      { name: "contact", label: "Contact", kind: "text", max: 200 },
      ...pair("description", "Description", "textarea", 3000, false),
      PHOTO,
      { name: "latitude", label: "Latitude", kind: "float", min: 11, max: 13 },
      { name: "longitude", label: "Longitude", kind: "float", min: 7, max: 10 },
      SORT,
    ],
  },
  projects: {
    label: "Projects",
    one: "project",
    model: "project",
    title: "titleEn",
    board: true,
    fixed: false,
    fields: [
      { name: "organisation", label: "Run by", kind: "select", required: true, options: ORGS },
      ...pair("title", "Title"),
      ...pair("summary", "Summary", "textarea", 3000),
      PHOTO,
      { name: "year", label: "Year", kind: "int", min: 1900, max: 2100 },
      { name: "costNaira", label: "Cost (naira)", kind: "int", min: 0, max: 1e12 },
      { name: "raisedNaira", label: "Raised so far (naira)", kind: "int", min: 0, max: 1e12 },
      { name: "progress", label: "Progress (%)", kind: "int", min: 0, max: 100, empty: 0 },
      { name: "funders", label: "Funders", kind: "text", max: 300 },
      { name: "beneficiaries", label: "Who benefits", kind: "text", max: 300 },
      { name: "featured", label: "Feature on the home page", kind: "checkbox" },
    ],
  },
  photos: {
    label: "Gallery",
    one: "photo",
    model: "galleryPhoto",
    title: "captionEn",
    board: true,
    fixed: true,
    fields: [
      ...pair("caption", "Caption: what and who it shows", "text", 300),
      { name: "taken", label: "When it was taken", kind: "text", max: 60, help: "A date, a year, or \"about 1960\"." },
      { name: "credit", label: "Photographer or owner", kind: "text", max: 160 },
      { name: "videoUrl", label: "YouTube address, if this is the cover of a video", kind: "text", max: 200, match: /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?|shorts\/|live\/)|youtu\.be\/)\S+$/ },
      { name: "consent", label: "Everyone recognisable agreed to this being public. For a child, the parent or guardian agreed.", kind: "checkbox" },
      { name: "banner", label: "Use as the home page banner", kind: "checkbox" },
      { name: "unlisted", label: "Keep out of the public gallery. It shows only on the pages and profiles that use it.", kind: "checkbox" },
      SORT,
    ],
  },
  areas: {
    label: "Map areas",
    one: "area",
    model: "mapArea",
    title: "name",
    board: true,
    fixed: false,
    fields: [
      { name: "kind", label: "Kind", kind: "select", required: true, options: [["BOUNDARY", "Boundary of Yakasai"], ["WARD", "Ward"], ["SUB_AREA", "Sub-area"]] },
      { name: "name", label: "Name", kind: "text", max: 120, required: true },
      { name: "points", label: "Outline", kind: "polygon", required: true },
      { name: "source", label: "Where the outline comes from", kind: "text", max: 300 },
    ],
  },
} satisfies Record<string, ContentConfig>;

export const CANDIDATE_FIELDS: Field[] = [
  { name: "name", label: "Name", kind: "text", max: 160, required: true },
  ...pair("office", "Office", "text", 120),
  ...pair("statement", "Statement to members", "textarea", 2000, false),
  { name: "consentDate", label: "Date the candidate agreed to be listed", kind: "date", required: true, help: "For anyone under 18, the parent or guardian agrees." },
  { name: "votes", label: "Votes", kind: "int", min: 0, max: 100000, help: "After the count. Leave empty if they were unopposed. Members see votes only once the results are published." },
  { name: "elected", label: "Elected", kind: "checkbox" },
  SORT,
];

export type ContentType = keyof typeof CONTENT_TYPES;
export const isContentType = (v: string): v is ContentType => Object.hasOwn(CONTENT_TYPES, v);

/** Reads [[lat, lng], ...] and accepts only points in and around Kano. */
export function parsePolygon(value: string): [number, number][] | null {
  try {
    const p: unknown = JSON.parse(value);
    const ok = Array.isArray(p) && p.length >= 3 && p.length <= 1000 && p.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite) && q[0] > 11 && q[0] < 13 && q[1] > 7 && q[1] < 10);
    return ok ? (p as [number, number][]) : null;
  } catch {
    return null;
  }
}

/** Turns submitted strings into column values. Fields outside the configuration are ignored. */
export function parseContent(fields: Field[], form: FormData) {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = String(form.get(f.name) ?? "").trim();
    if (f.kind === "checkbox") {
      data[f.name] = v === "on";
    } else if (!v) {
      if (f.required) errors[f.name] = "Fill this in.";
      data[f.name] = f.empty ?? null;
    } else if (f.kind === "int" || f.kind === "float") {
      const n = Number(v.replace(/,/g, ""));
      const { min = -Infinity, max = Infinity } = f;
      if (!Number.isFinite(n) || (f.kind === "int" && !Number.isInteger(n)) || n < min || n > max) errors[f.name] = `Enter a number from ${min} to ${max}.`;
      else data[f.name] = f.name.endsWith("Naira") ? BigInt(n) : n;
    } else if (f.kind === "date" || f.kind === "datetime") {
      const d = new Date(f.kind === "date" ? `${v}T00:00:00Z` : `${v}:00+01:00`);
      if (Number.isNaN(d.getTime())) errors[f.name] = "Enter a valid date.";
      else data[f.name] = d;
    } else if (f.kind === "select" && !f.options?.some(([o]) => o === v)) {
      errors[f.name] = "Choose one of the options.";
    } else if (f.kind === "photo") {
      if (z.uuid().safeParse(v).success) data[f.name] = v;
      else errors[f.name] = "Choose one of the photos.";
    } else if (f.kind === "polygon") {
      const points = parsePolygon(v);
      if (points) data[f.name] = points;
      else errors[f.name] = "Click at least three points on the map.";
    } else if (f.match && !f.match.test(v)) {
      errors[f.name] = "Check this address.";
    } else if (f.max && v.length > f.max) {
      errors[f.name] = `Keep this under ${f.max} characters.`;
    } else {
      data[f.name] = v;
    }
  }
  return { data, errors };
}
