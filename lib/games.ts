export const COMING_SOON = {
  roulette: { name: "Roulette", text: "Pick a number or colour and spin." },
  "lion-tiger": { name: "Lion Tiger", text: "Two cards. The higher one wins." },
  "greedy-cat": { name: "Greedy Cat", text: "Guess the cat's next meal." },
} as const;
export type SoonId = keyof typeof COMING_SOON;
