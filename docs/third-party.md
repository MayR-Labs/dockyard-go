# What is inside Dockyard

Dockyard itself has the [MIT licence](../LICENSE), Copyright (c) 2026 MLabs Technologies Ltd. It is made with the work of others, under their own licences.

| Part | Licence | What it does |
|---|---|---|
| [Electron](https://www.electronjs.org) | MIT | The window. `dockyard` downloads it from its makers when you install |
| [Chromium](https://www.chromium.org) | BSD and others | Shows the sites. Its full list, `LICENSES.chromium.html`, comes with Electron |
| [Preact](https://preactjs.com) | MIT, Copyright (c) 2015-present Jason Miller | Draws Dockyard's own screens |
| [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) | SIL Open Font License 1.1 | The typeface. The licence is in `app/dist/font-LICENSE.txt` |
| [Lucide](https://lucide.dev) | ISC, and MIT for the drawings from Feather | The icons of workspaces. The licence is in `app/dist/emblems-LICENSE.txt` |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Apache 2.0 | Shows PDFs and arranges their pages. With the fonts, tables and decoders it comes with, whose licences are beside them in `app/dist/pdf` |
| [pdf-lib](https://github.com/cantoo-scribe/pdf-lib) | MIT | Puts what you write and draw into the copy of a PDF |
| [qr](https://github.com/paulmillr/qr) | MIT, Copyright (c) 2023 Paul Miller | Makes QR codes, and reads each one again to see that it works |
| [node-postgres](https://node-postgres.com) | MIT | Speaks with your PostgreSQL database, if you sync with one |
| [MySQL2](https://github.com/sidorares/node-mysql2) | MIT | The same for MySQL, MariaDB and TiDB |
| [MongoDB driver](https://github.com/mongodb/node-mongodb-native) | Apache 2.0 | The same for MongoDB. The licences of all three are in `app/dist/db` |
| [Nunito](https://github.com/googlefonts/nunito) | SIL Open Font License 1.1 | The soft typeface of the clock and the greetings. The licence is in `app/dist/round-LICENSE.txt` |
| [Caveat](https://github.com/googlefonts/caveat) | SIL Open Font License 1.1 | The handwriting of the drawing board and the PDF editor. The licence is in `app/dist/hand-LICENSE.txt` |
| [Faker](https://github.com/faker-js/faker) | MIT | The people who don’t exist, for filling a form. The licence is in `app/dist/fake/faker-LICENSE.txt` |
| [Ghostery Adblocker](https://github.com/ghostery/adblocker) | MPL-2.0 | Decides what is an ad, by lists. It is used as it is, and its source is at that address. The licence is in `app/dist/ads/adblocker-LICENSE.txt` |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | MPL-2.0 | Cuts a recording, and writes it so that one can jump in it. It is used as it is, and its source is at that address. The licence is in `app/dist/pdf/markdown-LICENSES.txt` |
| [yaml](https://github.com/eemeli/yaml) | ISC | Reads YAML in the data editor |
| [smol-toml](https://github.com/squirrelchat/smol-toml) | BSD-3-Clause | Reads TOML in the data editor |
| [@cfworker/json-schema](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) | MIT | Checks data against a JSON Schema |
| [unified, remark and rehype](https://unifiedjs.com) | MIT | Read Markdown, and make a clean page of it. The licences of everything in the Markdown editor are in `app/dist/pdf/markdown-LICENSES.txt` |
| [KaTeX](https://katex.org) | MIT | Maths and chemistry in Markdown |
| [Mermaid](https://mermaid.js.org) | MIT | Diagrams in Markdown |
| [Milkdown](https://milkdown.dev) | MIT | The Markdown editor where you write in the document itself. It is built on ProseMirror and Vue, both MIT |
| [CodeMirror](https://codemirror.net) | MIT | The text in the Markdown editor and in the data editor |
| [highlight.js](https://highlightjs.org) | BSD-3-Clause | Colours in the code of a document |
| [Source Serif, EB Garamond, Inter, Atkinson Hyperlegible Next and JetBrains Mono](https://fontsource.org) | SIL Open Font License 1.1 | Typefaces for documents |
| [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) | MIT, Copyright (c) 2018-2026 Phishing.Database contributors | Which sites Dockyard warns about. Our repository makes a short list of it every night, and Dockyard fetches that |
| [Majestic Million](https://majestic.com/reports/majestic-million) | CC BY 3.0 | The sites that most others link to, which are never on that list as a whole. It isn’t in Dockyard, only used to make the list |
| [Open-Meteo](https://open-meteo.com) | CC BY 4.0 | The weather on Home, for a place that you choose. Dockyard asks for it over the internet, and only then |
| [Nodemailer](https://nodemailer.com) | MIT-0 | Sends your email to the server of your provider |
| [Exchange Rate API](https://www.exchangerate-api.com) | Free with its name shown | The exchange rates of the calculator and the converter. Dockyard asks for all of them at once, at most once a day, and only when you open Currency in one of them |
| [Twelve photos by twelve photographers](https://commons.wikimedia.org/wiki/Category:Unsplash) | CC0 | Behind Home. Their names are below |
| [Keyboards, recorded by grcekh, zrrion, el_boss, lichtningbolt and kemp84](https://freesound.org) | CC0 | The sounds of the keys in the Typing Test. Which recording is which is below |
| [ENABLE word list](https://github.com/dolph/dictionary) | Public domain | Which words the game Five Letters knows |
| [Cobra](https://github.com/spf13/cobra) | Apache 2.0 | The commands of the `dockyard` program |
| [pflag](https://github.com/spf13/pflag) | BSD 3-Clause | Their options |
| [mousetrap](https://github.com/inconshreveable/mousetrap) | Apache 2.0 | Notices a double click on Windows |
| [winres](https://github.com/tc-hib/winres) | 0BSD | Puts the name and icon in the Windows program |
| [resize](https://github.com/nfnt/resize) | ISC | Used by winres |
| [Go](https://go.dev), with `golang.org/x` | BSD 3-Clause | The language `dockyard` is written in |

## Text from pictures

| What | Licence | For |
|---|---|---|
| [Tesseract](https://github.com/tesseract-ocr/tesseract) | Apache 2.0 | Reads print in pictures |
| [tesseract.js](https://github.com/naptha/tesseract.js) | Apache 2.0 | Tesseract, made for JavaScript |
| [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) | Apache 2.0 | What it knows of each language |

## Photos

The photos behind Home come from Wikimedia Commons, where they are under CC0: Matthew Kane, Austin Schmid, Kamil Manka, Blair Fraser, Mehmet Kürşat Değer, Jared Evans, Jamie MacPherson, Jeff Golenski, Luke Pamer, Benjamin Child, Roger Burkhard and Amy Hanley. Dockyard shows the name with each photo, and a click opens its page.

If you choose online photos, Dockyard shows featured landscapes of Wikimedia Commons. Each has its own licence, shown beside the name of its photographer.

## Keyboards

The keys of the Typing Test are cut out of recordings on Freesound, all under CC0. `app/keys.mjs` does the cutting.

| Sound | Recording | By |
|---|---|---|
| Soft | [Topre keyboard](https://freesound.org/people/grcekh/sounds/546165) | grcekh |
| Smooth | [WhiteFox, a mechanical keyboard](https://freesound.org/people/grcekh/sounds/546167) | grcekh |
| Deep | [PC-1600 XT keyboard](https://freesound.org/people/zrrion/sounds/618596) | zrrion |
| Clicky | [Kailh Box Pale Blue switches](https://freesound.org/people/el_boss/sounds/643557) | el_boss |
| Laptop | [A laptop keyboard](https://freesound.org/people/lichtningbolt/sounds/727890) | lichtningbolt |
| Typewriter | [A typewriter](https://freesound.org/people/kemp84/sounds/371219) | kemp84 |

Marimba and Bubbles are drawn by Dockyard itself, as the sounds of the games and the timer are.

## Names and logos

The names, logos and icons of the apps in the catalogue are trademarks of their owners. They are there so that you can recognise an app. It doesn't mean that the owner works with MLabs or recommends Dockyard. If one of them is yours and you want it changed or taken out, [open an issue](https://github.com/MayR-Labs/dockyard-go/issues) or write to hello@mlabs.ng.

The names and logos of Dockyard and MLabs belong to MLabs Technologies Ltd. The MIT licence covers the code, not the names and logos: a version that you change and share needs a name and a logo of its own.
