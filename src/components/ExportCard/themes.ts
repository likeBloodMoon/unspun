import type { ExportThemeId } from '../../types';

export interface ExportThemeConfig {
  id: ExportThemeId;
  name: string;
  tagline: string;
  bg: string;
  surface: string;
  ink: string;
  mutedInk: string;
  accent: string;
  accentSecondary: string;
  border: string;
  isLight: boolean;
  displayFont: string;
  shaderPalette: [string, string, string, string];
}

export const EXPORT_THEMES: Record<ExportThemeId, ExportThemeConfig> = {
  'acid-editorial': {
    id: 'acid-editorial',
    name: 'Acid Editorial',
    tagline: 'Electric chartreuse & Swiss grid',
    bg: '#09090D',
    surface: '#14141D',
    ink: '#F6F7FA',
    mutedInk: '#A3A6B8',
    accent: '#D8FF3E',
    accentSecondary: '#8B5CF6',
    border: 'rgba(216, 255, 62, 0.28)',
    isLight: false,
    displayFont: 'Syne',
    shaderPalette: ['#08080d', '#d8ff3e', '#6d28d9', '#ff2e88'],
  },
  'midnight-vinyl': {
    id: 'midnight-vinyl',
    name: 'Midnight Vinyl',
    tagline: 'Velvet indigo & iridescent grooves',
    bg: '#070919',
    surface: '#111633',
    ink: '#F8F6FF',
    mutedInk: '#A7B1D6',
    accent: '#FF7AC6',
    accentSecondary: '#38BDF8',
    border: 'rgba(255, 122, 198, 0.28)',
    isLight: false,
    displayFont: 'Instrument Serif',
    shaderPalette: ['#060818', '#ff7ac6', '#2563eb', '#06b6d4'],
  },
  'paper-zine': {
    id: 'paper-zine',
    name: 'Paper Zine',
    tagline: 'Archival cream & vermilion risograph',
    bg: '#F4EFE6',
    surface: '#EAE2D3',
    ink: '#151519',
    mutedInk: '#59554E',
    accent: '#E63B2E',
    accentSecondary: '#1B3B6F',
    border: 'rgba(21, 21, 25, 0.22)',
    isLight: true,
    displayFont: 'Syne',
    shaderPalette: ['#1c1410', '#f4efe6', '#e63b2e', '#1b3b6f'],
  },
  'brutalist-mono': {
    id: 'brutalist-mono',
    name: 'Brutalist Mono',
    tagline: 'Stark bone, carbon & razor lines',
    bg: '#0C0C0E',
    surface: '#16161A',
    ink: '#F4F4F0',
    mutedInk: '#9999A1',
    accent: '#F4F4F0',
    accentSecondary: '#73737C',
    border: 'rgba(244, 244, 240, 0.35)',
    isLight: false,
    displayFont: 'JetBrains Mono',
    shaderPalette: ['#09090b', '#e4e4e7', '#27272a', '#52525b'],
  },
};

export const THEME_LIST: ExportThemeConfig[] = [
  EXPORT_THEMES['acid-editorial'],
  EXPORT_THEMES['midnight-vinyl'],
  EXPORT_THEMES['paper-zine'],
  EXPORT_THEMES['brutalist-mono'],
];
