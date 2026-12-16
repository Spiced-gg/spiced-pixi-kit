import { startDemo } from './demo.js';
import { runSelftest } from './spiced/selftest.js';

function boot() {
    // ?selftest=1 calls every SDK member against the dev-tools mock and
    // reports a pass count instead of starting the demo.
    if (new URLSearchParams(location.search).get('selftest') === '1') {
        runSelftest();
        return;
    }

    startDemo(/** @type {HTMLElement} */ (document.getElementById('game-container')));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
