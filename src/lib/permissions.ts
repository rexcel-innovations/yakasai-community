import type { AdminRole } from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: "Super Admin (Rexcel)",
  PRESIDENT: "YAKSA President",
  SECRETARY: "YAKSA Secretary",
  PRO: "YAKSA PRO",
  BOT: "YAKSA Board of Trustees",
  ZUMUNTA: "Zumunta leadership",
  EDITORIAL_BOARD: "Editorial board",
};

/** Who may do what. The Super Admin may do everything, so is not listed. */
const GRANTS = {
  "members.view": ["PRESIDENT", "SECRETARY", "BOT"],
  "members.review": ["PRESIDENT", "SECRETARY"],
  "members.export": ["PRESIDENT", "SECRETARY"],
  "dues.record": ["SECRETARY"],
  "giga.manage": ["PRESIDENT", "SECRETARY"],
  "mentors.manage": ["PRESIDENT", "SECRETARY"],
  "events.manage": ["PRESIDENT", "SECRETARY", "PRO"],
  "content.edit": ["PRESIDENT", "SECRETARY", "PRO", "BOT", "ZUMUNTA", "EDITORIAL_BOARD"],
  "content.approve": ["EDITORIAL_BOARD"],
  /** The founding accounts belong to the Zumunta leadership and the YAKSA BoT, not the editorial board. */
  "history.approve": ["ZUMUNTA", "BOT"],
  "posts.publish": ["PRESIDENT", "SECRETARY", "PRO", "EDITORIAL_BOARD"],
  /** Officers may be standing themselves, so the trustees publish elections and their results. */
  "elections.publish": ["BOT"],
  "messages.view": ["SECRETARY", "PRO", "ZUMUNTA", "EDITORIAL_BOARD"],
  /** Only those who may open the member list, because a message reaches members and guardians. */
  "messages.send": ["PRESIDENT", "SECRETARY"],
  /** Data protection belongs to the trustees. */
  "retention.manage": ["BOT"],
  "team.manage": [],
  "audit.view": ["BOT"],
} satisfies Record<string, AdminRole[]>;

export type Permission = keyof typeof GRANTS;

export const can = (role: AdminRole, permission: Permission) => role === "SUPER_ADMIN" || (GRANTS[permission] as AdminRole[]).includes(role);

/** The permission needed to publish an item, or to change it once it is public. */
export function publishPermission(type: { board: boolean; publish?: Permission }, slug?: unknown): Permission {
  if (slug === "history") return "history.approve";
  if (type.publish) return type.publish;
  return type.board ? "content.approve" : "posts.publish";
}

export const PUBLISHERS: Partial<Record<Permission, string>> = {
  "history.approve": "the Zumunta leadership and the YAKSA Board of Trustees",
  "content.approve": "the editorial board",
  "elections.publish": "the YAKSA Board of Trustees",
  "posts.publish": "YAKSA officers and the editorial board",
};
