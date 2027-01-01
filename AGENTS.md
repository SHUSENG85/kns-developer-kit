# Building a KNS module: rules for coding agents

You are building a module for **KNS One**, the school platform of SMK Kampung Nangka. Read this
whole file before you write code. Every rule here comes from how KNS actually runs. A package
that breaks a **MUST** rule gets rejected at review, even if `kns verify` passed.

Read these afterwards, in this order:

1. [KNS-MODULE-DEVELOPER-PACK.md](./KNS-MODULE-DEVELOPER-PACK.md), the full contract;
2. [examples/hello-kns](./examples/hello-kns/README.md), a working module to copy from;
3. [docs/module-guide.md](./docs/module-guide.md) and [docs/kns-module-package-v1.md](./docs/kns-module-package-v1.md) when you need detail.

If a rule here and the Developer Pack seem to disagree, stop and ask the school. Do not pick one.

## 1. Before you write code

- **MUST** write a short design (`DESIGN.md` in your project) and wait for the school's approval.
  - The design states the workflow, who uses each screen, every permission and who should hold it, every table, and every KNS data source you need.
  - Skip this only if the school tells you in writing that the design is already approved.
- **MUST** check [capabilities/catalog.json](./capabilities/catalog.json) for any school data you need: staff, pupils, classes or the timetable.
  - If what you need is not published there, do not copy that data into your module and do not guess an API. Report it as a missing dependency.
- **MUST** write every word a user sees in English or Bahasa Malaysia only.

## 2. Module identity

- The module id matches `^[a-z][a-z0-9-]{1,39}$`, for example `mmi-relief`. It never changes.
- The package file is named exactly `kns-<module-id>-<version>.knsmod`. `kns pack` names it for you. Do not rename it.
- **MUST** use a new version number for every package you hand over, even for a one-line fix.
  - KNS refuses a second, different file with a version it has already checked.
  - List in `compatibility.upgradeFrom` the earlier versions this release can replace, and in `compatibility.rollbackTo` the versions that can run on its database afterwards. Leave both empty for the very first release.

## 3. Permissions: who can do what

KNS gives out permissions by these rules. Your names decide who gets access.

| Permission name | Who gets it once the school enables your module |
|---|---|
| ends in `.read`, e.g. `mmi-relief.read` | **Every teacher automatically.** School Admins and Platform Admins too. |
| anything else, e.g. `mmi-relief.forms.review` | Platform Admins, plus whoever the school chooses under "Who can use this?": every teacher, School Admins only, or Platform Admins only. A Platform Admin can also grant it to named people. |

- **MUST NOT** end an admin-only or sensitive permission in `.read`.
  - Example: a permission for viewing everyone's forms must be named something like `mmi-relief.forms.review`, never `mmi-relief.admin.read`. Otherwise every teacher can see everyone's forms.
- **MUST** suggest who should have every action that does not end in `.read`, with `suggestedAccess` inside `module` in `module.json`:

  ```json
  "suggestedAccess": [
    { "permission": "mmi-relief.self.use", "label": "Save my own relief form", "audience": "TEACHER" },
    { "permission": "mmi-relief.forms.review", "label": "See everyone's forms", "audience": "PLATFORM_ADMIN" }
  ]
  ```

  - `audience` is `TEACHER` (every teacher, and School Admins), `SCHOOL_ADMIN` (School Admins only) or `PLATFORM_ADMIN` (Platform Admins only). Platform Admins always have every action.
  - `label` is what the school reads. Say what the person can do, in plain English or Bahasa Malaysia, at most 80 characters.
  - It is only a suggestion. The school answers in Module Manager and can change the answer at any time, so never assume it in your code.
  - The school cannot switch your module on until every action is answered. When an update adds an action, only Platform Admins have it until it is answered.
  - Someone without the permission must see a plain message, not an error.
- **MUST NOT** put an action every teacher needs behind the same permission as an admin-only action. Give each its own name, so each can be answered separately.
- **MUST** check the permission in your API for every request. Hiding a button is not security.
- Use the actor's identity from KNS Core through the Server Kit. **MUST NOT** build a login, store passwords or read KNS's identity tables.

## 4. Data storage

- **MUST** keep every record that must survive in PostgreSQL, in your own schema.
  - Declare the schema in `module.ownedSchemas`.
  - Create tables only through `migrations/0001_<name>.sql`, `0002_…`.
  - List the table rights your API needs in `contracts/database-access.json`.
  - KNS creates the schema and gives your API exactly those rights.
  - Your API connects with `DATABASE_URL`.
- **MUST NOT** keep data in memory, in files or in browser storage. The root filesystem is read-only. `/tmp` and memory are wiped on every restart, upgrade and rollback. A module that loses its records on restart gets rejected.
- Migrations only ever add: new tables, columns, indexes and enum types. Never edit or renumber a migration once it has been shipped. Developer Pack §8 lists the exact SQL allowed.
- Reference school staff, pupils and classes by their KNS ids. Never copy their names or details into your own tables as a second record.

## 5. The API container

- Base it on the same pinned image as hello-kns: `node:24-bookworm-slim@sha256:0e0ff40c…`. Run it as a non-root user.
- **MUST** bundle the API into one file (for example `server.mjs` with esbuild). Copy only that file into the image: no `node_modules`, no source, no build tools.
- The package is mostly the image.
  - Expect a Node module to come out at about 75–85 MB, almost all of it the base image.
  - `kns pack` prints the size and refuses anything over 256 MiB, the largest file KNS accepts.
- Listen on `PORT` and `HOST`.
  - Answer `GET <apiBasePath>/health` with `{"data":{"status":"ok","version":"<version in module.json>"}}`.
  - Developer Pack §8 lists the only environment variables you receive.

## 5a. Phone reminders (push notifications)

A module can send a teacher a phone notification, the same way KNS reminds a class teacher to fill in attendance. KNS offers **no email, SMS or WhatsApp** to modules. **MUST NOT** collect or store phone numbers or email addresses to send messages any other way.

- **It is off until the school switches it on.** A Platform Admin switches your module on in Module Manager ("Phone reminders"). Until then, every send is refused with 403 `REMINDERS_NOT_SWITCHED_ON`. Treat that as "not available" and carry on normally.
- **Your module decides when.** Run your own timer in the API (for example, every few minutes, sending what is due, such as "07:00 the day before"). Keep your own record of what you sent, so a restart never sends twice.
- **Who:** the person's Core account id. For staff, read `identityUserId` from `master.staff-directory`. Never copy names or contact details for this.
- **Call:** use `phoneReminders()` from the server kit:

  ```ts
  const remind = phoneReminders({ identityUrl: IDENTITY_URL, publishingUrl: PUBLISHING_URL, credential: <ID>_SERVICE_TOKEN });
  await remind({ userId, title, body, tag, path });
  ```

  It sends `POST ${PUBLISHING_URL}/api/v1/publishing/personal-reminders` with your module's service identity. Never call it from the browser.

  ```json
  { "userId": "<core account id>", "title": "Esok: kelas ganti 3A5", "body": "Masa 2, 08:10.", "tag": "mmi-relief-<record>-<date>", "path": "/<module-id>/..." }
  ```

  | Field | Rule |
  |---|---|
  | `title` | Up to 80 characters. |
  | `body` | Up to 200 characters. |
  | `tag` | `[a-z0-9-]`, up to 80 characters. The same tag replaces the earlier notification on the phone. KNS always prefixes it with `<module-id>-`. |
  | `path` | Optional. It must start with `/<module-id>/`; tapping the notification opens it. Plain characters only (`a-z 0-9 / - _ ~`), with no `%` encoding and no `.` or `..` segments. |

  Write `title` and `body` in Bahasa Malaysia or English.
- **Reply:** `{ "devices": n, "delivered": n }`. `devices` is 0 when the person has not allowed notifications on any device. That is normal, not an error. Your own pages must still show the same information.
- **Limits:** 200 reminders per module, and 10 to any one person, in any 24 hours. Beyond that you get 429 `REMINDER_LIMIT`; send fewer, never retry in a loop.

## 6. The screens

- Build the frontend with the KNS UI kit ([ui/](./ui/README.md)): its tokens, components and styles. Do not bring a different design system or colours.
- The school's layout rules:
  - Give each task its own page, with at most 5 tabs.
  - Open a record on its own page, not in a popup.
  - Use one clear main button per screen.
  - Write plain words, not internal codes or states.
- Serve the frontend under `module.frontendBasePath` (`/<module-id>/`). Call only your own API and published KNS APIs, through the Browser SDK.

## 7. Build, sign and check

```text
npm ci && npm test                                   # in this kit
npm run kns -- keygen <key-id> <dir-outside-your-project> --module <module-id>   # once
npm run kns -- pack <release-dir> --key <private.pem> --key-id <key-id> --out <dir>
npm run kns -- verify <dir>/kns-<module-id>-<version>.knsmod --trust <key-id>.trust-store.json
```

- Run `keygen` once per module and keep the private key outside the project forever. **MUST NOT** commit or package it.
  - Give the school only the public entry that `keygen` prints. KNS trusts that key for your one module id only.
  - Sign every later version with the same key. A new key has to be trusted again.
- `PACKAGE_VERIFIED` proves the file is complete and signed. It does not mean KNS will accept it. KNS checks it again against the live platform after upload.

## 8. What happens after you hand it over

| Step | Who | What it means |
|---|---|---|
| Upload | A school administrator given Module Manager access, in **Module Manager** | The file is stored. Nothing runs. |
| Checks | KNS, on the server | Signature, contents, migrations and permissions are checked against the live platform. The result is "Ready for review" or "Failed checks" with the reasons. |
| Review | A school administrator given review access | Approve or reject, with notes. Approving installs nothing. |
| Install | Server operator, after the school asks in Module Manager | The migrations run, the API starts and the module is registered. |
| Who can use this? | A school administrator given enable access | They answer who gets each action. Your suggestions are filled in for them to check. |
| Enable | The same person | The module appears for users, its `.read` permissions reach every teacher, and the answers apply. |
| Grants | Platform Admin, on a person's staff account page | Gives your other permissions to extra named people. |

**MUST NOT** tell the school to run commands, edit files or grant permissions in any other way. Put every request in the handoff.

## 9. Handoff: what you give the school

1. The `.knsmod` file and its SHA-256 (printed by `kns pack`).
2. The public trust entry from `keygen` (first release, or if the key changed).
3. One short note in plain language:
   - what the module does, and for whom;
   - each permission, and who should have it ("every teacher", or "named reviewers, granted by the Platform Admin");
   - the KNS data it reads, and what it stores;
   - what changed since the previous version;
   - known limits;
   - the test commands you ran and their results.

## 10. Check before you hand over

All must be **yes**:

- [ ] The school approved the design.
- [ ] The version is new, and `kns verify` printed `PACKAGE_VERIFIED`.
- [ ] No permission that only some people should hold ends in `.read`.
- [ ] `suggestedAccess` has a plain label and a suggestion for every other permission.
- [ ] Every record survives a restart: it lives in your PostgreSQL schema, created by migrations.
- [ ] The API checks permissions on every request and uses the KNS identity, not its own login.
- [ ] The image holds only the pinned base image and your one bundled file. The size is reasonable.
- [ ] The screens use the KNS UI kit, and all text is in English or Bahasa Malaysia.
- [ ] No secrets, private keys or real pupil or staff data appear in the package, repository or handoff.
- [ ] The handoff note lists every permission with who should hold it.
