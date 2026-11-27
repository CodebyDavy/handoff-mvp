# HandOff

HandOff creates a shared record of an item changing hands. It captures the people involved, the item and its visible condition, and the details each party confirms.

## Run locally

From the project directory on Windows:

```powershell
python server.py
```

Open http://127.0.0.1:8000. The server uses Python 3.9+ and SQLite with no runtime packages. The browser's workspace lists links created in that browser. Save the management link privately if you need to access the record later.

## Try a handoff

1. Create a repair, loan, rental, permanent transfer or other handoff. Choose whether you are giving or receiving the item. For Other, choose whether the item is expected back.
2. Use the management link to correct pending details or copy the review link. Open the review link in another tab to verify and confirm the handoff. If details change while the review is open, reopen the link before confirming.
3. For a returnable record, the initial recipient records the return condition. The person taking the item back confirms those details. Reload the other tab after each action. Permanent transfers finish after the first confirmation.
4. Use QIE verification on a confirmed record after configuring a deployed contract. See [QIE setup](QIE-SETUP.md).

An older record without a type is displayed as a repair. Older records keep their original return permissions, with the creator preparing and the other party confirming. There is no schema migration. Existing links, confirmed snapshots and hashes remain valid. Confirmed snapshots cannot be edited.

## Verify

Run `python tests.py` for HTTP workflow tests, including a read-only copy of the existing database when present. The test server uses a temporary directory and port 18993.

## Public-demo readiness

Use fictional data locally. Secret links confer access and can be forwarded. Keep them private. The local fingerprint checks that the snapshot matches the digest stored in SQLite. A QIE match adds the independently recorded wallet submission time for that digest. The app relies on the parties' own claims about their identity, consent and the item.

Before a public demo, use an isolated database with sample data, HTTPS, persistent private storage and backups, capability-link revocation, abuse/rate limits, and production logging that redacts credentials. Before handling real customer data, add authenticated access and recovery, authorization and storage protections, retention controls, and a privacy review. The existing server is a loopback prototype.

For Commerce & Real World, a focused demo can show a rental provider recording condition at checkout, the renter confirming, and both parties documenting the return. QIE supplies the timestamped snapshot fingerprint. Repeat workflows for repair shops or school equipment desks are a practical path to adoption.

## Host the public demo

The Render Blueprint in render.yaml runs the existing Python backend with
HANDOFF_DEMO=1. It creates handoff-demo.db on the host and limits the demo
to 100 records. Use fictional text only. Photos are disabled, and records
may disappear when the free service restarts or redeploys. Secret links
still confer access. This setup is intended for a public walkthrough.

In Render, choose **New → Blueprint**, connect the GitHub repository,
and deploy. Once the service is live, create a fictional loan and open
its review link in a second browser. Use QIE testnet for the demo anchor.
