# RAID Calculator

A RAID capacity calculator that shows the real usable capacity of an array, the number Windows will report for it, its fault tolerance, and a side-by-side comparison of every array type.

**Live:** https://mrdubas.github.io/raid-calculator/

No dependencies and no build step: open `index.html` in a browser. It also works offline, straight from disk.

## Features

- **51 array types** in seven groups:
  - standard: RAID 0, 1, 2, 3, 4, 5, 6, JBOD / SPAN;
  - nested: RAID 10, 0+1, 50, 60, 30 / 53, 100, 51 / 15, 61 / 16;
  - non-standard: RAID 1E, 5E, 5EE, 6E, 7, 7.3 / TP, N+M, MD RAID 10, NetApp RAID-DP and RAID-TEC;
  - ZFS: stripe, mirror, RAIDZ1 / 2 / 3, dRAID;
  - Btrfs: single, RAID 0, 1, 1c3, 1c4, 10, 5, 6;
  - Windows Storage Spaces: simple, two-way and three-way mirror, parity, dual parity;
  - NAS and software: Synology SHR, SHR-2 and RAID F1, Unraid, SnapRAID, Drobo BeyondRAID.
- **Mixed disk sizes:** up to 8 groups of disks, each with its own count and size.
- **Real capacity and what systems show:** decimal units as on the drive label, the figure in Windows File Explorer and Disk Management, binary TiB for Linux and NAS systems, and the exact number of bytes.
- **Fault tolerance:** the guaranteed number of disk failures and the best case, plus efficiency, redundancy, theoretical speed and the minimum number of disks.
- **Per-disk layout:** how every disk is split into data, parity, mirror, spare and unused space.
- **Comparison of all types** for the current disks, sorted by capacity, fault tolerance or group.
- **Level-specific parameters:** hot spares, group and vdev counts, mirror width, Storage Spaces columns, ZFS overhead and sector size.
- **11 languages:** English, Español, 简体中文, Français, Deutsch, Português (Brasil), 日本語, Українська, Polski, Italiano, 한국어.
- **Three themes:** dark, light and OLED (true black).
- **Responsive layout** from phones to ultrawide screens, with keyboard navigation and tooltips for every level.

## How the numbers are calculated

- **Classic RAID** truncates every disk to the smallest one in the array.
- **ZFS** follows the OpenZFS source: RAIDZ allocation padding for 128K blocks, the dRAID group layout, and the slop space reserve (1/32 of the pool, between 128 MiB and 128 GiB). It can be switched to ideal numbers.
- **Btrfs** follows the kernel chunk allocator (Linux 5.15 and newer), including its behaviour with mixed disk sizes.
- **Storage Spaces** depends on the column count; the default matches what Windows 10/11 creates.
- **SHR, Unraid, SnapRAID and BeyondRAID** are calculated layer by layer, so mixed sizes are handled correctly.

All figures are theoretical: file system metadata, partitioning and controller specifics usually take another 0.1–2%. RAID is not a backup.

## Project structure

```
index.html            page markup; loads the styles and scripts
robots.txt            crawler rules (everything allowed)
sitemap.xml           sitemap for search engines
css/
  themes.css          fonts and theme colours: dark, light, oled
  base.css            reset, background, scrollbars
  layout.css          header, three-column grid, responsiveness
  components.css      dropdown and tooltip
  config.css          left panel: disks, array types, parameters
  result.css          centre: capacities, allocation, array layout
  compare.css         right panel: comparison of types
js/
  engine/             calculations: pure math, no DOM and no translations
    layouts.js        constants and per-disk layout builders
    levels.js         catalogue of all RAID types (LEVELS) and their formulas
    compute.js        compute(), computeAll(), nearestValid()
  i18n.js             language list, loading of lang/*.js, t(), plurals
  format.js           number and capacity formatting (decimal, Windows, TiB)
  state.js            application state and saving to localStorage
  ui/
    helpers.js        small shared functions
    dropdown.js       dropdown menu (language, theme, sort order)
    tooltip.js        tooltip that explains a RAID type
    disks.js          disk groups and quick size pick
    levels.js         category tabs, type buttons, parameters
    result.js         result block
    compare.js        comparison of all types
  app.js              theme, language, the main update() loop
lang/
  en.js, uk.js, …     dictionaries, one file per language
```

Scripts are plain `<script>` tags rather than ES modules, so the page works when opened from `file://`. English is loaded with the page; other languages are loaded on demand.

## How to add things

**A language.** Copy `lang/en.js` to `lang/<code>.js`, change the code in the first line (`I18N["<code>"]`), translate the values and add a line to `LANGS` in `js/i18n.js`. Missing keys fall back to English.

**A RAID type.** Add `add({...})` to `js/engine/levels.js` (id, category, minimum disks, a `calc` function) and the texts `d.<id>` (description) and, if needed, `f.<key>` (formula) to `lang/*.js`. The button, tooltip and comparison row appear automatically.

**A theme.** Add a `[data-theme=<name>]` block to `css/themes.css`, the name to `THEMES` in `js/state.js`, and the label `theme.<name>` to the dictionaries.

## Performance rules for new code

- **Write to the DOM through `setText` / `setHTML` / `setAttr` / `setHidden`** (`js/ui/helpers.js`). They skip the write when the value has not changed, so the browser does not recalculate layout for nothing. A node written with these functions must not be changed directly through `textContent` / `innerHTML`.
- **`update()` recalculates the arrays only when the disks or parameters change** (`js/app.js`). Selecting a type, tab, sort order, filter, language or theme reuses the cached results.
- **For frequent events (slider, typing) call `requestUpdate()`**, not `update()`: several events within one frame cost a single update.
- **The comparison list** (`js/ui/compare.js`) is rebuilt only when the order or set of rows changes; otherwise only the changed numbers in the existing rows are patched. If you change the row markup in `cmpRow`, update `cmpPatch` too.
- **Per-disk layout** (`mkShared` in `js/engine/layouts.js`): equal neighbouring disks share one `segs` array. It must not be modified in place.
