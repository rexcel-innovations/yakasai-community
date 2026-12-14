// Loads the release 1 content inventory (docs/PROJECT_PLAN.md) as drafts.
// Safe to run again: anything already in the database is left as it is.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { PAGES } from "./seed-pages";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, options: "-c TimeZone=UTC" }) });

type Kind = "QURANIC_SCHOOL" | "ISLAMIYYA" | "MOSQUE" | "CLINIC" | "MARKET";
type SchoolType = "PUBLIC" | "PRIVATE" | "COMMUNITY";

const SCHOOLS: [name: string, type: SchoolType, en?: string, ha?: string][] = [
  ["Shahuchi Special Primary School", "PUBLIC", "Established by the British colonial administration around 1927.", "Gwamnatin mulkin mallaka ta Birtaniya ta kafa ta kusan shekarar 1927."],
  ["Rimi City Primary School", "PUBLIC"],
  ["Shekara Girls Secondary School", "PUBLIC"],
  ["Yakasai Sabuwar Unguwa Girls Secondary School", "PUBLIC"],
  ["Alfarma Comprehensive School", "PRIVATE"],
  ["Abubakar Adamis Academy", "PRIVATE"],
  ["Rahama Bright Academy", "PRIVATE"],
  ["Khadija Best Academy", "PRIVATE"],
  [
    "H&M Girls Science College",
    "COMMUNITY",
    "Full scholarship for six years of secondary school, for girls who live in Yakasai and its environs.",
    "Cikakken tallafin karatu na shekaru shida na sakandare, ga 'yan mata mazauna Yakasai da kewaye.",
  ],
  [
    "Jalli Model Primary School",
    "COMMUNITY",
    "Full scholarship for six years of primary school, for boys and girls of Yakasai and its environs.",
    "Cikakken tallafin karatu na shekaru shida na firamare, ga yara maza da mata na Yakasai da kewaye.",
  ],
  ["Mirqatu Secondary School", "COMMUNITY"],
];

const PLACES: Record<Kind, string[]> = {
  QURANIC_SCHOOL: [
    "Makarantar Allon Malam Audu Mai Yan Makaranta",
    "Makarantar Malam Usman Baffa Kantudu",
    "Makarantar Malam Tadda",
    "Makarantar Malam Buhari",
    "Makarantar Malam Audu Bauna",
    "Makarantar Malam Ayuba Lokon Jajaye",
    "Makarantar Malam Shuaibu Batakulki",
  ],
  ISLAMIYYA: [
    "Mirqatul Islam Islamiyya",
    "Balarabe Adamu Islamiyya",
    "Tahfizul Qur'an Islamiyya, Gyanawa",
    "Ihya'u Ulumuddin Islamiyya, Lokon Makaranta",
    "Ihyaussunah Islamiyya, Bola",
  ],
  MOSQUE: ["Masallacin Jalli", "Masallacin Gyanawa", "Masallacin Zawiyya", "Masallacin Umaru Na Bauchi", "Masallacin Sharu Ado", "Masallacin Nuhu Inshora"],
  CLINIC: ["Yakasai Zumunta Clinic", "Zubairiyya Clinic"],
  MARKET: ["Kasuwar Rimi"],
};

type Group = "BUSINESS" | "TITLE_HOLDER" | "PUBLIC_OFFICE" | "WARD_HEAD";
type Person = { group: Group; name: string; en: string; ha: string; deceased?: boolean; notes?: string };
const CHECK = "Check the office again on the day of publication.";

const PEOPLE: Person[] = [
  { group: "BUSINESS", name: "Alhaji Sani Kwangila Yakasai", en: "Businessman", ha: "Ɗan kasuwa", deceased: true },
  { group: "BUSINESS", name: "Alhaji Kabiru Sani Kwangila Yakasai", en: "Chairman, SKY Technical and Construction Company", ha: "Shugaba, SKY Technical and Construction Company" },
  { group: "BUSINESS", name: "Alhaji Sani Dahiru Yakasai", en: "Chairman, SDY Constructions", ha: "Shugaba, SDY Constructions", deceased: true },
  { group: "BUSINESS", name: "Alhaji Aminu Dahiru Yakasai", en: "Businessman", ha: "Ɗan kasuwa" },
  { group: "BUSINESS", name: "Alhaji Muhammad Shazali Hassan", en: "MD/CEO, H&M Civil Engineering and Construction Company", ha: "Babban Darakta, H&M Civil Engineering and Construction Company" },
  { group: "BUSINESS", name: "Alhaji Haruna Babayye", en: "Chairman, BBY Group of Companies", ha: "Shugaba, BBY Group of Companies" },
  { group: "TITLE_HOLDER", name: "Alhaji Balarabe Adamu Yakasai", en: "Falakin Kano", ha: "Falakin Kano" },
  { group: "TITLE_HOLDER", name: "Alhaji Auwalu Mudi Yakasai", en: "Danmalikin Kano, District Head of Rimin Gado", ha: "Ɗanmalikin Kano, Hakimin Rimin Gado" },
  { group: "TITLE_HOLDER", name: "Pharm. Ahmed Ibrahim Yakasai", en: "Kachallan Kano", ha: "Kachallan Kano" },
  { group: "TITLE_HOLDER", name: "ACG Aminu Ahmad Sadiq (rtd)", en: "Bunun Kano", ha: "Bunun Kano" },
  { group: "TITLE_HOLDER", name: "Ambassador Ahmed Umar", en: "Sarkin Yakin Kano", ha: "Sarkin Yaƙin Kano" },
  { group: "TITLE_HOLDER", name: "Alhaji Mujtaba Abubakar Abba", en: "Dokajin Kano", ha: "Dokajin Kano" },
  { group: "PUBLIC_OFFICE", name: "Hon. Muntari Ishaq Yakasai", en: "Commissioner for Humanitarian Affairs", ha: "Kwamishinan Harkokin Jin Ƙai", notes: CHECK },
  { group: "PUBLIC_OFFICE", name: "Hon. Muhammad Garba", en: "Former Commissioner for Information", ha: "Tsohon Kwamishinan Yaɗa Labarai", notes: CHECK },
  { group: "PUBLIC_OFFICE", name: "Hon. Abubakar Nuhu Danburan", en: "Former Member, House of Representatives", ha: "Tsohon Ɗan Majalisar Wakilai", notes: CHECK },
  {
    group: "PUBLIC_OFFICE",
    name: "Hon. Umar Ibrahim Elyakub",
    en: "Former Member, House of Representatives; former Minister of State for Works",
    ha: "Tsohon Ɗan Majalisar Wakilai; tsohon Ƙaramin Ministan Ayyuka",
    notes: CHECK,
  },
  { group: "PUBLIC_OFFICE", name: "Dr. Garzali Muhammad", en: "Special Adviser to the President on Development Economy", ha: "Mai ba Shugaban Ƙasa shawara kan tattalin arzikin ci gaba", notes: CHECK },
  { group: "PUBLIC_OFFICE", name: "Alhaji Tanko Yakasai", en: "Elder statesman", ha: "Dattijon ƙasa", notes: "From press reports. Confirm with the family." },
  { group: "WARD_HEAD", name: "Habibu Dauda Yakasai", en: "Ward Head, Yakasai B", ha: "Mai Unguwa, Yakasai B", notes: "From press reports. Confirm before publishing. The Ward Head of Yakasai A is still to be supplied." },
];

/** Administrative boundary from OpenStreetMap, relation 3710790. A draft until people who know the ground check it. */
const BOUNDARY: [lat: number, lng: number][] = [[11.993311,8.519871],[11.99284,8.520158],[11.992517,8.520372],[11.992534,8.521734],[11.992875,8.522849],[11.992997,8.523939],[11.993015,8.525607],[11.992248,8.527558],[11.992574,8.527809],[11.993073,8.528644],[11.991073,8.529705],[11.990749,8.531103],[11.990464,8.531912],[11.991716,8.53237],[11.992768,8.533016],[11.993398,8.533519],[11.993449,8.533589],[11.993731,8.533253],[11.993797,8.533223],[11.99412,8.532838],[11.994858,8.532511],[11.994523,8.531677],[11.995024,8.531616],[11.995668,8.531163],[11.996785,8.530295],[11.99875,8.528644],[11.999204,8.528161],[11.998713,8.527547],[11.998167,8.526628],[11.997656,8.52508],[11.9975,8.524877],[11.997237,8.52469],[11.997093,8.524467],[11.996533,8.523609],[11.995902,8.522655],[11.995804,8.522445],[11.995122,8.520984],[11.993657,8.52022]];

async function main() {
  await db.page.createMany({ data: PAGES, skipDuplicates: true });
  await db.institution.createMany({
    data: SCHOOLS.map(([name, schoolType, descriptionEn, descriptionHa], i) => ({ kind: "SCHOOL" as const, name, schoolType, descriptionEn, descriptionHa, sort: i * 10 })),
    skipDuplicates: true,
  });
  await db.institution.createMany({
    data: (Object.keys(PLACES) as Kind[]).flatMap((kind) => PLACES[kind].map((name, i) => ({ kind, name, sort: i * 10 }))),
    skipDuplicates: true,
  });
  await db.profile.createMany({
    data: PEOPLE.map((p, i) => ({ group: p.group, name: p.name, roleEn: p.en, roleHa: p.ha, deceased: p.deceased ?? false, editorNotes: p.notes, sort: i * 10 })),
    skipDuplicates: true,
  });
  await db.mapArea.createMany({
    data: [{ kind: "BOUNDARY", name: "Yakasai", points: BOUNDARY, source: "OpenStreetMap contributors (ODbL), relation 3710790. Check against the Ward Heads' knowledge before publishing." }],
    skipDuplicates: true,
  });
  console.log(`Pages ${await db.page.count()}, places ${await db.institution.count()}, people ${await db.profile.count()}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
