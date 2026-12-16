# Security

Use the private service only on a trusted, single-user computer. Loopback and browser origin checks do not protect against local users or processes. Never proxy or publish it. Use an SSH local forward for a remote machine, keeping the same port. The optional agent connector runs separately and has no reason to read the dashboard.

Send a private report to the repository owner via GitHub private vulnerability reporting if enabled, or a trusted private contact channel. Do not open public issues containing exploit details, real personal data or secrets. Reproduce with fictional fixtures. Disconnect a compromised connector, revoke its pairing and rotate exposed credentials through the provider.

[Data boundaries](PRIVACY.md) · [Operator checklist](OPERATIONS.md)
