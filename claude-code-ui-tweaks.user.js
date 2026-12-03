// ==UserScript==
// @name         Claude Code project – UI tweaks
// @namespace    riley.claude.tweaks
// @version      0.49
// @description  Personal UI changes for the Claude Code project page
// @match        https://claude.ai/code/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // Contents of this file:
  //   Settings          values that you can change
  //   Shared selectors  for the artifacts-beside-prs tweak
  //   Theme values      colors and tokens for slack-theme
  //   Thread drag       CSS and code for thread-drag-sections
  //   Split panes       CSS and code for split-panes
//   Floating chat     CSS and code for floating-chat
  //   Tweaks            the list of tweaks (id, enabled, css, init)
  //   Loader            adds the CSS and runs init() of each enabled tweak
  // Each tweak adds a <style id="tm-tweak-<id>">. Names that start with
  // "tm-" (classes, ids, data-tm-*, localStorage keys) belong to this script.

  // ---- Settings ---------------------------------------------------------
  // Names for the message headers (slack-messages tweak).
  const ME = 'Riley';
  const BOT = 'Claude';
  // Avatar picture for BOT (the Claude symbol, from Wikimedia Commons).
  // Set it to '' to show the first letter of BOT.
  const BOT_AVATAR =
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Claude_AI_symbol.svg/120px-Claude_AI_symbol.svg.png';
  // Avatar picture for ME (the GitHub profile picture).
  // Set it to '' to show the first letter of ME.
  const ME_AVATAR = 'https://avatars.githubusercontent.com/u/35535783?s=96&v=4';
  // true: no bold text. All text has the regular weight (no-bold tweak),
  // but the sender names of the messages stay bold.
  // false: headers and markdown bold are bold again.
  const NO_BOLD = true;
  // Section labels for the thread-drag-sections tweak, in display order.
  // These are the drop targets, together with the sections of the page
  // (the script also remembers each section that the page showed before).
  // The page does not show a section that has no threads; such a label
  // gets a header from the script when you move a thread into it.
  const THREAD_SECTIONS = [
    'Pinned',
    'Waiting on you',
    'Working',
    'Landing',
    'Ready for review',
    'Idle',
    'Resolved',
  ];
  // A section with moved threads shows this number of threads. "Show more"
  // shows the others. The page uses the same number.
  const THREAD_PAGE = 5;
  // Keys for the split-panes tweak. A key acts on the pane that has the
  // focus (the pane where you clicked or typed last).
  // Mod is Cmd on a Mac and Ctrl on other systems. Alt is Option on a Mac.
  // The last part is a key code (KeyboardEvent.code).
  // The arrow keys move one edge of the pane in the direction of the arrow:
  // the right or bottom edge, or the left or top edge when the pane is at
  // the right or bottom end. You can also drag the lines between the panes.
  // In a text field that has text, the arrow keys keep their usual function
  // (Cmd+Shift+arrow selects text) and do not move an edge.
  // Cmd+Shift+W is not possible for "close": the browser uses it.
  const PANE_KEYS = {
    splitRight: 'Mod+Backslash', // new pane at the right of this pane
    splitDown: 'Mod+Shift+Backslash', // new pane below this pane
    close: 'Ctrl+Alt+KeyW', // close this pane (not the first pane)
    left: 'Mod+Shift+ArrowLeft',
    right: 'Mod+Shift+ArrowRight',
    up: 'Mod+Shift+ArrowUp',
    down: 'Mod+Shift+ArrowDown',
  };
  // Opacity of the panes that are not active, when there are 2 or more
  // panes (0.1 to 1). The active pane is the pane where you clicked or
  // typed last. 1 = no dimming. The project chat is never dimmed.
  const PANE_DIM = 0.55;
  // Key that hides the floating project chat fully, and shows it again
  // (floating-chat tweak). Same format as PANE_KEYS. When the box shows
  // again, the cursor goes to its message field.
  const CHAT_KEY = 'Mod+Shift+KeyK';
  // Size of the floating project chat (floating-chat tweak), in pixels.
  // Closed: only the message field shows. Open: the messages show too.
  const CHAT_BOX = {
    width: 380, // closed
    openWidth: 440,
    openHeight: 640, // never more than 75% of the window height
    pad: 8, // space around the message field and its controls
    margin: 16, // space to the left edge and the bottom edge (start position)
  };

  // ---- Shared selectors -------------------------------------------------
  // NOTE: do not put :has() inside :has(). CSS does not permit it, and the
  // browser then discards the full rule.
  // One line in a thread card ("nest item").
  const ITEM = '[class~="group/nest-item"]';
  // The artifacts chip: a small round link with a count.
  const CHIP = 'a.df-link-card.rounded-full.tabular-nums';
  // The block that holds the PR line and the chip line.
  // It matches only when a different item comes before the chip item.
  // Cards that have only the chip keep the initial layout.
  const BOX = `span.col-span-full.row-start-2.flex-col:has(> ${ITEM} + ${ITEM} > ${CHIP})`;
  // The item that holds the chip (use only outside :has()).
  const CHIP_ITEM = `${ITEM}:has(> ${CHIP})`;

  // ---- Theme values ------------------------------------------------------
  // The Claude UI gets its colors, fonts and radii from CSS variables
  // (--cds-* tokens, and the older --bg-*, --text-*, --brand-* HSL triplets).
  // The theme tweak sets these variables. It does not change the layout.
  // All colors of the theme are in CHROME_LIGHT, CHROME_DARK and COLORS,
  // and in the token maps SL_LIGHT and SL_DARK (message area). To make a
  // different theme, change these values.
  //
  // Current theme: Slack "Sea Glass". The values are from the Slack web
  // client (2026-11-13), for light mode and for dark mode.
  //   Sidebar and bars: CHROME_LIGHT, CHROME_DARK.
  //   Content: the standard Slack light and dark message area.
  const CHROME_LIGHT = {
    bg: '#f6fdfd', // sidebar
    hover: 'rgba(13, 106, 123, 0.13)', // row with the pointer on it
    active: '#611f69', // selected row
    activeText: '#f9edff',
    text: '#033640',
    text2: '#033640', // rows that are not selected (used at 80%)
    badge: '#83388a',
    frame: '#a9edef', // window frame of Slack, used for the top bars
    frameHsl: '182 69% 80%',
    frameText: '#033640',
  };
  const CHROME_DARK = {
    bg: '#0c2329',
    hover: 'rgba(248, 248, 248, 0.08)',
    active: '#7d3986',
    activeText: '#efe1f5',
    text: '#f8f8f8',
    text2: '#b2e3e4',
    badge: '#7d3986',
    frame: '#053c48',
    frameHsl: '191 87% 15%',
    frameText: '#f8f8f8',
  };
  const COLORS = {
    // Brand color (in place of the Claude clay color), light and dark mode.
    brand: '#611f69',
    brandHsl: '294 54% 27%',
    brandHover: '#83388a',
    brandHoverHsl: '295 42% 38%',
    brandDark: '#7d3986',
    brandDarkHsl: '293 40% 37%',
    brandDarkHover: '#bc80ce',
    brandDarkHoverHsl: '286 44% 65%',
    green: '#007a5a', // primary button
    greenHover: '#148567',
    link: '#1264a3',
    linkHover: '#0b4c8c',
    linkDark: '#1d9bd1',
    red: '#e01e5a',
    redHover: '#c41a4f',
    yellow: '#ecb22e',
    ink: (a) => `rgba(29, 28, 29, ${a})`, // light mode text #1d1c1d
    inkInv: (a) => `rgba(209, 210, 211, ${a})`, // dark mode text #d1d2d3
    // Inline code in dark mode.
    codeDark: '#e8912d',
    codeDarkInk: (a) => `rgba(232, 232, 232, ${a})`,
    // Background of the drag picture if the page gives no color.
    fallbackBg: '#1a1d21',
    // Avatar squares of the messages.
    avatarText: '#f9edff',
    avatarMe: '#611f69',
    avatarBot: '#0d6a7b',
    avatarBotImageBg: '#f0eee6',
    // Shadow of the floating project chat.
    floatShadow: 'rgba(0, 0, 0, 0.35)',
  };
  // Some components read a second set of tokens (--cds-fizzy-lake-color-*)
  // and --muted-as-secondary. This function gives them the same colors.
  const layer2 = (c) => ({
    '--muted-as-secondary': c.secondary,
    '--cds-fizzy-lake-color-secondary': c.secondary,
    '--cds-fizzy-lake-color-plain-secondary': c.secondary,
    '--cds-fizzy-lake-color-plain-muted': c.muted,
    '--cds-fizzy-lake-color-solid-primary': c.primary,
    '--cds-fizzy-lake-color-solid-secondary': c.secondary,
    '--cds-fizzy-lake-color-solid-muted': c.muted,
    '--cds-fizzy-lake-color-control-ink': c.primary,
    '--cds-fizzy-lake-color-placeholder': c.muted,
    '--cds-fizzy-lake-color-icon-only-disabled': c.muted,
    '--cds-fizzy-lake-color-card-hover': c.hover,
    '--cds-fizzy-lake-color-selected-hover': c.selected,
    '--cds-fizzy-lake-color-composer-ring': c.line,
    '--cds-fizzy-lake-color-sidebar': c.sidebar,
    '--cds-segmented-control-track': c.hover,
    '--cds-segmented-control-thumb': c.thumb,
  });
  const mix = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
  const FONT = 'Lato, "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif';

  // Tokens that are the same in light and dark mode.
  const SL_COMMON = {
    // Fonts. Slack uses Lato. Lato has only weights 400, 700 and 900.
    '--cds-font-sans': FONT,
    '--cds-font-sans-display': FONT,
    '--cds-font-voice': FONT,
    '--cds-font-weight-control': '700',
    '--cds-font-weight-header': '900',
    '--cds-font-weight-semibold': '700',
    '--cds-font-weight-bold': '900',
    // Radii: Slack uses 4px to 8px.
    '--cds-radius': '0.5rem',
    '--cds-radius--lg': '0.5rem',
    '--cds-radius--sm': '0.375rem',
    '--cds-radius--xs': '0.25rem',
    '--cds-radius-composer': '0.5rem',
    // Brand: the theme color in place of the Claude clay color.
    '--cds-fill-brand': COLORS.brand,
    '--cds-fill-brand-hover': COLORS.brandHover,
    '--cds-on-brand': '#fff',
    '--accent-brand': COLORS.brandHsl,
    '--brand-000': COLORS.brandHsl,
    '--brand-100': COLORS.brandHsl,
    '--brand-200': COLORS.brandHoverHsl,
    '--cds-hsl-clay': COLORS.brandHoverHsl,
    '--cds-hsl-clay-emphasized': COLORS.brandHsl,
    // Primary buttons: the Slack green button.
    '--cds-fill-primary': COLORS.green,
    '--cds-fill-primary-hover': COLORS.greenHover,
    '--cds-on-primary': '#fff',
    // Accent: the Slack link blue.
    '--cds-fill-accent': COLORS.link,
    '--cds-fill-accent-hover': COLORS.linkHover,
    '--cds-on-accent': '#fff',
    '--cds-role-accent-450': COLORS.link,
    '--cds-role-accent-fill': COLORS.link,
    '--cds-role-accent-fill-hover': COLORS.linkHover,
    '--cds-role-accent-on': '#fff',
    // Status colors
    '--cds-fill-danger': COLORS.red,
    '--cds-fill-danger-hover': COLORS.redHover,
    '--cds-role-danger-450': COLORS.red,
    '--cds-role-danger-fill': COLORS.red,
    '--cds-role-danger-fill-hover': COLORS.redHover,
    '--cds-fill-success': COLORS.green,
    '--cds-fill-success-hover': COLORS.greenHover,
    '--cds-role-success-450': COLORS.green,
    '--cds-role-success-fill': COLORS.green,
    '--cds-role-success-fill-hover': COLORS.greenHover,
    '--cds-role-success-on': '#fff',
    '--cds-fill-warning': COLORS.yellow,
    '--cds-role-warning-fill': COLORS.yellow,
  };

  const SL_LIGHT = {
    ...layer2({
      primary: '#1d1c1d',
      secondary: '#616061',
      muted: '#868686',
      hover: COLORS.ink(0.06),
      selected: COLORS.ink(0.13),
      line: COLORS.ink(0.3),
      sidebar: CHROME_LIGHT.bg,
      thumb: '#fff',
    }),
    '--cds-page-bg': '#fff',
    '--cds-surface-0': '#f8f8f8',
    '--cds-surface-1': '#fff',
    '--cds-surface-2': '#fff',
    '--cds-surface-3': '#fff',
    '--cds-surface-panel': '#fff',
    '--cds-surface-popover': '#fff',
    '--cds-text-primary': '#1d1c1d',
    '--cds-text-secondary': '#616061',
    '--cds-text-stays-secondary': '#616061',
    '--cds-text-muted': COLORS.ink(0.5),
    '--cds-text-disabled': COLORS.ink(0.3),
    '--cds-text-accent': COLORS.link,
    '--cds-text-user-message-personal': COLORS.link,
    '--cds-text-danger': COLORS.red,
    '--cds-text-success': COLORS.green,
    '--cds-border': COLORS.ink(0.1),
    '--cds-border-line': COLORS.ink(0.13),
    '--cds-border-line-muted': COLORS.ink(0.1),
    '--cds-border-strong': COLORS.ink(0.3),
    '--cds-border-stronger': COLORS.ink(0.5),
    '--cds-border-accent': mix(COLORS.link, 40),
    '--cds-ring-color': COLORS.ink(0.13),
    '--cds-bg-accent': mix(COLORS.linkDark, 12),
    '--cds-bg-accent-layer': mix(COLORS.linkDark, 6),
    '--cds-bg-accent-muted': mix(COLORS.linkDark, 10),
    '--cds-bg-neutral': COLORS.ink(0.04),
    '--cds-bg-neutral-hover': COLORS.ink(0.08),
    '--cds-bg-user-message': COLORS.ink(0.04),
    '--cds-bg-user-message-personal': mix(COLORS.linkDark, 10),
    '--cds-bg-danger': mix(COLORS.red, 10),
    '--cds-bg-success': mix(COLORS.green, 12),
    '--cds-bg-warning': mix(COLORS.yellow, 16),
    '--cds-fill-card': COLORS.ink(0.03),
    '--cds-fill-card-hover': COLORS.ink(0.06),
    '--cds-fill-ghost-hover': COLORS.ink(0.06),
    '--cds-fill-ghost-selected': COLORS.ink(0.1),
    '--cds-fill-secondary': COLORS.ink(0.04),
    '--cds-fill-secondary-hover': COLORS.ink(0.08),
    '--cds-fill-control': COLORS.ink(0.1),
    '--cds-fill-control-hover': COLORS.ink(0.2),
    '--cds-fill-field': '#fff',
    '--cds-fill-field-ring': COLORS.ink(0.3),
    '--cds-focus-shadow': `0 0 0 1px ${COLORS.link}, 0 0 0 4px ${mix(COLORS.linkDark, 30)}`,
    '--cds-shadow-sm': '0 1px 3px 0 rgba(0, 0, 0, 0.08)',
    '--cds-shadow-md': '0 4px 12px 0 rgba(0, 0, 0, 0.12)',
    '--cds-shadow-lg': '0 0 0 1px rgba(29, 28, 29, 0.13), 0 18px 48px 0 rgba(0, 0, 0, 0.35)',
    '--cds-shadow-popover': '0 0 0 1px rgba(29, 28, 29, 0.13), 0 4px 12px 0 rgba(0, 0, 0, 0.12)',
    '--cds-role-tooltip-bg': '#1d1c1d',
    // Older HSL triplets (used as hsl(var(--x) / alpha))
    '--accent-000': '206 80% 30%',
    '--accent-100': '206 80% 35%',
    '--accent-200': '206 80% 35%',
    '--accent-900': '198 76% 90%',
    '--bg-000': '0 0% 100%',
    '--bg-100': '0 0% 97%',
    '--bg-200': '0 0% 95%',
    '--bg-300': '0 0% 93%',
    '--bg-400': '0 0% 90%',
    '--bg-500': '0 0% 90%',
    '--text-000': '300 2% 11%',
    '--text-100': '300 2% 11%',
    '--text-200': '300 1% 38%',
    '--text-300': '300 1% 38%',
    '--text-400': '300 1% 48%',
    '--text-500': '300 1% 48%',
    '--border-100': '300 2% 11%',
    '--border-200': '300 2% 11%',
    '--border-300': '300 2% 11%',
    '--border-400': '300 2% 11%',
  };

  const SL_DARK = {
    '--cds-fill-brand': COLORS.brandDark,
    '--cds-fill-brand-hover': COLORS.brandDarkHover,
    '--accent-brand': COLORS.brandDarkHsl,
    '--brand-000': COLORS.brandDarkHsl,
    '--brand-100': COLORS.brandDarkHsl,
    '--brand-200': COLORS.brandDarkHoverHsl,
    '--cds-hsl-clay': COLORS.brandDarkHoverHsl,
    '--cds-hsl-clay-emphasized': COLORS.brandDarkHsl,
    ...layer2({
      primary: '#d1d2d3',
      secondary: '#ababad',
      muted: '#868889',
      hover: COLORS.inkInv(0.06),
      selected: COLORS.inkInv(0.13),
      line: COLORS.inkInv(0.3),
      sidebar: CHROME_DARK.bg,
      thumb: '#35373b',
    }),
    '--cds-page-bg': '#1a1d21',
    '--cds-surface-0': '#121416',
    '--cds-surface-1': '#1a1d21',
    '--cds-surface-2': '#222529',
    '--cds-surface-3': '#222529',
    '--cds-surface-panel': '#222529',
    '--cds-surface-popover': '#222529',
    '--cds-text-primary': '#d1d2d3',
    '--cds-text-secondary': '#ababad',
    '--cds-text-stays-secondary': '#ababad',
    '--cds-text-muted': COLORS.inkInv(0.5),
    '--cds-text-disabled': COLORS.inkInv(0.3),
    '--cds-text-accent': COLORS.linkDark,
    '--cds-text-user-message-personal': COLORS.linkDark,
    '--cds-text-danger': '#e96379',
    '--cds-text-success': '#2bac76',
    '--cds-text-warning': COLORS.yellow,
    '--cds-border': COLORS.inkInv(0.1),
    '--cds-border-line': COLORS.inkInv(0.13),
    '--cds-border-line-muted': COLORS.inkInv(0.1),
    '--cds-border-strong': COLORS.inkInv(0.3),
    '--cds-border-stronger': COLORS.inkInv(0.5),
    '--cds-border-accent': mix(COLORS.linkDark, 50),
    '--cds-ring-color': COLORS.inkInv(0.13),
    '--cds-bg-accent': mix(COLORS.linkDark, 20),
    '--cds-bg-accent-layer': mix(COLORS.linkDark, 10),
    '--cds-bg-accent-muted': mix(COLORS.linkDark, 15),
    '--cds-bg-neutral': COLORS.inkInv(0.04),
    '--cds-bg-neutral-hover': COLORS.inkInv(0.08),
    '--cds-bg-user-message': COLORS.inkInv(0.06),
    '--cds-bg-user-message-personal': mix(COLORS.linkDark, 15),
    '--cds-bg-danger': mix(COLORS.red, 20),
    '--cds-bg-success': mix(COLORS.green, 25),
    '--cds-bg-warning': mix(COLORS.yellow, 20),
    '--cds-fill-card': COLORS.inkInv(0.03),
    '--cds-fill-card-hover': COLORS.inkInv(0.06),
    '--cds-fill-ghost-hover': COLORS.inkInv(0.06),
    '--cds-fill-ghost-selected': COLORS.inkInv(0.1),
    '--cds-fill-secondary': COLORS.inkInv(0.06),
    '--cds-fill-secondary-hover': COLORS.inkInv(0.1),
    '--cds-fill-control': COLORS.inkInv(0.1),
    '--cds-fill-control-hover': COLORS.inkInv(0.2),
    '--cds-fill-field': '#222529',
    '--cds-fill-field-ring': COLORS.inkInv(0.3),
    '--cds-fill-accent': COLORS.linkDark,
    '--cds-role-accent-450': COLORS.linkDark,
    '--cds-role-accent-fill': COLORS.linkDark,
    '--cds-focus-shadow': `0 0 0 1px ${COLORS.linkDark}, 0 0 0 4px ${mix(COLORS.linkDark, 30)}`,
    '--cds-shadow-sm': '0 1px 3px 0 rgba(0, 0, 0, 0.3)',
    '--cds-shadow-md': '0 4px 12px 0 rgba(0, 0, 0, 0.36)',
    '--cds-shadow-lg': '0 0 0 1px rgba(209, 210, 211, 0.13), 0 18px 48px 0 rgba(0, 0, 0, 0.75)',
    '--cds-shadow-popover': '0 0 0 1px rgba(209, 210, 211, 0.13), 0 4px 12px 0 rgba(0, 0, 0, 0.36)',
    '--cds-role-tooltip-bg': '#000',
    '--accent-000': '198 76% 60%',
    '--accent-100': '198 76% 47%',
    '--accent-200': '198 76% 47%',
    '--accent-900': '206 80% 25%',
    '--bg-000': '214 12% 12%',
    '--bg-100': '214 10% 9%',
    '--bg-200': '214 10% 7%',
    '--bg-300': '214 10% 6%',
    '--bg-400': '214 10% 5%',
    '--bg-500': '214 10% 5%',
    '--text-000': '210 2% 82%',
    '--text-100': '210 2% 82%',
    '--text-200': '240 1% 67%',
    '--text-300': '240 1% 67%',
    '--text-400': '240 1% 55%',
    '--text-500': '240 1% 55%',
    '--border-100': '210 2% 82%',
    '--border-200': '210 2% 82%',
    '--border-300': '210 2% 82%',
    '--border-400': '210 2% 82%',
  };

  // Tokens for the left sidebar, from one set of chrome colors.
  const sidebarVars = (h) => ({
    ...layer2({
      primary: h.text,
      secondary: mix(h.text2, 80),
      muted: mix(h.text2, 60),
      hover: h.hover,
      selected: h.active,
      line: mix(h.text, 30),
      sidebar: h.bg,
      thumb: mix(h.text, 20),
    }),
    '--df-sidebar-bg': h.bg,
    '--df-web-sidebar-bg': h.bg,
    '--df-hover': h.hover,
    '--df-selected': h.active,
    '--df-sidebar-icon-rest': mix(h.text2, 75),
    '--cds-page-bg': h.bg,
    '--cds-surface-0': h.bg,
    '--cds-surface-1': h.bg,
    '--cds-text-primary': h.text,
    '--cds-text-secondary': mix(h.text2, 80),
    '--cds-text-stays-secondary': mix(h.text2, 80),
    '--cds-text-muted': mix(h.text2, 60),
    '--cds-text-disabled': mix(h.text2, 40),
    '--cds-text-accent': h.text,
    '--cds-border': mix(h.text, 10),
    '--cds-border-line': mix(h.text, 13),
    '--cds-border-line-muted': mix(h.text, 10),
    '--cds-border-strong': mix(h.text, 30),
    '--cds-ring-color': mix(h.text, 13),
    '--cds-fill-ghost-hover': h.hover,
    '--cds-fill-ghost-selected': h.active,
    '--cds-fill-card': mix(h.text, 5),
    '--cds-fill-card-hover': h.hover,
    '--cds-fill-secondary': mix(h.text, 10),
    '--cds-fill-secondary-hover': mix(h.text, 16),
    '--cds-fill-control': mix(h.text, 13),
    '--cds-fill-control-hover': mix(h.text, 22),
    '--cds-bg-neutral': mix(h.text, 8),
    '--cds-bg-neutral-hover': mix(h.text, 14),
    '--cds-fill-danger': h.badge,
    '--cds-role-danger-fill': h.badge,
  });

  // Tokens for the selected row of the sidebar: text on the active color.
  const selectedVars = (h) => ({
    ...layer2({
      primary: h.activeText,
      secondary: mix(h.activeText, 80),
      muted: mix(h.activeText, 60),
      hover: h.active,
      selected: h.active,
      line: mix(h.activeText, 30),
      sidebar: h.bg,
      thumb: mix(h.activeText, 20),
    }),
    '--df-hover': h.active,
    '--df-sidebar-icon-rest': h.activeText,
    '--cds-text-primary': h.activeText,
    '--cds-text-secondary': mix(h.activeText, 80),
    '--cds-text-stays-secondary': mix(h.activeText, 80),
    '--cds-text-muted': mix(h.activeText, 60),
    '--cds-text-accent': h.activeText,
  });

  // Tokens for the bars at the top of the two panes. Slack colors its
  // window frame with the theme, so the bars use the sidebar tokens on
  // the frame color.
  const barVars = (h) => ({
    ...sidebarVars({
      ...h,
      bg: h.frame,
      text: h.frameText,
      text2: h.frameText,
      hover: mix(h.frameText, 12),
      active: mix(h.frameText, 20),
    }),
    '--cds-surface-2': h.frame,
    '--cds-surface-3': h.frame,
    '--cds-surface-panel': h.frame,
    '--bg-000': h.frameHsl,
    '--bg-100': h.frameHsl,
  });

  const decls = (vars) =>
    Object.entries(vars)
      .map(([k, v]) => `  ${k}: ${v} !important;`)
      .join('\n');

  // The UI root has class .cds-root (on <html>, and on many inner scopes).
  // Each one has data-mode="light|dark|system" for the color mode.
  // :not(#tm-x) only makes a selector stronger. More copies = stronger:
  // light 1, dark 2, sidebar light 3, sidebar dark 4, selected row 5 and 6.
  const strong = (n) => ':not(#tm-x)'.repeat(n);
  const inMode = (m) => `:is([data-mode="${m}"], [data-mode="${m}"] *):not([data-mode="light"])`;
  const ROOT = `.cds-root${strong(1)}`;
  const DARK_ROOT = `.cds-root${inMode('dark')}${strong(2)},
.cds-dark-scope[data-mode="dark"]${strong(2)}`;
  const SYSTEM_ROOT = `.cds-root${inMode('system')}${strong(2)}`;
  // The left sidebar, and the .cds-root scopes in it.
  const SIDEBAR = 'aside.dframe-sidebar';
  const sidebarSel = (pre, n) =>
    `${pre}${SIDEBAR}${strong(n)},\n${pre}${SIDEBAR} .cds-root${strong(n)}`;
  // The selected row of the sidebar.
  const SELECTED = `${SIDEBAR} [data-row][data-selected]`;
  const selectedSel = (pre, n) => `${pre}${SELECTED}${strong(n)}`;
  // The bar at the top of the coordinator pane and of the threads pane.
  const BARS = ['.epitaxy-titlebar', '[data-pane-corner-row]'];
  const barSel = (pre, n) =>
    BARS.map((b) => `${pre}${b}${strong(n)},\n${pre}${b} .cds-root${strong(n)}`).join(',\n');

  // Messages. Each row of a transcript has data-perf-row="human" or
  // "assistant". [data-row-chrome] is the box of one message in the row.
  const HUMAN = '[data-perf-row="human"]';
  const ASSISTANT = '[data-perf-row="assistant"]';
  const MSG = '[data-row-chrome]';
  // The page also has empty assistant rows (no message box in them).
  const EMPTY = `${ASSISTANT}:not(:has(${MSG}))`;
  // An assistant row that comes after a different assistant message (an
  // empty row can be between them). It shows no avatar and no name.
  const BOT_NEXT = `:is(${ASSISTANT}:has(${MSG}) + ${ASSISTANT}, ${ASSISTANT}:has(${MSG}) + ${EMPTY} + ${ASSISTANT})`;
  // A row where the sender changes.
  const SENDER_CHANGE = [
    `${HUMAN} + ${ASSISTANT}`,
    `${ASSISTANT} + ${HUMAN}`,
    `${HUMAN} + ${EMPTY} + ${ASSISTANT}`,
  ];
  // The column that holds the message content (1 or 2 levels down).
  // Only the outer column: the page can put a .flex-col in a .flex-col,
  // and then the name showed two times.
  const COL = ['.flex-col', 'div:not(.flex-col) > .flex-col'];
  const nameSel = (row) => COL.map((c) => `${row} ${MSG} > ${c}::before`).join(', ');
  // The column itself (the name is its ::before).
  const colSel = (row) => COL.map((c) => `${row} ${MSG} > ${c}`).join(', ');
  // The time of a message. The page shows it below the first block of the
  // message, and only on hover. Not all messages have one.
  const TIME = '[data-floating-time]';
  // In the coordinator pane, your messages have a different time element:
  // a line below the message that holds only the time.
  const TIME_LINE = '[data-hover-line][data-solo-line]';
  const cssStr = (t) => `'${String(t).replace(/['\\]/g, '\\$&')}'`;

  // ---- Thread drag (the thread-drag-sections tweak) -----------------------
  // Drag a thread card to a different section of the Threads page.
  // The move is only visual and only in this browser (localStorage): the
  // real state of the thread does not change.
  //
  // How it works:
  // - The script does not move the cards of the page (React owns them).
  //   For each moved thread it hides the real card with CSS and shows a
  //   copy of the card at the top of the target section.
  // - The copy is kept in localStorage. Thus it stays when the page removes
  //   the real card (the page removes the cards of a collapsed section and
  //   the cards below "Show more").
  // - The counts in the headers come from the saved moves, not from the
  //   cards that are on the page.
  // - In a section with moves, the script clicks "Show more" of the page
  //   and applies its own limit (THREAD_PAGE) and its own "Show more".
  // - All output is made again by render() after each change of the page.
  //
  // Order in a section: drop a card on a different card to put it before
  // or after that card (a line shows the position). The order is also only
  // in this browser. The script shows it with the CSS "order" property.
  // In a section that has moved threads and its own threads, the script
  // makes the wrappers of the cards "display: contents" ("flat"), so that
  // the copies and the cards of the page are items of one grid and can mix.
  const THREAD_DRAG_CSS = `
.tm-dnd-head {
  grid-column: 1 / -1;
  margin: 6px 0 0 -20px;
  padding: 6px 0 2px;
  font-size: 14px;
  line-height: 20px;
  color: var(--cds-text-secondary);
  cursor: pointer;
  user-select: none;
}
.tm-dnd-in {
  grid-column: 1 / -1;
}
.tm-dnd-in [data-tm-card] {
  cursor: pointer;
}
/* Flat section: the copies are items of the grid of the page. */
.tm-dnd-in.tm-flat {
  display: contents;
}
[data-tm-card]:hover {
  background: var(--cds-bg-neutral);
}
/* The picture below the pointer during the drag of a copy. */
.tm-dnd-ghost {
  position: fixed;
  top: -2000px;
  left: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 8px;
  padding: 4px 8px 4px 40px;
  border-radius: 8px;
  background: var(--cds-surface-0, ${COLORS.fallbackBg});
  color: var(--cds-text-primary);
  pointer-events: none;
}
.tm-dnd-ghost > * {
  grid-column: 1 / -1;
}
/* A copy whose real card is not on the page: its menu cannot open. */
[data-tm-card].tm-stale button {
  display: none !important;
}
.tm-dnd-more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding-top: 4px;
}
.tm-dnd-more button {
  all: unset;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--cds-text-secondary);
}
.tm-dnd-more button:hover {
  background: var(--cds-bg-neutral);
  color: var(--cds-text-primary);
}
.tm-dnd-reset {
  grid-column: 1 / -1;
  order: 999999;
  margin-top: 12px;
  font-size: 12px;
  color: var(--cds-text-muted);
}
.tm-dnd-reset button {
  all: unset;
  cursor: pointer;
  text-decoration: underline;
  color: var(--cds-text-accent);
}
/* The bar with the drop targets. It shows only during a drag. */
.tm-dnd-bar {
  position: fixed;
  z-index: 99999;
  display: none;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px;
  border-radius: 8px;
  background: var(--cds-surface-popover);
  box-shadow: var(--cds-shadow-lg);
  font-size: 13px;
  color: var(--cds-text-primary);
}
.tm-dnd-bar.on {
  display: flex;
}
.tm-dnd-chip {
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px dashed var(--cds-border-stronger);
}
.tm-dnd-chip.over {
  border-style: solid;
  border-color: ${CHROME_LIGHT.active};
  background: ${CHROME_LIGHT.active};
  color: ${CHROME_LIGHT.activeText};
}
`;

  function initThreadDrag() {
    // localStorage keys.
    //   moves:  { thread id: { to, home, proj, html } }
    //             to:   label of the section that shows the thread
    //             home: label of the real section of the thread
    //             proj: project id
    //             html: copy of the card
    //           Versions before 0.14 kept only { thread id: label }.
    //   folded: labels of the collapsed headers that the script added
    //   ui:     { dropClass, labels }, see dropClass and seenLabels below
    //   order:  { project id: { section label: [thread id, ...] } }
    //           the order of the threads in a section, set by a drop
    const KEYS = {
      moves: 'tm-thread-sections',
      order: 'tm-thread-order',
      folded: 'tm-thread-sections-folded',
      ui: 'tm-thread-sections-ui',
    };
    // Hooks in the DOM of the Threads page.
    const SEL = {
      section: '[data-home-section]', // one section; the parent is the grid
      card: '[data-home-card]', // one thread card; the value is the thread id
      copy: '[data-tm-card]', // a copy of a card, made by the script
      drop: '[data-home-drop]', // the element that holds the cards
      folded: 'h4 [aria-expanded="false"]', // header button of a collapsed section
      count: 'h4 button > span > span', // header parts; one is the number
      pageMore: '[data-home-group] > div:not(:first-child) > button[aria-controls]',
      menuOpen: '[data-home-card] [aria-expanded="true"]',
    };
    const RESET = '\u0000reset'; // drop target "Real section (reset)"
    // Margin of a card in a flat section (see the top). The box of the
    // cards has a row gap of 2px; a flat section does not have the box, and
    // the grid has a row gap of 4px, so this margin gives the same space.
    const FLAT_MARGIN = '-1px';
    const FLAT_CARD = `margin-block:${FLAT_MARGIN}`;
    const SAFE = /^[\w-]+$/; // ids and keys that are safe in a CSS selector

    // ---- Storage ----
    const parse = (text) => {
      try {
        return JSON.parse(text) || {};
      } catch (e) {
        return {};
      }
    };
    const store = (key, value) => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        // Storage is not available: the state stays until a reload.
      }
    };
    const readMoves = (text) => {
      const result = {};
      for (const [id, v] of Object.entries(parse(text))) {
        if (!SAFE.test(id)) continue;
        if (typeof v === 'string') result[id] = { to: v === 'Done' ? 'Resolved' : v };
        else if (v && typeof v.to === 'string') result[id] = v;
      }
      return result;
    };

    // ---- State ----
    let moved = readMoves(localStorage.getItem(KEYS.moves));
    const saveMoves = () => store(KEYS.moves, moved);
    const foldedList = parse(localStorage.getItem(KEYS.folded));
    const folded = new Set(Array.isArray(foldedList) ? foldedList : []);
    // Labels of the sections where "Show more" of the script was used.
    const showAll = new Set();
    // Section key -> time of the last click on "Show more" of the page.
    const clickedAt = new Map();
    // Class of the element that holds the cards of a section. The script
    // uses it for its own card holders, so they have the same layout.
    const ui = parse(localStorage.getItem(KEYS.ui));
    let dropClass = ui.dropClass || '';
    // Labels of the sections that the page showed at some time. The page
    // does not show an empty section, but it must stay a drop target.
    const seenLabels = new Set(Array.isArray(ui.labels) ? ui.labels : []);
    const saveUi = () => store(KEYS.ui, { dropClass, labels: [...seenLabels] });
    let orders = parse(localStorage.getItem(KEYS.order));
    // The saved order of a section of this project (a list of thread ids).
    const orderOf = (p, label) => {
      const list = (orders[p] || {})[label];
      return Array.isArray(list) ? list.filter((id) => typeof id === 'string' && SAFE.test(id)) : [];
    };
    const setOrderOf = (p, label, ids) => {
      orders[p] = { ...(orders[p] || {}), [label]: ids };
      store(KEYS.order, orders);
    };
    // label -> [thread id, ...]: the threads of each open section in the
    // order of the last render (also the ones below "Show more").
    let lastSeqs = new Map();
    let drag = null; // { id, home, html } during a drag
    let queued = false; // a render is scheduled
    let pinnedAt = 0; // time of the last openMenu()

    // ---- Elements of the script ----
    // Children of the grid, one for each section label (data-label):
    //   .tm-dnd-head  header of a section that the page does not show
    //   .tm-dnd-in    holder for the copies of the cards moved into a section
    //   .tm-dnd-more  "Show more" of the script
    //   .tm-dnd-reset the reset line
    // Other elements:
    //   #tm-dnd-rules generated CSS (hide cards, order, counts)
    //   #tm-dnd-pin   temporary CSS while the menu of a moved card is open
    //   #tm-dnd-mark  the line that shows where a dragged card goes
    //   .tm-dnd-bar   drop targets, shown during a drag
    //   .tm-dnd-ghost drag picture for a copy
    const make = (tag, className, props) =>
      Object.assign(document.createElement(tag), { className }, props);
    const rules = make('style', '', { id: 'tm-dnd-rules' });
    const pin = make('style', '', { id: 'tm-dnd-pin' });
    const mark = make('style', '', { id: 'tm-dnd-mark' }); // the drop line
    const bar = make('div', 'tm-dnd-bar');
    // Write a property only when the value is different, so that the
    // MutationObserver (see start) does not loop.
    const setIf = (obj, key, value) => {
      if (obj[key] !== value) obj[key] = value;
    };

    // ---- Reads from the page ----
    const proj = () => (location.pathname.match(/\/project\/([\w-]+)/) || [])[1] || '';
    const getGrid = () => {
      const s = document.querySelector(SEL.section);
      return s && s.parentElement;
    };
    // "Waiting on you · 1" -> "Waiting on you"
    const labelOf = (sec) => {
      const h = sec.querySelector('h4');
      return h ? h.textContent.split('·')[0].trim() : sec.dataset.homeSection;
    };
    const homeOf = (card) => labelOf(card.closest(SEL.section));
    const realCard = (id) => document.querySelector(`[data-home-card="${id}"]`);
    // The element that shows the number in a section header.
    const countEl = (sec) =>
      [...sec.querySelectorAll(SEL.count)].find((el) => /^\d+$/.test(el.textContent.trim()));
    // label -> section element, in the order of the page.
    const realSections = (grid) => {
      const real = new Map();
      for (const sec of grid.children) {
        if (sec.matches(SEL.section)) real.set(labelOf(sec), sec);
      }
      return real;
    };

    // ---- Copies of cards ----
    function makeCopy(id, html, stale) {
      const t = document.createElement('template');
      t.innerHTML = html;
      const el = t.content.firstElementChild;
      if (!el) return null;
      // The HTML comes from localStorage: remove all that can run code.
      for (const bad of t.content.querySelectorAll('script, iframe, object, embed')) {
        bad.remove();
      }
      for (const n of [el, ...el.querySelectorAll('*')]) {
        for (const a of [...n.attributes]) {
          if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) {
            n.removeAttribute(a.name);
          }
        }
        n.removeAttribute('id');
      }
      el.removeAttribute('data-home-card');
      el.dataset.tmCard = id;
      el.draggable = true;
      // Stale: the real card is not on the page, so the menu cannot open.
      el.classList.toggle('tm-stale', stale);
      return el;
    }

    // The menu of a card opens next to its button. The real card is
    // hidden, so put it (invisible) at the position of the copy while
    // the menu is open. render() removes the rule when the menu closes.
    function openMenu(id, copy, button) {
      const r = copy.getBoundingClientRect();
      const place = (left, top) => {
        pin.textContent =
          `[data-home-card="${id}"]:not(#tm-x):not(#tm-y){display:grid !important;` +
          `position:fixed !important;left:${left}px;top:${top}px;width:${r.width}px;` +
          'opacity:0 !important;pointer-events:none !important}';
      };
      if (!pin.isConnected) document.head.appendChild(pin);
      place(r.left, r.top);
      // "position: fixed" can be relative to a parent element. Measure
      // the result and correct the difference.
      const q = realCard(id).getBoundingClientRect();
      place(2 * r.left - q.left, 2 * r.top - q.top);
      pinnedAt = Date.now();
      button.click();
      setTimeout(schedule, 500);
    }
    function unpinClosedMenu() {
      if (!pin.textContent || Date.now() - pinnedAt <= 400) return;
      if (!document.querySelector(SEL.menuOpen)) pin.textContent = '';
    }

    // A click on a copy goes to the same element of the real card.
    // If the real card is not on the page, the link of the copy opens
    // the thread (with a page load).
    function onCopyClick(e) {
      const copy = e.target.closest(SEL.copy);
      if (!copy || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const id = copy.dataset.tmCard;
      const real = realCard(id);
      if (!real) {
        if (e.target.closest('a')) return;
        const a = copy.querySelector('a[href]');
        if (a) location.assign(a.href);
        return;
      }
      // Find the same element in the real card: same path of child indexes.
      const path = [];
      for (let n = e.target; n !== copy; n = n.parentElement) {
        path.unshift([...n.parentElement.children].indexOf(n));
      }
      let t = real;
      for (const i of path) t = t && t.children[i];
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      const button = t.closest('button');
      if (button && real.contains(button)) openMenu(id, copy, button);
      else t.click();
    }

    // ---- Render, step 1: update the saved moves from the page ----
    // Returns the ids of the moved threads whose real card is on the page.
    function syncMoves(grid, p) {
      const present = new Set();
      let dirty = false;
      for (const card of grid.querySelectorAll(SEL.card)) {
        const id = card.dataset.homeCard;
        const rec = moved[id];
        if (!rec) continue;
        const home = homeOf(card);
        if (rec.to === home) {
          // The thread is now really in that section.
          delete moved[id];
          dirty = true;
          continue;
        }
        present.add(id);
        const html = card.outerHTML;
        if (rec.home !== home || rec.proj !== p || rec.html !== html) {
          Object.assign(rec, { home, proj: p, html });
          dirty = true;
        }
      }
      if (dirty) saveMoves();
      return present;
    }

    // ---- Render, step 2: calculate what to show ----
    // Returns { css, recs, movedIn, heads, holders, mores }:
    //   css:     text for #tm-dnd-rules
    //   recs:    the moves of this project, [[id, rec]]
    //   movedIn: label -> [[id, rec]]
    //   heads:   label -> { text, order }    headers of the script
    //   holders: label -> { order, flat, items }   card holders
    //            items: the copies to show, [{ id, rec, order }]
    //   mores:   label -> { order }          "Show more" of the script
    //   seqs:    label -> [thread id, ...]   the threads of a section in order
    // "order" is the CSS order in the grid. Each section gets a block of
    // 1000: header +0, moved threads +1, cards of the page +2, "Show more" +3.
    // A flat section (see the top) uses: header +0, each thread +10 and up,
    // other parts of the page +900, "Show more" +950.
    function plan(grid, p, present) {
      const real = realSections(grid);
      // The moves of this project. They do not depend on which cards are
      // on the page now, so the counts stay correct.
      const recs = Object.entries(moved).filter(([, r]) => r.proj === p && r.home && r.html);
      // Moves from a version before 0.14 have no copy of the card. The
      // script completes them when it finds the card on the page.
      const pending = Object.values(moved).some((r) => !r.html);
      const movedIn = new Map();
      const movedOut = new Map(); // label -> number
      for (const [id, rec] of recs) {
        if (!movedIn.has(rec.to)) movedIn.set(rec.to, []);
        movedIn.get(rec.to).push([id, rec]);
        movedOut.set(rec.home, (movedOut.get(rec.home) || 0) + 1);
      }

      // Section order: the real sections stay in the order of the page.
      // A label that the page does not show goes next to its neighbor in
      // THREAD_SECTIONS.
      const order = [...real.keys()];
      const extra = [...movedIn.keys()].filter((l) => !real.has(l));
      extra.sort((a, b) => THREAD_SECTIONS.indexOf(a) - THREAD_SECTIONS.indexOf(b));
      for (const label of extra) {
        const i = THREAD_SECTIONS.indexOf(label);
        let at = -1;
        for (let j = i - 1; i >= 0 && j >= 0 && at < 0; j--) {
          const k = order.indexOf(THREAD_SECTIONS[j]);
          if (k >= 0) at = k + 1;
        }
        for (let j = i + 1; i >= 0 && j < THREAD_SECTIONS.length && at < 0; j++) {
          at = order.indexOf(THREAD_SECTIONS[j]);
        }
        if (at < 0) order.push(label);
        else order.splice(at, 0, label);
      }
      const base = (label) => (order.indexOf(label) + 1) * 1000;

      const out = []; // CSS rules
      const heads = new Map();
      const holders = new Map();
      const mores = new Map();
      const seqs = new Map();
      const result = { css: '', recs, movedIn, heads, holders, mores, seqs };
      const anyOrder = Object.keys(orders[p] || {}).some((l) => orderOf(p, l).length);
      if (!recs.length && !pending && !anyOrder) return result;

      const hide = (id) => out.push(`[data-home-card="${id}"]{display:none !important}`);
      for (const [id] of recs) hide(id);
      // Put the threads of a section in the saved order. A thread that is
      // not in the saved order goes after the thread that comes before it
      // in the usual order (a new thread at the top stays at the top).
      const sorted = (label, items) => {
        const list = orderOf(p, label);
        if (!list.length) return items;
        const byId = new Map(items.map((it) => [it.id, it]));
        const result = list.filter((id) => byId.has(id)).map((id) => byId.get(id));
        const placed = new Set(result);
        items.forEach((it, i) => {
          if (placed.has(it)) return;
          let at = 0;
          for (let j = i - 1; j >= 0 && !at; j--) at = result.indexOf(items[j]) + 1;
          result.splice(at, 0, it);
          placed.add(it);
        });
        return result;
      };
      const copiesOf = (label) => (movedIn.get(label) || []).map(([id, rec]) => ({ id, rec }));
      const addHolder = (label, b, flat) => {
        const items = sorted(label, copiesOf(label));
        items.forEach((it, i) => {
          it.order = flat ? b + 10 + Math.min(i, 880) : i;
        });
        holders.set(label, { order: b + 1, flat, items });
      };
      // The threads of a section: the moved threads and "own" (the cards of
      // the page in the section that are not moved away), in order.
      // "Show more": a section shows THREAD_PAGE threads. The button shows
      // all of them.
      const arrange = (label, own, b, flat) => {
        const items = sorted(label, [
          ...copiesOf(label),
          ...own.map((c) => ({ id: c.dataset.homeCard })),
        ]);
        seqs.set(label, items.map((it) => it.id));
        const all = items.length <= THREAD_PAGE || showAll.has(label);
        const shown = all ? items : items.slice(0, THREAD_PAGE);
        for (const it of items.slice(shown.length)) if (!it.rec) hide(it.id);
        if (!all) mores.set(label, { order: b + (flat ? 950 : 3) });
        const custom = orderOf(p, label).length > 0;
        shown.forEach((it, i) => {
          it.order = flat ? b + 10 + Math.min(i, 880) : i;
          // :not(#tm-x) makes the rule stronger than the rule for all the
          // cards of a flat section.
          if (!it.rec && (flat || custom)) {
            out.push(`[data-home-card="${it.id}"]:not(#tm-x){order:${it.order}}`);
          }
        });
        if (holders.has(label)) holders.get(label).items = shown.filter((it) => it.rec);
      };

      // Sections of the page.
      for (const [label, sec] of real) {
        const key = sec.dataset.homeSection;
        if (!SAFE.test(key)) continue;
        const S = `[data-home-section="${key}"]`;
        const b = base(label);
        const ins = (movedIn.get(label) || []).length;
        const outs = movedOut.get(label) || 0;
        const num = countEl(sec);
        const shown = num ? Math.max(0, Number(num.textContent) + ins - outs) : 1;
        if (!shown) {
          // All the threads of this section moved away.
          out.push(`${S}{display:none !important}`);
          continue;
        }
        const open = !sec.querySelector(SEL.folded);
        if (!open) showAll.delete(label);
        const oneGroup = sec.querySelectorAll('[data-home-group]').length === 1;
        const flat = !!ins && open && oneGroup;
        if (flat) {
          // Flat section: make the wrappers of the section and of its
          // cards "display: contents". Then the header, each card and each
          // copy are items of the grid, and "order" puts them in sequence.
          // The margin gives the cards the size that they had in their box.
          const box = `${S} [data-home-group] > div:not(:first-child)`;
          out.push(
            `${S},${S} [data-home-sort],${S} [data-home-group],${box},${S} ${SEL.drop}` +
              '{display:contents !important}',
            `${S} > *,${S} [data-home-sort] > *,${S} [data-home-group] > *,${box} > *` +
              `{order:${b + 900}}`,
            `${S} [data-home-group] > div:first-child{order:${b}}`,
            `${S} ${SEL.card}{${FLAT_CARD};order:${b + 899}}`,
          );
        } else {
          out.push(`${S}{order:${b}}`);
        }
        if (ins && open) addHolder(label, b, flat);
        if (open && (ins || outs || pending || orderOf(p, label).length)) {
          // The page shows only some cards and a "Show more" button.
          // Click that button, so that all the cards are on the page.
          // Then the script applies the limit to the moved threads and
          // the cards together.
          const more = sec.querySelector(SEL.pageMore);
          if (more) {
            if (Date.now() - (clickedAt.get(key) || 0) > 1000) {
              clickedAt.set(key, Date.now());
              more.click();
            }
          } else {
            const own = [...sec.querySelectorAll(SEL.card)].filter(
              (c) => !(moved[c.dataset.homeCard] && present.has(c.dataset.homeCard)),
            );
            arrange(label, own, b, flat);
          }
        }
        // Correct the count in the header ("Working · 1"). The page owns
        // that text, so the rule hides it and shows the new number with
        // ::after. line-height 0: the hidden text must not add a line.
        if (ins !== outs && num) {
          const nth = (el) => [...el.parentElement.children].indexOf(el) + 1;
          const sel =
            `${S} h4 button > span:nth-child(${nth(num.parentElement)})` +
            ` > span:nth-child(${nth(num)})`;
          const cs = getComputedStyle(num.parentElement);
          out.push(
            `${sel}{font-size:0 !important;line-height:0 !important}`,
            `${sel}::after{content:"${shown}";display:block;` +
              `font-size:${cs.fontSize};line-height:${cs.lineHeight}}`,
          );
        }
      }

      // Sections that the page does not show get a header from the script.
      for (const label of extra) {
        const b = base(label);
        const n = movedIn.get(label).length;
        const closed = folded.has(label);
        heads.set(label, { text: `${label} · ${n} ${closed ? '›' : '⌄'}`, order: b });
        if (closed) {
          showAll.delete(label);
          continue;
        }
        addHolder(label, b, false);
        arrange(label, [], b, false);
      }
      result.css = out.join('\n');
      return result;
    }

    // ---- Render, step 3: update the elements of the script ----
    // Make the children of the grid with class cls agree with "want"
    // (label -> data): remove, create (create(label) gives the element)
    // and update (update(el, data)).
    function syncChildren(grid, cls, want, create, update) {
      const have = new Map();
      for (const el of grid.querySelectorAll(`:scope > .${cls}`)) {
        if (want.has(el.dataset.label) && !have.has(el.dataset.label))
          have.set(el.dataset.label, el);
        else el.remove();
      }
      for (const [label, data] of want) {
        let el = have.get(label);
        if (!el) {
          el = create(label);
          el.classList.add(cls);
          el.dataset.label = label;
          grid.appendChild(el);
        }
        update(el, data);
      }
    }
    const setOrder = (el, order) => setIf(el.style, 'order', String(order));

    function renderHeads(grid, heads) {
      // Use the font weight of the headers of the page.
      const ref = heads.size && grid.querySelector(`${SEL.section} h4 button > span`);
      const weight = ref ? getComputedStyle(ref).fontWeight : '';
      syncChildren(
        grid,
        'tm-dnd-head',
        heads,
        (label) => {
          const el = make('div', '', { title: 'Collapse or expand' });
          el.addEventListener('click', () => {
            if (!folded.delete(label)) folded.add(label);
            store(KEYS.folded, [...folded]);
            render();
          });
          return el;
        },
        (el, w) => {
          setIf(el, 'textContent', w.text);
          setOrder(el, w.order);
          if (weight) setIf(el.style, 'fontWeight', weight);
        },
      );
    }

    function renderHolders(grid, holders, present) {
      const base = `${dropClass || 'grid grid-cols-subgrid *:col-span-full'} tm-dnd-in`;
      syncChildren(
        grid,
        'tm-dnd-in',
        holders,
        () => {
          const el = make('div', '');
          el.addEventListener('click', onCopyClick);
          return el;
        },
        (el, { order, flat, items }) => {
          setIf(el, 'className', flat ? `${base} tm-flat` : base);
          setOrder(el, order);
          // sig: a copy is made again when the card or "stale" changes.
          const want = items.map((it) => ({
            ...it,
            sig: (present.has(it.id) ? '1' : '0') + it.rec.html,
          }));
          const have = [...el.children];
          const same =
            have.length === want.length &&
            want.every((w, i) => have[i].dataset.tmCard === w.id && have[i].tmSig === w.sig);
          if (!same) {
            const copies = [];
            for (const w of want) {
              const c = makeCopy(w.id, w.rec.html, !present.has(w.id));
              if (!c) continue;
              c.tmSig = w.sig;
              copies.push(c);
            }
            el.replaceChildren(...copies);
          }
          for (const c of el.children) {
            const w = want.find((x) => x.id === c.dataset.tmCard);
            if (!w) continue;
            setOrder(c, w.order);
            setIf(c.style, 'marginBlock', flat ? FLAT_MARGIN : '');
          }
        },
      );
    }

    function renderMores(grid, mores) {
      syncChildren(
        grid,
        'tm-dnd-more',
        mores,
        (label) => {
          const el = make('div', '');
          const button = make('button', '', { type: 'button', textContent: 'Show more' });
          button.addEventListener('click', () => {
            showAll.add(label);
            render();
          });
          el.append(button);
          return el;
        },
        (el, { order }) => setOrder(el, order),
      );
    }

    function renderReset(grid, count, ordered) {
      const parts = [];
      if (count) parts.push(`${count} moved`);
      if (ordered) parts.push('order changed');
      const want = new Map(
        parts.length ? [['reset', `${parts.join(', ')} in this browser only. `]] : [],
      );
      syncChildren(
        grid,
        'tm-dnd-reset',
        want,
        () => {
          const el = make('div', '');
          const button = make('button', '', { type: 'button', textContent: 'Reset' });
          button.addEventListener('click', () => {
            const here = proj();
            for (const [id, rec] of Object.entries(moved)) {
              if (rec.proj === here) delete moved[id];
            }
            saveMoves();
            delete orders[here];
            store(KEYS.order, orders);
            render();
          });
          el.append(document.createTextNode(''), button);
          return el;
        },
        (el, msg) => setIf(el.firstChild, 'nodeValue', msg),
      );
    }

    function render() {
      queued = false;
      if (!rules.isConnected) document.head.appendChild(rules);
      unpinClosedMenu();
      const grid = getGrid();
      if (!grid) {
        // Not the Threads page. The elements of the script went away
        // with the grid.
        setIf(rules, 'textContent', '');
        return;
      }
      const drop = grid.querySelector(SEL.drop);
      let uiChanged = false;
      if (drop && drop.className !== dropClass) {
        dropClass = drop.className;
        uiChanged = true;
      }
      for (const label of realSections(grid).keys()) {
        if (label && !seenLabels.has(label)) {
          seenLabels.add(label);
          uiChanged = true;
        }
      }
      if (uiChanged) saveUi();
      const present = syncMoves(grid, proj());
      const p = plan(grid, proj(), present);
      setIf(rules, 'textContent', p.css);
      renderHeads(grid, p.heads);
      renderHolders(grid, p.holders, present);
      renderMores(grid, p.mores);
      renderReset(
        grid,
        p.recs.length,
        Object.keys(orders[proj()] || {}).some((l) => orderOf(proj(), l).length),
      );
      lastSeqs = p.seqs;
    }
    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(render);
    }

    // ---- Drag and drop ----
    // The section label below the pointer, or null.
    const targetLabel = (el) => {
      if (!(el instanceof Element)) return null;
      const own = el.closest('.tm-dnd-chip, .tm-dnd-head, .tm-dnd-in, .tm-dnd-more');
      if (own) return own.dataset.label;
      const sec = el.closest(SEL.section);
      return sec ? labelOf(sec) : null;
    };
    function showBar() {
      const grid = getGrid();
      if (!grid || !drag) return;
      // All the sections: also the ones that the page does not show now.
      const labels = [
        ...new Set([...THREAD_SECTIONS, ...seenLabels, ...realSections(grid).keys()]),
      ];
      const chips = labels.map((l) => [l, l]);
      if (moved[drag.id]) chips.push([RESET, 'Real section (reset)']);
      bar.replaceChildren(
        ...chips.map(([label, text]) => {
          const chip = make('div', 'tm-dnd-chip', { textContent: text });
          chip.dataset.label = label;
          return chip;
        }),
      );
      const r = grid.getBoundingClientRect();
      bar.style.left = `${Math.max(8, r.left)}px`;
      bar.style.bottom = '24px';
      bar.style.maxWidth = `${Math.max(240, r.width)}px`;
      if (!bar.isConnected) document.body.appendChild(bar);
      bar.classList.add('on');
    }
    const endDrag = () => {
      drag = null;
      bar.classList.remove('on');
      setIf(mark, 'textContent', '');
    };
    // The card (or copy) below the pointer that is not the dragged card:
    // { id, after }. after: the pointer is in the lower half of the card.
    const targetCard = (e) => {
      const el = e.target instanceof Element && e.target.closest(`${SEL.card}, ${SEL.copy}`);
      const id = el && (el.dataset.homeCard || el.dataset.tmCard);
      if (!id || !SAFE.test(id) || !drag || id === drag.id) return null;
      const r = el.getBoundingClientRect();
      return { id, after: e.clientY > r.top + r.height / 2 };
    };
    // The threads of a section in order: from the last render, or from the
    // cards of the page when the script did not arrange that section.
    const seqOf = (label) => {
      if (lastSeqs.has(label)) return [...lastSeqs.get(label)];
      const grid = getGrid();
      const sec = grid && realSections(grid).get(label);
      return sec ? [...sec.querySelectorAll(SEL.card)].map((c) => c.dataset.homeCard) : [];
    };
    // For a copy, the browser can use the full Threads pane as the drag
    // picture. Give it a picture of only this card.
    function setDragPicture(e, copy) {
      const dt = e.dataTransfer;
      if (!dt || !dt.setDragImage) return;
      const r = copy.getBoundingClientRect();
      const ghost = make('div', 'tm-dnd-ghost');
      ghost.style.width = `${r.width}px`;
      const pic = copy.cloneNode(true);
      pic.removeAttribute('data-tm-card');
      ghost.append(pic);
      document.body.append(ghost);
      // 40 and 4: the padding of .tm-dnd-ghost.
      dt.setDragImage(ghost, e.clientX - r.left + 40, e.clientY - r.top + 4);
      dt.effectAllowed = 'move';
      setTimeout(() => ghost.remove(), 0);
    }

    // The cards are draggable already (the page has its own drag and
    // drop). These listeners run first (capture on window). On a drop on
    // a section or on the bar, they stop the event, so the page does not
    // also act on the drop.
    const handlers = {
      dragstart(e) {
        const el = e.target instanceof Element && e.target.closest(`${SEL.card}, ${SEL.copy}`);
        if (!el) return;
        const id = el.dataset.homeCard || el.dataset.tmCard;
        if (!SAFE.test(id)) return;
        const rec = moved[id];
        if (el.dataset.homeCard) {
          drag = { id, home: homeOf(el), html: el.outerHTML };
        } else if (rec) {
          drag = { id, home: rec.home, html: rec.html };
          setDragPicture(e, el);
        } else {
          return;
        }
        // Not in the same tick: a DOM change in dragstart can stop the drag.
        setTimeout(showBar, 0);
      },
      dragover(e) {
        if (!drag) return;
        const label = targetLabel(e.target);
        for (const c of bar.children) c.classList.toggle('over', c.dataset.label === label);
        // Show a line above or below the card where the thread will go.
        const t = label && targetCard(e);
        if (t && !mark.isConnected) document.head.appendChild(mark);
        setIf(
          mark,
          'textContent',
          t
            ? `[data-home-card="${t.id}"],[data-tm-card="${t.id}"]` +
                `{box-shadow:0 ${t.after ? 2 : -2}px 0 0 ${CHROME_LIGHT.active} !important}`
            : '',
        );
        if (!label) return;
        e.preventDefault(); // permit the drop here
        e.stopPropagation();
      },
      drop(e) {
        if (!drag) return;
        const label = targetLabel(e.target);
        if (!label) return;
        e.preventDefault();
        e.stopPropagation();
        const t = targetCard(e);
        // The section that shows the thread now.
        const now = moved[drag.id] ? moved[drag.id].to : drag.home;
        if (label === RESET || label === drag.home) delete moved[drag.id];
        else if (label !== now) {
          moved[drag.id] = { to: label, home: drag.home, proj: proj(), html: drag.html };
        }
        saveMoves();
        if (t && label !== RESET) {
          // A drop on a card: put the thread before or after that card.
          const seq = seqOf(label).filter((id) => id !== drag.id);
          const i = seq.indexOf(t.id);
          if (i >= 0) {
            seq.splice(i + (t.after ? 1 : 0), 0, drag.id);
            setOrderOf(proj(), label, seq);
          }
        }
        endDrag();
        render();
      },
      dragend: endDrag,
    };
    for (const [type, fn] of Object.entries(handlers)) {
      window.addEventListener(type, fn, true);
    }
    // Keep the same state in other tabs.
    window.addEventListener('storage', (e) => {
      if (e.key === KEYS.moves) moved = readMoves(e.newValue);
      else if (e.key === KEYS.order) orders = parse(e.newValue);
      else return;
      schedule();
    });
    // The page draws the list again and again: render after each change.
    // render() must not change the DOM when nothing is different (setIf),
    // or this observer loops.
    const start = () => {
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-expanded'],
      });
      render();
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }

  // ---- Split panes ------------------------------------------------------
  // The page shows one thread at a time. The split-panes tweak divides the
  // thread area into panes, as a text editor does. The first pane ("main")
  // is the thread pane of the page. Each other pane holds a frame that
  // loads the same project page (same origin, so the frame is permitted).
  // In a frame, this script hides the project chat, so that the frame
  // shows only its thread pane. Use the "Threads" link in a frame to open
  // a different thread there.
  //
  // The page puts its panes ("tiles") in one flex row: chat slot, divider,
  // thread slot. The script works only in the thread slot, so the width of
  // the project chat does not change. It does not move the nodes of the
  // page: it gives the page's pane a position in the slot, and it puts the
  // frames and the divider lines in one holder (a child of <body>) that
  // stays on the rectangle of the slot.
  //
  // The layout is a tree, saved in localStorage for each project:
  //   leaf:  {id: 'main'} or {id: 'p3', url}
  //   split: {dir: 'row' | 'col', kids: [node, ...], sizes: [0..1, ...]}
  // 'row' puts the kids side by side. 'col' puts them top to bottom.
  const SPLIT_FRAME = 'tm-split-frame';
  const IN_SPLIT = (() => {
    try {
      return window.top !== window && !!window.frameElement &&
        window.frameElement.classList.contains(SPLIT_FRAME);
    } catch (e) {
      return false;
    }
  })();
  // The flex row of the page that holds the chat slot and the thread slot.
  const TILE_ROW = 'div:has(> [data-tile-divider])';
  // The X button in the top bar of a thread pane.
  const PANE_CLOSE = '[data-pane-root] button[aria-label="Close"]';

  const SPLIT_CSS = `
/* In a frame: hide the project chat and its divider. */
html.tm-in-split ${TILE_ROW} > div:has([data-project-chat-tile]),
html.tm-in-split ${TILE_ROW} > [data-tile-divider] {
  display: none !important;
}
/* The pane of the page gets the rectangle of the 'main' leaf. */
.tm-panes-host > .tiles-shell {
  position: absolute !important;
  left: var(--tm-main-x) !important;
  top: var(--tm-main-y) !important;
  width: var(--tm-main-w) !important;
  height: var(--tm-main-h) !important;
}
.tm-panes {
  position: fixed;
  pointer-events: none;
  z-index: 5;
}
.tm-pane {
  position: absolute;
  pointer-events: auto;
}
/* Panes that are not active */
.tm-pane,
.tm-panes-host > .tiles-shell {
  transition: opacity 120ms;
}
.tm-pane.tm-dim,
.tm-panes-host.tm-main-dim > .tiles-shell {
  opacity: ${PANE_DIM};
}
.tm-pane > iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: transparent;
}
.tm-split-handle {
  position: absolute;
  pointer-events: auto;
  z-index: 1;
  touch-action: none;
  background: hsl(var(--border-300, 0 0% 50%) / 0.25);
}
.tm-split-handle[data-dir="row"] { width: 1px; cursor: col-resize; }
.tm-split-handle[data-dir="col"] { height: 1px; cursor: row-resize; }
/* A wider area to grab, on both sides of the line */
.tm-split-handle::before {
  content: '';
  position: absolute;
}
.tm-split-handle[data-dir="row"]::before { inset: 0 -4px; }
.tm-split-handle[data-dir="col"]::before { inset: -4px 0; }
.tm-split-handle:hover,
.tm-split-handle.tm-dragging {
  background: hsl(var(--accent-brand, 210 100% 60%) / 0.8);
}
/* The frames must not take the mouse while you drag a line */
html.tm-split-dragging iframe {
  pointer-events: none !important;
}
html.tm-split-dragging {
  user-select: none !important;
}
`;

  // True when the element is a text field (or is in one) that has text.
  function hasText(el) {
    const field = el && el.closest && el.closest('input, textarea, [contenteditable]:not([contenteditable="false"])');
    if (!field) return false;
    const text = 'value' in field ? field.value : field.textContent;
    return !!(text && text.trim());
  }

  // True when a keydown event is the key (format: see PANE_KEYS).
  function isKey(e, key) {
    const mac = /Mac/.test(navigator.platform);
    const parts = key.split('+');
    const code = parts.pop();
    if (e.code !== code) return false;
    const want = (name) => parts.includes(name);
    const meta = mac && want('Mod');
    const ctrl = want('Ctrl') || (!mac && want('Mod'));
    if (e.metaKey !== meta || e.ctrlKey !== ctrl) return false;
    return e.altKey === want('Alt') && e.shiftKey === want('Shift');
  }

  // Returns the name of the pane action for a keydown event, or ''.
  function paneAction(e) {
    for (const [action, key] of Object.entries(PANE_KEYS)) {
      if (!isKey(e, key)) continue;
      if (key.split('+').pop().startsWith('Arrow') && hasText(e.target)) return '';
      return action;
    }
    return '';
  }

  function initSplit() {
    if (IN_SPLIT) {
      // Frame: mark the page, and send the pane keys to the top page.
      document.documentElement.classList.add('tm-in-split');
      window.addEventListener('keydown', (e) => {
        const action = paneAction(e);
        if (!action) return;
        e.preventDefault();
        e.stopPropagation();
        window.top.postMessage({ tmPane: action }, location.origin);
      }, true);
      // Tell the top page when this pane becomes the active pane.
      const active = (e) => {
        const down = !!e && e.type === 'pointerdown';
        window.top.postMessage({ tmPane: 'focus', down }, location.origin);
      };
      window.addEventListener('pointerdown', active, true);
      window.addEventListener('focus', active);
      // The X button of the pane closes the pane. Without this, it goes
      // back to the threads list (the "Threads" link does that too).
      window.addEventListener('click', (e) => {
        if (!e.target.closest || !e.target.closest(PANE_CLOSE)) return;
        e.preventDefault();
        e.stopPropagation();
        window.top.postMessage({ tmPane: 'close' }, location.origin);
      }, true);
      return;
    }
    if (window.top !== window) return; // some other frame

    const MIN = 0.1; // smallest part of a split that one pane can have
    const STEP = 0.05; // one key press moves a line by this part
    const keyFor = () => `tm-panes:${location.pathname}`;
    // The project page without a thread: a new pane shows the threads list.
    const projectUrl = () => location.origin + location.pathname;
    const isLeaf = (n) => !n.kids;

    function validNode(n) {
      if (!n || typeof n !== 'object') return false;
      if (!n.kids) return typeof n.id === 'string';
      return (n.dir === 'row' || n.dir === 'col') &&
        Array.isArray(n.kids) && n.kids.length > 1 &&
        Array.isArray(n.sizes) && n.sizes.length === n.kids.length &&
        n.sizes.every((s) => s > 0) && n.kids.every(validNode);
    }
    // Give equal sizes to a split that has a very small pane (records of
    // versions before 0.45 can have such panes).
    function repair(n) {
      if (isLeaf(n)) return;
      const total = n.sizes.reduce((a, b) => a + b, 0);
      const least = total * Math.min(MIN, 0.5 / n.kids.length);
      if (n.sizes.some((size) => size < least)) n.sizes = n.kids.map(() => 1 / n.kids.length);
      n.kids.forEach(repair);
    }
    function read() {
      let st = null;
      try {
        st = JSON.parse(localStorage.getItem(keyFor()));
      } catch (e) { /* not JSON */ }
      if (st && validNode(st.tree) && leaves(st.tree).some((l) => l.id === 'main')) {
        repair(st.tree);
        return { tree: st.tree, next: Number(st.next) || 1 };
      }
      // Record of version 0.29: one pane at the right.
      try {
        const oldKey = `tm-split:${location.pathname}`;
        const old = JSON.parse(localStorage.getItem(oldKey));
        localStorage.removeItem(oldKey);
        if (old && old.open) {
          const f = Math.min(0.8, Math.max(0.2, Number(old.frac) || 0.5));
          return {
            tree: { dir: 'row', kids: [{ id: 'main' }, { id: 'p1', url: old.url }], sizes: [1 - f, f] },
            next: 2,
          };
        }
      } catch (e) { /* no old record */ }
      return { tree: { id: 'main' }, next: 1 };
    }
    function write() {
      try {
        localStorage.setItem(keyFor(), JSON.stringify(state));
      } catch (e) { /* storage is not available */ }
    }

    function leaves(n, out = []) {
      if (isLeaf(n)) out.push(n);
      else n.kids.forEach((k) => leaves(k, out));
      return out;
    }
    // The list of nodes from the root down to the leaf with this id.
    function pathTo(id, n = state.tree, path = []) {
      path.push(n);
      if (isLeaf(n)) {
        if (n.id === id) return path;
      } else {
        for (const k of n.kids) {
          const found = pathTo(id, k, path);
          if (found) return found;
        }
      }
      path.pop();
      return null;
    }
    // Rectangles (parts of the slot, 0..1) of the leaves and of the lines.
    function layout(n, r, out) {
      if (isLeaf(n)) {
        out.panes.push({ leaf: n, r });
        return out;
      }
      const row = n.dir === 'row';
      const total = n.sizes.reduce((a, b) => a + b, 0);
      let at = row ? r.x : r.y;
      n.kids.forEach((k, i) => {
        const part = (n.sizes[i] / total) * (row ? r.w : r.h);
        const kr = row ? { x: at, y: r.y, w: part, h: r.h } : { x: r.x, y: at, w: r.w, h: part };
        layout(k, kr, out);
        at += part;
        if (i < n.kids.length - 1) out.lines.push({ node: n, i, at, r });
      });
      return out;
    }

    let state = read();
    let path = location.pathname;
    let holder = null; // holds the frames and the lines; a child of <body>
    let host = null; // the thread slot of the page
    const frames = new Map(); // leaf id -> {pane, frame}
    let handles = [];
    let active = 'main'; // id of the active pane
    const pct = (v) => `${(v * 100).toFixed(4)}%`;
    const setIf = (el, prop, value) => {
      if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
    };

    // Dim the panes that are not active.
    function showActive() {
      if (!pathTo(active)) active = 'main';
      if (host) host.classList.toggle('tm-main-dim', active !== 'main');
      for (const [id, rec] of frames) rec.pane.classList.toggle('tm-dim', id !== active);
    }
    function setActive(id) {
      if (id === active) return;
      active = id;
      showActive();
    }

    // Put the holder on the rectangle of the thread slot.
    function place() {
      if (!holder) return;
      const ok = host && host.isConnected;
      const box = ok && host.getBoundingClientRect();
      const show = ok && box.width > 0 && box.height > 0;
      setIf(holder, 'display', show ? '' : 'none');
      if (!show) return;
      setIf(holder, 'left', `${box.left}px`);
      setIf(holder, 'top', `${box.top}px`);
      setIf(holder, 'width', `${box.width}px`);
      setIf(holder, 'height', `${box.height}px`);
    }
    const watch = new ResizeObserver(place);
    window.addEventListener('resize', place);

    function clear() {
      document.querySelectorAll('.tm-panes-host').forEach((el) => {
        el.classList.remove('tm-panes-host', 'tm-main-dim');
        ['--tm-main-x', '--tm-main-y', '--tm-main-w', '--tm-main-h'].forEach((p) => el.style.removeProperty(p));
      });
      if (holder) holder.remove();
      holder = null;
      host = null;
      watch.disconnect();
      frames.clear();
      handles = [];
    }

    function render() {
      const row = document.querySelector(TILE_ROW);
      // The thread slot: the last slot of the row that holds panes.
      const slot = row && [...row.children].filter((el) => el.querySelector(':scope > .tiles-shell')).pop();
      if (isLeaf(state.tree)) {
        clear();
        return;
      }
      if (!slot || slot.querySelector('[data-project-chat-tile]')) {
        // No thread slot at this time: hide the panes, but keep the frames.
        host = null;
        place();
        return;
      }
      // The holder is a child of <body>, not of the slot. The page draws
      // the slot again when you open or close a thread, and a frame loads
      // again each time it leaves the document.
      if (!holder) {
        holder = document.createElement('div');
        holder.className = 'tm-panes';
      }
      if (holder.parentElement !== document.body) document.body.appendChild(holder);
      if (host !== slot) {
        document.querySelectorAll('.tm-panes-host').forEach((el) => el !== slot && el.classList.remove('tm-panes-host', 'tm-main-dim'));
        host = slot;
        watch.disconnect();
        watch.observe(slot);
        watch.observe(row);
      }
      slot.classList.add('tm-panes-host');
      place();
      const { panes, lines } = layout(state.tree, { x: 0, y: 0, w: 1, h: 1 }, { panes: [], lines: [] });
      const seen = new Set();
      for (const { leaf, r } of panes) {
        if (leaf.id === 'main') {
          setIf(slot, '--tm-main-x', pct(r.x));
          setIf(slot, '--tm-main-y', pct(r.y));
          setIf(slot, '--tm-main-w', pct(r.w));
          setIf(slot, '--tm-main-h', pct(r.h));
          continue;
        }
        seen.add(leaf.id);
        let rec = frames.get(leaf.id);
        if (!rec) {
          const pane = document.createElement('div');
          pane.className = 'tm-pane';
          const frame = document.createElement('iframe');
          frame.className = SPLIT_FRAME;
          frame.src = leaf.url || projectUrl();
          pane.appendChild(frame);
          rec = { pane, frame };
          frames.set(leaf.id, rec);
        }
        if (rec.pane.parentElement !== holder) holder.appendChild(rec.pane);
        setIf(rec.pane, 'left', pct(r.x));
        setIf(rec.pane, 'top', pct(r.y));
        setIf(rec.pane, 'width', pct(r.w));
        setIf(rec.pane, 'height', pct(r.h));
      }
      for (const [id, rec] of frames) {
        if (seen.has(id)) continue;
        rec.pane.remove();
        frames.delete(id);
      }
      showActive();
      // The divider lines.
      while (handles.length > lines.length) handles.pop().el.remove();
      lines.forEach((line, i) => {
        let h = handles[i];
        if (!h) {
          const el = document.createElement('div');
          el.className = 'tm-split-handle';
          el.setAttribute('role', 'separator');
          el.title = 'Drag to resize. Double-click: equal sizes.';
          h = { el, line };
          el.addEventListener('pointerdown', (e) => startDrag(e, h));
          el.addEventListener('dblclick', () => {
            const { node, i: k } = h.line;
            const half = (node.sizes[k] + node.sizes[k + 1]) / 2;
            node.sizes[k] = node.sizes[k + 1] = half;
            write();
            render();
          });
          handles.push(h);
        }
        h.line = line;
        if (h.el.parentElement !== holder) holder.appendChild(h.el);
        const rowDir = line.node.dir === 'row';
        if (h.el.dataset.dir !== line.node.dir) h.el.dataset.dir = line.node.dir;
        setIf(h.el, 'left', pct(rowDir ? line.at : line.r.x));
        setIf(h.el, 'top', pct(rowDir ? line.r.y : line.at));
        setIf(h.el, 'width', rowDir ? '' : pct(line.r.w));
        setIf(h.el, 'height', rowDir ? pct(line.r.h) : '');
      });
    }

    // Move the line after kid i of a split by d (a part of the split).
    function moveLine(node, i, d) {
      const total = node.sizes.reduce((a, b) => a + b, 0);
      const pair = node.sizes[i] + node.sizes[i + 1];
      const min = Math.min(MIN * total, pair / 2);
      const a = Math.min(pair - min, Math.max(min, node.sizes[i] + d * total));
      node.sizes[i] = a;
      node.sizes[i + 1] = pair - a;
    }

    function startDrag(e, h) {
      if (e.button !== 0 || !holder) return;
      e.preventDefault();
      const { node, i, r } = h.line;
      const rowDir = node.dir === 'row';
      const box = holder.getBoundingClientRect();
      // The extent of the split, in pixels.
      const size = rowDir ? r.w * box.width : r.h * box.height;
      let last = rowDir ? e.clientX : e.clientY;
      h.el.setPointerCapture(e.pointerId);
      h.el.classList.add('tm-dragging');
      const root = document.documentElement;
      root.classList.add('tm-split-dragging');
      root.style.setProperty('cursor', rowDir ? 'col-resize' : 'row-resize', 'important');
      const move = (ev) => {
        const now = rowDir ? ev.clientX : ev.clientY;
        if (!size || now === last) return;
        moveLine(node, i, (now - last) / size);
        last = now;
        render();
      };
      const up = () => {
        h.el.removeEventListener('pointermove', move);
        h.el.removeEventListener('pointerup', up);
        h.el.removeEventListener('pointercancel', up);
        h.el.classList.remove('tm-dragging');
        root.classList.remove('tm-split-dragging');
        root.style.removeProperty('cursor');
        write();
      };
      h.el.addEventListener('pointermove', move);
      h.el.addEventListener('pointerup', up);
      h.el.addEventListener('pointercancel', up);
    }

    // Divide the pane `id`. The new pane goes after it (right or below).
    function split(id, dir) {
      const p = pathTo(id);
      if (!p) return;
      const leaf = p[p.length - 1];
      const parent = p[p.length - 2];
      const fresh = { id: `p${state.next++}` };
      if (parent && parent.dir === dir) {
        // The panes of this split get equal sizes. If the new pane took
        // half of its neighbour each time, the panes became very small.
        parent.kids.splice(parent.kids.indexOf(leaf) + 1, 0, fresh);
        parent.sizes = parent.kids.map(() => 1 / parent.kids.length);
      } else {
        const node = { dir, kids: [leaf, fresh], sizes: [0.5, 0.5] };
        if (parent) parent.kids[parent.kids.indexOf(leaf)] = node;
        else state.tree = node;
      }
      write();
      render();
      setActive(fresh.id);
      const rec = frames.get(fresh.id);
      if (rec) rec.frame.focus();
    }

    // Close the pane `id`. The pane of the page ('main') cannot close.
    function close(id) {
      const p = pathTo(id);
      if (!p || id === 'main' || p.length < 2) return;
      const parent = p[p.length - 2];
      const i = parent.kids.indexOf(p[p.length - 1]);
      // The other panes of the split share the free space in proportion
      // to their sizes (layout() divides each size by the sum).
      parent.kids.splice(i, 1);
      parent.sizes.splice(i, 1);
      if (parent.kids.length === 1) {
        const only = parent.kids[0];
        const grand = p[p.length - 3];
        if (grand) grand.kids[grand.kids.indexOf(parent)] = only;
        else state.tree = only;
      }
      write();
      render();
      setActive('main');
      window.focus();
    }

    // Move one edge of the pane `id` in the direction of the arrow key:
    // the right (or bottom) edge, or the left (or top) edge when the pane
    // is at the right (or bottom) end.
    function resize(id, dir, sign) {
      const p = pathTo(id);
      if (!p) return;
      let before = null;
      for (let k = p.length - 2; k >= 0; k--) {
        const node = p[k];
        if (node.dir !== dir) continue;
        const i = node.kids.indexOf(p[k + 1]);
        if (i < node.kids.length - 1) {
          moveLine(node, i, sign * STEP);
          before = null;
          write();
          render();
          return;
        }
        if (!before && i > 0) before = { node, i: i - 1 };
      }
      if (!before) return;
      moveLine(before.node, before.i, sign * STEP);
      write();
      render();
    }

    function run(action, id) {
      if (action === 'splitRight') split(id, 'row');
      else if (action === 'splitDown') split(id, 'col');
      else if (action === 'close') close(id);
      else if (action === 'left') resize(id, 'row', -1);
      else if (action === 'right') resize(id, 'row', 1);
      else if (action === 'up') resize(id, 'col', -1);
      else if (action === 'down') resize(id, 'col', 1);
    }
    // A click or the focus in the pane of the page makes it the active pane.
    // The project chat does not change the active pane.
    const inMain = (e) => {
      if (e.target.closest && e.target.closest('.tm-panes-host > .tiles-shell')) setActive('main');
    };
    window.addEventListener('pointerdown', inMain, true);
    window.addEventListener('focusin', inMain, true);
    // A key in the top page is for the active pane.
    window.addEventListener('keydown', (e) => {
      const action = paneAction(e);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      run(action, active);
    }, true);
    // A key in a frame is for the pane of that frame.
    window.addEventListener('message', (e) => {
      if (e.origin !== location.origin || !e.data || !e.data.tmPane) return;
      for (const [id, rec] of frames) {
        if (e.source !== rec.frame.contentWindow) continue;
        setActive(id);
        if (e.data.tmPane !== 'focus') run(String(e.data.tmPane), id);
        break;
      }
    });

    // Each second: remember the URL of each frame, and follow a change of
    // project in the top page (the app changes the URL without a reload).
    setInterval(() => {
      if (location.pathname !== path) {
        path = location.pathname;
        clear();
        state = read();
        render();
        return;
      }
      place();
      let changed = false;
      for (const leaf of leaves(state.tree)) {
        const rec = frames.get(leaf.id);
        if (!rec) continue;
        try {
          const url = rec.frame.contentWindow.location.href;
          if (url && url !== 'about:blank' && url !== leaf.url) {
            leaf.url = url;
            changed = true;
          }
        } catch (e) { /* the frame is not ready */ }
      }
      if (changed) write();
    }, 1000);

    const start = () => {
      let queued = false;
      // The page can draw its panes again: put the holder back then.
      new MutationObserver(() => {
        if (queued || isLeaf(state.tree)) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          render();
        });
      }).observe(document.body, { childList: true, subtree: true });
      render();
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }

  // ---- Floating chat ----------------------------------------------------
  // The project chat ("coordinator") is a small box in the bottom-left
  // corner, above the thread area. The thread area gets the full width.
  // Closed, the box shows only the message field. A click in the box, or
  // a message that you send, opens the box and shows the messages. The X
  // at the top right of the open box, Esc, or a click out of the box closes
  // it again. Drag the box to move it: start
  // on a part that is not a field, a button, a link or text. The position
  // is saved (localStorage key "tm-chat-pos"; remove the key to put the box
  // back in the corner). The sizes are in CHAT_BOX at the top.
  // The key CHAT_KEY (at the top) hides the box fully and shows it again.
  // The state is saved (localStorage key "tm-chat-hidden").
  //
  // The script does not move the nodes of the page. It gives the chat slot
  // of the tile row a fixed position, and it hides the divider.
  //
  // The page clips the thread area at the sidebar edge and paints the
  // sidebar above it. So the script shows the slot as a popover (Popover
  // API): the browser then paints it in the "top layer", above all of the
  // page, and the box can be above the sidebar too. The menus and dialogs
  // of the page are new children of <body>. The script makes them popovers
  // also, so that they show above the box.
  // If the browser has no Popover API, the box stays in the thread area.
  const CHAT_SLOT = `${TILE_ROW} > .tiles-slot:has([data-project-chat-tile])`;
  const CHAT_OPEN = 'tm-chat-open';
  // The block at the bottom of the chat that holds the message field.
  const CHAT_DOCK = '[data-chat-rail-dock]';

  const FLOAT_CSS = `
html:not(.tm-in-split) ${CHAT_SLOT} {
  position: fixed !important;
  left: var(--tm-chat-x, ${CHAT_BOX.margin}px) !important;
  bottom: var(--tm-chat-b, ${CHAT_BOX.margin}px) !important;
  top: auto !important;
  width: ${CHAT_BOX.width}px !important;
  height: var(--tm-chat-h, ${76 + 2 * CHAT_BOX.pad + 2}px) !important;
  box-sizing: border-box !important;
  /* Values for the popover state (the browser gives a popover its own) */
  display: block !important;
  right: auto !important;
  margin: 0 !important;
  padding: 0 !important;
  color: inherit !important;
  background: var(--cds-page-bg, hsl(var(--bg-000))) !important;
  flex: none !important;
  min-width: 0 !important;
  min-height: 0 !important;
  z-index: 50 !important;
  overflow: hidden !important;
  border: 1px solid hsl(var(--border-300, 0 0% 50%) / 0.35);
  border-radius: 10px;
  box-shadow: 0 6px 24px ${COLORS.floatShadow};
  transition: width 120ms, height 120ms;
}
html.${CHAT_OPEN}:not(.tm-in-split) ${CHAT_SLOT} {
  width: ${CHAT_BOX.openWidth}px !important;
  height: min(75vh, ${CHAT_BOX.openHeight}px) !important;
}
/* The messages must not show out of the chat (the closed box gives them
   no height). */
html:not(.tm-in-split) ${CHAT_SLOT} > .tiles-shell {
  overflow: hidden !important;
}
html.tm-chat-dragging ${CHAT_SLOT} {
  transition: none !important;
}
html.tm-chat-dragging,
html.tm-chat-dragging * {
  cursor: grabbing !important;
}
html.tm-chat-dragging {
  user-select: none !important;
}
html.tm-chat-dragging iframe {
  pointer-events: none !important;
}
/* A menu or dialog of the page that the script shows above the box:
   remove the popover look of the browser. ":where" gives the rule no
   weight, so the styles of the page stay. */
:where([data-tm-top]:popover-open) {
  inset: unset;
  margin: 0;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  overflow: visible;
  width: auto;
  height: auto;
}
/* Hidden with CHAT_KEY */
html.tm-chat-hidden:not(.tm-in-split) ${CHAT_SLOT} {
  display: none !important;
}
/* The message field and its controls use the full width of the box. */
html:not(.tm-in-split) ${CHAT_SLOT} ${CHAT_DOCK} {
  padding: ${CHAT_BOX.pad}px !important;
  max-width: none !important;
}
/* Open: an X at the right of the top bar closes the box. It is a part of
   the slot (not a node of the page), so the script finds a click on it
   from the pointer position (CLOSE_ZONE). */
html.${CHAT_OPEN}:not(.tm-in-split) ${CHAT_SLOT} .epitaxy-titlebar [data-cds="Toolbar"] {
  padding-right: 36px !important;
}
html.${CHAT_OPEN}:not(.tm-in-split) ${CHAT_SLOT}::after {
  content: '\\00d7';
  position: absolute;
  top: 8px;
  right: 6px;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  font-size: 20px;
  line-height: 1;
  z-index: 3;
  cursor: pointer;
  opacity: 0.75;
}
/* Closed: no top bar (the messages get no height) */
html:not(.${CHAT_OPEN}):not(.tm-in-split) ${CHAT_SLOT} .epitaxy-titlebar {
  display: none !important;
}
html:not(.tm-in-split) ${TILE_ROW} > [data-tile-divider] {
  display: none !important;
}
/* The thread slot gets the full width of the row. The page gives the two
   slots flex-grow values with a sum of 2 (for example 1.2 and 0.8). The
   chat slot is not in the row now, and a flex-grow below 1 fills only
   that fraction of the row. This rule is for the pane frames too. */
${TILE_ROW} > .tiles-slot:not(:has([data-project-chat-tile])) {
  flex-grow: 1 !important;
}
`;

  function initFloat() {
    if (IN_SPLIT) {
      // Frame: send the key to the top page.
      window.addEventListener('keydown', (e) => {
        if (!isKey(e, CHAT_KEY)) return;
        e.preventDefault();
        e.stopPropagation();
        window.top.postMessage({ tmChat: 'toggle' }, location.origin);
      }, true);
      return;
    }
    const html = document.documentElement;
    const slot = () => {
      const tile = document.querySelector('[data-project-chat-tile]');
      const box = tile ? tile.closest('.tiles-slot') : null;
      return box && box.matches(CHAT_SLOT) ? box : null;
    };
    const inChat = (el) => !!(el && el.closest && el.closest('[data-project-chat-tile]'));
    // Menus and dialogs of the chat show out of the box (in portals).
    const POPUP = '[role="menu"], [role="dialog"], [role="listbox"], [data-radix-popper-content-wrapper]';

    // Scroll the messages to the end after the box opens.
    const toEnd = () => {
      const box = slot();
      if (!box) return;
      for (const el of box.querySelectorAll('*')) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) {
          el.scrollTop = el.scrollHeight;
        }
      }
    };
    // Position of the box: distance of its left edge from the left of
    // the window (x) and of its bottom edge from the bottom of the window
    // (b). null = the bottom-left corner of the thread area.
    // Versions before 0.39 saved {x, b} relative to the thread area.
    const POS_KEY = 'tm-chat-pos';
    let pos = null;
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY));
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.b)) pos = saved;
    } catch (e) { /* no saved position */ }
    const savePos = () => {
      try {
        if (pos) localStorage.setItem(POS_KEY, JSON.stringify(pos));
        else localStorage.removeItem(POS_KEY);
      } catch (e) { /* storage not available */ }
    };
    let closedH = 76 + 2 * CHAT_BOX.pad + 2;
    // The position that shows (it is fully in the window).
    let shown = null;
    // Puts the box at the saved position, but fully in the window. The
    // open box is larger, so its position can be different from the
    // saved position while it is open.
    const place = () => {
      const box = slot();
      if (!box || html.classList.contains('tm-chat-hidden')) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isOpen = html.classList.contains(CHAT_OPEN);
      const w = isOpen ? CHAT_BOX.openWidth : CHAT_BOX.width;
      const h = isOpen ? Math.min(0.75 * vh, CHAT_BOX.openHeight) : closedH;
      // Find the origin of "left" and "bottom" from the current values
      // (the window for a popover, the thread area if not).
      const r = box.getBoundingClientRect();
      const cs = getComputedStyle(box);
      const originX = r.left - parseFloat(cs.left);
      const originB = r.bottom + parseFloat(cs.bottom);
      if (!Number.isFinite(originX) || !Number.isFinite(originB)) return;
      // The thread area, for the corner position and for old positions.
      const view = document.querySelector('[data-tiles-viewport]');
      const area = view ? view.getBoundingClientRect() : { left: 0, bottom: vh };
      if (pos && !pos.v) {
        pos = { x: pos.x + area.left, b: pos.b + vh - area.bottom, v: 2 };
        savePos();
      }
      const want = pos || { x: area.left + CHAT_BOX.margin, b: vh - area.bottom + CHAT_BOX.margin };
      const x = Math.round(Math.max(0, Math.min(want.x, vw - w)));
      const b = Math.round(Math.max(0, Math.min(want.b, vh - h)));
      shown = { x, b, v: 2 };
      html.style.setProperty('--tm-chat-x', `${Math.round(x - originX)}px`);
      html.style.setProperty('--tm-chat-b', `${Math.round(b - (vh - originB))}px`);
    };
    window.addEventListener('resize', place);

    // Shows the box as a popover, so that it is above the sidebar.
    // The browser paints the popover that opened last above the others.
    // "turn" counts the times that the box opened as a popover.
    let turn = 0;
    const lift = (box) => {
      if (!box || typeof box.showPopover !== 'function') return;
      try {
        if (box.getAttribute('popover') !== 'manual') box.setAttribute('popover', 'manual');
        if (!box.matches(':popover-open')) {
          box.showPopover();
          turn += 1;
          place();
        }
      } catch (e) { /* the box stays in the thread area */ }
    };
    // The page puts its menus, dialogs and messages in <div> children of
    // <body>. Show these as popovers too, after the box, or the box hides
    // them. "lifted" holds the turn in which each one opened.
    const lifted = new WeakMap();
    const liftOthers = () => {
      const box = slot();
      if (!box || !turn || !document.body) return;
      for (const el of document.body.children) {
        if (el.tagName !== 'DIV' || el.contains(box) || lifted.get(el) === turn) continue;
        if (typeof el.showPopover !== 'function') return;
        if (el.hasAttribute('popover') && !el.hasAttribute('data-tm-top')) continue;
        if (/^tm-/.test(el.id) || [...el.classList].some((c) => c.startsWith('tm-'))) continue;
        if (getComputedStyle(el).display === 'none' && !el.hasAttribute('data-tm-top')) continue;
        try {
          el.setAttribute('data-tm-top', '');
          el.setAttribute('popover', 'manual');
          if (el.matches(':popover-open')) el.hidePopover();
          el.showPopover();
          lifted.set(el, turn);
        } catch (e) { /* not possible for this element */ }
      }
    };
    let watching = false;
    const watchBody = () => {
      if (watching || !document.body) return;
      watching = true;
      new MutationObserver(liftOthers).observe(document.body, { childList: true });
    };

    const open = () => {
      if (html.classList.contains(CHAT_OPEN)) return;
      html.classList.add(CHAT_OPEN);
      place();
      setTimeout(toEnd, 150);
      setTimeout(toEnd, 600);
    };
    const close = () => {
      if (!html.classList.contains(CHAT_OPEN)) return;
      html.classList.remove(CHAT_OPEN);
      place();
    };

    // The closed box has the height of the message field block, which
    // grows when the text has more lines.
    let dock = null;
    const fit = () => {
      if (!dock) return;
      // A block that has no layout yet gives 0: keep the last height.
      const h = Math.round(dock.offsetHeight);
      if (h < 30) return;
      closedH = h + 2;
      html.style.setProperty('--tm-chat-h', `${closedH}px`);
      place();
    };
    const sizes = new ResizeObserver(fit);
    // The page replaces the slot and the block when you go to a different
    // project. Find the new ones immediately (before the browser paints),
    // so that the box keeps its position and its size.
    const sync = () => {
      const box = slot();
      if (!box) return;
      lift(box);
      if (dock && dock.isConnected && box.contains(dock)) return;
      sizes.disconnect();
      dock = box.querySelector(CHAT_DOCK);
      if (dock) sizes.observe(dock);
      fit();
    };
    new MutationObserver(sync).observe(html, { childList: true, subtree: true });
    setInterval(() => {
      watchBody();
      sync();
      liftOthers();
    }, 1000);

    // Open: Enter in the message field (with text), or a click in the
    // box. Close: Esc in the chat, or a click out of the box.
    window.addEventListener('keydown', (e) => {
      if (!inChat(e.target)) return;
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      if (!e.target.closest('[data-cds="ChatComposer"]') || !hasText(e.target)) return;
      open();
    }, true);
    // Parts of the box that do not start a drag.
    const FIELD = 'input, textarea, select, button, a[href], label, summary, ' +
      '[contenteditable]:not([contenteditable="false"]), [role="button"], [role="textbox"], ' +
      '[role="menuitem"], [role="tab"], [role="switch"], [role="checkbox"], [role="slider"]';
    // True when the pointer is on a scroll bar of the target.
    const onScrollBar = (e) => {
      const t = e.target;
      const r = t.getBoundingClientRect();
      return e.clientX - r.left - t.clientLeft >= t.clientWidth ||
        e.clientY - r.top - t.clientTop >= t.clientHeight;
    };
    // True when the pointer is on text (then a drag selects the text).
    const onText = (e) => {
      if (!document.caretRangeFromPoint) return false;
      const at = document.caretRangeFromPoint(e.clientX, e.clientY);
      if (!at || at.startContainer.nodeType !== 3) return false;
      const all = document.createRange();
      all.selectNodeContents(at.startContainer);
      for (const r of all.getClientRects()) {
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return true;
      }
      return false;
    };
    // The pointer must move this distance (pixels) before a drag starts,
    // so that a click stays a click.
    const DRAG_START = 4;
    // True when the pointer is on the X of the open box (see the CSS).
    const onClose = (e, box) => {
      if (e.target !== box || !html.classList.contains(CHAT_OPEN)) return false;
      const r = box.getBoundingClientRect();
      return e.clientX >= r.right - 36 && e.clientY <= r.top + 38;
    };
    let drag = null;
    document.addEventListener('pointerdown', (e) => {
      const t = e.target;
      const box = slot();
      if (box && e.button === 0 && onClose(e, box)) {
        e.preventDefault();
        close();
        return;
      }
      if (box && box.contains(t)) {
        if (e.button === 0 && !t.closest(FIELD) && !onScrollBar(e) && !onText(e)) {
          // A possible drag. If the pointer does not move, it is a click:
          // then the box opens.
          const r = box.getBoundingClientRect();
          drag = {
            px: e.clientX,
            py: e.clientY,
            x: r.left,
            b: window.innerHeight - r.bottom,
            moved: false,
            click: inChat(t),
          };
        } else if (inChat(t)) {
          open();
        }
        return;
      }
      if (t.closest && t.closest(POPUP)) return;
      close();
    }, true);
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.px;
      const dy = e.clientY - drag.py;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DRAG_START) return;
        drag.moved = true;
        html.classList.add('tm-chat-dragging');
        const sel = window.getSelection();
        if (sel) sel.removeAllRanges();
      }
      pos = { x: drag.x + dx, b: drag.b - dy, v: 2 };
      place();
    }, true);
    const endDrag = () => {
      if (!drag) return;
      const { moved, click } = drag;
      drag = null;
      html.classList.remove('tm-chat-dragging');
      if (!moved) {
        if (click) open();
        return;
      }
      // Save the position that shows (it is fully in the window).
      if (shown) pos = shown;
      savePos();
    };
    window.addEventListener('pointerup', endDrag, true);
    window.addEventListener('pointercancel', endDrag, true);
    // CHAT_KEY hides the box fully, or shows it again.
    const HIDDEN_KEY = 'tm-chat-hidden';
    const setHidden = (hidden) => {
      html.classList.toggle('tm-chat-hidden', hidden);
      try {
        if (hidden) localStorage.setItem(HIDDEN_KEY, '1');
        else localStorage.removeItem(HIDDEN_KEY);
      } catch (e) { /* storage not available */ }
      const box = slot();
      if (hidden) {
        close();
        if (box && box.contains(document.activeElement)) document.activeElement.blur();
        return;
      }
      place();
      const field = box && box.querySelector('[data-cds="ChatComposer"] [contenteditable="true"], [data-cds="ChatComposer"] textarea');
      if (field) field.focus();
    };
    const toggleHidden = () => setHidden(!html.classList.contains('tm-chat-hidden'));
    try {
      if (localStorage.getItem(HIDDEN_KEY)) html.classList.add('tm-chat-hidden');
    } catch (e) { /* storage not available */ }
    window.addEventListener('keydown', (e) => {
      if (!isKey(e, CHAT_KEY)) return;
      e.preventDefault();
      e.stopPropagation();
      toggleHidden();
    }, true);
    window.addEventListener('message', (e) => {
      if (e.origin === location.origin && e.data && e.data.tmChat === 'toggle') toggleHidden();
    });
    // A click in a pane frame (split-panes) is a click out of the box,
    // but the event does not come to this page. The frame sends a message.
    window.addEventListener('message', (e) => {
      if (e.origin === location.origin && e.data && e.data.tmPane === 'focus' && e.data.down) close();
    });
  }

  // The row above the chat box of a thread. It holds the artifacts chip and
  // the "scroll to bottom" button (artifact-chip-below tweak).
  const PILL_ROW = '[data-chat-rail-dock] > [data-testid="thread-page-pill-row"]';

  // ---- Tweaks -----------------------------------------------------------
  // To add a change: add an entry with an id, an enabled flag, and css.
  // An optional init() function is for changes that need JavaScript.
  const TWEAKS = [
    {
      id: 'artifacts-beside-prs',
      enabled: true,
      css: `
        ${BOX} {
          flex-direction: row !important;
          flex-wrap: wrap;
          align-items: center;
          column-gap: 0.75rem;
        }
        ${BOX} > ${ITEM}:not(:has(> ${CHIP})) {
          flex: 0 1 auto;
          min-width: 0;
        }
        ${BOX} > ${CHIP_ITEM} {
          flex: 0 0 auto;
        }
        /* Hide the tree connector of the chip item */
        ${BOX} > ${CHIP_ITEM} > :not(a):not(.sr-only) {
          display: none !important;
        }
        /* The item before the chip is now the last line:
           hide the vertical line that goes down from its connector */
        ${BOX} > ${ITEM}:has(+ ${ITEM} > ${CHIP}) > span:first-child::after {
          display: none !important;
        }
      `,
    },
    {
      // Slack look and feel with the theme colors (see "Theme values"):
      // colors, Lato font, radii, shadows. Light, dark and "system" mode.
      id: 'slack-theme',
      enabled: true,
      css: `
${ROOT} {
${decls({ ...SL_COMMON, ...SL_LIGHT })}
}
${DARK_ROOT} {
${decls(SL_DARK)}
}
${sidebarSel('', 3)} {
${decls(sidebarVars(CHROME_LIGHT))}
}
${sidebarSel('[data-mode="dark"] ', 4)} {
${decls(sidebarVars(CHROME_DARK))}
}
${selectedSel('', 5)} {
${decls(selectedVars(CHROME_LIGHT))}
  color: ${CHROME_LIGHT.activeText} !important;
}
${selectedSel('[data-mode="dark"] ', 6)} {
${decls(selectedVars(CHROME_DARK))}
  color: ${CHROME_DARK.activeText} !important;
}
${barSel('', 3)} {
${decls(barVars(CHROME_LIGHT))}
}
${barSel('[data-mode="dark"] ', 4)} {
${decls(barVars(CHROME_DARK))}
}
@media (prefers-color-scheme: dark) {
  ${SYSTEM_ROOT} {
${decls(SL_DARK)}
  }
  ${sidebarSel('[data-mode="system"] ', 4)} {
${decls(sidebarVars(CHROME_DARK))}
  }
  ${selectedSel('[data-mode="system"] ', 6)} {
${decls(selectedVars(CHROME_DARK))}
    color: ${CHROME_DARK.activeText} !important;
  }
  ${barSel('[data-mode="system"] ', 4)} {
${decls(barVars(CHROME_DARK))}
  }
}
${SIDEBAR} {
  background-color: var(--df-web-sidebar-bg) !important;
  color: var(--cds-text-primary) !important;
}
/* Regular weight (not bold) for the sidebar rows (New, Search, Projects,
   ...), for the model selector, and for the options in dropdown menus
   and lists (submenus are also role="menu") */
${sidebarSel('', 5)},
[data-cds="ModelSelector"]${strong(5)},
[role="menu"]${strong(5)},
[role="listbox"]${strong(5)} {
  --cds-font-weight-control: 400 !important;
}
${BARS.join(', ')} {
  background-color: var(--cds-page-bg) !important;
  color: var(--cds-text-primary) !important;
}
/* Some text sets the Claude fonts directly, not through the tokens */
body, .font-ui, .font-sans, .font-display, .font-serif, .font-voice {
  font-family: ${FONT} !important;
}
`,
      // Load Lato from Google Fonts (the font that Slack uses).
      // If the load fails, the font stack falls back to Helvetica or Arial.
      init() {
        const link = document.createElement('link');
        link.id = 'tm-tweak-slack-theme-font';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&display=swap';
        (document.head || document.documentElement).appendChild(link);
      },
    },
    {
      // Slack layout for the coordinator pane and the threads pane:
      // flat messages with an avatar and a name (no bubbles), Slack inline
      // code, composer, reactions and thread rows. Colors come from the
      // theme tokens, so this works in light and dark mode.
      id: 'slack-messages',
      enabled: true,
      css: `
/* One message: space for the avatar, highlight on hover */
${HUMAN} ${MSG}, ${ASSISTANT} ${MSG} {
  border-radius: 6px !important;
  padding-left: 60px !important;
}
${HUMAN} ${MSG}:hover, ${ASSISTANT} ${MSG}:hover {
  background: var(--cds-bg-neutral);
}
/* Avatar: a square with the first letter of the name */
${HUMAN} ${MSG}::after, ${ASSISTANT} ${MSG}::after {
  position: absolute;
  left: 12px;
  top: 10px;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-weight: 900;
  font-size: 16px;
  line-height: 1;
  color: ${COLORS.avatarText};
}
${HUMAN} ${MSG}::after { content: ${cssStr(ME[0])}; background: ${COLORS.avatarMe}; }
${ASSISTANT} ${MSG}::after { content: ${cssStr(BOT[0])}; background: ${COLORS.avatarBot}; }
${
  BOT_AVATAR
    ? `${ASSISTANT} ${MSG}::after {
  content: '';
  background: ${COLORS.avatarBotImageBg} url(${cssStr(BOT_AVATAR)}) center / 68% no-repeat;
}`
    : ''
}
${
  ME_AVATAR
    ? `${HUMAN} ${MSG}::after {
  content: '';
  background: ${COLORS.avatarMe} url(${cssStr(ME_AVATAR)}) center / cover no-repeat;
}`
    : ''
}
/* A thin line where the sender changes, in the middle of the gap
   between the two messages (the gap is 12px + 8px here) */
${SENDER_CHANGE.join(', ')} {
  padding-top: 8px !important;
}
${SENDER_CHANGE.map((row) => `${row} ${MSG}::before`).join(', ')} {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: -11px;
  height: 1px;
  background: var(--cds-border-line);
  pointer-events: none;
}
/* Name above the message */
${nameSel(HUMAN)}, ${nameSel(ASSISTANT)} {
  display: block;
  font-weight: 900;
  font-size: 15px;
  line-height: 22px;
  color: var(--cds-text-primary);
}
${nameSel(HUMAN)} { content: ${cssStr(ME)}; }
${nameSel(ASSISTANT)} { content: ${cssStr(BOT)}; }
/* As in Slack: no avatar and no name when the sender is the same as in
   the row before */
${BOT_NEXT} ${MSG}::after, ${HUMAN} + ${HUMAN} ${MSG}::after {
  display: none;
}
${nameSel(`${BOT_NEXT}`)}, ${nameSel(`${HUMAN} + ${HUMAN}`)} {
  display: none;
}
/* Time. As in Slack: next to the name, always shown. The name widths
   (--tm-name-me, --tm-name-bot) come from init() below. */
${colSel(HUMAN)}, ${colSel(ASSISTANT)} {
  position: relative;
}
${HUMAN} ${MSG} div:has(> ${TIME}), ${ASSISTANT} ${MSG} div:has(> ${TIME}) {
  position: static !important;
}
${HUMAN} ${MSG} ${TIME}, ${ASSISTANT} ${MSG} ${TIME} {
  top: 6px !important;
  inset-inline: auto !important;
  left: calc(var(--tm-name-bot, 6ch) + 8px) !important;
  font-size: 12px !important;
  opacity: 1 !important;
}
${HUMAN} ${MSG} ${TIME} {
  left: calc(var(--tm-name-me, 5ch) + 8px) !important;
}
/* A message without a name: the time shows in the avatar column on hover */
${BOT_NEXT} ${MSG} ${TIME}, ${HUMAN} + ${HUMAN} ${MSG} ${TIME} {
  left: -56px !important;
  width: 48px;
  justify-content: center;
  font-size: 10px !important;
  opacity: 0 !important;
}
${BOT_NEXT} ${MSG}:hover ${TIME}, ${HUMAN} + ${HUMAN} ${MSG}:hover ${TIME} {
  opacity: 1 !important;
}
/* Coordinator pane, your messages: move the time line from below the
   message to the name. The line kept 28px of space below the message;
   the padding gives the usual 12px gap to the next message. */
${HUMAN} ${MSG} ${TIME_LINE} {
  position: absolute !important;
  top: 1px;
  left: calc(var(--tm-name-me, 5ch) + 8px);
  margin: 0 !important;
}
${HUMAN} ${MSG} ${TIME_LINE} > span:has(> time) {
  opacity: 1 !important;
  font-size: 12px !important;
}
${HUMAN}:has(${TIME_LINE}) {
  padding-bottom: 28px;
}
/* Without a name: in the avatar column, on hover */
${HUMAN} + ${HUMAN} ${MSG} ${TIME_LINE} {
  left: -56px;
  width: 48px;
  justify-content: center;
}
${HUMAN} + ${HUMAN} ${MSG} ${TIME_LINE} > span:has(> time) {
  opacity: 0 !important;
  font-size: 10px !important;
}
${HUMAN} + ${HUMAN} ${MSG}:hover ${TIME_LINE} > span:has(> time) {
  opacity: 1 !important;
}
/* Your messages: on the left, without a bubble */
${HUMAN} .epitaxy-user-turn, ${HUMAN} [data-cds="UserMessage"] {
  align-items: flex-start !important;
  margin-inline: 0 !important;
}
${HUMAN} [class~="group/bubble"] {
  background: transparent !important;
  padding: 0 !important;
  /* 100%, not none: with none, long text does not wrap in a narrow pane */
  max-width: 100% !important;
}
${HUMAN} .epitaxy-message-reactions {
  justify-content: flex-start !important;
}
.prose {
  line-height: 1.46668 !important;
}
/* Inline code: the Slack red on a light box. The second selector is
   inline code in the message box, while you type. */
code[data-epitaxy-inline-code],
.ProseMirror code:not(pre code) {
  color: ${COLORS.red} !important;
  background: ${COLORS.ink(0.04)} !important;
  border: 1px solid ${COLORS.ink(0.13)} !important;
  border-radius: 3px !important;
  padding: 2px 3px 1px !important;
  font-size: 12px !important;
}
[data-mode="dark"] code[data-epitaxy-inline-code],
[data-mode="dark"] .ProseMirror code:not(pre code) {
  color: ${COLORS.codeDark} !important;
  background: ${COLORS.codeDarkInk(0.04)} !important;
  border-color: ${COLORS.codeDarkInk(0.13)} !important;
}
/* Composer: a box with a 1px border */
[data-cds="ChatComposer"] > .bg-surface-3 {
  border-radius: 8px !important;
  box-shadow: 0 0 0 1px var(--cds-border-strong) !important;
}
[data-cds="ChatComposer"] > .bg-surface-3:focus-within {
  box-shadow: 0 0 0 1px var(--cds-border-stronger) !important;
}
/* Reactions: blue pills */
.epitaxy-message-reactions button {
  border-radius: 9999px !important;
  background: ${mix(COLORS.linkDark, 10)} !important;
  box-shadow: inset 0 0 0 1px ${COLORS.linkDark} !important;
}
/* Pane titles and thread rows */
[data-pane-title], [data-home-title] {
  font-weight: 900 !important;
}
[data-home-card]:hover {
  background: var(--cds-bg-neutral);
}
`,
      // Measure the names, so that the CSS can put the time after the name.
      init() {
        const measure = () => {
          const ctx = document.createElement('canvas').getContext('2d');
          if (!ctx) return;
          ctx.font = `900 15px ${FONT}`; // the font of the name
          const set = (name, text) =>
            document.documentElement.style.setProperty(
              name,
              `${Math.ceil(ctx.measureText(text).width)}px`,
            );
          set('--tm-name-me', ME);
          set('--tm-name-bot', BOT);
        };
        measure();
        // Measure again each time fonts load (Lato comes later).
        if (document.fonts) document.fonts.addEventListener('loadingdone', measure);
      },
    },
    {
      // Drag a thread card to a different section of the Threads page.
      // See "Thread drag" above.
      id: 'thread-drag-sections',
      enabled: true,
      css: THREAD_DRAG_CSS,
      init: initThreadDrag,
    },
    {
      // Divide the thread area into panes (side by side, top and bottom),
      // with lines that you can drag. See "Split panes" above and
      // PANE_KEYS at the top.
      id: 'split-panes',
      enabled: true,
      css: SPLIT_CSS,
      init: initSplit,
    },
    {
      // The project chat is a small box in the bottom-left corner that
      // opens when you click in it or send a message. See "Floating chat" above and
      // CHAT_BOX at the top.
      id: 'floating-chat',
      enabled: true,
      css: FLOAT_CSS,
      init: initFloat,
    },
    {
      // The artifacts chip of a thread ("3 artifacts", or the name of the
      // newest artifact) shows above the chat box. This tweak puts it in
      // the row below the chat box, between the microphone and the model
      // name. The "scroll to bottom" button stays above the chat box.
      // CSS only: the row of the chip becomes as tall as the dock of the
      // chat box, and the chip goes to the bottom of that row.
      id: 'artifact-chip-below',
      enabled: true,
      css: `
${PILL_ROW} {
  top: -48px !important;
  bottom: 0 !important;
  margin-bottom: 0 !important;
  align-items: flex-start !important;
  z-index: 1;
}
${PILL_ROW} [data-testid="thread-page-pill"] {
  position: absolute !important;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  /* Keep clear of the buttons at the left and the model name at the right */
  max-width: calc(100% - 300px);
}
${PILL_ROW} [data-testid="thread-page-pill"] button {
  height: 24px;
  padding-block: 0 !important;
  box-shadow: none !important;
}
/* The message list keeps an empty block (60px) at its end, as space for
   the chip above the chat box. The chip is not there now, so make the
   block small: the last message then shows near the chat box. */
[data-rocksteady-sizer] > div:last-child[style*="height"] {
  height: 20px !important;
}
`,
    },
    {
      // No bold text: regular weight (400) for all text, also for
      // headers, section labels, and markdown bold and headings.
      // Only the sender names of the messages (ME, BOT) stay bold.
      // The setting NO_BOLD (at the top) sets this tweak on or off.
      id: 'no-bold',
      enabled: NO_BOLD,
      css: `
*${strong(8)}, *${strong(8)}::before, *${strong(8)}::after {
  font-weight: 400 !important;
}
${[HUMAN, ASSISTANT].map((row) => nameSel(row).replaceAll('::before', `${strong(9)}::before`)).join(', ')} {
  font-weight: 900 !important;
}
`,
    },
  ];

  // ---- Loader -----------------------------------------------------------
  for (const t of TWEAKS) {
    if (!t.enabled) continue;
    if (t.css) {
      const style = document.createElement('style');
      style.id = `tm-tweak-${t.id}`;
      style.textContent = t.css;
      (document.head || document.documentElement).appendChild(style);
    }
    if (typeof t.init === 'function') t.init();
  }
})();
