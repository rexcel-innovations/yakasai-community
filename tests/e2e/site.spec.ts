import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { CODES_PORT, TERMII_PORT } from "../../playwright.config";
import { PASSWORD } from "./global-setup";

test.describe.configure({ mode: "serial" });

function totp(secret: string) {
  const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac("sha1", key).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
}

/** First sign-in: temporary password, then a new password. */
async function signIn(page: Page, username: string, base = "") {
  await page.goto(`${base}/admin/login`);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (base) {
    const secret = await page.getByTestId("totp-secret").innerText();
    await page.goto(`${base}/admin/content/posts`);
    await expect(page).toHaveURL(/admin\/setup/); // a password alone opens nothing
    await page.getByLabel("6-digit code").fill(totp(secret));
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await page.getByLabel("Temporary password").fill(PASSWORD);
  await page.getByLabel("New password", { exact: true }).fill("a much better phrase 9");
  await page.getByLabel("New password again").fill("a much better phrase 9");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

const noSerious = async (page: Page) => {
  // After a click inside the site, the title can arrive a moment after the page.
  await expect(page).toHaveTitle(/./);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
};

let reference = "";
let memberNo = "";
const texts = async (): Promise<{ to: string; sms: string }[]> => (await fetch(`http://127.0.0.1:${TERMII_PORT}`)).json();
let code = "";

test("nothing unapproved is public, and registration stays shut without a privacy policy", async ({ page }) => {
  await page.goto("/en/history");
  await expect(page.getByText("This page is being prepared.")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Bagauda");
  expect((await page.goto("/en/no-such-page"))!.status()).toBe(404);
  await page.goto("/en/education");
  await expect(page.getByText("H&M Girls Science College")).toHaveCount(0);
  await page.goto("/en/yaksa/register");
  await expect(page.getByText("Registration has not opened yet.")).toBeVisible();
});

test("the editorial board approves pages, and cannot publish a person without consent", async ({ page }) => {
  await signIn(page, "board");
  for (const title of ["Privacy policy", "Education", "Geography and map", "Gallery"]) {
    await page.goto("/admin/content/pages");
    await page.locator("table").getByRole("link", { name: title, exact: true }).click();
    await page.getByRole("button", { name: "Approve and publish" }).click();
    await expect(page.getByText("Published.")).toBeVisible();
  }
  await page.goto("/admin/content/profiles");
  await page.getByRole("link", { name: "Alhaji Haruna Babayye" }).click();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Record consent before publishing.")).toBeVisible();
  await page.goto("/admin/members");
  await expect(page.getByText("Your role does not open that page.")).toBeVisible();
  await page.goto("/admin/content/pages");
  await page.getByRole("link", { name: "History and heritage", exact: true }).click();
  await expect(page.getByText("This page belongs to the Zumunta leadership")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve and publish" })).toHaveCount(0);
});

test("the Zumunta leadership approves the founding accounts", async ({ page }) => {
  await signIn(page, "zumunta");
  await page.goto("/admin/content/pages");
  await page.getByRole("link", { name: "History and heritage", exact: true }).click();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();

  await page.goto("/en/history");
  await expect(page.locator("main")).toContainText("Bagauda");
  await expect(page.getByText("Still needed")).toHaveCount(0); // board notes stay private
  await page.getByRole("link", { name: "Hausa" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tarihi da al'adu");
  await expect(page.locator("html")).toHaveAttribute("lang", "ha");
});

test("a guardian registers a pupil", async ({ page }) => {
  await page.goto("/en/yaksa/register");
  await page.getByLabel("Full name").fill("Amina Gwaji");
  await page.getByLabel("Date of birth").fill("2012-05-01");
  await page.getByLabel("Female").check();
  await page.getByLabel("Level of study").selectOption("SENIOR_SECONDARY");
  await page.getByRole("button", { name: "Send registration" }).click();
  await expect(page.getByText("Some answers need attention").first()).toBeVisible();
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Amina Gwaji"); // answers are kept

  await page.getByLabel("School", { exact: true }).fill("Shekara Girls Secondary School");
  await page.getByLabel("Class").selectOption("SS3");
  await page.getByLabel("Stream").selectOption("Science");
  await page.getByLabel("JAMB").check();
  await page.getByLabel("Guardian's full name").fill("Hauwa Gwaji");
  await page.getByLabel("Relationship to the student").selectOption("Mother");
  await page.getByLabel("Guardian's phone").fill("123");
  await page.getByRole("radio", { name: "Yakasai A" }).check();
  await page.getByLabel("Area").selectOption("Gyanawa");
  await page.getByLabel("Street").fill("Layin Gwaji");
  await page.getByLabel(/was born in Yakasai/).check();
  await page.getByLabel(/I agree that YAKSA/).check();
  await page.getByLabel(/parent or guardian, and I agree/).check();
  await page.getByLabel(/Photo of the student/).setInputFiles({ name: "p.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("button", { name: "Send registration" }).click();
  await expect(page.getByText("Enter a valid phone number")).toBeVisible();
  await noSerious(page);
  await page.getByLabel("Guardian's phone").fill("0803 123 4567");
  await page.getByRole("button", { name: "Send registration" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  reference = await dialog.locator(".code").innerText();
  await dialog.getByRole("button").click();
  await page.getByLabel("Reference number").fill(reference.toLowerCase());
  await page.getByLabel("Student's date of birth").fill("2012-05-01");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("has not verified it yet")).toBeVisible();
  await expect.poll(texts).toEqual([expect.objectContaining({ to: "2348031234567", sms: expect.stringContaining(reference) })]);
});

test("the Secretary verifies the pupil, records dues and exports the list", async ({ page }) => {
  await signIn(page, "secretary");
  await page.getByRole("link", { name: /waiting for verification/ }).click();
  await page.getByRole("link", { name: "Amina Gwaji" }).click();
  await expect(page.getByAltText("Photo of Amina Gwaji")).toHaveJSProperty("complete", true);
  await noSerious(page);
  await page.getByLabel(/was born in Yakasai/).check();
  await page.getByLabel(/lives in Yakasai/).check();
  await page.getByRole("button", { name: "Mark as verified" }).click();
  code = await page.locator(".reveal .code").innerText();
  memberNo = /YAKSA-\d\d-\d{5}/.exec(await page.locator("main").innerText())![0];

  await expect.poll(async () => (await texts()).at(-1)!.sms).toContain(memberNo);
  expect(JSON.stringify(await texts())).not.toContain(code);

  await page.reload();
  await page.getByLabel("Amount (naira)").fill("500");
  await page.getByLabel("Receipt number").fill("R-001");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Payment recorded.")).toBeVisible();

  await page.goto("/admin/members?className=SS3");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Export/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^yaksa-members-.*\.csv$/);
});

test("the Secretary messages a group, and the guardian gets it once", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("secretary");
  await page.getByLabel("Password").fill("a much better phrase 9");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/admin/members?className=SS3");
  await page.getByRole("link", { name: "Message this group" }).click();
  await expect(page.getByText("SS3: 1 member. 1 by phone, 0 by email.")).toBeVisible();
  await page.getByLabel("Message", { exact: true }).fill("YAKSA: ajin JAMB ranar Asabar 🎉");
  await page.getByRole("button", { name: "Send to 1 phone" }).click();
  await expect(page.getByText("An SMS cannot carry: 🎉")).toHaveCount(1);
  await page.getByLabel("Message", { exact: true }).fill("YAKSA: ajin JAMB ranar Asabar, ƙarfe 4.");
  await expect(page.getByText("It will arrive as: YAKSA: ajin JAMB ranar Asabar, karfe 4.")).toBeVisible();
  await noSerious(page);
  await page.getByLabel("Your phone number").fill("0803 000 1111");
  await page.getByRole("button", { name: "Send a test" }).click();
  await expect(page.getByText("Test sent.")).toBeVisible();
  const before = (await texts()).length;
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Send to 1 phone" }).click();
  await expect(page.getByRole("heading", { name: "SMS message" })).toBeVisible();
  await expect.poll(async () => { await page.reload(); return page.locator(".facts").innerText(); }).toMatch(/^1\s+sent/);
  await noSerious(page);
  const after = await texts();
  expect(after).toHaveLength(before + 1);
  expect(after.at(-1)).toMatchObject({ to: "2348031234567", sms: "YAKSA: ajin JAMB ranar Asabar, karfe 4." });
});

test("the member opens the account, updates the class, and the card checks out without a name", async ({ page }) => {
  await page.goto("/en/yaksa/activate");
  await page.getByLabel("Member ID").fill(memberNo);
  await page.getByLabel("Activation code").fill(code);
  await page.getByLabel("New password", { exact: true }).fill("amina and hauwa");
  await page.getByLabel("New password again").fill("amina and hauwa");
  await page.getByRole("button", { name: "Open account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Amina Gwaji");
  await expect(page.getByText("₦500")).toBeVisible();
  await noSerious(page);

  await page.getByLabel("Class").selectOption("SS2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved for this session.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Class")).toHaveValue("SS2");
  await expect(page.getByLabel("JAMB")).toBeChecked();

  const { Client } = await import("pg");
  const c = new Client({ connectionString: process.env.DATABASE_URL_TEST });
  await c.connect();
  const token = (await c.query('SELECT "cardToken" FROM "Membership" WHERE "memberNo" = $1', [memberNo])).rows[0].cardToken;
  await c.end();
  await page.context().clearCookies();
  await page.goto(`/en/yaksa/card/${token}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Valid YAKSA card");
  await expect(page.locator("main")).not.toContainText("Amina");
});

test("outsiders cannot open admin pages, photos or exports", async ({ page, request }) => {
  for (const p of ["/admin", "/admin/members", "/admin/team", "/admin/records", "/admin/members/export", "/admin/photo/00000000-0000-7000-8000-000000000000"]) {
    const r = await request.get(p, { maxRedirects: 0 });
    expect([307, 303], p).toContain(r.status());
  }
  for (const p of ["member", "elections"]) {
    await page.goto(`/en/yaksa/${p}`);
    await expect(page).toHaveURL(/yaksa\/login/);
  }
});

test("two-factor sign-in still works when it is switched on", async ({ page }) => {
  await signIn(page, "coded", `http://localhost:${CODES_PORT}`);
});

test("the Super Admin runs the gallery, map, event, mentor and Y-GIGA features", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await signIn(page, "rexcel");
  await page.goto("/admin/members");
  await expect(page.getByRole("link", { name: "Amina Gwaji" })).toBeVisible();
  await page.goto("/admin/audit");
  await expect(page.getByText(/Verified and issued YAKSA-/)).toBeVisible();

  // Gallery: no consent, no publishing.
  await page.goto("/admin/gallery");
  await page.getByLabel("Photos").setInputFiles({ name: "Old market.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("button", { name: "Upload" }).click();
  await page.getByRole("link", { name: "Old market" }).click();
  await page.getByLabel("When it was taken").fill("About 1960");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.locator(".err")).toBeVisible();
  await page.getByLabel(/Everyone recognisable agreed/).check();
  await page.getByLabel("Use as the home page banner").check();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();

  // A portrait on a profile: hidden until the photo itself is approved, and never in the gallery if unlisted.
  await page.goto("/admin/gallery");
  await page.getByLabel("Photos").setInputFiles({ name: "Portrait.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("link", { name: "Portrait" })).toBeVisible();
  await page.goto("/admin/content/profiles/new");
  await page.getByLabel("Group").selectOption("TITLE_HOLDER");
  await page.getByLabel("Name", { exact: true }).fill("Example Holder");
  for (const l of ["Title or office (English)", "Title or office (Hausa)"]) await page.getByLabel(l).fill("Example title");
  await page.getByLabel(/^Photo/).selectOption({ label: "Portrait (not approved yet)" });
  await expect(page.getByAltText("The chosen photo")).toBeVisible();
  await page.getByLabel(/Date consent was given/).fill("2026-12-01");
  await noSerious(page);
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/admin/content/pages");
  await page.getByRole("link", { name: /title holders/i }).click();
  await page.getByLabel(/^Photo/).selectOption({ label: "Old market" });
  for (const l of ["Text (English)", "Text (Hausa)"]) await page.getByLabel(l).fill("Example text");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();
  await page.goto("/en/titles");
  await expect(page.getByRole("heading", { name: "Example Holder" })).toBeVisible();
  await expect(page.locator("figure.lead img")).toBeVisible();
  await expect(page.getByText("Old market · About 1960")).toBeVisible();
  await expect(page.locator(".thumb")).toHaveCount(0);
  await page.goto("/admin/content/photos");
  await page.getByRole("link", { name: "Portrait" }).click();
  await page.getByLabel(/Everyone recognisable agreed/).check();
  await page.getByLabel(/Keep out of the public gallery/).check();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();
  await page.goto("/en/titles");
  await page.locator(".thumb.face").scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(".thumb.face").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await noSerious(page);
  await page.goto("/en/gallery");
  await expect(page.getByRole("button", { name: "Old market" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Portrait" })).toHaveCount(0);

  // Map: draw on a place, and publish the boundary.
  await page.goto("/admin/content/areas");
  await page.getByRole("link", { name: "Yakasai", exact: true }).click();
  await expect(page.getByText("points so far")).toBeVisible();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();
  await page.goto("/admin/content/institutions");
  await page.getByRole("link", { name: "Kasuwar Rimi" }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await page.locator(".leaflet-container").click({ position: { x: 200, y: 150 } });
  await expect(page.getByLabel("Latitude")).toHaveValue(/^1[12]\.\d+$/);
  await noSerious(page);
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Published.")).toBeVisible();

  await page.goto("/en/geography");
  await expect(page.locator(".leaflet-container")).toHaveCount(0); // nothing loads until asked
  await page.getByRole("button", { name: "Open the map" }).click();
  await page.getByAltText("Kasuwar Rimi").or(page.getByTitle("Kasuwar Rimi")).first().click();
  await expect(page.locator(".leaflet-popup a", { hasText: "Kasuwar Rimi" })).toBeVisible();
  await noSerious(page);
  await page.goto("/en/gallery");
  await page.getByRole("button", { name: "Old market" }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toHaveJSProperty("complete", true);
  await noSerious(page);
  await page.goto("/en");
  await expect(page.locator(".hero > img")).toBeVisible();

  // Event with one place.
  await page.goto("/admin/content/posts/new");
  await page.getByLabel("Kind").selectOption("EVENT");
  await page.getByLabel("Posted by").selectOption("YAKSA");
  for (const l of ["Title (English)", "Title (Hausa)", "Text (English)", "Text (Hausa)"]) await page.getByLabel(l).fill("JAMB class");
  await page.getByLabel(/Event start/).fill("2030-01-05T16:00");
  await page.getByLabel(/let YAKSA members register/).check();
  await page.getByLabel(/number of places/).fill("1");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText(/Published\.|Saved\./)).toBeVisible();

  const context = await browser.newContext();
  const member = await context.newPage();
  await member.goto("/en/news");
  await member.getByRole("link", { name: "JAMB class" }).click();
  await member.getByRole("link", { name: "Sign in to register" }).click();
  await member.getByLabel("Member ID").fill(memberNo);
  await member.getByLabel("Password").fill("amina and hauwa");
  await member.getByRole("button", { name: "Sign in" }).click();
  await expect(member.getByRole("heading", { level: 1 })).toHaveText("Amina Gwaji");
  await member.goto("/en/news");
  await member.getByRole("link", { name: "JAMB class" }).click();
  await expect(member.getByText("Places left: 1.")).toBeVisible();
  await member.getByRole("button", { name: "Register", exact: true }).click();
  await expect(member.getByRole("button", { name: "Cancel my place" })).toBeVisible();
  await noSerious(member);
  await page.goto("/admin/events");
  await page.getByRole("link", { name: "JAMB class" }).click();
  await page.getByLabel("Member ID").fill(memberNo);
  await page.getByRole("button", { name: "Mark present" }).click();
  await expect(page.getByText("Amina Gwaji is marked present.")).toBeVisible();
  await expect(page.locator("td .tag.good")).toBeVisible();

  // Mentor: offer, check, request, match. A child never sees the mentor's number.
  await page.goto("/en/yaksa/mentor");
  await page.getByLabel("Full name").fill("Dr Zainab Gwaji");
  await page.getByRole("radio", { name: "Female" }).check();
  await page.getByRole("textbox", { name: "Phone" }).fill("0803 555 0000");
  await page.getByLabel("Your field").selectOption("HEALTH");
  await page.getByLabel("Your work, and where").fill("Doctor");
  await page.getByLabel(/YAKSA may keep these details/).check();
  await page.getByRole("button", { name: "Offer to mentor" }).click();
  await expect(page.getByText("A YAKSA officer will call you")).toBeVisible();
  await member.goto("/en/yaksa/member");
  await member.getByLabel("Field", { exact: true }).selectOption("HEALTH");
  await member.getByLabel("What do you want help with?").fill("Choosing a course");
  await member.getByRole("button", { name: "Ask for a mentor" }).click();
  await expect(member.getByText("YAKSA is looking for a mentor for you")).toBeVisible();
  await page.goto("/admin/mentors");
  await expect(page.getByText("No approved mentor has room.")).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Check who they are first.")).toBeVisible();
  await page.getByLabel(/I spoke to them/).check();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("button", { name: "Match" }).click();
  await expect(page.getByRole("heading", { name: "Matched" })).toBeVisible();
  await expect(page.getByText(/Arrange everything through the guardian: Hauwa Gwaji/)).toBeVisible();
  await noSerious(page);
  await member.reload();
  await expect(member.getByText("Dr Zainab Gwaji")).toBeVisible();
  await expect(member.locator("main")).not.toContainText("5550000");
  await noSerious(member);

  // Election: the notice, then the candidates and results. Members never see votes early.
  await page.goto("/admin/content/elections/new");
  for (const l of ["Title (English)", "Title (Hausa)"]) await page.getByLabel(l).fill("EXCO election");
  for (const l of [/^Notice.*English/, /^Notice.*Hausa/]) await page.getByLabel(l).fill("All offices are open.");
  await page.getByLabel(/Election starts/).fill("2026-01-10T10:00");
  await page.getByLabel(/What members can see/).selectOption("CANDIDATES");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Add the candidates first.")).toBeVisible();
  await page.getByLabel(/What members can see/).selectOption("NOTICE");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  for (const [name, votes] of [["Sani Example", "41"], ["Bala Example", "12"]]) {
    await page.getByRole("link", { name: "Add a candidate" }).click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Office (English)").fill("President");
    await page.getByLabel("Office (Hausa)").fill("Shugaba");
    await page.getByLabel(/Date the candidate agreed/).fill("2026-01-02");
    await page.getByLabel(/^Votes/).fill(votes);
    if (votes === "41") await page.getByLabel("Elected").check();
    await noSerious(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
  await member.goto("/en/yaksa/member");
  await member.getByRole("link", { name: "EXCO election" }).click();
  await expect(member.getByText("All offices are open.")).toBeVisible();
  await expect(member.locator("main")).not.toContainText("Sani Example");
  await page.getByLabel(/What members can see/).selectOption("CANDIDATES");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".msg.ok").last()).toBeVisible();
  await expect.poll(async () => { await member.reload(); return member.locator("main").innerText(); }).toContain("Sani Example");
  await expect(member.locator("main")).not.toContainText("41");
  await page.getByLabel(/What members can see/).selectOption("RESULTS");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(async () => { await member.reload(); return member.locator("main").innerText(); }).toContain("Votes: 41");
  await expect(member.getByText("Elected", { exact: true })).toHaveCount(1);
  await noSerious(page);
  await noSerious(member);
  await member.setViewportSize({ width: 360, height: 740 });
  expect(await member.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await context.close();

  // Y-GIGA: the sheet finds the registered pupil.
  await page.goto("/admin/giga");
  await page.getByLabel("What does the sheet list?").selectOption("SECONDARY_STUDENT");
  await page.getByLabel("CSV file").setInputFiles({ name: "students.csv", mimeType: "text/csv", buffer: Buffer.from("Timestamp,Full Name,Date of Birth,Guardian Phone\n1,Amina Gwaji,5/1/2012,8031234567\n2,Musa Gwaji,5/25/2013,8031234567\n") });
  await page.getByRole("button", { name: "Upload and check" }).click();
  await expect(page.getByLabel("Column with the name")).toHaveValue("1");
  await expect(page.getByLabel(/Month first/)).toBeChecked();
  await noSerious(page);
  await page.getByRole("button", { name: "Add 2 rows to the register" }).click();
  await expect(page.getByText("2 added")).toBeVisible();
  await page.goto("/admin/giga?q=musa");
  await noSerious(page);
  await page.getByRole("link", { name: "Musa Gwaji" }).click();
  await expect(page.locator("dd", { hasText: "5/25/2013" })).toBeVisible();
  await page.goto("/admin/members");
  await page.getByRole("link", { name: "Amina Gwaji" }).click();
  await expect(page.getByRole("heading", { name: "In the Y-GIGA register" })).toBeVisible();
});

test("the portal address opens YAKSA, and bare addresses follow the visitor's language", async ({ request }) => {
  const portal = await request.get("/", { headers: { host: "yaksa.yakasai.org" }, maxRedirects: 0 });
  expect(portal.headers().location).toContain("/en/yaksa");
  const hausa = await request.get("/history", { headers: { "accept-language": "ha-NG,ha;q=0.9,en;q=0.8" }, maxRedirects: 0 });
  expect(hausa.headers().location).toContain("/ha/history");
});

test("page views are counted without cookies, and shown to admins", async ({ page, browser }) => {
  const context = await browser.newContext();
  const visitor = await context.newPage();
  const { Client } = await import("pg");
  const c = new Client({ connectionString: process.env.DATABASE_URL_TEST });
  await c.connect();
  await c.query('DELETE FROM "PageView"');
  const rows = async () => (await c.query('SELECT "path", "lang", "views", "visits" FROM "PageView" ORDER BY "path", "lang"')).rows;
  await visitor.goto("/en/mosques");
  await expect.poll(rows).toEqual([{ path: "mosques", lang: "en", views: 1, visits: 1 }]);
  // Moving inside the site adds views, not visits. A reload is not a new visit either.
  await visitor.getByRole("link", { name: "Health", exact: true }).click();
  await expect.poll(async () => (await rows())[0]).toEqual({ path: "health", lang: "en", views: 1, visits: 0 });
  await visitor.getByRole("link", { name: "Hausa" }).click();
  await expect.poll(async () => (await rows())[1]).toEqual({ path: "health", lang: "ha", views: 1, visits: 0 });
  await visitor.reload();
  await expect.poll(async () => (await rows())[1]).toEqual({ path: "health", lang: "ha", views: 2, visits: 0 });
  expect((await context.cookies()).map((k) => k.name)).toEqual(["yk_lang"]);
  await context.close();
  // Earlier days, so the chart has a shape.
  await c.query(`INSERT INTO "PageView" SELECT d::date, 'history', 'ha', 20 + (extract(day from d)::int * 7) % 45, 9 FROM generate_series(now() - interval '80 days', now() - interval '1 day', '1 day') d`);
  await c.end();

  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("board");
  await page.getByLabel("Password").fill("a much better phrase 9");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Visitors" }).click();
  await expect(page.getByRole("cell", { name: "Mosques" })).toBeVisible();
  await page.locator(".slot").nth(20).hover();
  await expect(page.locator(".tip")).toContainText("9 visits");
  await noSerious(page);
  await page.getByRole("link", { name: "Last 90 days" }).click();
  await expect(page.locator(".slot")).toHaveCount(90);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator(".chart").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".tip")).toContainText("9 visits");
});

test("the trustees choose how long records are kept", async ({ page }) => {
  await signIn(page, "trustee");
  await page.getByRole("link", { name: "Old records" }).click();
  await expect(page.getByText("Kept for good.")).toHaveCount(3);
  page.on("dialog", (d) => d.accept());
  await page.getByLabel("Keep: members who have finished").selectOption("60");
  await page.locator("section", { has: page.getByRole("heading", { name: "Members who have finished" }) }).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. Nothing is deleted for the next 30 days.")).toBeVisible();
  await expect(page.getByText("Deleted after 5 years.")).toBeVisible();
  await expect(page.getByText("Nobody.")).toBeVisible();
  await expect(page.getByText(/Muna goge bayanan memba shekaru 5/)).toBeVisible();
  await noSerious(page);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("public pages are accessible and fit a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const p of ["/en", "/ha", "/en/history", "/ha/education", "/ha/yaksa", "/ha/yaksa/register", "/en/yaksa/login", "/en/yaksa/mentor", "/ha/geography", "/en/gallery", "/en/news"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(360);
    await noSerious(page);
  }
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "About YAKSA" }).click();
  await expect(page.getByRole("navigation", { name: "All pages" })).toHaveCount(0);
});
