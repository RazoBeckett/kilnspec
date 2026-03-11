# KilnSpec Design Language

**Philosophy:** Brutalist, typographic, technical. The UI should feel like a specification document that gained consciousness. Not a dashboard, not a SaaS product, not an AI toy. A professional instrument. Raw input goes in, hardened output comes out. The design reflects that transformation.

---

## The Metaphor

A kiln is industrial. It is hot, precise, and permanent. What comes out of a kiln cannot be undone. The design should carry that weight. Nothing decorative. Nothing soft. Every element earns its place.

The product is also fundamentally a document tool — it produces a spec. So the aesthetic borrows from technical documentation, blueprint paper, foundry signage, and monospaced type that means business.

---

## Colors

```
--bg-primary:        #f5f1e8    Warm raw paper. Unbleached parchment.
--bg-inverted:       #111111    Near-pure black. Used for inverted sections.
--bg-code:           #1a1a1a    Slightly softer black for code/terminal areas.

--text-primary:      #111111    Near-pure black. Maximum contrast.
--text-inverted:     #f5f1e8    Warm cream on dark backgrounds.
--text-muted:        #777777    Secondary info. Timestamps. Labels.
--text-code:         #e8e4db    Slightly warm off-white inside dark code areas.

--accent:            #c4390a    Kiln fire. Deep burnt orange-red.
                                Use sparingly. Active states, running indicators,
                                critical warnings. This is the heat.
--accent-hover:      #a32e08    Darker on hover.
--accent-warm:       #e8824a    Cooled ember. Softer highlight backgrounds,
                                warning states, non-critical emphasis.

--border-strong:     #111111    2px. Cards, sections, primary dividers.
--border-subtle:     #ccc9be    1px. Internal dividers, input fields at rest.
--border-focus:      #c4390a    Accent border on focused inputs.
```

### Color Rules

- Cream background is default. Always.
- Black inverted sections for high-impact moments: navbar, hero, final output reveal.
- Orange-red (`--accent`) is reserved for exactly two things: the running/active state of an agent, and primary CTA buttons. Nothing else.
- Green does not exist in this palette. KilnSpec is not a growth hacking tool.
- No gradients. No shadows except a hard 2px offset on interactive cards if needed.

---

## Typography

### Typefaces

```
Display:   "Barlow Condensed"  weight 900, all caps
           For hero headlines, section titles, agent names.
           Dramatic, condensed, industrial. Like foundry signage.
           Import: Google Fonts — Barlow Condensed 900

Body/UI:   "IBM Plex Mono"     weight 400 and 500
           For ALL body text, labels, UI copy, descriptions.
           Everything in KilnSpec is technical. Mono reinforces that.
           It makes the interface feel like a spec document, not marketing.
           Import: Google Fonts — IBM Plex Mono 400, 500

Numbers:   "IBM Plex Mono"     weight 700
           Stats, counters, timestamps, token counts. Always mono.
```

### Why All Mono for Body

Most tools use a sans-serif for UI and monospace only for code. KilnSpec flips this. Because the product IS technical. Developers are the users. The output is a specification document. Mono everywhere signals that this tool is serious and technical, not consumer-friendly fluff. It is the single most distinctive typographic choice and it is completely on-brand.

### Scale

```
--text-display:    clamp(4rem, 8vw, 7rem)    Hero. Near-full viewport.
--text-headline:   2.25rem / 36px            Section titles.
--text-title:      1.25rem / 20px            Card titles, agent names.
--text-body:       0.875rem / 14px           Standard body, labels.
--text-small:      0.75rem / 12px            Timestamps, muted info, meta.
--text-micro:      0.625rem / 10px           Status badges, version tags.
```

### Letter Spacing

```
Display headlines:     tracking-widest or letter-spacing: 0.08em
Section titles:        tracking-wide or letter-spacing: 0.04em
Body (mono):           tracking-normal — mono handles its own spacing
Uppercase labels:      tracking-widest always
```

### Usage Rules

- Headlines are always uppercase, always Barlow Condensed 900
- Never mix font weights within a single label or button
- Size contrast is the hierarchy. A 72px headline next to 12px muted text is correct
- Avoid center alignment except for major display moments. Left-align everything functional

---

## Spacing & Layout

```
Base unit: 4px

--space-1:    4px
--space-2:    8px
--space-3:    12px
--space-4:    16px
--space-6:    24px
--space-8:    32px
--space-12:   48px
--space-16:   64px
--space-24:   96px
```

### Layout Rules

- Generous padding inside cards and sections: minimum 24px, typical 32px
- Column gutters: 24px
- Section breaks via spacing and borders, not background color alone (on cream sections)
- Content max-width: 1440px with 48px side margins on desktop
- Three-panel layout for the main app: left 240px fixed, center flex, right 360px fixed

---

## Borders

- Primary card border: `2px solid #111111` — no exceptions
- Inputs at rest: `2px solid #ccc9be`
- Inputs focused: `2px solid #c4390a`
- Section dividers: `1px solid #111111`
- No border-radius anywhere on primary UI. `border-radius: 0` is the default.
- Status indicator squares: 8px × 8px solid squares, not circles

---

## Component Patterns

### Cards

```css
border: 2px solid #111111;
background: #f5f1e8;
padding: 24px 32px;
border-radius: 0;
```

Agent cards in active/running state invert:
```css
background: #111111;
color: #f5f1e8;
border-color: #c4390a;    /* accent border when hot */
```

### Buttons

**Primary (CTA):**
```css
background: #c4390a;
color: #f5f1e8;
border: 2px solid #c4390a;
border-radius: 0;
padding: 12px 24px;
font-family: 'IBM Plex Mono';
font-weight: 500;
text-transform: uppercase;
letter-spacing: 0.06em;

hover:
  background: #a32e08;
  border-color: #a32e08;
```

**Secondary:**
```css
background: transparent;
color: #111111;
border: 2px solid #111111;
border-radius: 0;
padding: 12px 24px;
font-family: 'IBM Plex Mono';
font-weight: 500;
text-transform: uppercase;
letter-spacing: 0.06em;

hover:
  background: #111111;
  color: #f5f1e8;
```

**Inverted (on dark sections):**
```css
background: #f5f1e8;
color: #111111;
border: 2px solid #f5f1e8;

hover:
  background: transparent;
  color: #f5f1e8;
```

**Ghost/Destructive:**
```css
background: transparent;
color: #777777;
border: 2px solid #ccc9be;

hover:
  border-color: #c4390a;
  color: #c4390a;
```

### Inputs and Forms

```css
border: 2px solid #ccc9be;
border-radius: 0;
background: #f5f1e8;
padding: 10px 14px;
font-family: 'IBM Plex Mono';
font-size: 14px;
color: #111111;
outline: none;

:focus
  border-color: #c4390a;

::placeholder
  color: #777777;
```

No floating labels. No animated placeholders. Label above, input below. Always.

### Agent Status Indicators

Left panel. Each agent gets one row.

```
[ ■ ] FEASIBILITY ANALYST          IDLE
[ ■ ] ARCHITECTURE PLANNER         IDLE
[ ■ ] RISK ANALYST                 IDLE
[ ■ ] EXECUTION PLANNER            IDLE
```

The square `■` is 8×8px. Color states:

```
Idle:         #ccc9be    Gray square. Dormant.
Running:      #c4390a    Orange-red square. Pulsing animation. Hot.
Complete:     #111111    Black square. Solid. Done.
Needs Input:  #e8824a    Warm orange. Waiting.
Failed:       #c4390a    Accent red, no pulse. Error.
```

Agent name: Barlow Condensed 700 uppercase, 13px  
Status text: IBM Plex Mono 400, 11px, `--text-muted`

### Chat Messages

**User messages:**
```
Right-aligned, or left-aligned with "YOU" label in muted mono above.
Background: #111111
Color: #f5f1e8
Padding: 16px 20px
Border: none
Border-radius: 0
```

**Orchestrator messages:**
```
Left-aligned with "KILNSPEC" label in muted mono above.
Background: transparent
Border-left: 3px solid #111111
Padding-left: 16px
Color: #111111
```

**Agent output messages (emitted inline when orchestrator relays findings):**
```
Background: #f0ede3  (slightly darker cream, distinct from main bg)
Border: 2px solid #111111
Border-left: 4px solid #c4390a
Padding: 16px 20px
Label above: "FEASIBILITY ANALYST" in Barlow Condensed, muted, small
```

### json-render Components in Chat

All rendered inline in the message feed. Square corners, 2px border, cream bg.

**ChoiceCard:**
- Title in Barlow Condensed 700 uppercase
- Options as full-width buttons, stacked vertically
- Unselected: secondary button style
- Selected: primary (filled black) style, stays selected

**FormCard:**
- Title in Barlow Condensed 700
- Fields use standard input style
- Submit: primary CTA button, full width

**ConfirmCard:**
- Inverted background (#111111)
- Message in IBM Plex Mono
- Two buttons side by side: confirm (accent) + cancel (ghost inverted)

**SummaryCard:**
- Cream background, 2px border
- Sections as a definition list: label left in muted mono, value right in regular mono
- Full horizontal rule between sections

**AgentStatusCard:**
- Compact. Single line. Square color indicator + agent name + status.
- Appears and disappears as agents run. Not persisted in chat history visually.

### Navigation

Minimal. Fixed top bar.

```
[ KILNSPEC ]                          [ Dashboard ]  [ Settings ]  [ Avatar ]
```

- Logo: Barlow Condensed 900, 18px, uppercase
- Links: IBM Plex Mono 400, 13px, with underline on hover
- Border-bottom: 2px solid #111111
- Background: #f5f1e8 (cream, same as page)
- Height: 56px

On the app page (blueprint session), the nav shrinks further. Just logo + avatar. Nothing competes with the three-panel workspace.

### Right Panel (Document Preview)

The PRD being built. Should feel like paper inside a frame.

```
Background: #ffffff    Pure white. Slightly warmer than the page.
            Differentiates the document from the UI.
Border-left: 2px solid #111111
Padding: 32px 40px
Font: IBM Plex Mono for body, Barlow Condensed for h1/h2
```

Section headers inside the document use Barlow Condensed 700 uppercase.  
Body paragraphs use IBM Plex Mono 14px at comfortable line-height (1.7).  
Code blocks inside the PRD: `#1a1a1a` background, `#e8e4db` text, monospace.

Export button: top of right panel, pinned. Secondary style until document is complete, then switches to primary (accent orange-red).

---

## Motion

Minimal. Purposeful. Never decorative.

- Agent status square pulse (running state): `opacity 0.4s ease-in-out` alternating, not a spinner
- Chat message entry: `translateY(8px) opacity 0` to `translateY(0) opacity 1` over `200ms ease-out`
- PRD section reveal: each section fades in as it streams, `150ms ease-out`
- Panel transitions: none. Panels are fixed. They do not animate open/closed.
- No page transitions. No loading skeletons with shimmer. A simple `opacity: 0.5` on loading content.

The interface does not perform for the user. It works.

---

## Do's

- Use Barlow Condensed 900 uppercase for anything that needs to command attention
- Put everything technical in mono — timestamps, tokens, agent names, status labels
- Use the orange-red accent only for heat: active agents, primary CTA, critical warnings
- Make buttons fill their full width inside constrained containers
- Use strong borders to separate, not color
- Left-align everything functional
- Embrace empty right panel, empty file directory at session start — emptiness is intentional, not a bug

## Don'ts

- No rounded corners anywhere in the primary interface
- No gradients, no box shadows with blur (hard offset shadows only if needed)
- No icons unless purely functional with zero decorative intent
- No color-only differentiation for interactive elements — always pair with border or text change
- No animation on the structural layout
- No use of orange-red for anything non-critical
- Never center-align UI elements (only landing page display moments)
- No Inter, no Roboto, no system UI fonts
- Do not use color to communicate hierarchy — use size, weight, and spacing instead

---

## Landing Page Special Rules

The landing page is the one place the design can breathe more dramatically.

- Hero headline: Barlow Condensed 900, clamp(4rem, 8vw, 7rem), uppercase, full bleed
- Subheadline: IBM Plex Mono, 16px, muted, max-width 520px
- CTA: Single button, accent orange-red, centered below headline
- Alternating sections: cream and inverted black — maximum 2 inverted sections
- No hero image or illustration — the typography IS the hero

---

## Tailwind Config Reference

```js
theme: {
  extend: {
    colors: {
      bg: {
        primary: '#f5f1e8',
        inverted: '#111111',
        code: '#1a1a1a',
      },
      text: {
        primary: '#111111',
        inverted: '#f5f1e8',
        muted: '#777777',
        code: '#e8e4db',
      },
      accent: {
        DEFAULT: '#c4390a',
        hover: '#a32e08',
        warm: '#e8824a',
      },
      border: {
        strong: '#111111',
        subtle: '#ccc9be',
        focus: '#c4390a',
      },
    },
    fontFamily: {
      display: ['Barlow Condensed', 'sans-serif'],
      mono: ['IBM Plex Mono', 'monospace'],
    },
    fontWeight: {
      black: '900',
    },
    borderRadius: {
      DEFAULT: '0',
      none: '0',
    },
  },
}
```

---

## The One Thing Someone Remembers

They open KilnSpec for the first time and realize everything — every label, every description, every button, every chat message — is in monospace. It looks like a terminal product that grew a UI. It looks like the output it produces. That is the unforgettable detail. The UI is already a spec. The PRD it generates looks right at home.
