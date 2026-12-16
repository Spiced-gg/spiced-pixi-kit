# spiced-pixi-kit command surface. Everything here runs with Node alone
# except `install`/`build`, which need npm for the example's PixiJS and Vite.

default:
    @just --list

# tools/ equals the published @spiced-gg/dev-tools tarball at tools/PIN.json
pin-check:
    node scripts/pin-check.mjs

# install the example's dependencies
install:
    npm ci --prefix example --no-audit --no-fund

# build the example into example/dist
build:
    npm run build --prefix example

# check the built example against spiced.gg's upload rules
preflight:
    node tools/dist/cli.js preflight example/dist

# serve the built example with spiced.gg's headers and the mock SDK
serve:
    node tools/dist/cli.js serve example/dist

# zip the built example with examples/platform.json at the root
pack:
    node tools/dist/cli.js pack example/dist --manifest examples/platform.json -o spiced-pixi-kit-example.zip

# the release zip for the version in example/package.json, left in dist/ (gitignored)
release-zip: build
    mkdir -p dist
    node tools/dist/cli.js pack example/dist --manifest examples/platform.json -o dist/spiced-pixi-kit-example-$(node -p "require('./example/package.json').version").zip
    node tools/dist/cli.js preflight dist/spiced-pixi-kit-example-$(node -p "require('./example/package.json').version").zip

# type-check the example against @spiced-gg/sdk-types and pixi.js's own types
typecheck:
    npm run typecheck --prefix example

# every sdk-types member is referenced in example/src
members:
    node test/members.mjs

# ?selftest=1 in headless Chromium against the mock (needs Playwright's Chromium)
selftest:
    npm ci --prefix test --no-audit --no-fund
    node test/selftest.mjs

# what CI runs
ci: pin-check install typecheck members build preflight pack selftest
