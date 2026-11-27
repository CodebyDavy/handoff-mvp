# QIE anchoring setup

The Solidity contract accepts a SHA-256 fingerprint as 32 bytes of calldata. Its storage slot is the fingerprint itself and its value is the block timestamp. The `Anchored` event exposes the fingerprint, submitting wallet and timestamp. Keeping this interface preserves compatibility with the browser integration. A future ABI-based version would require a new address and support for reading older anchors.

## Local contract tests on Windows

Run from the HandOff application folder with Node.js, npm and Python on PATH:

```powershell
if (!(Test-Path ../.handoff-local-test/node_modules/hardhat/package.json)) {
    npm install --prefix ../.handoff-local-test --no-save --package-lock=false solc@0.8.20 ethers@6.17.0 hardhat@2.28.6
}
$previousNodePath = $env:NODE_PATH
try {
    $env:NODE_PATH = (Resolve-Path ../.handoff-local-test/node_modules).Path
    node contracts.test.cjs
} finally {
    $env:NODE_PATH = $previousNodePath
}
```

Hardhat runs an in-process chain with throwaway accounts. This compiles the checked-in source and exercises the browser/server fingerprint, transaction, event, storage, duplicate and invalid input paths. No wallet or QIE funds are required.

## Deploy and test with Rabby

1. Verify QIE Testnet in Rabby. The chain ID is **1983**, the currency is **QIE**, the RPC is `https://rpc4testnet.qie.digital/` and the explorer is `https://testnet.qie.digital/`. See [official QIE network settings](https://www.qie.digital/#networks).
2. Open [Remix](https://remix.ethereum.org/) and compile the exact source in [HandOffAnchor.sol](contracts/HandOffAnchor.sol). Match the local test with Solidity **0.8.20**, EVM version **Paris** and optimization disabled.
3. In Deploy & Run, choose the injected wallet provider for Rabby. Select **HandOffAnchor** with no constructor arguments. Check the network and estimated fee in Rabby before approving. Leave the transaction unsigned if either differs from what you expect.
4. Wait for a successful receipt, record the deployment transaction and address, and verify the source on the testnet explorer if supported. Enter the deployed address in the **testnet** contract field in [qie-config.js](static/qie-config.js).
5. Refresh a confirmed fictional handoff on its management link. Select QIE testnet and the handoff snapshot, then anchor it. Wait for the app or explorer to report a successful receipt. Open the review link and use **Check on QIE** against the same snapshot and configured contract. Repeat for a confirmed return.
6. For an independent explorer check, compare the transaction calldata or event fingerprint to the app fingerprint and verify the transaction destination, receipt and block time.

A matching QIE anchor shows that the configured contract recorded a fingerprint at a block time. The applicant should verify the contract address and source independently. The record's contents, photos and names live in SQLite. Human identity, agreement and physical condition are claims supplied by the parties. This code has local tests and has received no independent audit.

## Mainnet and submission

After the testnet checks, use the same compiler and source on QIE Mainnet, chain ID **1990**. Fees use real QIE. Verify the network and fee in the wallet before approval, configure the resulting address in the **mainnet** entry, and repeat the anchor and independent check. Use fictional data until the public-demo controls in the [README](README.md) are in place.

QIE Hackathon 3.0 requires a QIE Mainnet deployment, a GitHub repo, a live demo URL, a contract address and a track. The published deadline is **30 November 2026, 23:59 CET (23:59 WAT)**. The organizer flags projects with minimal developer contribution. Track and be ready to explain your own design decisions, code review and testing, and ask the organizer how they evaluate heavily AI-assisted submissions if the published language leaves your case unclear. [Official hackathon rules and submission details](https://hackathon.qie.digital/)
