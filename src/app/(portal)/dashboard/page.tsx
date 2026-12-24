'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import RecipeVisualCard, {
  VisualRecipeCardData,
} from '@/components/dashboard/RecipeVisualCard';
import {
  formatCompactCategory,
  getMealContextForHour,
  matchesDietaryPreference,
  MealSlot,
  scoreRecipeForMealSlot,
} from '@/lib/recipe-diet-helper';
import {
  ChefHat,
  Calendar,
  ShoppingBag,
  UtensilsCrossed,
  Clock,
  Search,
  Sparkles,
  Package,
  Film,
  Plus,
  X,
  Check,
  AlertTriangle,
  ArrowRight,
  Flame,
  SlidersHorizontal,
} from 'lucide-react';

interface MealPlanItem {
  meal_plan_id: string | number;
  recipe_id?: string | number;
  meal_type: string;
  meal_date: string;
  recipe_name: string;
  cooking_time: number;
  image_url?: string | null;
  calories: number;
}

interface PantryItemSummary {
  id: string;
  ingredientId: string;
  name: string;
  category: string;
  formattedQuantity: string;
  expiryDate?: string | null;
}

interface GroceryItemSummary {
  grocery_id: string;
  ingredient_name: string;
  quantity: string;
  status: 'Pending' | 'Purchased';
  used_in: string[];
}

interface CatalogRecipe {
  recipe_id: string;
  recipe_name: string;
  category: string;
  cooking_time: number;
  difficulty_level: string;
  image_url?: string | null;
  video_url?: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  ingredients: Array<{ name: string; quantity: string }>;
}

interface RecommendedRecipe {
  recipe_id: string;
  recipe_name: string;
  category: string;
  cooking_time: number;
  difficulty_level: string;
  image_url?: string | null;
  video_url?: string | null;
  calories: number;
  match_percentage: number;
  classification: 'COOK_NOW' | 'ALMOST_READY' | 'NEED_INGREDIENTS';
  available_ingredients: Array<{ name: string; quantity: string }>;
  missing_ingredients: Array<{ name: string; quantity: string }>;
}

interface IngredientCandidate {
  id: string;
  name: string;
  categoryName?: string;
  matchedAlias?: string;
}

const QUICK_STAPLES = [
  'Tomato',
  'Onion',
  'Potato',
  'Paneer',
  'Garlic',
  'Rice',
  'Egg',
  'Chicken',
  'Spinach',
  'Butter',
  'Peas',
  'Curd',
];

const DIET_OPTIONS = ['None', 'Vegetarian', 'Vegan', 'Healthy', 'Gluten-Free'];

function daysUntilExpiry(expiryDate?: string | null): number | null {
  if (!expiryDate) return null;
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function DashboardPage() {
  const { user, updatePreference } = useAuth();
  const [mealContext] = useState(() => getMealContextForHour(new Date().getHours()));

  // Core data states
  const [allRecipes, setAllRecipes] = useState<CatalogRecipe[]>([]);
  const [pantryItems, setPantryItems] = useState<PantryItemSummary[]>([]);
  const [todayMeals, setTodayMeals] = useState<MealPlanItem[]>([]);
  const [groceryItems, setGroceryItems] = useState<GroceryItemSummary[]>([]);
  const [matchedRecipes, setMatchedRecipes] = useState<RecommendedRecipe[]>([]);

  // Loading states
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Interactive kitchen controls
  const [includePantry, setIncludePantry] = useState(true);
  const [extraIngredients, setExtraIngredients] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [ingredientSuggestions, setIngredientSuggestions] = useState<IngredientCandidate[]>([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  // Filters & view state
  const [preferenceOverride, setPreferenceOverride] = useState<string | null>(null);
  const selectedPreference = preferenceOverride ?? user?.dietary_preference ?? 'None';
  const [matchTab, setMatchTab] = useState<'ALL' | 'COOK_NOW' | 'ALMOST_READY'>('ALL');
  const [exploreFilter, setExploreFilter] = useState<string>('SMART');
  const [showAllExplore, setShowAllExplore] = useState(false);

  // Instant action feedback
  const [plannedRecipeIds, setPlannedRecipeIds] = useState<Record<string, boolean>>({});
  const [groceryAddedIds, setGroceryAddedIds] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Load initial dashboard dataset in parallel
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const todayStr = new Date().toISOString().split('T')[0];

    const loadInitial = async () => {
      try {
        const [recipesRes, pantryRes, plannerRes, groceryRes] = await Promise.all([
          fetch('/api/recipes?limit=50'),
          fetch('/api/me/pantry'),
          fetch(`/api/planner?user_id=${user.uid}&start_date=${todayStr}&end_date=${todayStr}`),
          fetch(`/api/grocery?user_id=${user.uid}`),
        ]);

        const [recipesData, pantryData, plannerData, groceryData] = await Promise.all([
          recipesRes.json(),
          pantryRes.json(),
          plannerRes.json(),
          groceryRes.json(),
        ]);

        if (cancelled) return;

        if (recipesData.success && Array.isArray(recipesData.recipes)) {
          setAllRecipes(recipesData.recipes);
        }
        if (pantryData.success && Array.isArray(pantryData.pantry)) {
          setPantryItems(pantryData.pantry);
        }
        if (plannerData.success && Array.isArray(plannerData.mealPlans)) {
          setTodayMeals(plannerData.mealPlans);
          const plannedMap: Record<string, boolean> = {};
          for (const mp of plannerData.mealPlans) {
            if (mp.recipe_id) plannedMap[String(mp.recipe_id)] = true;
          }
          setPlannedRecipeIds((prev) => ({ ...prev, ...plannedMap }));
        }
        if (groceryData.success && Array.isArray(groceryData.groceryList)) {
          setGroceryItems(groceryData.groceryList);
        }
      } catch (err) {
        console.error('Failed loading dashboard data:', err);
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    };

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const hasMatchSources = (includePantry && pantryItems.length > 0) || extraIngredients.length > 0;

  // Re-compute matched recipes whenever pantry items toggle or quick ingredients change
  useEffect(() => {
    if (!user || loadingInitial || !hasMatchSources) return;

    const hasPantrySource = includePantry && pantryItems.length > 0;
    let cancelled = false;

    const runMatcher = async () => {
      setLoadingMatches(true);
      try {
        const res = await fetch('/api/recipes/recommendations/by-ingredients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            useUserPantry: hasPantrySource,
            ingredientNames: extraIngredients,
            options: { limit: 24 },
          }),
        });
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.recommendations)) {
          setMatchedRecipes(data.recommendations);
        }
      } catch (err) {
        console.error('Error matching recipes:', err);
      } finally {
        if (!cancelled) setLoadingMatches(false);
      }
    };

    runMatcher();
    return () => {
      cancelled = true;
    };
  }, [user, loadingInitial, hasMatchSources, includePantry, pantryItems.length, extraIngredients]);

  // Debounced live ingredient autocomplete for kitchen bar
  useEffect(() => {
    const q = searchInput.trim();
    if (q.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/ingredients?search=${encodeURIComponent(q)}&limit=5`);
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.ingredients)) {
          setIngredientSuggestions(data.ingredients);
        }
      } catch {
        if (!cancelled) setIngredientSuggestions([]);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchInput]);

  // Handlers
  const handleToggleIngredient = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setExtraIngredients((prev) => {
      const exists = prev.some((item) => item.toLowerCase() === clean.toLowerCase());
      if (exists) {
        return prev.filter((item) => item.toLowerCase() !== clean.toLowerCase());
      }
      return [...prev, clean];
    });
  };

  const handlePreferenceChange = async (pref: string) => {
    setPreferenceOverride(pref);
    const ok = await updatePreference(pref);
    if (ok) {
      showToast(
        pref === 'None'
          ? 'Showing all dietary styles'
          : `Filter updated to ${pref}`
      );
    }
  };

  const handlePlanToday = async (recipe: VisualRecipeCardData) => {
    if (!user) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const slot: MealSlot = mealContext.mealSlot;

    try {
      const res = await fetch('/api/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.uid,
          recipe_id: recipe.recipe_id,
          meal_type: slot,
          meal_date: todayStr,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPlannedRecipeIds((prev) => ({ ...prev, [String(recipe.recipe_id)]: true }));
        showToast(`Added "${recipe.recipe_name}" to today's ${slot}`);
        // Refresh today's meal list quietly
        const refreshRes = await fetch(
          `/api/planner?user_id=${user.uid}&start_date=${todayStr}&end_date=${todayStr}`
        );
        const refreshData = await refreshRes.json();
        if (refreshData.success && Array.isArray(refreshData.mealPlans)) {
          setTodayMeals(refreshData.mealPlans);
        }
      }
    } catch (err) {
      console.error('Error planning meal:', err);
    }
  };

  const handleAddMissingToGrocery = async (
    recipeId: string | number,
    missing: Array<{ name: string; quantity?: string }>
  ) => {
    if (!user || missing.length === 0) return;
    try {
      await Promise.all(
        missing.map((item) =>
          fetch('/api/grocery', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: user.uid,
              ingredient_name: item.name,
              quantity: item.quantity || '1',
            }),
          })
        )
      );
      setGroceryAddedIds((prev) => ({ ...prev, [String(recipeId)]: true }));
      showToast(`Added ${missing.length} missing item(s) to Grocery List`);

      const gRes = await fetch(`/api/grocery?user_id=${user.uid}`);
      const gData = await gRes.json();
      if (gData.success && Array.isArray(gData.groceryList)) {
        setGroceryItems(gData.groceryList);
      }
    } catch (err) {
      console.error('Error adding to grocery list:', err);
    }
  };

  // Derived data & filters
  const recipeLookup = useMemo(() => {
    const map = new Map<string, CatalogRecipe>();
    for (const r of allRecipes) {
      map.set(String(r.recipe_id), r);
    }
    return map;
  }, [allRecipes]);

  const activeIngredientQueryList = useMemo(() => {
    const set = new Set<string>();
    if (includePantry) {
      for (const p of pantryItems) set.add(p.name);
    }
    for (const extra of extraIngredients) set.add(extra);
    return Array.from(set);
  }, [includePantry, pantryItems, extraIngredients]);

  const pantryQueryParam = activeIngredientQueryList.join(',');

  const visibleIngredientSuggestions =
    searchInput.trim().length >= 2 ? ingredientSuggestions : [];

  // Filter matched recipes by dietary preference + match tab
  const dietFilteredMatches = useMemo(() => {
    if (!hasMatchSources) return [];
    return matchedRecipes.filter((rec) => {
      const fullRecipe = recipeLookup.get(String(rec.recipe_id));
      const dietInput = fullRecipe || {
        recipe_name: rec.recipe_name,
        calories: rec.calories,
        ingredients: [...rec.available_ingredients, ...rec.missing_ingredients],
      };
      return matchesDietaryPreference(dietInput, selectedPreference);
    });
  }, [hasMatchSources, matchedRecipes, recipeLookup, selectedPreference]);

  const cookNowMatches = useMemo(
    () =>
      dietFilteredMatches.filter(
        (r) => r.classification === 'COOK_NOW' || r.match_percentage >= 85
      ),
    [dietFilteredMatches]
  );

  const almostReadyMatches = useMemo(
    () =>
      dietFilteredMatches.filter(
        (r) =>
          r.classification === 'ALMOST_READY' ||
          (r.match_percentage >= 50 && r.match_percentage < 85)
      ),
    [dietFilteredMatches]
  );

  const visibleMatches = useMemo(() => {
    if (matchTab === 'COOK_NOW') return cookNowMatches;
    if (matchTab === 'ALMOST_READY') return almostReadyMatches;
    return dietFilteredMatches;
  }, [matchTab, cookNowMatches, almostReadyMatches, dietFilteredMatches]);

  // Instant search matches for dropdown
  const instantRecipeMatches = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (q.length < 2) return [];
    return allRecipes
      .filter(
        (r) =>
          r.recipe_name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [searchInput, allRecipes]);

  // Dynamic compact categories from catalog
  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of allRecipes) {
      const label = formatCompactCategory(r.category);
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);
  }, [allRecipes]);

  // Curated catalog list
  const curatedCatalog = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    let list = allRecipes.filter((r) =>
      matchesDietaryPreference(r, selectedPreference)
    );

    if (q) {
      list = list.filter(
        (r) =>
          r.recipe_name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.ingredients.some((ing) => ing.name.toLowerCase().includes(q))
      );
    }

    if (exploreFilter === 'QUICK') {
      list = list.filter((r) => r.cooking_time > 0 && r.cooking_time <= 25);
    } else if (exploreFilter === 'LIGHT') {
      list = list.filter((r) => r.calories > 0 && r.calories <= 350);
    } else if (exploreFilter === 'PROTEIN') {
      list = list.filter((r) => r.protein >= 12);
    } else if (exploreFilter !== 'SMART' && exploreFilter !== 'ALL') {
      list = list.filter(
        (r) => formatCompactCategory(r.category) === exploreFilter
      );
    }

    if (exploreFilter === 'SMART') {
      return [...list].sort(
        (a, b) =>
          scoreRecipeForMealSlot(b, mealContext.mealSlot) -
          scoreRecipeForMealSlot(a, mealContext.mealSlot)
      );
    }

    return list;
  }, [allRecipes, selectedPreference, searchInput, exploreFilter, mealContext.mealSlot]);

  const expiringItems = useMemo(() => {
    return pantryItems
      .map((item) => ({ ...item, daysLeft: daysUntilExpiry(item.expiryDate) }))
      .filter((item) => item.daysLeft !== null && item.daysLeft <= 4)
      .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  }, [pantryItems]);

  const pendingGroceries = useMemo(
    () => groceryItems.filter((g) => g.status === 'Pending'),
    [groceryItems]
  );

  const todayTotalCalories = useMemo(
    () => todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0),
    [todayMeals]
  );

  const videoRecipesCount = useMemo(
    () => allRecipes.filter((r) => Boolean(r.video_url)).length,
    [allRecipes]
  );

  const firstName = user?.displayName?.trim().split(/\s+/)[0] || 'Chef';
  const todayDateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const displayedCatalog = showAllExplore
    ? curatedCatalog
    : curatedCatalog.slice(0, 8);

  return (
    <div className="animate-fade-in dash-page">
      {/* Live Feedback Toast */}
      {toastMessage && (
        <div className="dash-toast" role="status">
          <Check size={15} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Customer Kitchen Hero & Live Matcher Command Bar */}
      <section className="dash-hero">
        <div className="dash-hero-top">
          <div className="dash-hero-heading">
            <div className="dash-date-row">
              <span className="dash-date-pill">{todayDateString}</span>
              <span className="dash-slot-pill">
                <Sparkles size={12} />
                {mealContext.mealSlot} Ideas Ready
              </span>
            </div>
            <h1 className="dash-hero-title">
              {mealContext.greeting}, {firstName}! What are we cooking?
            </h1>
            <p className="dash-hero-subtitle">{mealContext.promptSubtitle}</p>
          </div>

          {/* Dietary Preference Selector */}
          <div className="dash-diet-switcher" aria-label="Dietary preference filter">
            <span className="dash-diet-label">
              <SlidersHorizontal size={13} />
              Diet:
            </span>
            <div className="dash-diet-pills">
              {DIET_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handlePreferenceChange(opt)}
                  className={`dash-diet-pill ${selectedPreference === opt ? 'active' : ''}`}
                >
                  {opt === 'None' ? 'All' : opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Ingredient & Dish Search Bar */}
        <div className="dash-kitchen-bar" ref={searchBoxRef}>
          <div className="dash-search-input-wrap">
            <Search size={18} className="dash-search-icon" />
            <input
              type="text"
              value={searchInput}
              onFocus={() => setShowSearchDropdown(true)}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSearchDropdown(true);
              }}
              placeholder="Search recipes (e.g. Masala Dosa) or add ingredients on hand (e.g. Paneer, Aloo)..."
              className="dash-search-input"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setIngredientSuggestions([]);
                }}
                className="dash-search-clear"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}

            {/* Instant Search Autocomplete Dropdown */}
            {showSearchDropdown &&
              (visibleIngredientSuggestions.length > 0 || instantRecipeMatches.length > 0) && (
                <div className="dash-autocomplete-menu">
                  {visibleIngredientSuggestions.length > 0 && (
                    <div className="dash-autocomplete-group">
                      <div className="dash-autocomplete-label">
                        Add Ingredient to Your Kitchen Match
                      </div>
                      {visibleIngredientSuggestions.map((ing) => {
                        const alreadyPicked = extraIngredients.some(
                          (item) => item.toLowerCase() === ing.name.toLowerCase()
                        );
                        return (
                          <button
                            key={ing.id}
                            type="button"
                            onClick={() => {
                              handleToggleIngredient(ing.name);
                              setSearchInput('');
                              setShowSearchDropdown(false);
                            }}
                            className="dash-autocomplete-item"
                          >
                            <span className="dash-auto-main">
                              <Plus size={14} style={{ color: 'var(--success)' }} />
                              <span>{ing.name}</span>
                              {ing.matchedAlias && (
                                <span className="dash-auto-alias">({ing.matchedAlias})</span>
                              )}
                            </span>
                            <span className="dash-auto-meta">
                              {alreadyPicked ? 'Added' : ing.categoryName || 'Ingredient'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {instantRecipeMatches.length > 0 && (
                    <div className="dash-autocomplete-group">
                      <div className="dash-autocomplete-label">Jump to Recipe</div>
                      {instantRecipeMatches.map((rec) => (
                        <Link
                          key={rec.recipe_id}
                          href={`/recipes/${rec.recipe_id}`}
                          className="dash-autocomplete-item"
                          onClick={() => setShowSearchDropdown(false)}
                        >
                          <span className="dash-auto-main">
                            <UtensilsCrossed size={14} style={{ color: 'var(--primary)' }} />
                            <span>{rec.recipe_name}</span>
                          </span>
                          <span className="dash-auto-meta">
                            {rec.cooking_time}m · {rec.calories} kcal
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
          </div>

          <button
            type="button"
            onClick={() => setIncludePantry((prev) => !prev)}
            className={`dash-pantry-sync-btn ${
              includePantry && pantryItems.length > 0 ? 'active' : ''
            }`}
            title="Toggle matching against items stored in My Pantry"
          >
            <Package size={16} />
            <span>
              {pantryItems.length > 0
                ? `Use My Pantry (${pantryItems.length})`
                : 'Pantry Empty'}
            </span>
          </button>

          <Link
            href={
              pantryQueryParam
                ? `/recommendations?pantry=${encodeURIComponent(pantryQueryParam)}`
                : '/recommendations'
            }
            className="btn btn-primary dash-full-matcher-btn"
          >
            <ChefHat size={17} />
            <span>Full Matcher</span>
          </Link>
        </div>

        {/* Quick-Tap Staple Ingredients */}
        <div className="dash-staples-bar">
          <span className="dash-staples-label">Quick pick what you have:</span>
          <div className="dash-staples-chips">
            {QUICK_STAPLES.map((staple) => {
              const isSelected = extraIngredients.some(
                (i) => i.toLowerCase() === staple.toLowerCase()
              );
              const inSavedPantry =
                includePantry &&
                pantryItems.some((p) => p.name.toLowerCase() === staple.toLowerCase());
              const active = isSelected || inSavedPantry;

              return (
                <button
                  key={staple}
                  type="button"
                  onClick={() => handleToggleIngredient(staple)}
                  className={`dash-staple-chip ${active ? 'active' : ''}`}
                  title={
                    inSavedPantry
                      ? 'Already in My Pantry'
                      : 'Click to toggle ingredient'
                  }
                >
                  {active ? <Check size={12} /> : <Plus size={12} />}
                  <span>{staple}</span>
                </button>
              );
            })}

            {extraIngredients.length > 0 && (
              <button
                type="button"
                onClick={() => setExtraIngredients([])}
                className="dash-clear-chips-btn"
              >
                Reset picks
              </button>
            )}
          </div>
        </div>

        {/* Live Kitchen Telemetry Strip (Actionable KPIs, not text filler) */}
        <div className="dash-kpi-strip">
          <a href="#kitchen-matches" className="dash-kpi-pill">
            <div className="dash-kpi-icon success">
              <ChefHat size={18} />
            </div>
            <div className="dash-kpi-content">
              <span className="dash-kpi-value">{cookNowMatches.length}</span>
              <span className="dash-kpi-label">Ready to Cook Now</span>
            </div>
          </a>

          <Link href="/pantry" className="dash-kpi-pill">
            <div className="dash-kpi-icon secondary">
              <Package size={18} />
            </div>
            <div className="dash-kpi-content">
              <span className="dash-kpi-value">
                {pantryItems.length}
                {expiringItems.length > 0 && (
                  <span className="dash-kpi-alert">{expiringItems.length} expiring</span>
                )}
              </span>
              <span className="dash-kpi-label">Pantry Ingredients</span>
            </div>
          </Link>

          <Link href="/planner" className="dash-kpi-pill">
            <div className="dash-kpi-icon primary">
              <Calendar size={18} />
            </div>
            <div className="dash-kpi-content">
              <span className="dash-kpi-value">
                {todayMeals.length} {todayMeals.length === 1 ? 'meal' : 'meals'}
                {todayTotalCalories > 0 && (
                  <span className="dash-kpi-sub">{todayTotalCalories} kcal</span>
                )}
              </span>
              <span className="dash-kpi-label">Planned For Today</span>
            </div>
          </Link>

          <Link href="/grocery" className="dash-kpi-pill">
            <div className="dash-kpi-icon warning">
              <ShoppingBag size={18} />
            </div>
            <div className="dash-kpi-content">
              <span className="dash-kpi-value">{pendingGroceries.length}</span>
              <span className="dash-kpi-label">Grocery Items Pending</span>
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Personalized "Cook With What You Have" Section */}
      <section id="kitchen-matches" className="dash-section">
        <div className="dash-section-header">
          <div>
            <h2 className="dash-section-title">
              <ChefHat size={21} style={{ color: 'var(--primary)' }} />
              <span>Cook With What You Have</span>
            </h2>
            <p className="dash-section-subtitle">
              {activeIngredientQueryList.length > 0
                ? `Matched across ${activeIngredientQueryList.length} available kitchen ingredients`
                : 'Select staples above or stock your Pantry to unlock ingredient-matched recipes'}
            </p>
          </div>

          {dietFilteredMatches.length > 0 && (
            <div className="dash-tab-group">
              <button
                type="button"
                onClick={() => setMatchTab('ALL')}
                className={`dash-tab-btn ${matchTab === 'ALL' ? 'active' : ''}`}
              >
                All ({dietFilteredMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setMatchTab('COOK_NOW')}
                className={`dash-tab-btn ${matchTab === 'COOK_NOW' ? 'active' : ''}`}
              >
                Cook Now ({cookNowMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setMatchTab('ALMOST_READY')}
                className={`dash-tab-btn ${matchTab === 'ALMOST_READY' ? 'active' : ''}`}
              >
                Almost Ready ({almostReadyMatches.length})
              </button>
            </div>
          )}
        </div>

        {loadingMatches ? (
          <div className="dash-recipe-grid">
            {[0, 1, 2].map((skeleton) => (
              <div key={skeleton} className="dash-card-skeleton" />
            ))}
          </div>
        ) : activeIngredientQueryList.length === 0 ? (
          <div className="dash-empty-matcher">
            <div className="dash-empty-matcher-text">
              <Sparkles size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <div>
                <strong>No kitchen ingredients selected yet.</strong> Tap quick staples like{' '}
                <em>Tomato, Onion, Paneer</em> above, or add groceries in{' '}
                <Link href="/pantry" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                  My Pantry
                </Link>{' '}
                to see instant % ingredient matches and missing items.
              </div>
            </div>
            <Link href="/pantry" className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }}>
              <Package size={16} />
              <span>Stock My Pantry</span>
            </Link>
          </div>
        ) : visibleMatches.length === 0 ? (
          <div className="dash-empty-matcher">
            <div className="dash-empty-matcher-text">
              <AlertTriangle size={20} style={{ color: 'var(--warning)', flexShrink: 0 }} />
              <div>
                No matches found for the current filter
                {selectedPreference !== 'None' ? ` (${selectedPreference})` : ''}. Try switching
                tabs, adding another ingredient, or changing your diet filter.
              </div>
            </div>
            {matchTab !== 'ALL' && (
              <button
                type="button"
                onClick={() => setMatchTab('ALL')}
                className="btn btn-secondary"
              >
                Show All Matches
              </button>
            )}
          </div>
        ) : (
          <div className="dash-recipe-grid">
            {visibleMatches.slice(0, 6).map((rec) => {
              const catalogMeta = recipeLookup.get(String(rec.recipe_id));
              return (
                <RecipeVisualCard
                  key={rec.recipe_id}
                  recipe={{
                    recipe_id: rec.recipe_id,
                    recipe_name: rec.recipe_name,
                    category: rec.category,
                    cooking_time: rec.cooking_time,
                    difficulty_level: rec.difficulty_level,
                    image_url: rec.image_url || catalogMeta?.image_url,
                    video_url: rec.video_url || catalogMeta?.video_url,
                    calories: rec.calories,
                    match_percentage: rec.match_percentage,
                    classification: rec.classification,
                    available_ingredients: rec.available_ingredients,
                    missing_ingredients: rec.missing_ingredients,
                  }}
                  pantryQueryParam={pantryQueryParam}
                  defaultMealSlot={mealContext.mealSlot}
                  isPlanned={Boolean(plannedRecipeIds[String(rec.recipe_id)])}
                  isGroceryAdded={Boolean(groceryAddedIds[String(rec.recipe_id)])}
                  onPlanToday={handlePlanToday}
                  onAddMissingToGrocery={handleAddMissingToGrocery}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Contextual Dish Recommendations & Recipe Catalog Explorer */}
      <section className="dash-section">
        <div className="dash-section-header">
          <div>
            <h2 className="dash-section-title">
              <Flame size={21} style={{ color: 'var(--primary)' }} />
              <span>Recommended For {mealContext.mealSlot} &amp; Beyond</span>
            </h2>
            <p className="dash-section-subtitle">
              Real dishes from our catalog ranked for {mealContext.mealSlot.toLowerCase()}
              {selectedPreference !== 'None' ? ` · Filtered for ${selectedPreference}` : ''}
            </p>
          </div>

          <Link href="/reels" className="dash-reels-chip">
            <Film size={15} />
            <span>Watch {videoRecipesCount || ''} Food Reels</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Customer Quick Filter Pills */}
        <div className="dash-filter-strip">
          <button
            type="button"
            onClick={() => setExploreFilter('SMART')}
            className={`dash-filter-pill ${exploreFilter === 'SMART' ? 'active' : ''}`}
          >
            Best For {mealContext.mealSlot}
          </button>
          <button
            type="button"
            onClick={() => setExploreFilter('ALL')}
            className={`dash-filter-pill ${exploreFilter === 'ALL' ? 'active' : ''}`}
          >
            All Recipes ({allRecipes.length})
          </button>
          <button
            type="button"
            onClick={() => setExploreFilter('QUICK')}
            className={`dash-filter-pill ${exploreFilter === 'QUICK' ? 'active' : ''}`}
          >
            Quick ≤ 25m
          </button>
          <button
            type="button"
            onClick={() => setExploreFilter('LIGHT')}
            className={`dash-filter-pill ${exploreFilter === 'LIGHT' ? 'active' : ''}`}
          >
            Light &lt; 350 kcal
          </button>
          <button
            type="button"
            onClick={() => setExploreFilter('PROTEIN')}
            className={`dash-filter-pill ${exploreFilter === 'PROTEIN' ? 'active' : ''}`}
          >
            High Protein
          </button>
          {topCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setExploreFilter(cat)}
              className={`dash-filter-pill ${exploreFilter === cat ? 'active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loadingInitial ? (
          <div className="dash-recipe-grid">
            {[0, 1, 2, 3].map((skeleton) => (
              <div key={skeleton} className="dash-card-skeleton" />
            ))}
          </div>
        ) : displayedCatalog.length === 0 ? (
          <div className="dash-empty-matcher">
            <div className="dash-empty-matcher-text">
              <UtensilsCrossed size={18} style={{ color: 'var(--text-muted)' }} />
              <span>
                No recipes match your current search or dietary filter. Try clearing the search or
                switching to All Recipes.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setExploreFilter('ALL');
              }}
              className="btn btn-secondary"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="dash-recipe-grid">
              {displayedCatalog.map((recipe) => (
                <RecipeVisualCard
                  key={recipe.recipe_id}
                  recipe={{
                    recipe_id: recipe.recipe_id,
                    recipe_name: recipe.recipe_name,
                    category: recipe.category,
                    cooking_time: recipe.cooking_time,
                    difficulty_level: recipe.difficulty_level,
                    image_url: recipe.image_url,
                    video_url: recipe.video_url,
                    calories: recipe.calories,
                    protein: recipe.protein,
                    carbs: recipe.carbs,
                    ingredients_count: recipe.ingredients.length,
                  }}
                  pantryQueryParam={pantryQueryParam}
                  defaultMealSlot={mealContext.mealSlot}
                  isPlanned={Boolean(plannedRecipeIds[String(recipe.recipe_id)])}
                  onPlanToday={handlePlanToday}
                />
              ))}
            </div>

            {curatedCatalog.length > 8 && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAllExplore((prev) => !prev)}
                  className="btn btn-secondary"
                >
                  {showAllExplore
                    ? 'Show Fewer Recipes'
                    : `View All ${curatedCatalog.length} Recipes`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. Customer Kitchen Operations: Today's Meal Plan + Pantry & Grocery */}
      <section className="dash-operations-grid">
        {/* Today's Meal Schedule */}
        <div className="card dash-ops-card">
          <div className="dash-ops-header">
            <h2 className="dash-ops-title">
              <Calendar size={19} style={{ color: 'var(--primary)' }} />
              <span>Today&apos;s Meal Plan</span>
            </h2>
            <Link href="/planner" className="dash-ops-link">
              Open Planner &rarr;
            </Link>
          </div>

          {todayMeals.length === 0 ? (
            <div className="dash-ops-empty">
              <p>Nothing scheduled for today yet. Click &ldquo;Plan Today&rdquo; on any dish above!</p>
              <Link href="/planner" className="btn btn-secondary" style={{ fontSize: '0.85rem', padding: '0.55rem 1rem' }}>
                <Plus size={14} />
                <span>Schedule Meals</span>
              </Link>
            </div>
          ) : (
            <div className="dash-meal-list">
              {todayMeals.map((meal) => (
                <Link
                  key={meal.meal_plan_id}
                  href={meal.recipe_id ? `/recipes/${meal.recipe_id}` : '/planner'}
                  className="dash-meal-row"
                >
                  <div className="dash-meal-left">
                    {meal.image_url ? (
                      // External recipe images are arbitrary user/admin URLs.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={meal.image_url}
                        alt={meal.recipe_name}
                        referrerPolicy="no-referrer"
                        className="dash-meal-thumb"
                      />
                    ) : (
                      <div className="dash-meal-thumb-placeholder">
                        <UtensilsCrossed size={16} />
                      </div>
                    )}
                    <div className="dash-meal-info">
                      <span className="dash-meal-slot-badge">{meal.meal_type}</span>
                      <span className="dash-meal-name">{meal.recipe_name}</span>
                    </div>
                  </div>
                  <div className="dash-meal-meta">
                    <span>
                      <Clock size={13} /> {meal.cooking_time}m
                    </span>
                    <span className="dash-meal-kcal">{meal.calories} kcal</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Pantry Watch & Grocery Checklist */}
        <div className="dash-ops-right-col">
          {/* Pantry Watch Card */}
          <div className="card dash-ops-card">
            <div className="dash-ops-header">
              <h2 className="dash-ops-title">
                <Package size={19} style={{ color: 'var(--success)' }} />
                <span>Pantry Stock</span>
              </h2>
              <Link href="/pantry" className="dash-ops-link" style={{ color: 'var(--success)' }}>
                Manage &rarr;
              </Link>
            </div>

            {pantryItems.length === 0 ? (
              <div className="dash-ops-empty">
                <p>Save your staple spices, veggies, and grains so recommendations stay automatic.</p>
                <Link href="/pantry" className="btn btn-secondary" style={{ fontSize: '0.85rem', padding: '0.55rem 1rem' }}>
                  <Plus size={14} />
                  <span>Add Pantry Items</span>
                </Link>
              </div>
            ) : (
              <>
                {expiringItems.length > 0 && (
                  <div className="dash-expiry-banner">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <AlertTriangle size={15} />
                      <span>
                        Use soon:{' '}
                        <strong>
                          {expiringItems
                            .slice(0, 2)
                            .map((i) => i.name)
                            .join(', ')}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setExtraIngredients(expiringItems.map((i) => i.name));
                        document
                          .getElementById('kitchen-matches')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="dash-expiry-cook-btn"
                    >
                      Cook Now
                    </button>
                  </div>
                )}

                <div className="dash-pantry-tags">
                  {pantryItems.slice(0, 10).map((item) => {
                    const days = daysUntilExpiry(item.expiryDate);
                    const isSoon = days !== null && days <= 4;
                    return (
                      <span
                        key={item.id}
                        className={`dash-pantry-tag ${isSoon ? 'expiring' : ''}`}
                      >
                        <span>{item.name}</span>
                        {item.formattedQuantity !== 'available' && (
                          <span className="dash-pantry-qty">{item.formattedQuantity}</span>
                        )}
                      </span>
                    );
                  })}
                  {pantryItems.length > 10 && (
                    <Link href="/pantry" className="dash-pantry-more">
                      +{pantryItems.length - 10} more
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Pending Grocery List Card */}
          <div className="card dash-ops-card">
            <div className="dash-ops-header">
              <h2 className="dash-ops-title">
                <ShoppingBag size={19} style={{ color: 'var(--secondary)' }} />
                <span>Grocery Needed</span>
              </h2>
              <Link href="/grocery" className="dash-ops-link" style={{ color: 'var(--secondary)' }}>
                Full List &rarr;
              </Link>
            </div>

            {pendingGroceries.length === 0 ? (
              <div className="dash-ops-empty" style={{ padding: '1.25rem' }}>
                <p>No pending items on your shopping bag right now.</p>
              </div>
            ) : (
              <div className="dash-grocery-preview">
                {pendingGroceries.slice(0, 4).map((item) => (
                  <div key={item.grocery_id} className="dash-grocery-row">
                    <div>
                      <span className="dash-grocery-name">{item.ingredient_name}</span>
                      {item.used_in.length > 0 && (
                        <span className="dash-grocery-used">
                          For {item.used_in.slice(0, 2).join(', ')}
                        </span>
                      )}
                    </div>
                    <span className="dash-grocery-qty">{item.quantity}</span>
                  </div>
                ))}
                {pendingGroceries.length > 4 && (
                  <Link href="/grocery" className="dash-grocery-more">
                    +{pendingGroceries.length - 4} more items to shop &rarr;
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
