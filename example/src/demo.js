// @ts-check
/*
 * The whole example: a PixiJS application behind one panel of plain HTML
 * buttons, a button per SDK call. Each press runs the call through
 * src/spiced/sdk.js and prints what came back. On boot it connects (ready,
 * isSignedIn, getUser, getConfig) and says so. The buttons are DOM elements,
 * which keep text crisp and accessible, with addEventListener: no inline script and
 * no on* attributes, as spiced.gg's script policy requires.
 *
 * It works signed in, as a guest (?guest=1 under the dev-tools server) and
 * with no SDK at all (`npm run dev`): a failed call prints its error code.
 */
import { Application } from 'pixi.js';
import { describeError, errorCode, spiced } from './spiced/sdk.js';

/** Create these on your game's Items and Achievements tabs. */
const ITEM = 'example_item';
const FIRST = 'example_first';
const SECOND = 'example_second';
/** Remote config defaults. examples/platform.json declares the same keys. */
const config = { example_score: 100 };

/** @type {string[]} */
const lines = [];
let presses = 0;

/** @param {string} tag @param {string} [className] @param {string} [text] */
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

const status = el('p', 'status', 'Connecting...');
const log = el('pre', 'log');

/** @param {string} text */
function setStatus(text) {
    status.textContent = text;
    console.info(`[kit] ${text}`);
}

/** @param {string} label @param {string} result */
function print(label, result) {
    lines.unshift(`${label}: ${result}`);
    lines.length = Math.min(lines.length, 14);
    log.textContent = lines.join('\n');
    console.info(`[kit] ${label}: ${result}`);
}

/** @param {Array<{ rank: number, score: number, playerId: string }>} rows */
function board(rows) {
    return rows.length ? rows.slice(0, 5).map((r) => `${r.rank}. ${r.playerId.slice(0, 6)} ${r.score}`).join(', ') : 'no scores yet';
}

/** @type {Array<[string, () => Promise<unknown>]>} */
const buttons = [
    ['Submit score', async () => {
        const r = await spiced.submitScore(config.example_score);
        return `accepted=${r.accepted} score=${r.score}`;
    }],
    ['Scores (all-time)', async () => board(await spiced.getScores('all'))],
    ['Scores (daily)', async () => board(await spiced.getScores('daily'))],
    ['Report event', async () => {
        spiced.reportEvent('example.event', 1);
        return 'logged example.event; it goes with the next submitScore';
    }],
    ['Track event', async () => {
        spiced.track('example.click', { presses: ++presses });
        return 'sent example.click';
    }],
    ['Save', async () => `version ${await spiced.save({ presses, saved_at: Date.now() })}`],
    ['Load', async () => JSON.stringify(await spiced.load())],
    ['Get items', async () => JSON.stringify(await spiced.getItems())],
    [`Buy ${ITEM}`, async () => {
        await spiced.purchaseItem(ITEM, 'spice');
        return 'handed to spiced.gg';
    }],
    [`Use ${ITEM}`, async () => `${await spiced.consumeItem(ITEM)} left`],
    ['Achievements', async () => JSON.stringify((await spiced.getAchievements()).map((a) => a.key))],
    [`Unlock ${FIRST}`, async () => `unlocked=${await spiced.unlockAchievement(FIRST)}`],
    [`Unlock ${SECOND}`, async () => `unlocked=${await spiced.unlockAchievement(SECOND)}`],
    ['Identity token', async () => `${(await spiced.getIdentityToken()).slice(0, 24)}...`],
    ['Open spiced.gg', async () => {
        spiced.openExternal('https://spiced.gg');
        return 'asked the shell to open it';
    }],
];

/** @param {string} label @param {() => Promise<unknown>} call */
async function run(label, call) {
    try {
        print(label, String(await call()));
    } catch (err) {
        print(label, `${errorCode(err)}: ${describeError(err)}`);
    }
}

async function connect() {
    const ready = await spiced.ready().catch(() => false);
    if (!ready) {
        setStatus('No spiced.gg SDK on this page: every call below fails with no_sdk.');
        return;
    }
    spiced.signalReady();
    spiced.onItemsChanged(() => print('onItemsChanged', 'items changed; press Get items'));
    const signedIn = await spiced.isSignedIn();
    let who = 'playing as a guest';
    if (signedIn) {
        who = `signed in as ${await spiced.getUser().then((u) => u.displayName, (err) => errorCode(err))}`;
    }
    try {
        const live = (await spiced.getConfig()).config;
        if (typeof live.example_score === 'number') config.example_score = live.example_score;
    } catch (err) {
        print('getConfig', describeError(err));
    }
    spiced.track('example.start', { signed_in: signedIn });
    setStatus(`SDK v${spiced.version()}, ${who}. example_score = ${config.example_score}`);
}

/** @param {HTMLElement} container the element the canvas and panel go in */
export async function startDemo(container) {
    // The engine: an empty PixiJS stage. Application starts asynchronously
    // (it picks WebGPU or WebGL) and resizes with the window.
    const app = new Application();
    await app.init({ background: '#1d1d1d', resizeTo: window });
    container.appendChild(app.canvas);

    const grid = el('div', 'buttons');
    for (const [label, call] of buttons) {
        const b = el('button', 'btn', label);
        b.addEventListener('click', () => run(label, call));
        grid.appendChild(b);
    }
    const panel = el('div', 'panel');
    panel.append(el('h1', '', 'spiced.gg SDK demo'), status, grid, log);
    container.appendChild(panel);

    connect();
}
