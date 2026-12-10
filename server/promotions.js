export const SIZE_SURCHARGE = {
  Regular: 0,
  Large: 30,
};

export const ADDON_PRICES = {
  'Extra Shot': 35,
  'Oat Milk': 40,
  'Extra Cheese': 30,
};

const COMBO_FOOD_ITEMS = new Set([
  'Bombay Masala Toast',
  'Bun Maska',
  'Hot Gulab Jamun',
  'Filter Coffee Brownie',
]);

/**
 * Computes automatic Combo & Happy Hour promotions for a resolved basket.
 */
export function evaluatePromotions(resolvedItems, happyHourActive, manualDiscountPct = 0) {
  let hasDrink = false;
  let hasComboFood = false;
  let hasHappyHourDrink = false;

  for (const entry of resolvedItems) {
    const { menuItem } = entry;
    if (menuItem.category === 'Coffee' || menuItem.category === 'Tea') {
      hasDrink = true;
    }
    if (COMBO_FOOD_ITEMS.has(menuItem.name)) {
      hasComboFood = true;
    }
    if (
      menuItem.category === 'Tea' ||
      menuItem.name.toLowerCase().includes('iced')
    ) {
      hasHappyHourDrink = true;
    }
  }

  const candidates = [
    {
      pct: Math.min(Math.max(Number(manualDiscountPct) || 0, 0), 100),
      label: manualDiscountPct > 0 ? `Custom (${manualDiscountPct}%)` : '',
    },
  ];

  if (hasDrink && hasComboFood) {
    candidates.push({ pct: 10, label: 'Combo Deal (10%)' });
  }
  if (happyHourActive && hasHappyHourDrink) {
    candidates.push({ pct: 15, label: 'Happy Hour (15%)' });
  }

  candidates.sort((a, b) => b.pct - a.pct);
  return candidates[0];
}
