// @ts-check
/// <reference types="@spiced-gg/sdk-types" />
/*
 * The one place the example reaches window.spiced.
 *
 * spiced.gg injects the real SDK into index.html when the build is uploaded;
 * `node tools/dist/cli.js serve example/dist` injects the dev-tools mock the
 * same way. Under plain `npm run dev` there is no SDK at all, and the game
 * still plays: everything here treats a missing SDK as "signed out, offline".
 *
 * The result shapes below are the ones the public SDK table documents. The
 * sdk-types declarations type every result as `unknown` (the docs give no
 * types), so these helpers check a result's shape before the game uses it.
 */

/** @typedef {import("@spiced-gg/sdk-types").Spiced} Spiced */
/** @typedef {import("@spiced-gg/sdk-types").SpicedError} SpicedError */

/**
 * @typedef {{ id: string, displayName: string, avatarUrl?: string }} SpicedUser
 * @typedef {{ rank: number, score: number, playerId: string, verified: boolean, submittedAt: string }} ScoreRow
 * @typedef {{ id: string, type: 'permanent' | 'consumable', owned: boolean, quantity?: number, purchasable: boolean }} Item
 * @typedef {{ key: string, name: string, description: string, hidden: boolean, earned: boolean, earnedAt?: string }} Achievement
 */

/** @returns {Spiced | null} the SDK, or null when the page has none */
export function sdk() {
    return typeof window !== 'undefined' && window.spiced ? window.spiced : null;
}

/** @returns {boolean} true when window.spiced is the dev-tools mock, not the platform */
export function isMock() {
    const s = /** @type {{ mock?: unknown } | null} */ (sdk());
    return !!s && s.mock === true;
}

/**
 * The `code` a failed SDK call rejected with ('no_sdk' when there is no SDK).
 * Branch on this, never on the message.
 * @param {unknown} err
 * @returns {string}
 */
export function errorCode(err) {
    if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') return err.code;
    return 'unknown';
}

/**
 * @param {unknown} err
 * @returns {err is SpicedError} an Error carrying a numeric `status` and a string `code`
 */
export function isSpicedError(err) {
    return err instanceof Error && typeof (/** @type {any} */ (err).status) === 'number' &&
        typeof (/** @type {any} */ (err).code) === 'string';
}

/** A short line for the player when a call fails, chosen by `code`. */
/** @param {unknown} err */
export function describeError(err) {
    switch (errorCode(err)) {
        case 'no_session': return 'Sign in to spiced.gg to use this.';
        case 'rate_limited': return 'Too many tries. Wait a moment.';
        case 'network': return 'No connection. Try again.';
        case 'save_too_large': return 'Save is too large.';
        case 'config_unavailable': return 'Settings unavailable, using defaults.';
        case 'request_failed': return 'spiced.gg refused that request.';
        case 'no_sdk': return 'Not running on spiced.gg.';
        default: return 'Something went wrong.';
    }
}

/** @returns {Promise<never>} */
function noSdk() {
    return Promise.reject(Object.assign(new Error('window.spiced is not present'), { status: 0, code: 'no_sdk' }));
}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
function isObject(v) {
    return typeof v === 'object' && v !== null;
}

/** @param {unknown} v @returns {v is SpicedUser} */
export function isUser(v) {
    return isObject(v) && typeof v.id === 'string' && typeof v.displayName === 'string';
}

/** @param {unknown} v @returns {v is ScoreRow} */
export function isScoreRow(v) {
    return isObject(v) && typeof v.rank === 'number' && typeof v.score === 'number' &&
        typeof v.playerId === 'string' && typeof v.verified === 'boolean';
}

/** @param {unknown} v @returns {v is Item} */
export function isItem(v) {
    return isObject(v) && typeof v.id === 'string' && (v.type === 'permanent' || v.type === 'consumable') &&
        typeof v.owned === 'boolean' && typeof v.purchasable === 'boolean';
}

/** @param {unknown} v @returns {v is Achievement} */
export function isAchievement(v) {
    return isObject(v) && typeof v.key === 'string' && typeof v.name === 'string' &&
        typeof v.hidden === 'boolean' && typeof v.earned === 'boolean';
}

// ---- Thin, typed calls the game uses. Each rejects with the SDK's error. ----

export const spiced = {
    /** @returns {number} the SDK version, 0 without an SDK */
    version() {
        const s = sdk();
        return s ? s.version : 0;
    },

    /** @returns {Promise<boolean>} */
    async ready() {
        const s = sdk();
        return s ? (await s.ready()) === true : false;
    },

    /** @returns {Promise<boolean>} */
    async isSignedIn() {
        const s = sdk();
        return s ? (await s.isSignedIn()) === true : false;
    },

    /** @returns {Promise<SpicedUser>} */
    async getUser() {
        const s = sdk();
        if (!s) return noSdk();
        const user = await s.getUser();
        if (!isUser(user)) throw new Error('getUser: unexpected shape');
        return user;
    },

    /**
     * Fire-and-forget analytics. Names: lowercase dotted, values: strings,
     * numbers or booleans, at most 10 attributes.
     * @param {string} name
     * @param {Record<string, string | number | boolean>} attributes
     */
    track(name, attributes) {
        const s = sdk();
        if (s) s.track(name, attributes).catch(() => {});
    },

    /** @returns {Promise<unknown>} the parsed save, or null when there is none */
    async load() {
        const s = sdk();
        if (!s) return noSdk();
        const raw = await s.load();
        if (raw === null) return null;
        if (typeof raw !== 'string') throw new Error('load: unexpected shape');
        try { return JSON.parse(raw); } catch { return null; }
    },

    /**
     * @param {unknown} data any JSON-serialisable value
     * @returns {Promise<number>} the save's new version
     */
    async save(data) {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.save(data);
        if (!isObject(res) || typeof res.version !== 'number') throw new Error('save: unexpected shape');
        return res.version;
    },

    /** @returns {Promise<string>} a short-lived JWT for the game's own backend */
    async getIdentityToken() {
        const s = sdk();
        if (!s) return noSdk();
        const token = await s.getIdentityToken();
        if (typeof token !== 'string') throw new Error('getIdentityToken: unexpected shape');
        return token;
    },

    /**
     * Logs one action for the Verified replay check; it rides along with the
     * next submitScore. Names must match examples/anti-cheat.json.
     * @param {string} action
     * @param {number} [value]
     */
    reportEvent(action, value) {
        const s = sdk();
        if (!s) return;
        if (value === undefined) s.reportEvent(action);
        else s.reportEvent(action, value);
    },

    /**
     * @param {number} score a whole number
     * @returns {Promise<{ accepted: boolean, score: number }>}
     */
    async submitScore(score) {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.submitScore(Math.round(score));
        if (!isObject(res) || typeof res.accepted !== 'boolean' || typeof res.score !== 'number') {
            throw new Error('submitScore: unexpected shape');
        }
        return { accepted: res.accepted, score: res.score };
    },

    /**
     * @param {'all' | 'daily'} [period]
     * @returns {Promise<ScoreRow[]>}
     */
    async getScores(period = 'all') {
        const s = sdk();
        if (!s) return noSdk();
        const res = period === 'daily' ? await s.getScores({ period: 'daily' }) : await s.getScores();
        if (!isObject(res) || !Array.isArray(res.entries)) throw new Error('getScores: unexpected shape');
        return res.entries.filter(isScoreRow);
    },

    /** @returns {Promise<{ version: number, config: Record<string, unknown> }>} */
    async getConfig() {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.getConfig();
        if (!isObject(res) || typeof res.version !== 'number' || !isObject(res.config)) {
            throw new Error('getConfig: unexpected shape');
        }
        return { version: res.version, config: res.config };
    },

    /** @returns {Promise<Item[]>} */
    async getItems() {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.getItems();
        if (!isObject(res) || !Array.isArray(res.items)) throw new Error('getItems: unexpected shape');
        return res.items.filter(isItem);
    },

    /**
     * Hands a purchase to the platform. A cash purchase unloads the game, so
     * save first.
     * @param {string} itemId
     * @param {'cash' | 'spice'} [currency]
     */
    async purchaseItem(itemId, currency = 'cash') {
        const s = sdk();
        if (!s) return noSdk();
        await s.purchaseItem(itemId, currency);
    },

    /**
     * @param {() => void} fn called after a Spice purchase; read getItems() again
     * @returns {() => void} unsubscribe
     */
    onItemsChanged(fn) {
        const s = sdk();
        if (!s) return () => {};
        const off = s.onItemsChanged(fn);
        return typeof off === 'function' ? /** @type {() => void} */ (off) : () => {};
    },

    /**
     * Grant the benefit first, then consume. Rejects when none are left.
     * @param {string} itemId
     * @returns {Promise<number>} units left
     */
    async consumeItem(itemId) {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.consumeItem(itemId);
        if (!isObject(res) || typeof res.quantity !== 'number') throw new Error('consumeItem: unexpected shape');
        return res.quantity;
    },

    /** @returns {Promise<Achievement[]>} */
    async getAchievements() {
        const s = sdk();
        if (!s) return noSdk();
        const res = await s.getAchievements();
        if (!isObject(res) || !Array.isArray(res.achievements)) throw new Error('getAchievements: unexpected shape');
        return res.achievements.filter(isAchievement);
    },

    /**
     * Safe to call every time the moment happens. Never rejects.
     * @param {string} key
     * @returns {Promise<boolean>} true only the first time
     */
    async unlockAchievement(key) {
        const s = sdk();
        if (!s) return false;
        const res = await s.unlockAchievement(key);
        return isObject(res) && res.unlocked === true;
    },

    /** Lets the spiced.gg shell drop its spinner. Cosmetic. */
    signalReady() {
        const s = sdk();
        if (s) s.signalReady();
    },

    /** @param {string} url opened by the shell; the game frame cannot open popups */
    openExternal(url) {
        const s = sdk();
        if (s) s.openExternal(url);
    },
};
