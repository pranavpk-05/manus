import { CORE_CONCEPTS } from "../client/src/lib/concepts";
import { ICON_KEYS } from "../shared/icons";

const known = new Set<string>(ICON_KEYS);
const missing = [...new Set(CORE_CONCEPTS.map(c => c.icon).filter(i => !known.has(i)))];
console.log(missing.join(", ") || "all icons known");
