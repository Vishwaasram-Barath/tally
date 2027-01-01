// An emoji guessed from a food's name, for foods that have no icon of their own.
// The first matching line wins, so dishes come before their ingredients ("banana milkshake", "egg fried rice").
const GUESSES: [string, string][] = [
  ['🍕', 'pizza'], ['🍔', 'burger'], ['🌭', 'hot ?dog|sausage'], ['🥪', 'sandwich|toast(ed)? sandwich'], ['🌯', 'wrap|burrito|kathi roll|frankie'], ['🌮', 'taco'],
  ['🥟', 'momo|dumpling|samosa|gyoza'], ['🍜', 'noodle|ramen|maggi|chow ?mein'], ['🍝', 'pasta|spaghetti|macaroni|penne|lasagne|lasagna'],
  ['🍛', 'biryani|biriyani|pulao|pulav|curry|dal|dhal|daal|sambar|rajma|chole|chana|masala|korma|khichdi'],
  ['🫓', 'roti|chapati|chapathi|paratha|parotta|naan|dosa|uttapam|tortilla|kulcha|puri|poori'], ['🍚', 'idli|rice|poha|upma'],
  ['🥤', 'shake|smoothie|soda|cola|soft drink|lassi|buttermilk'], ['🧃', 'juice'], ['☕', 'coffee|latte|cappuccino|espresso'], ['🍵', 'tea|chai'],
  ['🍺', 'beer|lager'], ['🍷', 'wine'], ['🥃', 'whisky|whiskey|vodka|rum|gin'],
  ['🍨', 'ice ?cream|kulfi|gelato'], ['🍰', 'cake|brownie|pastry'], ['🍪', 'cookie|biscuit'], ['🍫', 'chocolate|protein bar|kitkat'], ['🍩', 'donut|doughnut'],
  ['🍮', 'kheer|halwa|pudding|custard|gulab jamun|jalebi|ladoo|laddu|barfi'], ['🍬', 'candy|sweets?|sugar|jaggery'], ['🍯', 'honey|syrup|jam'],
  ['🥣', 'oats?|oatmeal|porridge|muesli|granola|cereal|corn ?flakes|yogurt|yoghurt|yaourt|joghurt|jogurt|curd|dahi|griego|skyr|activia|bifidus|raita|soup'],
  ['🥛', 'milk|kefir|whey|protein powder|soy|soja\\w*'], ['🧀', 'cheese|paneer|tofu'], ['🧈', 'butter|ghee|margarine'], ['🫒', 'oil|olive'],
  ['🥜', 'peanut|almond|cashew|walnut|pistachio|nuts?'], ['🫘', 'beans?|lentil|sprouts|soya|moong'],
  ['🍳', 'egg|omelette|omelet'], ['🍗', 'chicken|turkey'], ['🥩', 'beef|mutton|lamb|steak|pork|meat'], ['🥓', 'bacon|ham|salami'],
  ['🦐', 'prawn|shrimp'], ['🐟', 'fish|tuna|salmon|sardine|mackerel'], ['🍟', 'fries|chips|crisps'], ['🍿', 'popcorn'],
  ['🍞', 'bread|toast|bun|bagel|pav'], ['🥞', 'pancake|waffle'], ['🥗', 'salad'],
  ['🍌', 'banana'], ['🍏', 'apple'], ['🥭', 'mango'], ['🍊', 'orange|mandarin'], ['🍇', 'grapes?|raisin'], ['🍓', 'strawberr(y|ie)|berr(y|ie)'],
  ['🍉', 'watermelon'], ['🍈', 'melon|papaya|guava'], ['🍍', 'pineapple'], ['🍑', 'peach'], ['🍐', 'pear'], ['🥝', 'kiwi'], ['🍋', 'lemon|lime'],
  ['🥥', 'coconut|coco|kokos\\w*'], ['🌴', 'dates?|fig'], ['🥑', 'avocado'], ['🍅', 'tomato'], ['🥔', 'potato|aloo'], ['🍠', 'sweet potato'],
  ['🥕', 'carrot'], ['🥒', 'cucumber'], ['🌽', 'corn|maize'], ['🥦', 'broccoli|cauliflower|gobi'], ['🥬', 'spinach|palak|cabbage|lettuce|greens'],
  ['🧅', 'onion'], ['🧄', 'garlic'], ['🍆', 'eggplant|brinjal'], ['🍄', 'mushroom'], ['🫛', 'peas?'], ['💧', 'water'],
]

// Whole words only, plural allowed, so "steak" is not tea and "eggplant" is not egg.
const PATTERNS = GUESSES.map(([emoji, words]) => [emoji, new RegExp(`\\b(?:${words})(?:e?s)?\\b`, 'i')] as const)

const guess = (text: string) => PATTERNS.find(([, words]) => words.test(text))?.[0]

/** The icon chosen for the food, or a guess from its name, then from its brand or other detail. The plate is what new foods start with, so it does not count as chosen. */
export const foodEmoji = (name: string, chosen?: string | null, detail = '') =>
  (chosen && chosen !== '🍽️' ? chosen : guess(name) ?? guess(detail)) ?? '🍽️'
