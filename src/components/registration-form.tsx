"use client";
import { useState } from "react";
import { tr, type Lang } from "@/lib/i18n";
import { CLASSES, EXAMS, INSTITUTION_TYPES, LEVEL_LABELS, LEVELS, needsGuardian, STREAMS, SUB_AREAS, type Level } from "@/lib/study";
import { register, updateMyStudy } from "@/server/actions/public";
import { ActionForm, CheckField, Choices, SelectField, TextField, Trap, type Option } from "./form";

const same = (values: readonly string[]): Option[] => values.map((v) => [v, v]);

export type StudyValues = { level: Level; school: string; className: string; details: Record<string, unknown> };

function StudyFields({ lang, level, setLevel, initial }: { lang: Lang; level: Level | ""; setLevel: (l: Level | "") => void; initial?: StudyValues }) {
  const t = tr(lang);
  // Saved answers only apply while the level is unchanged.
  const saved = initial?.level === level ? initial : undefined;
  const d = (k: string) => (saved?.details[k] as string | undefined) ?? "";
  const higher = level === "TERTIARY" || level === "POSTGRADUATE";
  const streams: Option[] = [[STREAMS[0], t("Arts", "Fasaha (Arts)")], [STREAMS[1], t("Science", "Kimiyya")], [STREAMS[2], t("Commercial", "Kasuwanci")]];
  const kinds: Option[] = [
    [INSTITUTION_TYPES[0], t("University", "Jami'a")],
    [INSTITUTION_TYPES[1], t("Polytechnic", "Kwalejin fasaha (Polytechnic)")],
    [INSTITUTION_TYPES[2], t("College of education", "Kwalejin ilimi")],
  ];

  return (
    <>
      <SelectField
        name="level"
        label={t("Level of study", "Matakin karatu")}
        options={LEVELS.map((l) => [l, t(...LEVEL_LABELS[l])])}
        value={level}
        onChange={(e) => setLevel(e.target.value as Level | "")}
        required
      />
      {level && (
        <div className="two" key={level}>
          <TextField name="school" label={higher ? t("Institution", "Makaranta (jami'a ko kwaleji)") : t("School", "Makaranta")} defaultValue={saved?.school} maxLength={160} required />
          <SelectField
            name="className"
            label={level === "POSTGRADUATE" ? t("Programme", "Shirin karatu") : level === "TERTIARY" ? t("Current level", "Mataki na yanzu") : t("Class", "Aji")}
            options={same(CLASSES[level])}
            defaultValue={saved?.className}
            required
          />
          {level === "PRIMARY" && <TextField name="islamiyya" label={t("Islamiyya attended", "Makarantar Islamiyya")} defaultValue={d("islamiyya")} maxLength={160} />}
          {level === "SENIOR_SECONDARY" && (
            <>
              <SelectField name="stream" label={t("Stream", "Fanni")} options={streams} defaultValue={d("stream")} required />
              <Choices
                name="exams"
                type="checkbox"
                label={t("Exams planned", "Jarabawar da za a rubuta")}
                options={same(EXAMS)}
                chosen={(saved?.details.exams as string[] | undefined) ?? []}
              />
            </>
          )}
          {level === "TERTIARY" && (
            <>
              <SelectField name="institutionType" label={t("Type of institution", "Nau'in makaranta")} options={kinds} defaultValue={d("institutionType")} required />
              <TextField name="course" label={t("Course", "Kwas")} defaultValue={d("course")} maxLength={120} required />
              <TextField name="matricNumber" label={t("Matric number", "Lambar ɗalibi (matric)")} defaultValue={d("matricNumber")} maxLength={40} />
              <TextField name="graduationYear" label={t("Expected graduation year", "Shekarar kammalawa")} inputMode="numeric" pattern="20[2-4][0-9]" defaultValue={d("graduationYear")} required />
            </>
          )}
          {level === "POSTGRADUATE" && (
            <>
              <TextField name="field" label={t("Field of study", "Fannin karatu")} defaultValue={d("field")} maxLength={120} required />
              <TextField name="completionYear" label={t("Expected completion year", "Shekarar kammalawa")} inputMode="numeric" pattern="20[2-4][0-9]" defaultValue={d("completionYear")} required />
              <CheckField name="mentor" label={t("I am willing to mentor a younger student", "Zan iya yi wa ƙaramin ɗalibi jagora")} defaultChecked={saved?.details.mentor === true} />
            </>
          )}
        </div>
      )}
    </>
  );
}

export function RegistrationForm({ lang, today }: { lang: Lang; today: string }) {
  const t = tr(lang);
  const [level, setLevel] = useState<Level | "">("");
  const [dob, setDob] = useState("");
  const guardian = level !== "" && needsGuardian(level, dob, today);
  const ready = level !== "" && dob !== "";

  return (
    <ActionForm
      action={register}
      lang={lang}
      submit={ready ? t("Send registration", "Aika rajista") : undefined}
      dialog={{
        title: t("Registration received", "An karɓi rajista"),
        body: t(
          "Copy this reference number down now. You need it to check the result. A YAKSA officer will verify the details offline.",
          "Rubuta wannan lamba yanzu. Za ku buƙace ta domin duba sakamako. Jami'in YAKSA zai tantance bayanan kai tsaye.",
        ),
        done: t("I have copied it", "Na rubuta"),
        href: `/${lang}/yaksa/status`,
      }}
    >
      <Trap />
      <fieldset>
        <legend>{t("The student", "Ɗalibi")}</legend>
        <TextField name="fullName" label={t("Full name", "Cikakken suna")} autoComplete="off" maxLength={120} required />
        <div className="two">
          <TextField name="dateOfBirth" label={t("Date of birth", "Ranar haihuwa")} type="date" max={today} value={dob} onChange={(e) => setDob(e.target.value)} required />
          <Choices name="gender" label={t("Gender", "Jinsi")} options={[["FEMALE", t("Female", "Mace")], ["MALE", t("Male", "Namiji")]]} required />
        </div>
        <StudyFields lang={lang} level={level} setLevel={setLevel} />
      </fieldset>

      {!ready && <p className="hint">{t("Choose the date of birth and level to see the rest of the form.", "Zaɓi ranar haihuwa da matakin karatu domin ganin sauran fom ɗin.")}</p>}

      {ready && (
        <>
          {guardian && (
            <fieldset>
              <legend>{t("Parent or guardian", "Iyaye ko mai kula")}</legend>
              <p className="hint">{t("A parent or guardian fills in this form for school pupils and anyone under 18.", "Iyaye ko mai kula ne zai cika wa ɗan makaranta da wanda bai kai shekara 18 ba.")}</p>
              <div className="two">
                <TextField name="guardianName" label={t("Guardian's full name", "Cikakken sunan mai kula")} autoComplete="name" maxLength={120} required />
                <SelectField
                  name="guardianRelationship"
                  label={t("Relationship to the student", "Dangantaka da ɗalibi")}
                  options={[["Father", t("Father", "Uba")], ["Mother", t("Mother", "Uwa")], ["Other guardian", t("Other guardian", "Wani mai kula")]]}
                  required
                />
                <TextField name="guardianPhone" label={t("Guardian's phone", "Lambar wayar mai kula")} type="tel" autoComplete="tel" required />
                <TextField name="guardianEmail" label={t("Guardian's email", "Imel na mai kula")} type="email" autoComplete="email" />
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>{t("Home in Yakasai", "Gida a Yakasai")}</legend>
            <div className="two">
              <Choices name="ward" label={t("Ward", "Unguwa")} options={[["A", "Yakasai A"], ["B", "Yakasai B"]]} required />
              <SelectField name="subArea" label={t("Area", "Wuri")} options={same(SUB_AREAS)} required />
              <TextField name="street" label={t("Street", "Titi ko layi")} maxLength={120} required />
              <TextField name="houseNumber" label={t("House number", "Lambar gida")} maxLength={30} />
            </div>
            <TextField name="compound" label={t("Family house or compound name", "Sunan gidan iyali")} hint={t("This helps the officer verify the registration.", "Wannan zai taimaka wa jami'i wajen tantancewa.")} maxLength={120} />
            <CheckField name="bornInYakasai" label={t("The student was born in Yakasai and lives there now.", "An haifi ɗalibin a Yakasai, kuma yana zaune a can yanzu.")} required />
          </fieldset>

          <fieldset>
            <legend>{t("Contact and extras", "Tuntuɓa da ƙarin bayani")}</legend>
            {!guardian && (
              <div className="two">
                <TextField name="phone" label={t("Phone", "Lambar waya")} type="tel" autoComplete="tel" required />
                <TextField name="email" label={t("Email", "Imel")} type="email" autoComplete="email" />
              </div>
            )}
            <TextField name="photo" label={t("Photo of the student", "Hoton ɗalibi")} hint={t("Only YAKSA officers and Rexcel Innovations, who run the system, can open it. JPG, PNG or WebP, under 5 MB.", "Jami'an YAKSA da Rexcel Innovations, masu tafiyar da tsarin, ne kaɗai za su gani. JPG, PNG ko WebP, ƙasa da 5 MB.")} type="file" accept="image/jpeg,image/png,image/webp" />
            <TextField name="skills" label={t("Skills and interests", "Basira da sha'awa")} hint={t("Such as coding, sports, debate, Qur'anic recitation or arts.", "Kamar kwamfuta, wasanni, muhawara, karatun Alƙur'ani ko zane.")} maxLength={300} />
            <TextField name="supportNeeded" label={t("Support needed", "Tallafin da ake buƙata")} hint={t("Such as fees, books, tutoring or admission guidance.", "Kamar kuɗin makaranta, littattafai, darussa ko shawarar shiga makaranta.")} maxLength={300} />
            <CheckField name="volunteer" label={t("Willing to volunteer for YAKSA activities", "A shirye domin aikin sa kai na YAKSA")} />
            {!guardian && <CheckField name="directoryOptIn" label={t("List me in a future directory of students and graduates", "A saka ni a jerin ɗalibai da masu digiri nan gaba")} />}
          </fieldset>

          <fieldset>
            <legend>{t("Consent", "Izini")}</legend>
            <p>
              <a href={`/${lang}/privacy`} target="_blank">{t("Read the privacy policy", "Karanta manufar sirri")}</a>
            </p>
            <CheckField name="dataConsent" label={t("I agree that YAKSA may keep these details to run its membership.", "Na yarda YAKSA ta adana waɗannan bayanai domin tafiyar da harkar mambobi.")} required />
            {guardian && <CheckField name="guardianConsent" label={t("I am this student's parent or guardian, and I agree to this registration.", "Ni ne mahaifi ko mai kula da wannan ɗalibi, kuma na amince da rajistar.")} required />}
          </fieldset>
        </>
      )}
    </ActionForm>
  );
}

export function UpdateStudyForm({ lang, initial }: { lang: Lang; initial: StudyValues }) {
  const [level, setLevel] = useState<Level | "">(initial.level);
  return (
    <ActionForm action={updateMyStudy} lang={lang} submit={tr(lang)("Save", "Adana")}>
      <StudyFields lang={lang} level={level} setLevel={setLevel} initial={initial} />
    </ActionForm>
  );
}
