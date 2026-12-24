export type MealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface DietEvalInput {
  recipe_name: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  ingredients?: Array<{ name: string }>;
}

/**
 * Evaluates whether a recipe matches the user's selected dietary preference.
 * Mirrors the dietary classification logic used on the recipe detail page.
 */
export function matchesDietaryPreference(
  recipe: DietEvalInput,
  preference?: string
): boolean {
  if (!preference || preference === 'None' || preference === 'All') {
    return true;
  }

  const ingNames = (recipe.ingredients || []).map((i) => i.name.toLowerCase());
  const titleLower = (recipe.recipe_name || '').toLowerCase();

  const hasMeat =
    ingNames.some(
      (i) =>
        i.includes('chicken') ||
        i.includes('meat') ||
        i.includes('fish') ||
        i.includes('pork') ||
        i.includes('beef') ||
        i.includes('mutton') ||
        i.includes('lamb') ||
        i.includes('prawn') ||
        i.includes('egg')
    ) ||
    titleLower.includes('chicken') ||
    titleLower.includes('fish') ||
    titleLower.includes('egg') ||
    titleLower.includes('mutton');

  const hasEgg =
    ingNames.some((i) => i.includes('egg')) || titleLower.includes('egg');

  const hasDairy =
    ingNames.some(
      (i) =>
        i.includes('milk') ||
        i.includes('cream') ||
        i.includes('cheese') ||
        i.includes('paneer') ||
        i.includes('butter') ||
        i.includes('ghee') ||
        i.includes('curd') ||
        i.includes('yogurt')
    ) ||
    titleLower.includes('paneer') ||
    titleLower.includes('butter') ||
    titleLower.includes('kheer');

  const hasGluten =
    ingNames.some(
      (i) =>
        i.includes('wheat') ||
        i.includes('flour') ||
        i.includes('maida') ||
        i.includes('bread') ||
        i.includes('pav') ||
        i.includes('roti') ||
        i.includes('naan') ||
        i.includes('paratha') ||
        i.includes('pasta') ||
        i.includes('sooji') ||
        i.includes('rava')
    ) ||
    titleLower.includes('paratha') ||
    titleLower.includes('pav') ||
    titleLower.includes('rava') ||
    titleLower.includes('sooji');

  switch (preference) {
    case 'Vegetarian':
      return !hasMeat;
    case 'Vegan':
      return !hasMeat && !hasEgg && !hasDairy;
    case 'Gluten-Free':
      return !hasGluten;
    case 'Healthy':
      return (recipe.calories || 0) <= 450 || (recipe.protein || 0) >= 12;
    default:
      return true;
  }
}

/**
 * Returns the active meal context based on local hour of day.
 */
export function getMealContextForHour(hour: number): {
  greeting: string;
  mealSlot: MealSlot;
  promptSubtitle: string;
} {
  if (hour >= 5 && hour < 11) {
    return {
      greeting: 'Good Morning',
      mealSlot: 'Breakfast',
      promptSubtitle: 'Start your day with quick, nourishing breakfast ideas tailored to your kitchen.',
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      greeting: 'Good Afternoon',
      mealSlot: 'Lunch',
      promptSubtitle: 'Midday meals matched to the ingredients you already have on hand.',
    };
  }
  if (hour >= 16 && hour < 22) {
    return {
      greeting: 'Good Evening',
      mealSlot: 'Dinner',
      promptSubtitle: 'Fresh dinner suggestions ready to cook tonight without an extra grocery run.',
    };
  }
  return {
    greeting: 'Late Night',
    mealSlot: 'Snack',
    promptSubtitle: 'Light, fast recipes you can whip up in minutes from your kitchen.',
  };
}

/**
 * Scores a recipe for contextual relevance to the current meal slot.
 */
export function scoreRecipeForMealSlot(
  recipe: {
    category: string;
    recipe_name: string;
    cooking_time: number;
    calories: number;
    protein?: number;
  },
  mealSlot: MealSlot
): number {
  const cat = (recipe.category || '').toLowerCase();
  const name = (recipe.recipe_name || '').toLowerCase();
  let score = 0;

  if (mealSlot === 'Breakfast') {
    if (cat.includes('breakfast')) score += 6;
    if (cat.includes('snack')) score += 2;
    if (recipe.cooking_time > 0 && recipe.cooking_time <= 25) score += 2;
  } else if (mealSlot === 'Lunch') {
    if (
      cat.includes('main') ||
      cat.includes('curry') ||
      cat.includes('rice') ||
      cat.includes('one pot')
    ) {
      score += 5;
    }
    if (cat.includes('comfort')) score += 3;
  } else if (mealSlot === 'Dinner') {
    if (
      cat.includes('main') ||
      cat.includes('curry') ||
      cat.includes('starter') ||
      cat.includes('rice')
    ) {
      score += 5;
    }
    if ((recipe.protein || 0) >= 12) score += 2;
  } else {
    if (
      cat.includes('snack') ||
      cat.includes('street') ||
      cat.includes('dessert') ||
      name.includes('chilla')
    ) {
      score += 5;
    }
    if (recipe.cooking_time > 0 && recipe.cooking_time <= 20) score += 3;
  }

  return score;
}

/**
 * Normalizes verbose categories like "Indian - North Indian Main Course" for compact badge display.
 */
export function formatCompactCategory(category?: string): string {
  if (!category) return 'Recipe';
  const cleaned = category.replace(/^Indian\s*-\s*/i, '').trim();
  return cleaned || category;
}
