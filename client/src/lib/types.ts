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
  source: "object" | "document" | "topic" | "agent";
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
  /** Caregiver consent for background Manus agent tasks. */
  agentEnabled: boolean;
  /** Consent to send learning counts (no photos or conversations) to the agent. */
  agentShareLearning: boolean;
  /** Optional personal gesture recognition (experimental, camera, local only). */
  gestureEnabled: boolean;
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
  agentEnabled: false,
  agentShareLearning: false,
  gestureEnabled: false,
};

export interface UsageEvent {
  id: string;
  conceptId: string;
  at: number;
}

/* ------------------------ Personal communication graph ------------------------ */

export type CommunicationContext = "meal" | "hospital" | "classroom" | "travel" | "home" | "social";

export const CONTEXTS: { id: CommunicationContext; key: string; icon: string }[] = [
  { id: "meal", key: "ctxMeal", icon: "food" },
  { id: "hospital", key: "ctxHospital", icon: "doctor" },
  { id: "classroom", key: "ctxClassroom", icon: "book" },
  { id: "travel", key: "ctxTravel", icon: "bus" },
  { id: "home", key: "ctxHome", icon: "home" },
  { id: "social", key: "ctxSocial", icon: "friend" },
];

/** A user-confirmed link between a context and a concept, with its evidence. */
export interface Association {
  /** `${context}:${conceptId}` */
  id: string;
  context: CommunicationContext;
  conceptId: string;
  /** Times the person chose this concept in this context. */
  count: number;
  /** Times it was selected from a recommendation in this context. */
  accepted: number;
  lastAt: number;
}

export type InteractionKind =
  | "select"
  | "recommendation"
  | "recommendation-accepted"
  | "say"
  | "gesture-match"
  | "gesture-confirm"
  | "repair"
  | "understand";

/** Local, bounded replay log. No audio, images or model reasoning. */
export interface InteractionEvent {
  id: string;
  at: number;
  kind: InteractionKind;
  /** Short human-readable detail, e.g. a concept label. */
  detail: string;
  context?: CommunicationContext;
  /** Wall-clock duration of the action that produced this event. */
  durationMs?: number;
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

/* --------------------------- Situation packs (agent) --------------------------- */

export type SituationId = "hospital" | "shopping" | "restaurant" | "travel" | "classroom" | "social";

export const SITUATIONS: { id: SituationId; label: string; hint: string }[] = [
  { id: "hospital", label: "Hospital visit", hint: "Waiting room, nurse, doctor, pain, tests" },
  { id: "shopping", label: "Shopping", hint: "Finding items, prices, paying" },
  { id: "restaurant", label: "Restaurant", hint: "Ordering, allergies, asking for the bill" },
  { id: "travel", label: "Travel", hint: "Bus, train, airport, directions, delays" },
  { id: "classroom", label: "Classroom", hint: "Asking for repetition, materials, a break" },
  { id: "social", label: "Social", hint: "Greetings, joining in, leaving politely" },
];

export interface PackPhrase {
  id: string;
  labels: Labels;
  phrase: Labels;
  icon: string;
}

export interface SituationPack {
  id: string;
  situation: SituationId;
  title: string;
  summary: string;
  groups: { name: string; phrases: PackPhrase[] }[];
  likelyQuestions: { question: Labels; answerHint: string }[];
  practice: { prompt: Labels }[];
  lang: Lang;
  createdAt: number;
}

export interface PhraseShortcut {
  id: string;
  label: Labels;
  phrase: Labels;
  icon: string;
  replaces: string[];
  reason: string;
  createdAt: number;
}

export type AgentJobStatus = "running" | "waiting" | "done" | "error" | "cancelled";

export interface AgentLessonResult extends Lesson {
  focus_concepts: { key: string; label: string; reason: string }[];
  review_activities: LessonActivity[];
}

export interface AgentPackResult {
  title: string;
  summary: string;
  groups: {
    name: string;
    phrases: {
      label_en: string;
      label_ml: string;
      label_hi: string;
      icon: string;
      phrase_en: string;
      phrase_ml: string;
      phrase_hi: string;
    }[];
  }[];
  likely_questions: { question_en: string; question_ml: string; question_hi: string; answer_hint: string }[];
  practice: { prompt_en: string; prompt_ml: string; prompt_hi: string }[];
}

export interface AgentShortcutResult {
  summary: string;
  shortcuts: Omit<PhraseShortcut, "id" | "createdAt">[];
}

export interface AgentJob {
  id: string;
  kind: "lesson" | "pack" | "shortcuts";
  status: AgentJobStatus;
  createdAt: number;
  updatedAt: number;
  taskUrl?: string;
  result?: unknown;
  error?: string;
  errorCode?: string;
  cached?: boolean;
}

/* ------------------------------ Daily routines ------------------------------ */

export interface RoutineStep {
  id: string;
  text: Labels;
  icon: string;
  /** Personal photograph (data URL) shown above the step. */
  photo?: string;
}

export interface Routine {
  id: string;
  title: string;
  icon: string;
  /** Where the routine came from, for honest labelling. */
  source: "template" | "personal";
  steps: RoutineStep[];
  createdAt: number;
  updatedAt: number;
}

/* --------------------------- Conversation rehearsal --------------------------- */

export interface RehearsalOption {
  id: string;
  /** Label in the interface language. */
  label: Labels;
  /** Exact wording spoken in the output language. */
  phrase: Labels;
  icon: string;
  /** What the practice partner says next on this branch. */
  reply: Labels;
}

export interface RehearsalStep {
  id: string;
  /** What the practice partner says at this point. */
  partner: Labels;
  options: RehearsalOption[];
}

export interface RehearsalPreference {
  /** `${packId}:${stepIndex}` */
  id: string;
  packId: string;
  stepIndex: number;
  optionId: string;
  at: number;
}

/* --------------------------- Communication passport --------------------------- */

export interface Passport {
  name: string;
  preferredLang: Lang;
  otherLangs: Lang[];
  /** Interaction method ids; rendered with translated labels. */
  interaction: string[];
  assistance: string[];
  contactName: string;
  contactPhone: string;
  updatedAt: number;
}

/* --------------------------- Personal gestures --------------------------- */

export interface GestureDefinition {
  id: string;
  name: string;
  /** Optional board concept this gesture means, so output follows the speech language. */
  conceptId?: string;
  /** Exact phrase spoken after the person confirms the recognised gesture. */
  phrase: string;
  /** Normalised 42-number landmark vectors recorded by the person. */
  samples: number[][];
}

export interface GestureProfile {
  gestures: GestureDefinition[];
  threshold: number;
  updatedAt: number;
}

export const DEFAULT_PASSPORT: Passport = {
  name: "",
  preferredLang: "en",
  otherLangs: [],
  interaction: ["app", "time"],
  assistance: [],
  contactName: "",
  contactPhone: "",
  updatedAt: 0,
};
