# Changelog

## 1.7.0

"Who can use this?" for modules.

- A Platform Admin now answers, for each action of your module, who may use it: every teacher, School
  Admins only, or Platform Admins only. KNS cannot switch the module on until every action is answered.
  No KNS Core change is needed any more.
- New optional `suggestedAccess` in `module.json`: your suggestion and a plain label for each action. It
  only fills in the question; the school decides.
- An action added by an update is held by Platform Admins only until it is answered.
- `.read` permissions still reach every teacher automatically.

## 1.6.0

Phone reminders for modules (Owner 2026-12-02).

- `AGENTS.md` §5a: a module may send a teacher a phone notification, the same push KNS uses for its
  attendance reminder, once a Platform Admin switches the module on. Covers who to remind (Core
  account id from `master.staff-directory`), the module's own timer, limits (200 per day per module,
  10 per person), the tag prefix,
  `path` rule and the replies (403 until switched on, 429 over the limit). No email, SMS or
  WhatsApp.
- Server Kit: `phoneReminders()`, one bounded call that obtains the module's service identity and
  sends the reminder. General service assertions stay internal.
- Developer Pack §8: modules also receive `MASTER_URL` and `PUBLISHING_URL`.

## 1.5.0

Clear build rules for coding agents.

- Added `AGENTS.md` (and a `CLAUDE.md` pointer): the rules a package must meet before the school
  accepts it, as a checklist. Covers permission names, storage, the image, versions, signing,
  what happens after upload, and the handoff note.
- Developer Pack §7 now states the standing role rule: every declared `.read` permission reaches
  every Teacher once the module is enabled, so admin-only permissions must not end in `.read`.
  A teacher-wide non-read action needs a Core role mapping, requested in the handoff.
- `kns pack` prints the package size and refuses a package over 256 MiB, the largest file KNS
  Module Manager accepts.

## 1.4.0

Authority and contract reconciliation under governing Blueprint v4.1.

- Corrected the Developer Pack, module guide, package specification, README and `kit.json` to
  name Blueprint v4.1 as the governing authority; v4.2 and v4.3 are preserved historical records
  that do not override it.
- Published the relationship-first module guidance: declare owned/consumed entities and
  relationships before implementation, and promote missing canonical relationships through the
  owning domain instead of copying them.
- Reconciled the Module v2 schema and runtime contract with the executable platform contract:
  a module may declare optional `elevatedAuthorities` bundles (`id` plus at least one unique
  permission). A declaration grants no permission to anyone. When the module is enabled, Core
  recognizes a bundle only if every permission is one the module itself declares and none
  contains `*`; other bundles validate here but have no effect. Permissions in a recognized
  bundle are reserved for elevated mode and cannot be given as one-off teacher grants.
  Appointments remain operator-controlled.

Existing manifests remain valid. This release adds no capability, asserts no production
deployment and grants no permission.

## 1.3.0

Feature release under governing Blueprint v4.3.

- Published `master.timetable@1.0.0` with three accepted Master GET operations, parameters, responses, bounds and data proof states.
- Reconciled private/public capability discovery authority and retained Staff Directory callable bytes.
- Added public-only timetable discovery/schema/dependency tests and updated module architecture guidance.
- Corrected generated Module v2 schema to match executable packaging, including modules with no owned schema.

Runtime permission, positive data evidence and provider health remain separate. This release does
not assert a deployed timetable provider or grant `academic.timetable.read`.

## 1.2.1

Developer Kit v1 completion patch.

Fixed and clarified:
- corrected capability discovery schema links to the published `contracts/` paths;
- made `capabilities/catalog.json` the explicit public capability-discovery starting point;
- clarified that a catalog entry without the required published callable operation remains unavailable to third-party implementation;
- aligned repository package metadata with the Developer Kit distribution version.

No production trust, permission grants or unpublished platform interfaces are added by this patch.

## 1.2.0

Third-party-ready public Developer Kit release.

Added:
- reviewed Browser SDK, Server Kit and UI Kit surfaces
- developer-safe public `kns keygen | pack | verify` CLI
- executable public contract/runtime workspaces and lockfile
- buildable `hello-kns` Type B reference module
- real linux/amd64 non-root OCI image build
- release-evidence generation and immutable `.knsmod` packaging flow
- public-only tests and GitHub Actions smoke workflow

Acceptance evidence:
- private KNS publication/synchronization gate passed
- governed public mirror passed
- public-only install, typecheck and tests passed
- real OCI build passed
- disposable-key package/sign/verify flow passed with `PACKAGE_VERIFIED`

This release remains outside the production trust boundary. KNS operator review, platform-dependent validation, installation, enablement and permission assignment remain separate controlled actions.

## 1.1.0

Added the first machine-readable KNS External Developer Contract surface.

- module manifest v2 schema
- database access declaration schema
- package manifest schema
- Ed25519 signature metadata schema
- release evidence schema

These files are generated from executable KNS contracts and guarded by private platform CI/public synchronization checks.

## 1.0.0

Initial public KNS Developer Kit publication.

Published:
- KNS Module Developer Pack v1.0.0
- canonical module development guide
- KNS Module Package v1 specification
- public getting-started README

This release intentionally excluded production configuration, secrets, private KNS application source, real personal datasets and unreviewed internal tooling.
