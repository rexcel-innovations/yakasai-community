// Constants and date rules shared by the browser and the server. Keep this file free of imports.

export const SUB_AREAS = ["Yar Sarkin", "Kan Tudu", "Gyanawa", "Kurna", "Sabuwar Unguwa", "Rimin Kilishi", "Batakulki", "Hauren Balago"] as const;
export const LEVELS = ["PRE_SCHOOL", "PRIMARY", "JUNIOR_SECONDARY", "SENIOR_SECONDARY", "TERTIARY", "POSTGRADUATE"] as const;
export type Level = (typeof LEVELS)[number];

export const CLASSES = {
  PRE_SCHOOL: ["Playgroup", "Nursery 1", "Nursery 2", "Nursery 3"],
  PRIMARY: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"],
  JUNIOR_SECONDARY: ["JSS1", "JSS2", "JSS3"],
  SENIOR_SECONDARY: ["SS1", "SS2", "SS3"],
  TERTIARY: ["100 level", "200 level", "300 level", "400 level", "500 level", "600 level", "ND1", "ND2", "HND1", "HND2", "NCE1", "NCE2", "NCE3"],
  POSTGRADUATE: ["PGD", "Masters", "PhD"],
} as const satisfies Record<Level, readonly string[]>;

export const STREAMS = ["Arts", "Science", "Commercial"] as const;
export const EXAMS = ["WAEC", "NECO", "JAMB"] as const;
export const INSTITUTION_TYPES = ["University", "Polytechnic", "College of education"] as const;

export const LEVEL_LABELS: Record<Level, [en: string, ha: string]> = {
  PRE_SCHOOL: ["Pre-school", "Nazare"],
  PRIMARY: ["Primary", "Firamare"],
  JUNIOR_SECONDARY: ["Junior secondary", "Ƙaramar sakandare"],
  SENIOR_SECONDARY: ["Senior secondary", "Babbar sakandare"],
  TERTIARY: ["Tertiary", "Babbar makaranta (jami'a, kwaleji)"],
  POSTGRADUATE: ["Postgraduate", "Digiri na gaba"],
};

/** Today's calendar date in Nigeria, as yyyy-mm-dd. */
export const lagosToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);

/** Whole years between two yyyy-mm-dd dates. */
export function ageOn(dob: string, today: string) {
  const [by, bm, bd] = dob.split("-").map(Number);
  const [y, m, d] = today.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

const SCHOOL_LEVELS: readonly Level[] = ["PRE_SCHOOL", "PRIMARY", "JUNIOR_SECONDARY", "SENIOR_SECONDARY"];
/** School pupils always register through a guardian, and so does anyone under 18. */
export const needsGuardian = (level: Level, dob: string, today: string) =>
  SCHOOL_LEVELS.includes(level) || (/^\d{4}-\d{2}-\d{2}$/.test(dob) && ageOn(dob, today) < 18);

/** Academic sessions change over in September. */
export function currentSession(today: string) {
  const [y, m] = today.split("-").map(Number);
  const start = m >= 9 ? y : y - 1;
  return `${start}/${start + 1}`;
}

export const ERROR_TEXT: Record<string, [en: string, ha: string]> = {
  required: ["Fill this in.", "Cike wannan wuri."],
  tooLong: ["This is too long.", "Ya yi tsawo da yawa."],
  consent: ["Tick this box to continue.", "Yi alama a nan domin ci gaba."],
  phone: ["Enter a valid phone number, such as 0803 123 4567.", "Rubuta lambar waya daidai, kamar 0803 123 4567."],
  email: ["Enter a valid email address.", "Rubuta adireshin imel daidai."],
  fullName: ["Enter first name and surname.", "Rubuta suna da sunan mahaifi."],
  dob: ["Check the date of birth.", "Duba ranar haihuwa."],
  year: ["Enter a year between 2020 and 2045.", "Rubuta shekara tsakanin 2020 da 2045."],
  check: ["Check this answer.", "Duba wannan amsa."],
  photo: ["Use a JPG, PNG or WebP photo under 5 MB.", "Yi amfani da hoto JPG, PNG ko WebP da bai wuce 5 MB ba."],
};
