// Last verified public edition at build time.
export const edition={
 "at": 1797447832428,
 "release": {
  "tag": "v2026.12.13",
  "at": 1797414218000,
  "notes": [
   "OpenClaw 2026.12.13 is a patch release focused on keeping chats running, making updates more reliable, and fixing problems with model settings and scheduled tasks.",
   "Fixes Git reinstalls on macOS leaving the Gateway on an older version than the command line. For verified installations, a stopped Gateway picks up the requested version the next time it starts.",
   "Fixes device pairing failing with a duplicate column error when generating a QR code updates the SQLite database while the Gateway is running."
  ]
 },
 "items": [
  {
   "id": 225185,
   "title": "test(gateway): remove unused fixture options",
   "opened": 1797446816000,
   "closed": 1797447643000,
   "merged": 1797447643000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 221357,
   "title": "fix: tell users which options a repeated automations add did not apply",
   "opened": 1797170094000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225189,
   "title": "test(acpx): cover native provider fallback and session restoration",
   "opened": 1797446951000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 224977,
   "title": "docs(channels): trim whatsapp and x pages",
   "opened": 1797432974000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225169,
   "title": "improve(test): avoid repeated prompt-prefix settlement waits",
   "opened": 1797444982000,
   "closed": 1797447596000,
   "merged": 1797447596000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225139,
   "title": "fix: keep ACP agents running when a chat denies an OpenClaw-hosted tool instead of switching models",
   "opened": 1797443060000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225188,
   "title": "fix(doctor): explain Firecrawl activation when retiring the fetch switch",
   "opened": 1797446893000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 223443,
   "title": "fix: let operators choose who sees provider error details",
   "opened": 1797354655000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 224972,
   "title": "docs: trim database integrity and recovery",
   "opened": 1797432869000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 217184,
   "title": "feat: let signed-in users enroll their own personal devices",
   "opened": 1796851036000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225161,
   "title": "fix: update a chat's automation badge without waiting for other conversations",
   "opened": 1797444527000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 222218,
   "title": "refactor(memory): remove bundled Dreaming and preserve manual session imports",
   "opened": 1797228145000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225187,
   "title": "fix: explain when a concurrent change blocks a session update",
   "opened": 1797446843000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225182,
   "title": "fix(google): classify malformed_response stream errors for failover",
   "opened": 1797446212000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 218988,
   "title": "feat(agents): carry admitted grants into tool execution and remote workers",
   "opened": 1797057319000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225186,
   "title": "[Bug]: A concurrent session update looks like an unexpected failure in sessions.patch",
   "opened": 1797446836000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "Issue"
  },
  {
   "id": 217778,
   "title": "improve(matrix): optimize UTF-8 state chunking with ASCII fast path",
   "opened": 1796923506000,
   "closed": 0,
   "merged": 0,
   "state": "open",
   "kind": "PR"
  },
  {
   "id": 225015,
   "title": "improve: make chat titles easier to recognize in the sidebar",
   "opened": 1797435185000,
   "closed": 1797447443000,
   "merged": 0,
   "state": "closed",
   "kind": "PR"
  }
 ],
 "merges": [
  {
   "id": 225185,
   "title": "test(gateway): remove unused fixture options",
   "opened": 1797446816000,
   "closed": 1797447643000,
   "merged": 1797447643000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225169,
   "title": "improve(test): avoid repeated prompt-prefix settlement waits",
   "opened": 1797444982000,
   "closed": 1797447596000,
   "merged": 1797447596000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 224847,
   "title": "fix(telegram): forward the bound transcript target to plugin commands",
   "opened": 1797426640000,
   "closed": 1797447418000,
   "merged": 1797447418000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225175,
   "title": "refactor(zai): share binary thinking defaults across GLM requests",
   "opened": 1797445691000,
   "closed": 1797447292000,
   "merged": 1797447292000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225173,
   "title": "fix(test): isolate early-submit clipboard coverage",
   "opened": 1797445614000,
   "closed": 1797446988000,
   "merged": 1797446988000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225152,
   "title": "fix(ci): keep storage capacity tests independent of unrelated changes",
   "opened": 1797443920000,
   "closed": 1797447268000,
   "merged": 1797447268000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225176,
   "title": "fix(auto-reply): keep parent model assignments out of chat fallback",
   "opened": 1797445753000,
   "closed": 1797447210000,
   "merged": 1797447210000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225181,
   "title": "fix(ci): keep workspace benchmark in dependency checks",
   "opened": 1797446197000,
   "closed": 1797446927000,
   "merged": 1797446927000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225180,
   "title": "improve: check out plain managed worktrees with parallel Git workers",
   "opened": 1797446038000,
   "closed": 1797447093000,
   "merged": 1797447093000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225112,
   "title": "fix(usage): publish a Usage update when a chat is removed",
   "opened": 1797441556000,
   "closed": 1797447015000,
   "merged": 1797447015000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225064,
   "title": "test(streaming): verify unphased replies with and without the terminal hint",
   "opened": 1797438429000,
   "closed": 1797446845000,
   "merged": 1797446845000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225157,
   "title": "refactor(ui): group chat detail row parent scopes",
   "opened": 1797444480000,
   "closed": 1797446645000,
   "merged": 1797446645000,
   "state": "closed",
   "kind": "PR"
  },
  {
   "id": 225154,
   "title": "fix(agents): honor tool opt-out through Chat Completions encoding",
   "opened": 1797444330000,
   "closed": 1797446548000,
   "merged": 1797446548000,
   "state": "closed",
   "kind": "PR"
  }
 ],
 "community": {
  "stars": 396309,
  "forks": 83223
 }
}
