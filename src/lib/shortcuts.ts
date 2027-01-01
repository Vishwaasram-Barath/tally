import { EMPTY_LAYOUT, type Layout } from './layout'

export const SHORTCUTS = [
  { id: 'search', title: 'Search' }, { id: 'barcode', title: 'Barcode' }, { id: 'ai', title: 'AI' }, { id: 'weight', title: 'Weight' },
  { id: 'recipes', title: 'Recipes' }, { id: 'quick', title: 'Quick Add' }, { id: 'photos', title: 'Photos' }, { id: 'metrics', title: 'Metrics' },
] as const
export type ShortcutId = (typeof SHORTCUTS)[number]['id']
export interface Toolbar { layout: Layout; style: 'labels' | 'icons'; colour: 'plain' | 'kcal' | 'protein' | 'carbs' }
export const DEFAULT_TOOLBAR: Toolbar = { layout: EMPTY_LAYOUT, style: 'labels', colour: 'plain' }
