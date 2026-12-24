'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  Flame,
  UtensilsCrossed,
  CalendarPlus,
  ShoppingBag,
  Check,
  ArrowRight,
  Sparkles,
  Play,
} from 'lucide-react';
import { formatCompactCategory, MealSlot } from '@/lib/recipe-diet-helper';

export interface VisualRecipeCardData {
  recipe_id: string | number;
  recipe_name: string;
  category: string;
  cooking_time: number;
  difficulty_level: string;
  image_url?: string | null;
  video_url?: string | null;
  calories: number;
  protein?: number;
  carbs?: number;
  ingredients_count?: number;
  // Optional recommendation-specific fields
  match_percentage?: number;
  classification?: 'COOK_NOW' | 'ALMOST_READY' | 'NEED_INGREDIENTS';
  available_ingredients?: Array<{ name: string; quantity?: string }>;
  missing_ingredients?: Array<{ name: string; quantity?: string }>;
}

interface RecipeVisualCardProps {
  recipe: VisualRecipeCardData;
  pantryQueryParam?: string;
  defaultMealSlot: MealSlot;
  isPlanned?: boolean;
  isGroceryAdded?: boolean;
  onPlanToday: (recipe: VisualRecipeCardData) => Promise<void>;
  onAddMissingToGrocery?: (
    recipeId: string | number,
    missing: Array<{ name: string; quantity?: string }>
  ) => Promise<void>;
}

const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg, rgba(255, 90, 54, 0.35) 0%, rgba(31, 34, 50, 0.95) 100%)',
  'linear-gradient(135deg, rgba(0, 180, 216, 0.32) 0%, rgba(31, 34, 50, 0.95) 100%)',
  'linear-gradient(135deg, rgba(6, 214, 160, 0.3) 0%, rgba(31, 34, 50, 0.95) 100%)',
  'linear-gradient(135deg, rgba(255, 209, 102, 0.28) 0%, rgba(31, 34, 50, 0.95) 100%)',
];

function getFallbackGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];
}

export default function RecipeVisualCard({
  recipe,
  pantryQueryParam,
  defaultMealSlot,
  isPlanned = false,
  isGroceryAdded = false,
  onPlanToday,
  onAddMissingToGrocery,
}: RecipeVisualCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [addingGrocery, setAddingGrocery] = useState(false);

  const detailHref = pantryQueryParam
    ? `/recipes/${recipe.recipe_id}?pantry=${encodeURIComponent(pantryQueryParam)}`
    : `/recipes/${recipe.recipe_id}`;

  const isMatchMode = typeof recipe.match_percentage === 'number';
  const matchPct = recipe.match_percentage ?? 0;
  const available = recipe.available_ingredients || [];
  const missing = recipe.missing_ingredients || [];

  const getMatchBadge = () => {
    if (!isMatchMode) return null;
    if (recipe.classification === 'COOK_NOW' || matchPct >= 85) {
      return {
        label: `${matchPct}% Match · Cook Now`,
        bg: 'rgba(6, 214, 160, 0.92)',
        color: '#06281e',
      };
    }
    if (recipe.classification === 'ALMOST_READY' || matchPct >= 50) {
      return {
        label: `${matchPct}% Match · Almost Ready`,
        bg: 'rgba(255, 209, 102, 0.94)',
        color: '#2b1d00',
      };
    }
    return {
      label: `${matchPct}% Match`,
      bg: 'rgba(255, 90, 54, 0.92)',
      color: '#fff',
    };
  };

  const matchBadge = getMatchBadge();

  const handlePlanClick = async () => {
    if (planning || isPlanned) return;
    setPlanning(true);
    try {
      await onPlanToday(recipe);
    } finally {
      setPlanning(false);
    }
  };

  const handleGroceryClick = async () => {
    if (!onAddMissingToGrocery || missing.length === 0 || addingGrocery || isGroceryAdded) {
      return;
    }
    setAddingGrocery(true);
    try {
      await onAddMissingToGrocery(recipe.recipe_id, missing);
    } finally {
      setAddingGrocery(false);
    }
  };

  return (
    <article className="dash-recipe-card">
      {/* Photo Hero */}
      <Link href={detailHref} className="dash-recipe-media">
        {recipe.image_url && !imgFailed ? (
          // Recipe catalog images come from varied external hosts not listed in next.config remotePatterns.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={recipe.image_url}
            alt={recipe.recipe_name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="dash-recipe-img"
          />
        ) : (
          <div
            className="dash-recipe-img-fallback"
            style={{ background: getFallbackGradient(recipe.recipe_name) }}
          >
            <UtensilsCrossed size={34} style={{ opacity: 0.45 }} />
            <span>{formatCompactCategory(recipe.category)}</span>
          </div>
        )}

        <div className="dash-recipe-media-scrim" />

        {/* Top Left Badge: Match Score or Dietary/Reels */}
        <div className="dash-recipe-top-left">
          {matchBadge ? (
            <span
              className="dash-match-pill"
              style={{ backgroundColor: matchBadge.bg, color: matchBadge.color }}
            >
              <Sparkles size={11} />
              {matchBadge.label}
            </span>
          ) : (
            <span className="dash-category-overlay-pill">
              {formatCompactCategory(recipe.category)}
            </span>
          )}
        </div>

        {/* Top Right Meta: Time + Video badge */}
        <div className="dash-recipe-top-right">
          {recipe.video_url && (
            <span className="dash-media-chip" title="Includes video tutorial">
              <Play size={11} fill="currentColor" />
            </span>
          )}
          <span className="dash-media-chip">
            <Clock size={11} />
            {recipe.cooking_time > 0 ? `${recipe.cooking_time}m` : 'Quick'}
          </span>
        </div>

        {/* Bottom Left Quick Nutrition inside photo */}
        <div className="dash-recipe-media-bottom">
          <span className="dash-kcal-pill">
            <Flame size={12} style={{ color: '#ff7a45' }} />
            {recipe.calories > 0 ? `${recipe.calories} kcal` : 'Nutritious'}
          </span>
          <span className="dash-diff-pill">{recipe.difficulty_level || 'Easy'}</span>
        </div>
      </Link>

      {/* Content */}
      <div className="dash-recipe-body">
        <div className="dash-recipe-header">
          {isMatchMode && (
            <span className="dash-recipe-category-text">
              {formatCompactCategory(recipe.category)}
            </span>
          )}
          <Link href={detailHref} className="dash-recipe-title-link">
            <h3 className="dash-recipe-title">{recipe.recipe_name}</h3>
          </Link>
        </div>

        {/* Match Progress + Have / Missing Chips */}
        {isMatchMode ? (
          <div className="dash-match-breakdown">
            <div className="dash-match-bar-track">
              <div
                className="dash-match-bar-fill"
                style={{
                  width: `${matchPct}%`,
                  backgroundColor:
                    matchPct >= 85
                      ? 'var(--success)'
                      : matchPct >= 50
                      ? 'var(--warning)'
                      : 'var(--primary)',
                }}
              />
            </div>

            {available.length > 0 && (
              <div className="dash-ing-chip-row">
                <span className="dash-ing-row-label have">Have:</span>
                {available.slice(0, 3).map((ing, idx) => (
                  <span key={`${ing.name}-${idx}`} className="dash-ing-chip have">
                    <Check size={10} />
                    {ing.name}
                  </span>
                ))}
                {available.length > 3 && (
                  <span className="dash-ing-more">+{available.length - 3}</span>
                )}
              </div>
            )}

            {missing.length > 0 ? (
              <div className="dash-ing-chip-row">
                <span className="dash-ing-row-label miss">Need:</span>
                {missing.slice(0, 2).map((ing, idx) => (
                  <span key={`${ing.name}-${idx}`} className="dash-ing-chip miss">
                    {ing.name}
                  </span>
                ))}
                {missing.length > 2 && (
                  <span className="dash-ing-more">+{missing.length - 2} more</span>
                )}
              </div>
            ) : (
              <div className="dash-all-ready-note">
                <Check size={13} />
                <span>You have all main ingredients!</span>
              </div>
            )}
          </div>
        ) : (
          <div className="dash-recipe-macros-row">
            {typeof recipe.protein === 'number' && recipe.protein > 0 && (
              <span className="dash-macro-pill">Protein {recipe.protein}g</span>
            )}
            {typeof recipe.carbs === 'number' && recipe.carbs > 0 && (
              <span className="dash-macro-pill">Carbs {recipe.carbs}g</span>
            )}
            {typeof recipe.ingredients_count === 'number' && recipe.ingredients_count > 0 && (
              <span className="dash-macro-pill">{recipe.ingredients_count} items</span>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="dash-recipe-footer">
          <Link href={detailHref} className="dash-cook-btn">
            <span>Cook This</span>
            <ArrowRight size={14} />
          </Link>

          <div className="dash-recipe-quick-actions">
            {isMatchMode && missing.length > 0 && onAddMissingToGrocery && (
              <button
                type="button"
                onClick={handleGroceryClick}
                disabled={addingGrocery || isGroceryAdded}
                title={
                  isGroceryAdded
                    ? 'Missing items added to grocery list'
                    : `Add ${missing.length} missing ingredient(s) to Grocery List`
                }
                className={`dash-icon-action-btn ${isGroceryAdded ? 'done' : ''}`}
              >
                {isGroceryAdded ? <Check size={14} /> : <ShoppingBag size={14} />}
              </button>
            )}

            <button
              type="button"
              onClick={handlePlanClick}
              disabled={planning || isPlanned}
              title={
                isPlanned
                  ? `Planned for today (${defaultMealSlot})`
                  : `Add to today's ${defaultMealSlot}`
              }
              className={`dash-plan-pill-btn ${isPlanned ? 'done' : ''}`}
            >
              {isPlanned ? (
                <>
                  <Check size={13} />
                  <span>Planned</span>
                </>
              ) : (
                <>
                  <CalendarPlus size={13} />
                  <span>{planning ? 'Adding...' : 'Plan Today'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
