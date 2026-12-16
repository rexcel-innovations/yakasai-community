# Yakasai community website and YAKSA portal

The public record of Yakasai, Kano, in Hausa and English, and the membership portal of the Yakasai Students Association.

- Plan: [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)
- Progress: [docs/STATUS.md](docs/STATUS.md)
- What the community must supply: [docs/CONTENT_NEEDED.md](docs/CONTENT_NEEDED.md)

## Run it locally

Use Node 22+ and a running PostgreSQL server. Create a development database if needed. For tests, create a separate disposable database.

If you don't have a `.env`, copy `.env.example` to `.env`. Set `DATABASE_URL` to your development database and `DATABASE_URL_TEST` to the disposable database. The examples use PostgreSQL's default port, 5432. Generate separate values for `APP_SECRET` and `BACKUP_KEY` by running `openssl rand -hex 32` twice. Keep existing keys if already configured.

```
npm install
npm run db:migrate
npm run db:seed        # loads the content inventory as drafts
npm run admin:create -- yourname "Your Full Name"
npm run dev            # http://localhost:3000, admin at /admin
```

For subsequent runs, start PostgreSQL through your usual service manager if needed, then run `npm run dev`.

## Tests

```
npm run lint && npm run typecheck
npm test -- --project unit          # rules only, no database required
npm test                            # rules and database
npm run build && npm run test:e2e   # browser journeys
```

Integration and browser tests drop and recreate the public schema in `DATABASE_URL_TEST`. Its database name must contain `test`. Never point it at your development or production database.

## How it works

Next.js 16, Prisma 7 and PostgreSQL. No separate CMS: editors use `/admin`.

| Where | What |
| --- | --- |
| `src/app/[lang]` | Public site and portal, under `/en` and `/ha` |
| `src/app/admin` | Dashboard |
| `src/server` | Database, sign-in, members, content queries, server actions |
| `src/lib` | Rules shared by browser and server |
| `prisma` | Schema, migrations, seed content |

**Publishing.** Everything starts as a draft. The editorial board publishes pages, people, places, leaders, projects, photos and map areas. The "History and heritage" page is different: only the Zumunta leadership and the YAKSA Board of Trustees approve it. Officers publish news. The database itself refuses to publish a person or a photo without recorded consent.

**Roles.** Defined in `src/lib/permissions.ts`. The Super Admin (Rexcel) can do everything. Opening a member's record is logged for every role.

**Registration.** It opens only once the privacy policy is published. School pupils and anyone under 18 need a guardian's consent.

**Two-factor.** Built, and off for now. Set `ADMIN_2FA=1` and restart to switch it on. Each admin then sets it up at the next sign-in.

**Design.** Colours, type and spacing follow the Nigeria Design System (design.gov.ng). The values are in `src/app/tokens.css`. The coat of arms and the government banner are for federal sites, so they are not used here. Logo sources are in `design/`; run `node design/render-logos.mjs` after changing them.

**Y-GIGA.** In `/admin/giga`, upload a CSV from Google Sheets, check the columns, then import. People already in the register are skipped. An import can be deleted with everything it added. Nobody becomes a YAKSA member through an import.

**Map.** Set a place's coordinates, or draw an area, by clicking the map in the editor. Map pictures come from OpenStreetMap and load only when a visitor opens the map.

**Gallery.** Upload in `/admin/gallery`. Photos are resized and lose their location data. One photo can replace the drawing on the home page. Videos stay on YouTube.

**Photos on pages.** Pages, news, people, leaders, places and projects each have a Photo field that picks from the gallery. The public sees it only once the photo itself is approved, and taking the photo off the public site removes it everywhere. For portraits, tick "Keep out of the public gallery".

**Events.** Tick "let YAKSA members register" on an event. Officers mark attendance by member ID in `/admin/events`.

**Elections.** Officers draft the notice and the candidates in `/admin/content/elections`. Only the YAKSA Board of Trustees publishes, because officers may be standing. The trustees choose what members see: the notice, then the candidates, then the results. Once candidates are public, only the trustees can change them, and every change to a vote is in the activity log. Voting is offline.

**Visitors.** `/admin/visitors` shows every admin how often each public page is opened. Only daily totals are kept: no cookies, addresses or devices. Members' own pages are not counted. The privacy policy describes this, so change both together.

**Messages.** The President and the Secretary send SMS, WhatsApp or email to a group of verified members in `/admin/outbox`. Messages about school pupils and anyone under 18 go to the guardian. Notices also go out by themselves when a registration arrives and when it is verified, but never with the activation code. Members can stop group messages from their own page, or ask an officer. If Termii or the mail server has a problem, the rest wait until an officer presses "Continue sending"; anything still waiting after a day is dropped. A message that may have arrived is never sent twice. The privacy policy describes this, so change both together.

**Old records.** In `/admin/records` the Board of Trustees chooses how long to keep members who have finished, registrations that were never verified, and handled messages. Until they choose, everything is kept. A new or changed period deletes nothing for 30 days, and the page lists the members who go next. Dues stay in the accounts without the name. The running server checks at start and every six hours, so it needs a host that keeps the app running. Restoring a backup brings deleted records back until the next check.

**Mentors.** People offer at `/yaksa/mentor`, an officer checks and approves them, and members ask from their own page. Officers make each match from a ranked list. For a student under 18 the mentor's number goes to the guardian.

## Going live

1. Set the variables in `.env.example`. `SITE_URL` must be the `https://` address before `npm run build`.
2. Leave `CONTENT_PREVIEW` empty. On a separate review copy, set it to `1` so the board can see drafts.
3. Set `CLIENT_IP_HEADER` to the header your proxy controls. Without it, all visitors share one rate limit.
4. Point `yakasai.org` and `yaksa.yakasai.org` at the same app. The second opens the portal.
5. Set up messages, below. The site works without them.
6. Run `npm run db:backup` daily and copy the files off the server. See below.

## Messages

Each kind stays off until its settings in `.env` are filled in and the site is restarted.

- **SMS:** open a Termii account, ask Termii to approve a sender name such as `YAKSA`, then set `TERMII_URL`, `TERMII_API_KEY` and `TERMII_SENDER`. Ask Termii to switch on the `dnd` route, then set `TERMII_ROUTE=dnd`. Without it, numbers that block promotions get nothing, and MTN holds messages from 8pm to 8am.
- **WhatsApp:** also needs a WhatsApp device in Termii and an approved template with one blank, `{{1}}`. Set `TERMII_WHATSAPP_DEVICE` and `TERMII_WHATSAPP_TEMPLATE`.
- **Email:** set `SMTP_URL` and `MAIL_FROM` from any mail provider.

Then send yourself a test from `/admin/outbox`.

## Backup and restore

```
npm run db:backup
npm run db:restore -- backups/<file>
```

A backup holds everything in the database, photos included, except sign-in sessions. It is encrypted with `BACKUP_KEY` and checked after it is written. The newest 30 are kept. The server needs PostgreSQL's own programs, the same version as the database or newer. Set `PG_BIN` to the PostgreSQL program directory if the backup scripts cannot find them.

- **Keep `BACKUP_KEY` and `APP_SECRET` somewhere safe away from the server.** They are not in the backup. Without `BACKUP_KEY` no backup opens.
- **Copy the files off the server.** The script does not do this. Point `BACKUP_DIR` at a folder your host or sync tool copies elsewhere.
- **A restore never overwrites.** It fills a new database, or an empty one you name, and prints how to switch the site to it.
- **Practise a restore** before launch, then every few months.
