export interface CuisineMedia {
  src: string;
  alt: string;
  accentClass: string;
  tagline: string;
}

const DEFAULT_MEDIA: CuisineMedia = {
  src: "/images/pantry-ingredients.jpg",
  alt: "Editorial spices and culinary ingredients",
  accentClass: "border-t-primary",
  tagline: "Curated dining",
};

export const CUISINE_MEDIA_MAP: Record<string, CuisineMedia> = {
  "South Indian": {
    src: "/images/hero-table.jpg",
    alt: "Editorial South Indian masala dosa and chutneys",
    accentClass: "border-t-[#1f6a44]",
    tagline: "Crisp dosas & chutneys",
  },
  "North Indian": {
    src: "/images/cuisine-north-indian.jpg",
    alt: "Editorial North Indian paneer curry and garlic naan",
    accentClass: "border-t-[#c95d24]",
    tagline: "Rich gravies & breads",
  },
  Biryani: {
    src: "/images/editorial-biryani.jpg",
    alt: "Editorial aromatic biryani served in a clay handi",
    accentClass: "border-t-[#9a5b08]",
    tagline: "Slow-cooked classics",
  },
  Chinese: {
    src: "/images/cuisine-chinese.jpg",
    alt: "Editorial wok-tossed noodles with crisp vegetables",
    accentClass: "border-t-[#8c2d2d]",
    tagline: "Wok-tossed favourites",
  },
  Desserts: {
    src: "/images/cuisine-desserts.jpg",
    alt: "Editorial Indian saffron desserts on ceramic plates",
    accentClass: "border-t-[#7a4f36]",
    tagline: "Sweet finishes",
  },
  Seafood: {
    src: "/images/cuisine-seafood.jpg",
    alt: "Editorial coastal Malabar curry with curry leaves and lime",
    accentClass: "border-t-[#23536b]",
    tagline: "Coastal spice blends",
  },
  Healthy: {
    src: "/images/pantry-ingredients.jpg",
    alt: "Editorial fresh aromatics and whole ingredients",
    accentClass: "border-t-[#4f6f1f]",
    tagline: "Balanced bowls",
  },
  "Street Food": {
    src: "/images/cuisine-street-food.jpg",
    alt: "Editorial golden samosa chaat and dahi puri platter",
    accentClass: "border-t-[#b85d19]",
    tagline: "Bold everyday plates",
  },
};

export function getCuisineMedia(cuisine: string): CuisineMedia {
  return CUISINE_MEDIA_MAP[cuisine] ?? DEFAULT_MEDIA;
}

export const DISCOVERY_CATEGORIES = [
  {
    cuisine: "South Indian",
    label: "South Indian",
    src: "/images/hero-table.jpg",
    caption: "Dosa, idli & sambar",
  },
  {
    cuisine: "North Indian",
    label: "North Indian",
    src: "/images/cuisine-north-indian.jpg",
    caption: "Curries & warm naan",
  },
  {
    cuisine: "Biryani",
    label: "Biryani",
    src: "/images/editorial-biryani.jpg",
    caption: "Fragrant rice bowls",
  },
  {
    cuisine: "Chinese",
    label: "Chinese",
    src: "/images/cuisine-chinese.jpg",
    caption: "Noodles & stir-fries",
  },
  {
    cuisine: "Desserts",
    label: "Desserts",
    src: "/images/cuisine-desserts.jpg",
    caption: "Mithai & treats",
  },
  {
    cuisine: "Healthy",
    label: "Healthy",
    src: "/images/pantry-ingredients.jpg",
    caption: "Light & fresh picks",
  },
] as const;
