/**
 * Stable list of pictogram keys understood by both the AI service and the
 * client icon renderer. Keeping the vocabulary closed lets the model pick a
 * recognizable symbol without inventing names the UI cannot draw.
 */
export const ICON_KEYS = [
  "yes", "no", "stop", "help", "more", "less", "again", "question",
  "unknown", "understand", "me", "you", "want", "need", "like", "dislike",
  "go", "come", "give", "take", "see", "know", "think", "where", "when",
  "why", "what", "please", "thanks", "wait", "finished", "look", "listen",
  "feel", "love", "not", "water", "cup", "food", "fruit", "vegetable",
  "plate", "spoon", "book", "pencil", "notebook", "bag", "phone", "umbrella",
  "shirt", "shoe", "toothbrush", "soap", "towel", "bed", "chair", "table",
  "door", "key", "clock", "light", "fan", "car", "bus", "train", "tree",
  "flower", "sun", "cloud", "rain", "home", "school", "hospital", "shop",
  "person", "family", "friend", "doctor", "heart", "happy", "sad", "angry",
  "tired", "calm", "pain", "hand", "head", "stomach", "eye", "ear", "tooth", "music",
  "tv", "game", "ball", "dog", "cat", "bird", "toilet", "wash", "sleep",
  "eat", "drink", "walk", "run", "sit", "stand", "read", "write", "learn",
  "star", "numbers", "colors", "shapes", "idea", "work", "money", "weather",
  "outside", "inside", "hot", "cold", "big", "small", "fast", "slow", "clean",
  "dirty", "open", "close", "turn", "push", "pull", "watch", "cut", "cook",
  "medicine", "call", "message", "bathroom", "socks", "hat", "glasses",
] as const;

export type IconKey = (typeof ICON_KEYS)[number];

export const ICON_KEY_PROMPT = ICON_KEYS.join(", ");
