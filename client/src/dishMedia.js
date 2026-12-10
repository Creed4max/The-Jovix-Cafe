const CATEGORY_PHOTOS = {
  Coffee: '/images/cat-coffee.jpg',
  Tea: '/images/cat-tea.jpg',
  Snacks: '/images/hero-cafe.jpg',
  Desserts: '/images/cat-desserts.jpg',
};

export function getDishPhoto(item) {
  if (!item) return '/images/cat-coffee.jpg';
  return CATEGORY_PHOTOS[item.category] || '/images/cat-coffee.jpg';
}
