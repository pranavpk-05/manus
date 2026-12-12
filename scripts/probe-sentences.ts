import { CORE_CONCEPTS } from "../client/src/lib/concepts";
import { buildSentence } from "../client/src/lib/sentence";

const pick = (ids: string[]) => ids.map(id => CORE_CONCEPTS.find(c => c.id === id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

const combos = [
  ["i", "want", "water", "cold"],
  ["i", "not", "like", "food"],
  ["pain", "head"],
  ["where", "toilet"],
  ["i", "want", "go", "home"],
  ["i", "feel", "sad"],
  ["help"],
  ["i", "need", "toilet"],
];

for (const combo of combos) {
  const result = buildSentence(pick(combo));
  console.log(`${combo.join("+")} => ${result?.en} | ${result?.ml} | ${result?.hi} | confident=${result?.confident}`);
}
