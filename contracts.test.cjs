const assert = require('node:assert/strict');
const { readFileSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { webcrypto } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const solc = require('solc');
const { BrowserProvider, ContractFactory, ZeroHash } = require('ethers');

async function test() {
    const temp = mkdtempSync(join(tmpdir(), 'handoff-evm-'));
    const config = join(temp, 'hardhat.config.cjs');
    writeFileSync(config, 'module.exports = { solidity: "0.8.20" };');
    process.env.HARDHAT_CONFIG = config;

    try {
        const { network } = require('hardhat');
        const source = readFileSync(join(__dirname, 'contracts/HandOffAnchor.sol'), 'utf8');
        const input = {
            language: 'Solidity',
            sources: { 'HandOffAnchor.sol': { content: source } },
            settings: { evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } }
        };
        const compiled = JSON.parse(solc.compile(JSON.stringify(input)));
        assert.deepEqual((compiled.errors || []).filter(error => error.severity === 'error'), []);
        const contract = compiled.contracts['HandOffAnchor.sol'].HandOffAnchor;

        const provider = new BrowserProvider(network.provider);
        const signer = await provider.getSigner();
        const anchor = await new ContractFactory(contract.abi, contract.evm.bytecode.object, signer).deploy();
        await anchor.waitForDeployment();
        const to = await anchor.getAddress();

        const browser = {
            document: { querySelector: () => ({}) }, window: { addEventListener() {} },
            location: { hash: '' }, crypto: webcrypto, TextEncoder
        };
        runInNewContext(readFileSync(join(__dirname, 'static/app.js'), 'utf8'), browser);
        const snapshot = {
            item: 'Caméra 📷', condition: 'À l’aise\n箱', creatorSide: 'giver',
            photos: ['data:image/png;base64,iVBORw0KGgo=']
        };
        const python = spawnSync(process.env.HANDOFF_PYTHON || 'python', [
            '-B', '-c', 'import json,sys; from server import digest; print(digest(json.loads(sys.stdin.buffer.read())))'
        ], { cwd: __dirname, input: JSON.stringify(snapshot), encoding: 'utf8' });
        assert.equal(python.status, 0, python.stderr);
        const fingerprint = await browser.snapshotHash(snapshot);
        assert.equal(fingerprint, '0x' + python.stdout.trim());

        const lookup = slot => network.provider.request({ method: 'eth_getStorageAt', params: [to, slot, 'latest'] });
        assert.equal(BigInt(await lookup(fingerprint)), 0n);
        const receipt = await (await signer.sendTransaction({ to, data: fingerprint })).wait();
        assert.equal(receipt.status, 1);
        const block = await provider.getBlock(receipt.blockNumber);
        assert.equal(BigInt(await lookup(fingerprint)), BigInt(block.timestamp));
        const event = anchor.interface.parseLog(receipt.logs[0]);
        assert.equal(event.args.fingerprint, fingerprint);
        assert.equal(event.args.submitter, await signer.getAddress());
        assert.equal(event.args.timestamp, BigInt(block.timestamp));
        await assert.rejects(provider.call({ to, data: fingerprint }), /Already anchored/);
        await assert.rejects(provider.call({ to, data: ZeroHash }), /Empty fingerprint/);
        await assert.rejects(provider.call({ to, data: '0x1234' }), /Expected 32-byte fingerprint/);
        assert.equal(BigInt(await lookup(fingerprint)), BigInt(block.timestamp));
        const secondSnapshot = { ...snapshot, item: 'Second item' };
        const secondHash = await browser.snapshotHash(secondSnapshot);
        const controls = {
            '#qie-result': { replaceChildren(message) { this.textContent = message; } },
            '#qie-net': { value: 'local' },
            '#qie-record': { value: 'intake' },
            '#qie-check': {},
            '#qie-anchor': {}
        };
        browser.document.querySelector = () => ({
            querySelector: selector => controls[selector],
            querySelectorAll: () => Object.values(controls)
        });
        browser.document.createElement = () => ({});
        browser.window.HANDOFF_QIE = {
            local: {
                name: 'Local chain', chainId: await provider.send('eth_chainId', []),
                contract: to, explorer: 'https://example.com'
            }
        };
        browser.window.ethereum = {
            request: ({ method, params = [] }) => network.provider.request({
                method: method === 'eth_requestAccounts' ? 'eth_accounts' : method, params
            })
        };
        browser.setupQie({ intake: { snapshot: secondSnapshot, fingerprint: secondHash.slice(2) } }, true);
        await controls['#qie-check'].onclick();
        assert.match(controls['#qie-result'].textContent, /No anchor found/);
        await controls['#qie-anchor'].onclick();
        assert.match(controls['#qie-result'].textContent, /Anchor confirmed on Local chain/);
        await controls['#qie-check'].onclick();
        assert.match(controls['#qie-result'].textContent, /Matching anchor on Local chain/);
        console.log('PASS: Solidity compile, browser/server hash, anchor, event, lookup, rejected inputs and browser wallet flow');
    } finally {
        rmSync(temp, { recursive: true, force: true });
    }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
