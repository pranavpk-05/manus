export type Lang = "en" | "ml" | "hi";

export const LANGS: Lang[] = ["en", "ml", "hi"];

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  ml: "മലയാളം",
  hi: "हिन्दी",
};

export const SPEECH_LANG: Record<Lang, string> = { en: "en-IN", ml: "ml-IN", hi: "hi-IN" };

export type ConceptRole = "pronoun" | "modal" | "verb" | "noun" | "attr" | "question" | "particle" | "phrase" | "feeling";

export type ConceptCategory =
  | "core"
  | "people"
  | "food"
  | "body"
  | "places"
  | "things"
  | "activities"
  | "feelings"
  | "learning"
  | "custom";

export type Labels = Record<Lang, string>;

export interface Concept {
  id: string;
  role: ConceptRole;
  category: ConceptCategory;
  icon: string;
  labels: Labels;
  /** Complete utterance for particles, rendered as-is. */
  fixed?: Partial<Record<Lang, string>>;
  /** Alternate grammatical forms used inside templates. */
  forms?: {
    attr?: Partial<Record<Lang, string>>;
    loc?: Partial<Record<Lang, string>>;
    feel?: Partial<Record<Lang, string>>;
  };
  /** Mass / uncountable nouns take "some" in English. */
  mass?: boolean;
  clarifications?: string[];
  actions?: string[];
  photo?: string;
  source: "core" | "custom" | "learned";
  approved: boolean;
  createdAt?: number;
}

export interface MessageOption {
  text_en: string;
  text_ml: string;
  text_hi: string;
  icon: string;
}

export interface RecognizedObject {
  label_en: string;
  label_ml: string;
  label_hi: string;
  icon: string;
  category: "object" | "food" | "person" | "place" | "activity" | "body" | "clothing" | "learning";
  /** Messages that talk about this specific object. */
  options?: MessageOption[];
}

export interface RecognizeResult {
  description: string;
  objects: RecognizedObject[];
  options: MessageOption[];
}

export interface RespondResult {
  question_type: "choice" | "yes_no" | "open" | "instruction" | "statement";
  simplified_en: string;
  simplified_ml: string;
  simplified_hi: string;
  options: MessageOption[];
}

export interface LessonSection {
  title: string;
  body: string;
  icon: string;
}

export interface LessonActivity {
  question: string;
  options: { label: string; correct: boolean; icon: string }[];
  explanation: string;
}

export interface LessonVocabulary {
  en: string;
  ml: string;
  hi: string;
  icon: string;
}

export interface Lesson {
  title: string;
  objective: string;
  sections: LessonSection[];
  example: string;
  activities: LessonActivity[];
  vocabulary: LessonVocabulary[];
}

export interface SavedLesson extends Lesson {
  id: string;
  lang: Lang;
  source: "object" | "document" | "topic";
  sourceLabel?: string;
  createdAt: number;
  reviewed?: boolean;
}

export interface Settings {
  interfaceLang: Lang;
  /** Language the partner speaks; used for microphone input in RESPOND. */
  partnerLang: Lang | "auto";
  outputLang: Lang;
  textScale: "normal" | "large" | "xlarge";
  tileSize: "standard" | "large" | "xlarge";
  tilesPerRow: 2 | 3 | 4;
  speechRate: number;
  serverVoice: boolean;
  audioGuidance: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
  showLabels: boolean;
  scanEnabled: boolean;
  scanSpeedMs: number;
  scanAutoSpeak: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  interfaceLang: "en",
  partnerLang: "auto",
  outputLang: "en",
  textScale: "normal",
  tileSize: "large",
  tilesPerRow: 3,
  speechRate: 1,
  serverVoice: true,
  audioGuidance: true,
  highContrast: false,
  reduceMotion: false,
  showLabels: true,
  scanEnabled: false,
  scanSpeedMs: 1600,
  scanAutoSpeak: false,
};

export interface UsageEvent {
  id: string;
  conceptId: string;
  at: number;
}

/* ------------------------------ Visual scenes ------------------------------ */

export interface SceneHotspot {
  id: string;
  /** Normalised bounding box, 0..1 relative to the image. */
  x: number;
  y: number;
  w: number;
  h: number;
  label_en: string;
  label_ml: string;
  label_hi: string;
  icon: string;
  options: MessageOption[];
  /** True when a caregiver placed or corrected this hotspot by hand. */
  manual?: boolean;
}

export interface SavedScene {
  id: string;
  name: string;
  photo: string;
  hotspots: SceneHotspot[];
  lang: Lang;
  createdAt: number;
}

/* --------------------------- Adaptive learning --------------------------- */

export interface ConceptProgress {
  /** Concept id (learned-* or core id) or `lesson:<lessonId>`. */
  key: string;
  attempts: number;
  correct: number;
  /** Preferred presentation for this concept. */
  presentation: "visual" | "audio" | "both";
  /** Spaced-practice state. */
  intervalDays: number;
  ease: number;
  dueAt: number;
  lastAt: number;
  /** Stored alternative explanations, newest last. */
  explanations?: { style: "visual" | "audio"; text: string; at: number }[];
}

export interface LessonResultRecord {
  lessonId: string;
  correct: number;
  total: number;
  at: number;
  vocabularySaved: string[];
}

/* ----------------------------- Conversations ----------------------------- */

export interface ConversationTurn {
  id: string;
  role: "partner" | "me";
  text: string;
  lang: Lang;
  at: number;
}
