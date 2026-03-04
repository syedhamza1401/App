// Classic Printers - Elegant Theme
// Deep Navy Blue + Gold Accent Color Scheme

export const Colors = {
  // Primary Colors
  primary: '#1a237e',        // Deep Navy Blue
  primaryLight: '#534bae',   // Lighter Navy
  primaryDark: '#000051',    // Darker Navy
  
  // Accent Colors  
  accent: '#d4af37',         // Classic Gold
  accentLight: '#ffdf6b',    // Light Gold
  accentDark: '#9f7f0a',     // Dark Gold
  
  // Semantic Colors
  success: '#2e7d32',        // Emerald Green
  successLight: '#60ad5e',
  warning: '#f57c00',        // Amber
  warningLight: '#ff9800',
  error: '#c62828',          // Deep Red
  errorLight: '#ef5350',
  info: '#1976d2',           // Blue
  
  // Neutral Colors
  white: '#ffffff',
  background: '#f5f7fa',     // Soft off-white
  backgroundDark: '#e8eaf0',
  surface: '#ffffff',
  
  // Text Colors
  textPrimary: '#1a1a1a',
  textSecondary: '#5f6368',
  textTertiary: '#9e9e9e',
  textLight: '#ffffff',
  
  // Border & Divider
  border: '#e0e0e0',
  borderLight: '#f0f0f0',
  divider: '#e8e8e8',
  
  // Shadows
  shadow: 'rgba(26, 35, 126, 0.1)',
  shadowDark: 'rgba(26, 35, 126, 0.2)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  round: 999,
};

export const Typography = {
  // Headings
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 28,
    fontWeight: '700' as const,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 24,
    fontWeight: '600' as const,
    lineHeight: 32,
  },
  h4: {
    fontSize: 20,
    fontWeight: '600' as const,
    lineHeight: 28,
  },
  h5: {
    fontSize: 18,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  
  // Body Text
  body1: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  body2: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  
  // Small Text
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },
  overline: {
    fontSize: 10,
    fontWeight: '600' as const,
    lineHeight: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
  },
  
  // Button Text
  button: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 24,
    letterSpacing: 0.5,
  },
};

export const Shadows = {
  sm: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: Colors.shadowDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 8,
  },
};

// Product Type Colors
export const ProductColors = {
  wedding_cards: '#e91e63',    // Pink
  visiting_cards: '#00bcd4',   // Cyan
  bill_books: '#4caf50',       // Green
  other: '#9c27b0',            // Purple
};
