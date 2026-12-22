# Claw World Threads

Click **Threads** at HQ. Try **Active** to watch work or **Finished** to revisit an answer. Open a room and choose **Room threads** to narrow the list. **Ask about this issue** starts an editable question when the room has an alert. Nothing is sent until you review and confirm.

## Try it offline

Open the demo, select **Threads → Finished → Weekend reading list** and type a follow-up. Select **Review → Simulate send**. The sample response is fixed. Choose **Review** next to a message to try discussing a passage. The portable demo cannot connect to OpenClaw or issue invitations.

## Connect your own OpenClaw

1. Use the full Claw World checkout and its private town link. For a new installation tell your OpenClaw “Set up my private Claw World from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md and give me my town link and the folder you used. Keep it local.” The setup needs a trusted single-user computer, Node 24+, npm and a working OpenClaw gateway.
2. On that computer, open a terminal in the Claw World folder. Run `npm run --silent threads`. Use `npm run --silent threads -- --profile work` for a named profile such as work. Match the profile and environment that started this HQ. Each profile gets its own link, process and pairing. Your GitHub identity does not choose the agent.
3. Open the printed local **/town** address. Choose **Threads** and enter the one-use code within five minutes. Keep the code out of chat, screenshots and logs. Pairing a new tab replaces the previous one. Closing the panel keeps the tab paired. Select **Lock** to end access immediately. It expires after one hour. Reloading requires another code.
4. Choose **+** to start a thread. Check the agent and room. In an eligible existing thread, type directly in the reply box. Choose **Review**, check the profile, agent, thread and message, then confirm within one minute. A confirmed message can trigger real actions with your OpenClaw’s usual permissions. Locking the viewer does not cancel a run.

The town checks for updates every few seconds while you follow a conversation. It shows up to 100 recent sessions and the visible plain text from the last 100 history entries per session. **Find in thread** searches that window. **Jump to question** moves to one of your messages. **Latest** returns to the bottom. Tool output, hidden content, media and some formatted or sensitive messages are omitted. Redaction can miss secrets. Treat everything here as private.

The room is a way to find the chat. New threads remember the selected room. Other threads use a title hint, Scheduler for scheduled work, or Agents when the match is unclear. The building nickname is cosmetic. The selected gateway agent receives the prompt.

Active work is view-only. Replies are limited to eligible owner-created direct chats. Group, external delivery, delegated and ambiguous sessions can be read-only or absent. Use OpenClaw’s own UI for commands, permissions, full transcripts or unsupported conversations. If a send is uncertain, check there before you try again. Claw World does not automatically retry.

## Review with a teammate

Choose **Review** beside one message. Edit the passage to remove anything private, then select **Start private review**. You can also begin with a blank passage from **Team review**.

- **Show private invitation** reveals a separate address and invite code. Anyone with both and access to the review port can join. Give them only to trusted reviewers. Never share the owner code, gateway or private HQ address.
- Review works on the same computer, for example in a second browser. On a different computer you need an existing trusted private tunnel that forwards only the temporary review port to the same local port. The address is loopback. Sending it over the internet by itself will not work. Keep the port off the public internet.
- Up to five reviewer sessions can see the approved passage and all review comments. Reviewers get numbered labels, not verified identities. Reloading and rejoining uses another place. Up to 50 comments are held in memory. A normal visitor or lobby code has no access.
- Only the owner can move a suggestion into a new draft and decide whether to send it. Comments never go to OpenClaw automatically.
- Choose **End review** or **Lock** to revoke access. Reviews close within 30 minutes and end when the server stops or owner access expires. Closing the panel alone keeps the review running. Revocation cannot erase copies a reviewer has already made.

## If Threads is missing

The optional connection requires the current private town server, not the old building-only viewer. An older running process can keep serving an earlier build. To refresh a managed installation, finish any reviews, then run `npm run --silent move-in -- --stop` from its own checkout and profile. Update the clean checkout from main, then run `npm run --silent move-in` again with the same options, including `-- --no-github` if applicable.

If the list cannot load, check the normal OpenClaw UI and gateway in the same environment. The bridge uses the local OpenClaw package’s gateway SDK. A standalone binary without that SDK may not support it. Keep the HQ on a trusted single-user host. Browser tokens and the optional prompt bridge are separate from the local dashboard, which other local processes can reach.
