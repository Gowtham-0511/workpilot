---
name: Workpilot Task Catalog
description: Scoped documentation of the task catalog within the existing Systech application.
colors:
  primary: "var(--primary)"
  primary-foreground: "var(--primary-foreground)"
  background: "var(--background)"
  foreground: "var(--foreground)"
  card: "var(--card)"
  muted: "var(--muted)"
  muted-foreground: "var(--muted-foreground)"
  secondary: "var(--secondary)"
  secondary-foreground: "var(--secondary-foreground)"
  border: "var(--border)"
  input: "var(--input)"
  ring: "var(--ring)"
  destructive: "var(--destructive)"
typography:
  headline:
    fontFamily: "var(--font-geist-sans), sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "32px"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "var(--font-geist-sans), sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: "26px"
  body:
    fontFamily: "var(--font-geist-sans), sans-serif"
    fontSize: "14px"
    lineHeight: "22px"
  control:
    fontSize: "13px"
  label:
    fontSize: "12px"
    lineHeight: "20px"
rounded:
  control: "6px"
  button: "var(--radius)"
  card: "12px"
spacing:
  small: "8px"
  control: "12px"
  related: "16px"
  grid: "20px"
  section: "24px"
  note: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.button}"
    height: "32px"
    padding: "0 10px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.button}"
    height: "32px"
  button-ghost:
    textColor: "{colors.foreground}"
    height: "28px"
  catalog-search:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "8px 12px 8px 38px"
  task-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.card}"
    padding: "24px"
  billing-tag:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    height: "20px"
---

# Design System: Workpilot Task Catalog

## Overview

**Creative North Star: "Achromatic ledger within Systech"**

This records the implemented task catalog, not a replacement identity for Workpilot. Professional, clear operational information lives inside the existing application shell. Spacious cards expose reusable activities and their billing rules without introducing decorative imagery.

Taste direction: `achromatic-ledger`, seed `113771349`. Systech brand blue and gently rounded task cards are intentional exceptions to that direction. Existing application typography, navigation and theme remain authoritative outside this surface.

**Key Characteristics:**
- Quiet semantic surfaces in both themes.
- Spacious task cards with paired billing and default definitions.
- Compact summaries and explicit project actions.

## Colors

The frontmatter binds directly to the existing semantic CSS variables in `src/app/globals.css`; its light and dark OKLCH definitions remain the source of truth.

### Primary

Systech blue marks the create action, active status dot and keyboard focus. Destructive actions use the existing destructive semantic color with explicit action text.

### Neutral

Background and card surfaces separate workspace from content. Foreground carries titles and values; muted foreground carries descriptions and field labels. Border and input tokens delineate surfaces and controls. Secondary surfaces identify selected controls and table tags.

**The Theme Continuity Rule.** Use semantic variables so the same catalog works in light and dark themes; do not replace the application's palette with literal ledger colors.

## Typography

The catalog inherits Geist Sans from the application. Headline, title, body, control and label roles are captured in the frontmatter. Task titles and descriptions wrap rather than truncate. Counts use tabular numerals. The page headline is compact, not a marketing display heading.

## Layout

The existing shell owns page width and navigation. Within it, the catalog orders header actions, clickable totals, search and filters, results controls, collection and billing guidance. Cards use three equal columns, two at viewport widths up to 1200px, and one up to 640px. Desktop gaps use the grid token; mobile gaps use the related token. Card padding reduces to the grid token on mobile.

The toolbar wraps at the tablet breakpoint. On mobile, filters collapse behind an explicit toggle, header actions fill the width, and principal controls and footer actions grow to 44px minimum height. Cards retain two definition columns and wrap footer actions. The alternate table remains available for comparison. Guidance has an 80ch maximum width.

## Elevation & Depth

Catalog cards are flat: a one-pixel semantic border and surface color provide separation, without decorative shadows or hover lift. Existing ShadCN dialogs and menus retain their own shared component treatments. The catalog adds no entrance animation; shared theme transitions respect reduced motion.

## Shapes

Task cards, empty states and the table frame use the card radius. Search, native selects and the view switch use the control radius. Shared buttons retain their existing component radius. The card-radius exception is local to this catalog and does not redefine the global radius.

## Components

### Buttons

One primary create action anchors the header alongside an outline export action. Ghost project and edit controls sit in card footers; overflow menus hold secondary task operations. Disabled states prevent repeated pending actions. Keyboard focus uses a two-pixel ring outline with three-pixel offset within the catalog.

### Task cards

Each article exposes its title, textual activity status, description, paired billing/default definitions and shared-project footer. The footer rests at the card bottom with a separator. Color supplements the written status. Cards themselves are not misleading clickable containers.

### Inputs and filters

Search has a visible search icon and accessible name. Native selectors filter activity, billing and defaults; an explicit reset clears filtering. Result counts announce updates. The card/table switch exposes pressed state.

### Tags

The comparison table uses shared ShadCN badges for billing, activity and optional default status. The card view instead uses plain definition text and a small status dot.

### Dialogs and feedback

Shared dialogs support focused create/edit, linked-project inspection and removal confirmation. Labels, field errors and pending text remain explicit. Error banners announce alerts; success banners announce status. Distinct empty-catalog and no-match states provide appropriate recovery actions.

### Loading

The task route skeleton reuses the catalog header, grid, card, metadata and footer classes. It announces loading once while hiding decorative placeholders from assistive technology.

## Do's and Don'ts

### Do:
- Do preserve the existing shell, Systech identity and semantic light/dark themes.
- Do expose billing, default inclusion and project usage together in each task card.
- Do retain meaningful keyboard focus, textual status and explicit loading, empty and error states.

### Don't:
- Don't apply this scoped card layout as a global redesign mandate.
- Don't introduce decorative imagery or page entrance motion into the catalog.
- Don't substitute fabricated totals for authorized task data.
