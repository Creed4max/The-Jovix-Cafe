import { Coffee, Leaf, UtensilsCrossed, Cookie } from 'lucide-react';

export function CategoryIcon({ category, size = 15 }) {
  const cls = `cat-medallion cat-${category || 'Coffee'}`;
  return (
    <span className={cls} aria-hidden="true">
      {category === 'Coffee' && <Coffee size={size} />}
      {category === 'Tea' && <Leaf size={size} />}
      {category === 'Snacks' && <UtensilsCrossed size={size} />}
      {category === 'Desserts' && <Cookie size={size} />}
    </span>
  );
}
