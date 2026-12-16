# Notices

## PixiJS

`example/` starts from the Vite template of create-pixi.js 2.0.0
(`npm create pixi.js@2.0.0 -- --template bundler-vite-js`, https://pixijs.io/create-pixi/).
The kit keeps its setup (`index.html`, Vite with `base: './'`, an
`Application`); the demo code is this kit's own, and none of the template's
images ship. create-pixi.js is
licensed under the MIT License, "Copyright (c) 2024-present, PixiJS".

The example depends on the `pixi.js` package from npm (version in
`example/package.json`), which Vite bundles into the build. PixiJS is licensed
under the MIT License:

    The MIT License

    Copyright (c) 2013-2023 Mathew Groves, Chad Engler

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in
    all copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
    THE SOFTWARE.

## Vendored tools

`tools/` is an unmodified copy of the published `@spiced-gg/dev-tools` package
at the version in `tools/PIN.json`. MIT, copyright Kinetic Flux, LLC (see
`tools/LICENSE`).

## This kit

Copyright (c) 2026 Kinetic Flux, LLC. Code is MIT (see `LICENSE`); templates are CC0
(see `templates/LICENSE`).

## Names and marks

spiced.gg is a trademark of Kinetic Flux, LLC.

"Spiced", "spiced.gg", the Spicy character and their logos are not licensed by this
repository. You're welcome to say your game runs on spiced.gg.

PixiJS publishes brand guidance on its Branding page (https://pixijs.com/branding,
checked 2026-12-14): "Logos, marks and colours for your site, game or app. They're
all free to use." It recommends the full logo where the audience may not know
PixiJS, and the mark alone where they do. The page sets no rules for using the
name. No separate PixiJS trademark or naming policy was found: not on pixijs.com
(home page, FAQ, Branding; /brand, /trademark and /legal return 404), not in the
`pixi.js` npm package, and not in a web search, checked 2026-12-14.

This kit is not affiliated with, sponsored by or endorsed by PixiJS or its authors.
"PixiJS" is used here only to name the library the kit works with. The kit
does not use the PixiJS logo.
