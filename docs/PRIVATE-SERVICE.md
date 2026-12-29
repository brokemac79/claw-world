# Keep a private HQ running with systemd

A background process started by `move-in` is not a boot service. On Linux,
a user service can own the **foreground** HQ process instead. This is optional:
the normal setup and the offline showroom do not need systemd.

The [example unit](../examples/claw-world-hq.service) serves the private Town
and Atelier on loopback, without GitHub activity. It runs as the current user,
not root. It does not install a proxy, enable public access or change the
Gateway. Treat the local journal as private.

## Before enabling

1. Use a trusted checkout and Node 24.2+ with npm. Run
   `npm ci --ignore-scripts` and `npm --prefix hq ci --ignore-scripts` from
   its root. Check `command -v node npm openclaw`. User services do not source
   interactive shell startup files.
2. Check that your chosen port is free. Do not run two process managers for
   one HQ. If moving an existing managed HQ, arrange downtime and use
   `npm run --silent move-in -- --stop` **only for your own managed instance**
   with the same profile and port. Never stop an unknown listener. Using another
   port changes the browser origin and therefore the saved layout.
3. Copy the example to a **new** file named
   `~/.config/systemd/user/claw-world-hq.service`. Adjust `WorkingDirectory`,
   the absolute Node executable, `PATH` and `PORT`. The example assumes the
   default profile. For a [named profile](PRIVATE-PROFILES.md), keep the
   instance settings identical between the unit and your verification shell.
   Do not put passwords or tokens in the unit.

## Start and check

From the checkout, using the example port:

```sh
systemd-analyze --user verify ~/.config/systemd/user/claw-world-hq.service
systemctl --user daemon-reload
systemctl --user enable --now claw-world-hq.service
systemctl --user status claw-world-hq.service
PORT=18774 npm run --silent brief
```

Allow time for startup. Verify **private** mode and **fresh** data in the
brief, then open both Town and Atelier using the returned links. A running
process or a successful redirect alone is not a data check. The service starts
with the user manager, normally at login. Starting before login requires the
host's existing user-manager policy to support it.

If an existing private proxy fronts HQ, keep its authentication and route
restrictions intact. Test through that proxy as the intended owner. For
upstream errors, return a non-cacheable 503 unavailable page for navigation
and keep data requests failed; never substitute sample data or a login bypass.

## Recovery and removal

After fixing a path, startup failure or port conflict, run
`systemctl --user daemon-reload`, `systemctl --user reset-failed claw-world-hq.service`
and `systemctl --user restart claw-world-hq.service`. Repeat the brief check.
To remove supervision, run `systemctl --user disable --now claw-world-hq.service`,
move the unit out of the user unit directory and run `systemctl --user daemon-reload`.
This does not remove the checkout or browser storage.
