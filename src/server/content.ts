import "server-only";
import type { InstitutionKind, Organisation, PostKind, ProfileGroup } from "@/generated/prisma/enums";
import { db } from "./db";

/** A review copy of the site shows unapproved pages, marked as drafts. Never set on the live site. */
export const isPreview = () => process.env.CONTENT_PREVIEW === "1";
const visible = () => (isPreview() ? {} : { status: "PUBLISHED" as const });
// People are never previewed: names appear only once consent is recorded and the board has published them.
const published = { status: "PUBLISHED" as const };

/** The photo an item uses. Components show it only when the photo itself is published. */
const withPhoto = { photo: { select: { id: true, status: true, captionEn: true, captionHa: true, taken: true, credit: true, width: true, height: true } } } as const;

export async function getPage(slug: string) {
  const page = await db.page.findUnique({ where: { slug }, include: withPhoto, omit: { editorNotes: true } });
  return page && (page.status === "PUBLISHED" || isPreview()) ? page : null;
}

export const getInstitutions = (kinds: InstitutionKind[]) => db.institution.findMany({ where: { kind: { in: kinds }, ...visible() }, include: withPhoto, orderBy: [{ sort: "asc" }, { name: "asc" }] });

export async function countInstitutions() {
  const rows = await db.institution.groupBy({ by: ["kind"], where: visible(), _count: true });
  return Object.fromEntries(rows.map((r) => [r.kind, r._count])) as Partial<Record<InstitutionKind, number>>;
}

export const getProfiles = (groups: ProfileGroup[]) =>
  db.profile.findMany({ where: { group: { in: groups }, ...published }, include: withPhoto, omit: { editorNotes: true, consentNote: true }, orderBy: [{ sort: "asc" }, { name: "asc" }] });

export const getLeaders = (organisation: Organisation, past: boolean) =>
  db.leadershipRole.findMany({ where: { organisation, ...published, endYear: past ? { not: null } : null }, include: withPhoto, orderBy: past ? [{ startYear: "desc" }] : [{ sort: "asc" }] });

export const getProjects = (organisations: Organisation[]) => db.project.findMany({ where: { organisation: { in: organisations }, ...visible() }, include: withPhoto, orderBy: [{ year: "desc" }, { titleEn: "asc" }] });
export const getFeaturedProject = () => db.project.findFirst({ where: { featured: true, ...visible() }, include: withPhoto, orderBy: { updatedAt: "desc" } });

type PostFilter = { kinds?: PostKind[]; yaksa?: boolean; upcoming?: boolean; take?: number };
export const getPosts = ({ kinds, yaksa, upcoming, take = 50 }: PostFilter) =>
  db.post.findMany({
    where: {
      ...visible(),
      membersOnly: false,
      kind: kinds ? { in: kinds } : undefined,
      organisation: yaksa ? { in: ["YAKSA", "YAKSA_BOT"] } : undefined,
      happensAt: upcoming ? { gte: new Date() } : undefined,
    },
    orderBy: upcoming ? { happensAt: "asc" } : [{ publishedAt: { sort: "desc", nulls: "first" } }],
    take,
  });

export const getPost = (id: string) => db.post.findFirst({ where: { id, membersOnly: false, ...visible() }, include: withPhoto });
export const getMemberNotices = () => db.post.findMany({ where: { ...published, membersOnly: true }, orderBy: { publishedAt: "desc" }, take: 20 });

/** Nobody registers until the public can read an approved privacy policy. */
export const registrationOpen = async () => (await getPage("privacy")) !== null;

// Photos are never previewed, because they show people. Only published ones appear.
export const getPhotos = () => db.galleryPhoto.findMany({ where: { ...published, unlisted: false }, omit: { large: true, small: true }, orderBy: [{ sort: "asc" }, { createdAt: "desc" }], take: 300 });
export const getBanner = () => db.galleryPhoto.findFirst({ where: { banner: true, ...published }, select: { id: true, captionEn: true, captionHa: true, width: true, height: true } });

export const getAreas = () => db.mapArea.findMany({ where: visible(), orderBy: { kind: "asc" } });
export const getMappedPlaces = () => db.institution.findMany({ where: { ...visible(), latitude: { not: null }, longitude: { not: null } }, orderBy: { name: "asc" } });
