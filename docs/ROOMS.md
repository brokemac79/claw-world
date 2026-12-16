# Atelier · room kit v1

A design is scenery. An instance stores a key, name, floor, theme, crew, furniture and a list of sources. Rename or move it freely. Duplicates deliberately start unbound. A room may display many sources, a source may light several rooms. The front desk works from original event IDs, **not** a sum of rooms. Unassigned means no direct mapping to a visible room; an aggregate such as Scheduler can still show that job.

## Try it

1. **＋ Room → Import blueprint**, paste [greenhouse.json](../examples/greenhouse.json), review, save and select Greenhouse. This only adds a template to this browser. In the showroom it has no matching producer.
2. For a local demonstration from the repo root on a trusted Unix machine:

```sh
dir=$(mktemp -d)
node examples/feed.mjs > "$dir/feeds.json"
HQ_FEEDS="$dir/feeds.json" npm --prefix hq start
```

3. In the private HQ import and add Greenhouse, or open any room → Edit room → Connections → Example · seedlings. The sample check is **simulated** and will go stale after 75 seconds. Run the example again to refresh. The private server also reads its normal CLI sources. A real producer must publish its own honest status; this demo does not connect a sensor.

## Blueprint

Exact fields, no optional script, HTML, URL or file path. Version 1, unique `local-` ID, name and about (1–42 plain characters), design (one of the built-in [IDs](../hq/atelier/catalogue.js)), listed theme and furniture, and source (a local producer slug or null). Slugs: lowercase letter then lowercase ASCII letters, digits or hyphens, maximum 40 characters. The source is displayed for review. A blueprint cannot read a service or select agents/jobs automatically. To create a one-off room, add any design and edit it instead.

## Producer contract

A trusted skill or local process may publish a **single JSON array** to the file selected by the owner via HQ_FEEDS. Use private file permissions, a regular file outside the repo, atomic rename and one writer (or an aggregator). The server never launches that producer. No browser writes, incoming webhook, credential or remote URL. Do not install unreviewed code from a room author.

```json
[{"version":1,"source":"seedlings","name":"Example · seedlings","observed":1800000000000,
  "events":[{"id":"check","label":"Simulated climate check","state":"running","at":1800000000000}]}]
```

Use **current** Unix milliseconds instead of example numbers. Each source slug is unique; event IDs are slugs unique within the source. Replace an event's state using the same ID, omit it when resolved. Keep IDs non-identifying. Observed = last confirmed read, not file modification time. Refresh within 75 seconds. At = actual event time. Empty events means idle. Do not re-stamp stale evidence. The maximum is 256 KiB, 64 feeds, 100 events each; unknown fields or invalid feeds reject the file. See [validation and routing](../hq/atelier/events.js).

* **disconnected**: not connected; **unavailable**: missing, failed or expired read; **idle**: connected with no active work.
* **running**: actual current work; **pending**: explicit human decision only (not queue depth); **error**: a confirmed fault; **completed**: evidence of a finished step. Keep labels short and non-sensitive. Never infer a completed sale from an email or a read message from a delivery receipt.
* Pending and running take precedence over latest evidence. Select Activity for individual records and their observation times. The lobby includes all reported sources even when a room is hidden. The recent run window is bounded; a last error is history, not necessarily an unresolved fault.
* Built-in feeds: enabled schedule snapshots, up to 100 recent run records, receipts where present, active sessions, permission-mode flags if supplied, host memory, root disk, optional measured watts and gateway checks. Agent IDs and job IDs are separate; jobs use a stable digest. Only attributed work can appear under a specific agent. A permission flag is not a universal approval inbox. No external accounts are connected automatically. Tickers and parcels indicate mapped work, not the contents or transport of a real package.

## Designing locally

**Design my HQ** asks permission before running the separate capability inventory (cron list, agents list, skills list). Eligible skills and names suggest categories; these are clues, not proof a service works. Review every connection. Without a model the recommendation is deterministic. If you already run a **trusted offline Ollama** on 127.0.0.1:11434, set HQ_LOCAL_MODEL to the exact installed local model tag before starting HQ. Choose **Inspect once + use local AI**. Only counts and candidate workflow categories are sent to the local inference endpoint; no IDs, job names, tools or chat context. It picks a validated priority policy (balanced, workflows first, operations first or compact), not executable instructions. Local rules supply reasons and build the plan. Unavailable or invalid output falls back to rules. No model download, cloud endpoint, agent turn or automatic layout changes.

All changes are local to this browser profile and origin. Use Layouts to replace or reset; Reset removes layouts and locally imported blueprints. Different devices, ports and browser profiles do not synchronise. Classic HQ keeps its own original 17-room view and name-based groupings; its settings are not migrated.

### Connected (V9)
Choose Review setup → Inspect once. Review the proposed rooms and individual source selectors together. Clear a suggestion with Not linked or redirect it before approval. The ID and agent distinguish matching names. This adds to a saved HQ without changing existing rooms; replacing it via Layouts is a separate action. Broad feeds are opt-in in this preview. Manual setup works without inspection. Selecting an unassigned source and creating a room now requires explicit confirmation, overriding any preset source.

### Night Shift
Replay last night uses the Classic scheduled-run history and local 22:00–08:00 window (or the night so far). The showroom instead uses the original fixed UTC training shift. Highlights include up to nine finishes, prioritising recent failures; Full shift and Failures only retain all available matching records. A named run can be replayed on its own. Start and finish are shown only where recorded; delivery is a separate field on the finish, not a fabricated event time. If several rooms match, the first direct match leads; the summary and route’s accessible name list all matches. Hidden and unmapped runs remain in the archive count. The display uses today's layout, not a claim about a historical room or route. No chat history, re-execution or writes. Reduced motion starts paused; use the arrow keys on the timeline, Next, Previous or Escape.

The first visit to a fictional showroom uses the [17-room London district](v9/README.md); saved layouts and the private starter are unchanged. Watch highlights estimates playback time until the last cue, not elapsed job time. Starts and finishes from overlapping runs interleave by recorded time, with finishes before starts at a tie and ledger order within each group. Absent or invalid starts produce only a finish. Fault and receipt routes only apply at the finish. View finish jumps to the latest failure; Open room exits replay before showing current activity.

### Building
Choose **Building** for the 3D London cutaway of your visible rooms. Select a floor key or window, then a room for its state, Activity and editing. Escape steps back, 0 returns to the street. Hidden rooms stay hidden; empty bays are glass. Large floors and higher storeys continue in additional wings. These are projections of the same instances, not extra sources. **Quiet view** hides controls until Escape or Leave quiet view.

**Edit HQ** returns to the editor, which groups up to four rooms per wing. The separate **Street model** retains the directory and House & resident options for the decorative attendant, name, trim and light. Local uses browser time (day 07:00–18:00). An active schedule over 30 minutes prompts a progress check, not a diagnosis. No real-world result is inferred.

### Open House — optional fictional experiment

With the HQ dependencies installed, run `node hq/preview.mjs --open-house` from the repository root **instead** of the ordinary showroom. This mode refuses non-loopback hosts. The terminal prints a private owner URL; treat it like a temporary password. Keep it to yourself and out of screenshots. Choose a fictional design or pick an existing showroom room, inspect the result, then explicitly show it. The visitor URL is http://127.0.0.1:18818/open-house (no fragment). Try it in a different browser profile. No World account, deployment or private CLI is involved.

One in-memory exhibit, no directory writes. The visual schema accepts only version, kind, built-in design, finish, furniture and crew. It rejects extra fields. Reading or copying never sends room labels, agent names, mappings, identifiers or status. The visitor can review and add a disconnected copy to their showroom, or copy the visual JSON and manually use ＋ Room → Import blueprint → Review → Import disconnected room in a private HQ. Even a design with default sources starts disconnected. The private dashboard never calls the lobby. Withdrawing clears future visits; it cannot recall earlier copies. Ctrl+C clears both the exhibit and owner key. Ordinary demo mode has no exhibit routes.
