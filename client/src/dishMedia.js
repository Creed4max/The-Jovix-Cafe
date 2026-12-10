const DISH_PHOTOS = {
  // Coffee (7 unique photos)
  'South Indian Filter Coffee': '/images/dishes/south-indian-filter-coffee.jpg',
  'Iced Cold Coffee': '/images/dishes/iced-cold-coffee.jpg',
  'Jaggery Espresso Latte': '/images/dishes/jaggery-espresso-latte.jpg',
  'Cinnamon Mocha': '/images/dishes/cinnamon-mocha.jpg',
  'Chikmagalur Pour Over': '/images/dishes/chikmagalur-pour-over.jpg',
  'Cardamom Cold Brew': '/images/dishes/cardamom-cold-brew.jpg',
  'Madras Coconut Iced Latte': '/images/dishes/madras-coconut-iced-latte.jpg',

  // Tea (4 photos + 3 bespoke illustrations)
  'Kulhad Masala Chai': '/images/dishes/kulhad-masala-chai.jpg',
  'Adrak Tulsi Chai': '/images/dishes/adrak-tulsi-chai.jpg',
  'Kashmiri Kahwa': '/images/dishes/kashmiri-kahwa.jpg',
  'Nimbu Pudina Iced Tea': '/images/dishes/nimbu-pudina-iced-tea.jpg',
  'Darjeeling First Flush': '/images/dishes/darjeeling-first-flush.svg',
  'Rose Pistachio Chai': '/images/dishes/rose-pistachio-chai.svg',
  'Kesar Badam Milk': '/images/dishes/kesar-badam-milk.svg',

  // Snacks (8 bespoke illustrations)
  'Bombay Masala Toast': '/images/dishes/bombay-masala-toast.svg',
  'Bun Maska': '/images/dishes/bun-maska.svg',
  'Paneer Tikka Roll': '/images/dishes/paneer-tikka-roll.svg',
  'Punjabi Samosa Duo': '/images/dishes/punjabi-samosa-duo.svg',
  'Cheese Chilli Toast': '/images/dishes/cheese-chilli-toast.svg',
  'Vada Pav Sliders': '/images/dishes/vada-pav-sliders.svg',
  'Keema Soya Pav': '/images/dishes/keema-soya-pav.svg',
  'Poha Cutlet Platter': '/images/dishes/poha-cutlet-platter.svg',

  // Desserts (1 photo + 5 bespoke illustrations)
  'Hot Gulab Jamun': '/images/dishes/hot-gulab-jamun.jpg',
  'Filter Coffee Brownie': '/images/dishes/filter-coffee-brownie.svg',
  'Rasmalai Tres Leches': '/images/dishes/rasmalai-tres-leches.svg',
  'Gajar Halwa Tart': '/images/dishes/gajar-halwa-tart.svg',
  'Malai Kulfi Stick': '/images/dishes/malai-kulfi-stick.svg',
  'Warm Besan Ladoo Duo': '/images/dishes/warm-besan-ladoo-duo.svg',
};

const CATEGORY_FALLBACKS = {
  Coffee: '/images/cat-coffee.jpg',
  Tea: '/images/cat-tea.jpg',
  Snacks: '/images/hero-cafe.jpg',
  Desserts: '/images/cat-desserts.jpg',
};

export function getDishPhoto(item) {
  if (!item) return '/images/cat-coffee.jpg';
  return DISH_PHOTOS[item.name] || CATEGORY_FALLBACKS[item.category] || '/images/cat-coffee.jpg';
}
