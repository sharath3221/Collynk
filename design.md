---
name: Campus Connect
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f4'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#464554'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f0f1f1'
  outline: '#767586'
  outline-variant: '#c7c4d7'
  surface-tint: '#494bd6'
  primary: '#4648d4'
  on-primary: '#ffffff'
  primary-container: '#6063ee'
  on-primary-container: '#fffbff'
  inverse-primary: '#c0c1ff'
  secondary: '#6b38d4'
  on-secondary: '#ffffff'
  secondary-container: '#8455ef'
  on-secondary-container: '#fffbff'
  tertiary: '#00628d'
  on-tertiary: '#ffffff'
  tertiary-container: '#007cb1'
  on-tertiary-container: '#fcfcff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c0c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2f2ebe'
  secondary-fixed: '#e9ddff'
  secondary-fixed-dim: '#d0bcff'
  on-secondary-fixed: '#23005c'
  on-secondary-fixed-variant: '#5516be'
  tertiary-fixed: '#c9e6ff'
  tertiary-fixed-dim: '#89ceff'
  on-tertiary-fixed: '#001e2f'
  on-tertiary-fixed-variant: '#004c6e'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 20px
  stack-gap-lg: 24px
  stack-gap-md: 16px
  stack-gap-sm: 8px
  grid-columns: '4'
  grid-gutter: 16px
---

## Brand & Style
The design system is engineered for a demographic that values digital fluidity and high-aesthetic social environments. The personality is **hyper-modern, optimistic, and interconnected**, blending the organizational clarity of Notion with the vibrant, social energy of Discord and the immersive visual depth of Spotify.

The aesthetic direction is **Refined Glassmorphism**. It utilizes multi-layered translucency, vibrant background blurs, and organic depth to create a sense of digital "airiness." The goal is to evoke a "smart-social" emotional response: a space that feels professional enough for networking but vibrant enough for daily campus life. The UI avoids heavy solid containers in favor of light-refracting surfaces that feel premium and tactile.

## Colors
The palette is built on a "Vibrant Indigo" foundation. The primary colors (Indigo and Purple) are used for high-action areas and brand moments, while Sky Blue serves as an accent for informational states and secondary highlights.

- **Backgrounds:** Use pure white (#FFFFFF) for the base canvas, but rely on subtle gradient meshes in the background (10-15% opacity) to provide color bleeding through glass surfaces.
- **Glass Surfaces:** Elements should use a semi-transparent white with a high backdrop-blur (20px-40px).
- **Gradients:** Apply a linear 135° gradient from Indigo to Purple for primary actions. Use Sky Blue for specialized status indicators (e.g., "Online" or "Verified").

## Typography
This design system uses **Inter** exclusively to achieve a systematic, neutral, yet premium look. The hierarchy is driven by significant weight contrasts.

- **Headlines:** Should be tight and impactful. Use "Display" sizes for welcome screens and profile headers.
- **Body:** Focused on readability with generous line heights. 
- **Subheadings:** Use Medium (500) or Semi-Bold (600) weights to differentiate from body text without needing larger font sizes.
- **Labels:** Small labels and tags should use slightly increased letter spacing and higher weights for immediate legibility at small sizes.

## Layout & Spacing
The layout follows a **Fluid Mobile-First** philosophy. Since this is a social application, content is prioritized through a vertical stack of high-radius containers.

- **Margins:** Standardize on a 20px side margin for mobile to allow glass effects to breathe.
- **Grids:** Use a 4-column layout for internal card components (like interest chips or member grids).
- **Rhythm:** Use an 8px base grid. Components should be separated by 16px (medium gap) or 24px (large gap) to maintain the clean, "uncluttered" vibe of the brand.

## Elevation & Depth
Depth is created through **Stacking and Blurring** rather than traditional heavy drop shadows.

- **Level 1 (Base):** Pure white background or subtle gradient mesh.
- **Level 2 (Cards):** Glassmorphic surfaces with a 1px white border (20% opacity) to define the edge. Backdrop-blur should be at least 24px.
- **Level 3 (Floating Actions):** Use "Ambient Shadows"—very large blur radius (30px+), low opacity (10%), and tinted with the primary Indigo color.
- **Interactive States:** When a card is pressed, it should scale down slightly (0.98x) and increase its shadow spread to simulate physical depression into a soft surface.

## Shapes
The design system adopts an **Ultra-Rounded** language inspired by modern iOS interfaces. 

- **Primary Containers:** Large cards and modals must use a minimum radius of 24px, with 32px being the standard for full-width feed items.
- **Interactive Elements:** Buttons use a "Squircle" approach (16px) or full pill-shape for chips. 
- **Consistency:** Avoid sharp corners entirely. Even input fields and secondary UI elements should maintain a minimum 12px radius to preserve the friendly, approachable brand voice.

## Components
- **Glassmorphism Cards:** Use `surface-glass` with a subtle inner glow (top-left 1px highlight). They should feel like physical frosted glass tiles.
- **Buttons:** Primary buttons use the Indigo-to-Purple gradient. They should have a subtle "lift" shadow. Text inside is always white and Semi-Bold.
- **Modern Avatars:** Profile pictures are circular with a 3px offset "Status Ring." The ring color indicates activity: Sky Blue (Online), Purple (In-Study), or Grey (Offline).
- **Interest Chips:** Semi-transparent Sky Blue or Indigo backgrounds (15% opacity) with matching saturated text color. Fully rounded (pill) corners.
- **Bottom Navigation:** A floating glass bar with a high backdrop blur. Icons should be "Dual-tone" (outline when inactive, solid gradient when active).
- **Input Fields:** Soft grey backgrounds (#F3F4F6) that transition to a 2px Indigo border on focus. Large 16px corner radius.
- **Activity Feed:** Use "Notion-style" minimalist iconography paired with high-quality, rounded imagery for a premium editorial feel.
