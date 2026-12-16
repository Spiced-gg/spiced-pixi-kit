// @ts-check
/// <reference types="@spiced-gg/sdk-types" />
/*
 * ?selftest=1 : call every public SDK member once and report a pass count.
 *
 * Runs against the dev-tools mock only (`node tools/dist/cli.js serve
 * example/dist`, then open the page with ?selftest=1). On spiced.gg, or with
 * no SDK, it refuses to run, so it can never start a real purchase.
 *
 * Add &guest=1 to run it signed out: each check then expects what the public
 * docs' "Signed-out players" list says (no_session rejections, track() doing
 * nothing, unlockAchievement resolving { unlocked: false }).
 *
 * The report is drawn on the page and also written, as JSON, into
 * <pre id="selftest-report" data-done>, which CI reads.
 */
import { errorCode, isAchievement, isItem, isMock, isScoreRow, isSpicedError, isUser, sdk } from './sdk.js';

/** The published error codes (the docs' Errors table). */
const PUBLISHED_CODES = ['rate_limited', 'request_failed', 'network', 'no_session', 'save_too_large', 'config_unavailable'];

/**
 * @typedef {{ member: string, ok: boolean, note: string, code?: string }} CheckResult
 * @typedef {{ ok: boolean, note: string, code?: string }} Outcome
 */

/** @param {string} note @returns {Outcome} */
const pass = (note) => ({ ok: true, note });
/** @param {string} note @returns {Outcome} */
const fail = (note) => ({ ok: false, note });

/**
 * Await a call that must reject with a SpicedError carrying `want`.
 * @param {() => Promise<unknown>} call
 * @param {string} want
 * @returns {Promise<Outcome>}
 */
async function expectReject(call, want) {
    try {
        const value = await call();
        return fail(`resolved ${JSON.stringify(value)}, expected a ${want} rejection`);
    } catch (err) {
        if (!isSpicedError(err)) return fail(`rejected without status and code: ${String(err)}`);
        if (err.code !== want) return { ok: false, note: `rejected with ${err.code}, expected ${want}`, code: err.code };
        return { ok: true, note: `rejected ${err.code} (status ${err.status}), handled`, code: err.code };
    }
}

/**
 * A call that may resolve with a documented shape or reject with a published
 * code, both of which the game handles (getIdentityToken, consumeItem).
 * @param {() => Promise<unknown>} call
 * @param {(v: unknown) => string | null} checkValue returns null when the value is fine
 * @returns {Promise<Outcome>}
 */
async function expectValueOrPublishedError(call, checkValue) {
    try {
        const value = await call();
        const problem = checkValue(value);
        return problem ? fail(problem) : pass(`resolved ${JSON.stringify(value).slice(0, 60)}`);
    } catch (err) {
        if (!isSpicedError(err)) return fail(`rejected without status and code: ${String(err)}`);
        if (!PUBLISHED_CODES.includes(err.code)) return { ok: false, note: `unpublished code ${err.code}`, code: err.code };
        return { ok: true, note: `rejected ${err.code} (status ${err.status}), handled`, code: err.code };
    }
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObj = (v) => typeof v === 'object' && v !== null;

/**
 * @param {import("@spiced-gg/sdk-types").Spiced} s
 * @param {boolean} signedIn
 * @returns {Array<[string, () => Promise<Outcome>]>} one check per SDK member, in the docs' order
 */
function checks(s, signedIn) {
    const stamp = Date.now();
    const saveBody = { selftest: stamp, best: 120 };
    return [
        ['version', async () => (s.version === 1 ? pass('1') : fail(`version is ${String(s.version)}`))],
        ['ready', async () => ((await s.ready()) === true ? pass('true') : fail('did not resolve true'))],
        ['isSignedIn', async () => {
            const v = await s.isSignedIn();
            return v === signedIn ? pass(String(v)) : fail(`resolved ${String(v)}, page is ${signedIn ? 'signed in' : 'a guest'}`);
        }],
        ['getUser', async () => {
            if (!signedIn) return expectReject(() => s.getUser(), 'no_session');
            const u = await s.getUser();
            return isUser(u) ? pass(`${u.displayName} (${u.id})`) : fail(`unexpected shape ${JSON.stringify(u)}`);
        }],
        ['track', async () => {
            await s.track('selftest.run', { signed_in: signedIn, step: 1 });
            return pass(signedIn ? 'resolved' : 'resolved (does nothing signed out)');
        }],
        ['save', async () => {
            if (!signedIn) return expectReject(() => s.save(saveBody), 'no_session');
            const a = await s.save(saveBody);
            const b = await s.save(saveBody);
            if (!isObj(a) || !isObj(b) || typeof a.version !== 'number' || typeof b.version !== 'number') {
                return fail(`unexpected shape ${JSON.stringify([a, b])}`);
            }
            if (!(b.version > a.version)) return fail(`version did not increase (${a.version} then ${b.version})`);
            const empty = await expectReject(() => s.save(''), 'request_failed');
            if (!empty.ok) return fail(`empty save: ${empty.note}`);
            return pass(`version ${a.version} then ${b.version}; empty save refused`);
        }],
        ['load', async () => {
            if (!signedIn) return expectReject(() => s.load(), 'no_session');
            const raw = await s.load();
            if (typeof raw !== 'string') return fail(`expected the save as a string, got ${JSON.stringify(raw)}`);
            return raw === JSON.stringify(saveBody) ? pass('returned the JSON text saved') : fail(`returned ${raw}`);
        }],
        ['getIdentityToken', async () => {
            if (!signedIn) return expectReject(() => s.getIdentityToken(), 'no_session');
            return expectValueOrPublishedError(() => s.getIdentityToken(),
                (v) => (typeof v === 'string' && v.split('.').length === 3 ? null : `not a JWT: ${JSON.stringify(v)}`));
        }],
        ['reportEvent', async () => {
            s.reportEvent('example.event', 10);
            s.reportEvent('example.event');
            return pass('logged 2 actions for the next submitScore');
        }],
        ['submitScore', async () => {
            if (!signedIn) return expectReject(() => s.submitScore(120), 'no_session');
            const r = await s.submitScore(120);
            if (!isObj(r) || typeof r.accepted !== 'boolean' || r.score !== 120) return fail(`unexpected shape ${JSON.stringify(r)}`);
            const frac = await expectReject(() => s.submitScore(1.5), 'request_failed');
            if (!frac.ok) return fail(`fractional score: ${frac.note}`);
            return pass(`accepted=${String(r.accepted)}; fractional score refused`);
        }],
        ['getScores', async () => {
            if (!signedIn) return expectReject(() => s.getScores(), 'no_session');
            const all = await s.getScores();
            const daily = await s.getScores({ period: 'daily' });
            for (const [label, res] of /** @type {const} */ ([['all', all], ['daily', daily]])) {
                if (!isObj(res) || !Array.isArray(res.entries) || !res.entries.every(isScoreRow)) {
                    return fail(`${label}: unexpected shape ${JSON.stringify(res)}`);
                }
            }
            return pass(`all-time ${/** @type {any} */ (all).entries.length} row(s), daily ${/** @type {any} */ (daily).entries.length}`);
        }],
        ['getConfig', async () => {
            const c = await s.getConfig();
            if (!isObj(c) || typeof c.version !== 'number' || !isObj(c.config)) return fail(`unexpected shape ${JSON.stringify(c)}`);
            return pass(`version ${c.version}, ${Object.keys(c.config).length} key(s)`);
        }],
        ['getItems', async () => {
            if (!signedIn) return expectReject(() => s.getItems(), 'no_session');
            const r = await s.getItems();
            if (!isObj(r) || !Array.isArray(r.items) || !r.items.every(isItem)) return fail(`unexpected shape ${JSON.stringify(r)}`);
            return pass(`${r.items.length} item(s)`);
        }],
        ['purchaseItem', async () => {
            await s.purchaseItem('example_item', 'spice');
            return pass('resolved once handed over (the mock starts no purchase)');
        }],
        ['onItemsChanged', async () => {
            const off = s.onItemsChanged(() => {});
            if (typeof off !== 'function') return fail('did not return an unsubscribe function');
            off();
            return pass('returned an unsubscribe function');
        }],
        ['consumeItem', async () => {
            if (!signedIn) return expectReject(() => s.consumeItem('example_item'), 'no_session');
            return expectValueOrPublishedError(() => s.consumeItem('example_item'),
                (v) => (isObj(v) && typeof v.quantity === 'number' ? null : `unexpected shape ${JSON.stringify(v)}`));
        }],
        ['getAchievements', async () => {
            if (!signedIn) return expectReject(() => s.getAchievements(), 'no_session');
            const r = await s.getAchievements();
            if (!isObj(r) || !Array.isArray(r.achievements) || !r.achievements.every(isAchievement)) {
                return fail(`unexpected shape ${JSON.stringify(r)}`);
            }
            return pass(`${r.achievements.length} earned`);
        }],
        ['unlockAchievement', async () => {
            const key = `selftest_${stamp}`;
            const first = await s.unlockAchievement(key);
            const again = await s.unlockAchievement(key);
            if (!isObj(first) || !isObj(again)) return fail('did not resolve an object');
            if (!signedIn) {
                return first.unlocked === false ? pass('signed out: unlocked false') : fail(`signed out but unlocked=${String(first.unlocked)}`);
            }
            if (first.unlocked !== true || again.unlocked !== false) {
                return fail(`expected unlocked true then false, got ${String(first.unlocked)} then ${String(again.unlocked)}`);
            }
            return pass('unlocked once, second call false');
        }],
        ['signalReady', async () => {
            s.signalReady();
            return pass('called');
        }],
        ['openExternal', async () => {
            s.openExternal('https://spiced.gg');
            return pass('called');
        }],
    ];
}

/** @param {object} report @param {string} text */
function render(report, text) {
    const box = document.createElement('div');
    box.id = 'selftest';
    box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#111;color:#eee;font:14px/1.4 monospace;padding:16px;z-index:10';
    const head = document.createElement('h1');
    head.style.cssText = 'font-size:20px;margin:0 0 12px';
    head.textContent = text;
    const list = document.createElement('div');
    for (const m of /** @type {any} */ (report).members ?? []) {
        const line = document.createElement('div');
        line.style.color = m.ok ? '#7c7' : '#f66';
        line.textContent = `${m.ok ? 'PASS' : 'FAIL'} ${m.member}: ${m.note}`;
        list.appendChild(line);
    }
    const json = document.createElement('pre');
    json.id = 'selftest-report';
    json.hidden = true;
    json.textContent = JSON.stringify(report);
    json.setAttribute('data-done', '');
    box.append(head, list, json);
    document.body.appendChild(box);
}

/** Runs every check and draws the report. */
export async function runSelftest() {
    const s = sdk();
    if (!s || !isMock()) {
        const why = s ? 'the real spiced.gg SDK is present' : 'there is no window.spiced';
        render({ error: `selftest runs against the dev-tools mock only, and ${why}` }, `Selftest not run: ${why}`);
        return;
    }
    const signedIn = (await s.isSignedIn()) === true;
    /** @type {CheckResult[]} */
    const members = [];
    for (const [member, run] of checks(s, signedIn)) {
        try {
            const r = await run();
            members.push({ member, ...r });
        } catch (err) {
            members.push({ member, ok: false, note: `threw ${String(err)}`, code: errorCode(err) });
        }
    }
    const passed = members.filter((m) => m.ok).length;
    const report = { mock: true, signedIn, sdkVersion: s.version, passed, total: members.length, members };
    const text = `Selftest: ${passed} of ${members.length} passing (${signedIn ? 'signed in' : 'guest'})`;
    console.info(text);
    render(report, text);
}
