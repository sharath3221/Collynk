/**
 * Campus Connect Design Tokens
 *
 * Single source of truth for all design constants.
 * Use these instead of hardcoding values in screen files.
 */

// ─── Brand ───────────────────────────────────────────────
export const Brand = {
  name: 'Collynk',
  tagline: 'Talk. Connect. Grow.',
  taglines: [
    'Talk. Connect. Grow.',
    'Meet students. Share ideas. Build together.',
    'Your campus network, beyond your campus.',
    'Connect with students. Discover opportunities. Build your future.',
  ],
} as const;

// ─── Colors (raw hex for non-Tailwind contexts) ──────────
export const Colors = {
  primary: '#4648d4',
  primaryLight: '#6063ee',
  primaryDark: '#2f2ebe',
  secondary: '#6b38d4',
  secondaryLight: '#8455ef',
  accent: '#00628d',
  accentLight: '#007cb1',

  success: '#22c55e',
  successLight: '#dcfce7',
  warning: '#f59e0b',
  warningLight: '#fef3c7',
  error: '#ba1a1a',
  errorLight: '#ffdad6',

  // Neutrals (light mode)
  white: '#ffffff',
  black: '#000000',
  surface: '#f9f9f9',
  onSurface: '#1a1c1c',
  onSurfaceVariant: '#464554',
  outline: '#767586',
  outlineVariant: '#c7c4d7',

  // Gradients
  gradientPrimary: ['#4648d4', '#6b38d4'] as const,
  gradientAccent: ['#4648d4', '#007cb1'] as const,
  gradientWarm: ['#f59e0b', '#ef4444'] as const,
  gradientSuccess: ['#22c55e', '#16a34a'] as const,
} as const;

// ─── Spacing (8px base grid) ─────────────────────────────
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
  screenPadding: 20,
  cardPadding: 20,
  sectionGap: 24,
} as const;

// ─── Border Radius ───────────────────────────────────────
export const Radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
} as const;

// ─── Shadows ─────────────────────────────────────────────
export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  xl: {
    shadowColor: '#4648d4',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  // Ambient tinted shadow for floating elements
  ambient: {
    shadowColor: '#4648d4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 10,
  },
} as const;

// ─── Animation ───────────────────────────────────────────
export const Animation = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: {
    damping: 15,
    stiffness: 150,
    mass: 0.5,
  },
  springBouncy: {
    damping: 10,
    stiffness: 200,
    mass: 0.4,
  },
  pressScale: 0.96,
  cardPressScale: 0.98,
} as const;

// ─── Typography ──────────────────────────────────────────
export const Typography = {
  hero: { fontSize: 36, fontWeight: '800' as const, lineHeight: 44, letterSpacing: -0.5 },
  h1: { fontSize: 30, fontWeight: '700' as const, lineHeight: 38, letterSpacing: -0.3 },
  h2: { fontSize: 24, fontWeight: '700' as const, lineHeight: 32 },
  h3: { fontSize: 20, fontWeight: '600' as const, lineHeight: 28 },
  bodyLg: { fontSize: 18, fontWeight: '400' as const, lineHeight: 26 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  bodySm: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20, letterSpacing: 0.5 },
  labelSm: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  caption: { fontSize: 11, fontWeight: '500' as const, lineHeight: 14, letterSpacing: 0.5 },
} as const;

// ─── Quick Action Icons ──────────────────────────────────
export const QuickActions = [
  { id: 'voice', label: 'Voice Match', icon: 'headset' as const, emoji: '🎙', gradient: ['#4648d4', '#6b38d4'] },
  { id: 'video', label: 'Video Match', icon: 'videocam' as const, emoji: '📹', gradient: ['#6b38d4', '#8455ef'] },
  { id: 'students', label: 'Find Students', icon: 'people' as const, emoji: '👥', gradient: ['#00628d', '#007cb1'] },
  { id: 'projects', label: 'Projects', icon: 'rocket-launch' as const, emoji: '💡', gradient: ['#f59e0b', '#ef4444'] },
  { id: 'events', label: 'Events', icon: 'celebration' as const, emoji: '🎉', gradient: ['#22c55e', '#16a34a'] },
  { id: 'challenges', label: 'Challenges', icon: 'emoji-events' as const, emoji: '🏆', gradient: ['#4648d4', '#00628d'] },
] as const;

// ─── Badge Definitions ───────────────────────────────────
export const BadgeDefinitions = [
  { id: 'first_talk', name: 'First Talk', icon: 'mic' as const, emoji: '🏅' },
  { id: '10_conversations', name: '10 Conversations', icon: 'forum' as const, emoji: '💬' },
  { id: 'campus_connector', name: 'Campus Connector', icon: 'group' as const, emoji: '🤝' },
  { id: 'project_builder', name: 'Project Builder', icon: 'build' as const, emoji: '🔨' },
  { id: 'event_explorer', name: 'Event Explorer', icon: 'explore' as const, emoji: '🎯' },
  { id: '7_day_streak', name: '7 Day Streak', icon: 'local-fire-department' as const, emoji: '🔥' },
] as const;

// ─── XP Config ───────────────────────────────────────────
export const XPConfig = {
  conversationComplete: 10,
  dailyChallenge: 20,
  weekStreak: 50,
  levelMultiplier: 1000, // XP needed per level
} as const;
