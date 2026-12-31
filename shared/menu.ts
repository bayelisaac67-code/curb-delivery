// The sample menu. Prices are in US cents.
export type Size = "small" | "medium" | "large";
export type Kind = "pizza" | "hot" | "cold";
export type Item = { id: string; name: string; kind: Kind; price: number | Record<Size, number>; aliases: string[] };

const pizza = (small: number, medium: number, large: number) => ({ small, medium, large });

export const MENU: Item[] = [
  { id: "pepperoni", name: "Pepperoni pizza", kind: "pizza", price: pizza(1200, 1500, 1900), aliases: ["pepperoni pizza", "pepperoni pie", "pepperoni"] },
  { id: "margherita", name: "Margherita pizza", kind: "pizza", price: pizza(1100, 1400, 1700), aliases: ["margherita pizza", "margarita pizza", "cheese pizza", "plain pizza", "margherita", "margarita"] },
  { id: "veggie", name: "Veggie pizza", kind: "pizza", price: pizza(1200, 1500, 1800), aliases: ["veggie pizza", "vegetable pizza", "vegetarian pizza", "veggie", "vegetarian"] },
  { id: "bbq", name: "BBQ chicken pizza", kind: "pizza", price: pizza(1300, 1600, 2000), aliases: ["bbq chicken pizza", "barbecue chicken pizza", "chicken pizza", "bbq pizza", "bbq chicken", "barbecue chicken"] },
  { id: "jollof", name: "Jollof rice", kind: "hot", price: 1300, aliases: ["jollof rice", "jollof", "jolof rice", "jolof"] },
  { id: "wings", name: "Hot wings", kind: "hot", price: 900, aliases: ["hot wings", "chicken wings", "wings"] },
  { id: "garlic", name: "Garlic bread", kind: "hot", price: 600, aliases: ["garlic bread", "garlic breads"] },
  { id: "sobolo", name: "Sobolo", kind: "cold", price: 400, aliases: ["sobolo", "sobolos", "hibiscus drink", "hibiscus"] },
  { id: "cola", name: "Cola", kind: "cold", price: 300, aliases: ["coca cola", "cola", "colas", "coke", "cokes"] },
  { id: "water", name: "Water", kind: "cold", price: 200, aliases: ["bottle of water", "bottles of water", "water", "waters"] },
];

export const EXTRAS: { id: string; name: string; price: number; aliases: string[] }[] = [
  { id: "mushrooms", name: "mushrooms", price: 150, aliases: ["mushrooms", "mushroom"] },
  { id: "olives", name: "olives", price: 150, aliases: ["olives", "olive"] },
  { id: "onions", name: "onions", price: 150, aliases: ["onions", "onion"] },
  { id: "jalapenos", name: "jalapeños", price: 150, aliases: ["jalapenos", "jalapeno"] },
  { id: "cheese", name: "extra cheese", price: 150, aliases: ["extra cheese", "more cheese"] },
];

export const SIZES: Size[] = ["small", "medium", "large"];
export const itemById = (id: string) => MENU.find((m) => m.id === id);
export const extraById = (id: string) => EXTRAS.find((e) => e.id === id);
export const money = (cents: number) => "$" + (cents / 100).toFixed(2);
