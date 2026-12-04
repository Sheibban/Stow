# Stow v1 design

**Status:** Proposed for owner approval · **Date:** 2026-12-04

## Purpose and scope

Stow is a private personal and home inventory for one owner. On Android and Web, the owner can find what they own, locate supporting documents, and see which warranties and maintenance items are due. Claude can load structured items in bulk and query the same inventory over MCP. Stow itself makes no AI API calls.

V1 targets Android and Web. It excludes iOS configuration, public registration, household invitations and switching, offline database or sync, OCR, barcode scanning, dedicated EV/fuel analytics, and hard deletion of assets. Expo Hosting is the only app host. Supabase supplies Postgres, Auth, Storage, and the reminder schedule.

## Approaches

- **Selected: private owner deployment.** The owner confirmed that v1 is for their use only. An admin provisions one email/password account, the first sign-in creates its household, and one revocable MCP credential addresses that household. This keeps app access and Claude setup small while preserving household membership as the data boundary.
- **Deferred: self-serve private households.** Independent owner signup and credentials per household would help additional users onboard, but would introduce account onboarding and credential lifecycle UI before there is a second user. The existing household and membership tables will support adding members to a household without redesigning the core tables.

## Framework and boundaries

Use the official Expo TypeScript/Router scaffold and the existing Expo project and GitHub repository. Select a supported Expo SDK compatible with the stable NativeWind and React Native Reusables setup at planning time. Keep the route tree under `app/` so the MCP entry point is `app/api/mcp+api.ts`. Configure the Expo platform list for Android and Web and set `expo.web.output` to `"server"`. Use platform-specific components only where Android and Web differ, chiefly the inventory results and device integrations.

NativeWind supplies styling and system light/dark themes. Install React Native Reusables components as the screens need them. Use Expo Router for navigation, TanStack Query for authenticated server state and invalidating affected queries after saves, and the Supabase SDK for auth, database and storage. Keep shared Zod domain schemas and generated Supabase types outside the route tree, importable by both the app and MCP. Use framework defaults for the rest of the skeleton. No extra state library, API proxy for ordinary CRUD, or custom UI kit.

## Identity, data, and access

Disable public signup and anonymous auth in Supabase. Provision the one email/password user through Supabase admin tooling and store its user UUID in private deployment configuration in Postgres. On sign-in, an authenticated database function checks that UUID and transactionally creates or returns the owner's default household and membership. Concurrent logins and reloads return the same household. App routes require a session and completed provisioning; sign-out clears household query data. Admin tooling handles account recovery in v1.

Store the following data in versioned Supabase migrations. IDs are UUIDs. Use date-only Postgres `date` for warranty, purchase, and maintenance dates, `timestamptz` for audit timestamps, and exact decimals for money. Missing prices and dates stay null.

| Table | Fields and invariants |
| --- | --- |
| `households` | `id`, `name`, `created_at`. Default name is “Home.” |
| `household_members` | `household_id`, `user_id`, `role`; unique household/user pair. V1 provisions an owner. No uniqueness on user alone that would preclude later memberships. |
| `locations` | `id`, `household_id`, `name`, `parent_id`, `notes`. Parent is optional and from the same household; prevent cycles. |
| `assets` | `id`, `household_id`, `location_id`, `name`, `category`, `brand`, `model`, `serial_number`, `purchase_date`, `purchase_price`, `warranty_expiry`, `specs`, `notes`, `status`, `created_at`. Categories: `electronics`, `appliance`, `vehicle`, `furniture`, `other`. Statuses: `active`, `sold`, `scrapped`. The default is active. Optional location must belong to the household. `specs` defaults to a JSONB object with user-visible keys and scalar values. |
| `maintenance_logs` | `id`, `asset_id`, `household_id`, `title`, `type`, `date`, `cost`, `odometer_km`, `next_due_date`, `notes`, `created_at`. Types: `service`, `insurance`, `puc`, `repair`, `filter_change`, `other`. Odometer is optional and nonnegative. Creation time breaks ties when identifying the latest entry. |
| `attachments` | `id`, `asset_id`, optional `maintenance_log_id`, `household_id`, `file_path`, `file_type`, `label`. Types: `image`, `pdf`. Labels: `invoice`, `warranty_card`, `insurance`, `manual`, `photo`. A linked maintenance entry must belong to the same asset and household. |
| `device_tokens` | `id`, `user_id`, `expo_push_token`, `platform`, `updated_at`. Tokens are unique; v1 only registers Android. |
| `notification_preferences` | One row per user with selected lead times from 30, 7, and 1 days, defaulting to all three. Registration is per device. |

Small private tables hold owner bootstrap configuration, digests of server credentials, accepted MCP write requests, and reminder send/receipt state. They have no app-facing permissions. The server checks the current credential digest on every request so rotation also revokes access via older immutable Hosting deployments.

RLS uses household membership for inventory and private Storage, and the user's own identity for device tokens and preferences. Database constraints reject cross-household location, asset and log references, including through privileged paths. The app cannot change memberships. Keep the Supabase publishable key in the app and privileged credentials in server-only code. A server client can bypass RLS, so MCP operations must scope every query and mutation to the one household resolved from server-side settings, and the reminder route must resolve its permitted recipients from membership and registered devices. No caller supplies a tenant selector. Test this with data from a second synthetic household.

## App behavior

- **Sign-in and navigation.** Show the email/password form when signed out. If household provisioning fails, show a retry action and keep inventory routes gated. After sign-in, open Dashboard. Dashboard, Inventory and Settings are the primary destinations.
- **Dashboard.** Search opens Inventory with the query intact. Show active item count and the sum of known purchase prices for active items. Treat money as INR in v1 and label the total as recorded purchase cost. A missing price contributes no amount. Show overdue and upcoming items within a 30-day window, ordered by due date, and link each card to its asset. Offer a prominent “Add Asset” action.
- **Inventory.** Search name, brand, serial number, specs keys and values, and notes with case-insensitive literal substring matching. Combine category and location filters with the search. Use paginated server queries and stable ordering. Show cards on Android and a sortable table on Web. Default to active items and allow viewing sold and scrapped items.
- **Asset detail.** Show the summary, warranty state, spec key/value pairs, attachments, and a newest-first maintenance timeline. Offer edit and “Log Entry” actions. Handle missing fields and show loading, empty, error and save states.
- **Add/Edit.** Require name and category. Vehicle fields write Registration Number and VIN to reserved keys in `specs`. Insurance and PUC quick-fill dates write to their corresponding maintenance entries as `next_due_date`, with the operation date as the entry date when no history date is known. Saving untouched quick-fill fields creates no log. Editing a current quick-fill date corrects that entry; logging a renewal creates a new entry. Use one transaction when an asset save also updates renewal rows. Mark a retired item as sold or scrapped.
- **Attachments.** Take a photo on Android and pick image/PDF files on Android and Web. Upload directly to a private Supabase bucket, with paths under the household and asset. Allow JPEG/PNG and PDF in v1 with a 10 MB per-file limit; normalize camera output to JPEG. Authorize upload and reads with Storage policies and open short-lived signed URLs on demand. Publish an attachment row after upload succeeds and attempt cleanup if linking fails. Surface failures without suggesting a document was saved.
- **Settings.** Add, rename and move locations; delete only empty locations without child locations. On Android, enable push for the current device after OS permission and registration succeed, and unregister that device when disabled. Web can edit common lead-time preferences. Persist settings; a denied OS permission leaves push off and explains how to enable it.

### Due-date rules

A warranty is due on its expiry date. For each asset and maintenance type, the newest dated entry is the current renewal, with creation time and finally ID used for stable ties. A new entry without a next due date clears the prior reminder for that type. The timeline retains all entries. Only active assets qualify for current reminders. The dashboard, MCP, and scheduler share the same definition of a current renewal. Overdue items remain visible in the app and MCP; pushes fire on the selected lead days. Use Asia/Kolkata for the owner’s calendar and run the daily check at 09:00 local time.

### Android notifications

Use an EAS Android development build with `expo-dev-client`, `expo-notifications`, an Android notification channel, and FCM v1 credentials on the existing Expo project. Store device registration in Supabase and handle token changes on the next app launch or registration event. Send a generic reminder summary with a link to the Due Soon view so the lock-screen payload contains no asset details.

Supabase `pg_cron` calls a protected internal Expo Router API route with `pg_net`; store its separate request credential in Supabase Vault. That route claims due reminders transactionally and sends summary messages in bounded batches via `fetch` to the Expo Push API. Uniquely key claims by recipient device, source, due date, and lead time to suppress repeat notifications on job reruns. Record push tickets and check receipts in a second scheduled run 30 minutes later, with a bounded follow-up within the receipt retention window. Disable unregistered tokens and retain enough state to diagnose failures. Retry confirmed transient rejections with bounded backoff; do not blindly resend an ambiguous request. Dashboard due items remain visible if push delivery fails.

## Claude MCP

Mount stateless Streamable HTTP at `/api/mcp` using the Web Standard transport from the compatible `@modelcontextprotocol/sdk` line. Use standard `Request`, `Response`, Web Crypto and `fetch`; Node-only adapters and in-memory sessions are out of scope. Authenticate every request, including initialization, with a high-entropy credential in `Authorization: Bearer …`. Claude custom connectors can send this header using the API-key sign-in option. Store only a digest in private Supabase data, provide a server-side rotation procedure, and return generic unauthorized responses without logging credentials. After rotation, reconnect Claude with the new credential. Validate an `Origin` header when present, reject untrusted browser origins, and prevent caching. Ship without OAuth or an in-app credential manager.

Tool requests use shared domain validation, strict argument schemas and bounded payloads. Read tools return structured data with stable IDs; lists have a cursor and hard page-size limit. No tool returns device tokens, raw storage paths or signed attachment URLs.

| Tool | V1 contract |
| --- | --- |
| `list_assets` | List assets by optional category, location and status in the configured household. |
| `search_assets` | Apply inventory search semantics plus optional inventory filters. |
| `get_asset_details` | Fetch one exact asset UUID, summary and specs, plus bounded related maintenance and attachment metadata. |
| `upsert_assets_bulk` | Accept up to 50 structured asset records in one transaction. A row without an ID creates an asset; a row with an ID updates an existing asset in the household. Omitted fields on update preserve existing values; explicit null clears nullable fields. Never infer an update from a name or serial number. Return IDs by input index. |
| `add_maintenance_log` | Append one validated maintenance entry to an exact asset UUID. Existing entries are not replaced. |
| `list_upcoming_renewals` | List current warranty and maintenance dates for active assets in a bounded date range, with an explicit overdue option. |

Both write tools require a caller-generated request ID. Record a digest of the normalized input and the result IDs in the same database transaction as the write. An identical retry returns the original result; reuse with changed input returns a conflict. A bad batch row rolls back the full batch and identifies the failing input. Claude sends structured records to the tools; importing files or uploading attachments through MCP is outside v1.

## Deployment and acceptance

Link the scaffold to the existing EAS project via its verified project ID. Use the Expo agent CLI for SDK-matched commands, generate Supabase types from migrations, and keep Expo Build Android-only. Export the server-mode web bundle with the agent CLI and deploy with `eas deploy`. Use the EAS production environment for production deployments. Only the Supabase URL and publishable key belong in `EXPO_PUBLIC_*`. EAS Hosting uses **Sensitive** visibility for private runtime values; Expo's **Secret** visibility is unavailable to Hosting. Production secrets and data must not be used in preview deploys. Use separate development data, credentials and tokens for hosted smoke tests.

The finished v1 is ready when:

- The owner can sign in on Web and Android, gets the same household after repeat or concurrent login, and can manage the same inventory on both platforms. Anonymous and foreign household access fails for database rows and Storage.
- An asset and its location, warranty, photo/PDF and vehicle renewal can be added and found; sold/scrapped assets disappear from due views. A newer maintenance entry supersedes the prior due date. Search and sorting work across pages.
- All six tools work against a deployed EAS Hosting preview from a compatible MCP client. Claude can create a representative bulk import and query it back. Invalid credentials, cross-household operations, invalid bulk rows and changed-payload replays fail; identical replays do not duplicate records. A revoked MCP token fails against a previous deployment URL as well.
- An Android development build on a physical phone registers with FCM, receives a scheduled test reminder, and opens the Due Soon view from it. Job reruns do not duplicate an application-level reminder, and a disabled device is skipped. Verify push receipt handling separately from device delivery.
- The Web export includes the MCP route, secrets are absent from client bundles, and the deployed preview passes an authenticated app and MCP smoke test.

Exact library versions, component choices within React Native Reusables, indexes based on the implemented queries, and test-tool selection are planning decisions. Work starts with a minimal scaffold, then vertical slices for identity and inventory, due dates and attachments, and MCP and push. Each slice uses focused tests and code review under the requested Superpowers workflow.

## References

- [Expo Hosting and API routes](https://docs.expo.dev/eas/hosting/) · [Hosting environment variables](https://docs.expo.dev/eas/environment-variables/usage/) · [Worker runtime](https://docs.expo.dev/eas/hosting/reference/worker-runtime/) · [Immutable deployments](https://docs.expo.dev/eas/hosting/deployments-and-aliases/)
- [Supabase Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) · [Scheduled HTTP calls and Vault](https://supabase.com/docs/guides/functions/schedule-functions)
- [Expo Push API and receipts](https://docs.expo.dev/push-notifications/sending-notifications/) · [Claude custom connector request headers](https://claude.com/docs/connectors/custom/add-unlisted#authenticate-with-request-headers) · [React Native Reusables setup](https://reactnativereusables.com/docs/installation/manual)
