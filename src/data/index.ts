import countries from './countries.json';
import dogs from './dogs.json';
import elements from './elements.json';
import cities from './cities.json';
import animals from './animals.json';
import sports from './sports.json';
import instruments from './instruments.json';
import produce from './produce.json';

export interface CategoryEntry {
  name: string;
  popularity: number;
  aliases: string[];
}

export interface AmbiguousAlias {
  alias: string;
  options: string[];
}

export interface CategoryDataset {
  id: string;
  title: string;
  prompt: string;
  subtitle: string;
  icon: string;
  entries: CategoryEntry[];
  ambiguous?: AmbiguousAlias[];
}

export const CATEGORIES: CategoryDataset[] = [
  countries as CategoryDataset,
  dogs as CategoryDataset,
  elements as CategoryDataset,
  cities as CategoryDataset,
  animals as CategoryDataset,
  sports as CategoryDataset,
  instruments as CategoryDataset,
  produce as CategoryDataset,
];

export const CATEGORY_BY_ID: Record<string, CategoryDataset> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
);
