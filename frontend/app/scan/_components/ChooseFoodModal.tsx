"use client";

import { useState } from "react";
import ModalShell from "@/components/ModalShell";
import { type FoodChoice, formatFoodName } from "@/lib/scan/api";

type Props = {
  choices: FoodChoice[];
  onRetake: () => void;
  onSelect: (food: FoodChoice) => void;
};

export default function ChooseFoodModal({ choices, onRetake, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const query = formatFoodName(search.trim().toLowerCase());
  const matches = choices.filter((food) =>
    formatFoodName(food.name).toLowerCase().includes(query),
  );

  return (
    <ModalShell
      ariaLabel="Choose a food"
      onClose={onRetake}
      className="z-60"
      panelClassName="flex max-h-[85dvh] max-w-lg flex-col rounded-2xl bg-background p-6 text-secondary"
    >
      <h2 className="pr-10 font-display text-2xl font-semibold">Choose a food</h2>
      <p className="mt-2 font-body text-sm">
        We couldn’t identify this photo. Choose a food to review its servings or try another photo.
      </p>
      <input
        type="search"
        aria-label="Search foods"
        placeholder="Search foods"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="my-4 w-full rounded-xl border border-primary/40 bg-white px-4 py-3 focus:outline-primary"
      />
      <ul className="min-h-0 divide-y divide-secondary/10 overflow-y-auto">
        {matches.map((food) => (
          <li key={food.id}>
            <button
              type="button"
              onClick={() => onSelect(food)}
              className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-3 text-left hover:bg-primary/10"
            >
              <span className="font-medium capitalize">{formatFoodName(food.name)}</span>
              <span className="text-right text-sm">{food.serving_description}</span>
            </button>
          </li>
        ))}
      </ul>
      {!matches.length && <p role="status">No matches. Try a shorter name.</p>}
      <button
        type="button"
        onClick={onRetake}
        className="mt-4 rounded-full border border-primary px-4 py-2 font-medium text-primary"
      >
        Try another photo
      </button>
    </ModalShell>
  );
}
