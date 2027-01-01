export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks'
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks']

export interface Macros { kcal: number; protein: number; carbs: number; fat: number; fiber: number }
/** Extra nutrients by key. A missing key means unknown, not zero. */
export type Nutrients = Record<string, number>

export interface Profile {
  sex: 'male' | 'female' | null
  birth_year: number | null
  height_cm: number | null
  activity: number
  goal_rate_kg_per_week: number
  protein_g_per_kg: number
  usda_api_key: string | null
}
/** Nutrients per 100 g, or per 100 ml when basis is 'ml'. serving_g is one serving in that unit. */
export interface Food extends Macros {
  id: string; name: string; brand: string | null; barcode: string | null; source: string
  serving_g: number | null; serving_label: string | null
  nutrients?: Nutrients; icon?: string | null; basis?: 'g' | 'ml'
  portion_name?: string | null; portion_count?: number | null
  created_at?: string
}
/** Nutrients are totals for the entry. */
export interface Entry extends Macros {
  id: string; date: string; meal: Meal; name: string; grams: number | null
  source: 'food' | 'quick' | 'recipe' | 'ai'; created_at: string
  /** Local clock time, HH:MM or HH:MM:SS. Older entries have none. */
  eaten_at?: string | null
  nutrients?: Nutrients
}
export interface Recipe {
  id: string; name: string; servings: number
  icon?: string | null; cooked_grams?: number | null; prep_minutes?: number | null; cook_minutes?: number | null
  link?: string | null; description?: string | null; steps?: string[]
  created_at?: string
}
export interface RecipeItem extends Macros { id: string; recipe_id: string; name: string; grams: number | null; nutrients?: Nutrients }
export interface Weight { date: string; kg: number }
export interface Day { date: string; incomplete: boolean; fasting?: boolean }
export interface Target { date: string; kcal: number; protein: number; carbs: number; fat: number }
/** A day total typed by hand; it replaces the food log total. */
export interface DayTotal { date: string; kcal: number; protein: number | null; carbs: number | null; fat: number | null }
export interface Goal {
  id: string; kind: 'lose' | 'maintain' | 'gain'; start_date: string; end_date: string | null
  start_kg: number; target_kg: number | null; percent_per_week: number
}
export type Diet = 'balanced' | 'low_fat' | 'low_carb' | 'keto'
export type ProteinLevel = 'low' | 'moderate' | 'high' | 'extra_high'
export interface DayPlan { kcal: number; protein: number; carbs: number; fat: number }
export interface Program {
  id: string; effective_date: string; diet: Diet; protein_level: ProteinLevel
  settings: Record<string, unknown>; days: DayPlan[] // Monday first
}
export interface Note { date: string; body: string }
export interface BodyMetric { id: string; date: string; metric: string; value: number }
export interface Photo { id: string; date: string; angle: 'front' | 'side' | 'back'; path: string }
export interface Preference { data: Record<string, unknown> }
export interface Favourite { id: string; food_id: string | null; recipe_id: string | null }

export interface Tables {
  profiles: Profile
  foods: Food
  diary_entries: Entry
  recipes: Recipe
  recipe_items: RecipeItem
  weights: Weight
  days: Day
  targets: Target
  day_totals: DayTotal
  goals: Goal
  programs: Program
  notes: Note
  body_metrics: BodyMetric
  photos: Photo
  preferences: Preference
  favourites: Favourite
}
