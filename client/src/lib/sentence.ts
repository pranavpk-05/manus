import type { Concept, Lang, MessageOption } from "./types";

export interface SentenceResult {
  en: string;
  ml: string;
  hi: string;
  /** False when the combination is outside the common templates and AI help is worth offering. */
  confident: boolean;
  /** Short English description of the structured meaning, for logging and AI prompts. */
  intent: string;
}

const NO_ARTICLE = new Set(["mother", "father", "friend", "teacher", "doctor", "nurse", "family", "child", "carer", "someone"]);
const NO_PREPOSITION_PLACES = new Set(["home", "outside"]);
const PLACES = new Set(["home", "school", "hospital", "shop", "outside", "bathroom", "kitchen", "bus-stop", "garden", "park"]);
const FEELINGS = new Set(["happy", "sad", "angry", "scared", "calm", "excited", "bored", "lonely", "confused", "grateful", "tired"]);

function label(c: Concept, lang: Lang): string {
  return c.labels[lang];
}

function attrLabel(c: Concept, lang: Lang): string {
  return c.forms?.attr?.[lang] ?? c.labels[lang];
}

function feelLabel(c: Concept, lang: Lang): string {
  return c.forms?.feel?.[lang] ?? c.labels[lang];
}

function locLabel(c: Concept, lang: Lang): string {
  return c.forms?.loc?.[lang] ?? c.labels[lang];
}

function joinAttrs(attrs: Concept[], lang: Lang): string {
  return attrs.map(a => attrLabel(a, lang)).join(" ");
}

function joinAttrsEn(attrs: Concept[]): string {
  return attrs.map(a => attrLabel(a, "en").toLowerCase()).join(" ");
}

function englishNounPhrase(concept: Concept, attrs: Concept[], opts: { demonstrative?: boolean } = {}): string {
  const adjs = joinAttrsEn(attrs);
  const noun = label(concept, "en").toLowerCase();
  const head = adjs ? `${adjs} ${noun}` : noun;
  if (NO_ARTICLE.has(concept.id)) return head;
  if (opts.demonstrative) return `this ${head}`;
  if (concept.mass) return `some ${head}`;
  return `the ${head}`;
}

function mlNounPhrase(concept: Concept, attrs: Concept[]): string {
  const adjs = joinAttrs(attrs, "ml");
  return adjs ? `${adjs} ${label(concept, "ml")}` : label(concept, "ml");
}

function hiNounPhrase(concept: Concept, attrs: Concept[]): string {
  const adjs = joinAttrs(attrs, "hi");
  return adjs ? `${adjs} ${label(concept, "hi")}` : label(concept, "hi");
}

const DATIVE = {
  i: { en: "I", ml: "എനിക്ക്", hi: "मुझे" },
  you: { en: "you", ml: "നിങ്ങൾക്ക്", hi: "आपको" },
  we: { en: "we", ml: "ഞങ്ങൾക്ക്", hi: "हमें" },
} as const;

type Subject = keyof typeof DATIVE;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function finish(sentence: string): string {
  const s = sentence.trim();
  if (!s) return s;
  return /[.!?।]$/.test(s) ? capitalize(s) : `${capitalize(s)}.`;
}

function fixedFor(c: Concept): SentenceResult | null {
  if (!c.fixed) return null;
  return {
    en: c.fixed.en ?? label(c, "en"),
    ml: c.fixed.ml ?? label(c, "ml"),
    hi: c.fixed.hi ?? label(c, "hi"),
    confident: true,
    intent: `utterance:${c.id}`,
  };
}

function feelingSentence(feeling: Concept, negated: boolean): SentenceResult {
  const en = negated ? `I do not feel ${feelLabel(feeling, "en").toLowerCase()}` : `I feel ${feelLabel(feeling, "en").toLowerCase()}`;
  const ml = negated
    ? `എനിക്ക് ${feelLabel(feeling, "ml")} തോന്നുന്നില്ല`
    : `എനിക്ക് ${feelLabel(feeling, "ml")} തോന്നുന്നു`;
  const hi = negated
    ? `मुझे ${feelLabel(feeling, "hi")} नहीं लग रहा है`
    : `मुझे ${feelLabel(feeling, "hi")} लग रहा है`;
  return { en: finish(en), ml: finish(ml), hi: finish(hi), confident: true, intent: `feel:${feeling.id}` };
}

function painSentence(body: Concept | undefined, negated: boolean): SentenceResult {
  if (!body) {
    const base = CORE_PAIN_FIXED;
    return negated
      ? { en: "I am not in pain.", ml: "എനിക്ക് വേദനയില്ല.", hi: "मुझे दर्द नहीं है।", confident: true, intent: "pain" }
      : { ...base, confident: true };
  }
  let en: string;
  if (!negated) {
    if (body.id === "head") en = "I have a headache.";
    else if (body.id === "tooth") en = "I have a toothache.";
    else if (body.id === "stomach") en = "My stomach hurts.";
    else en = `My ${label(body, "en").toLowerCase()} hurts.`;
  } else {
    en = `I do not have pain in my ${label(body, "en").toLowerCase()}.`;
  }
  const ml = negated
    ? `എന്റെ ${locLabel(body, "ml")} വേദനയില്ല`
    : `എന്റെ ${locLabel(body, "ml")} വേദനയുണ്ട്`;
  const hi = negated
    ? `मेरे ${locLabel(body, "hi")} दर्द नहीं है`
    : `मेरे ${locLabel(body, "hi")} दर्द है`;
  return { en, ml: finish(ml), hi: finish(hi), confident: true, intent: `pain:${body.id}` };
}

const CORE_PAIN_FIXED: SentenceResult = {
  en: "I am in pain.",
  ml: "എനിക്ക് വേദനയുണ്ട്.",
  hi: "मुझे दर्द है।",
  confident: true,
  intent: "pain",
};

function questionSentence(question: Concept, objects: Concept[], attrs: Concept[]): SentenceResult | null {
  const obj = objects[0];
  const id = question.id;
  if (id === "where") {
    if (!obj) return { en: "Where?", ml: "എവിടെ?", hi: "कहाँ?", confident: true, intent: "where" };
    const npEn = englishNounPhrase(obj, attrs);
    return {
      en: `Where is ${npEn}?`,
      ml: `${mlNounPhrase(obj, attrs)} എവിടെയാണ്?`,
      hi: `${hiNounPhrase(obj, attrs)} कहाँ है?`,
      confident: true,
      intent: `where:${obj.id}`,
    };
  }
  if (id === "what") {
    if (!obj) return { en: "What is this?", ml: "ഇത് എന്താണ്?", hi: "यह क्या है?", confident: true, intent: "what" };
    return {
      en: `What is ${englishNounPhrase(obj, attrs)}?`,
      ml: `${mlNounPhrase(obj, attrs)} എന്താണ്?`,
      hi: `${hiNounPhrase(obj, attrs)} क्या है?`,
      confident: true,
      intent: `what:${obj.id}`,
    };
  }
  if (id === "why") return { en: "Why is that?", ml: "അത് എന്തുകൊണ്ട്?", hi: "वह क्यों?", confident: true, intent: "why" };
  if (id === "when") return { en: "When?", ml: "എപ്പോൾ?", hi: "कब?", confident: true, intent: "when" };
  return null;
}

function modalSentence(subject: Subject, modal: Concept, negated: boolean, obj: Concept | undefined, attrs: Concept[]): SentenceResult {
  const id = modal.id;
  const d = DATIVE[subject];
  const demonstrative = Boolean(obj && obj.id === "food");

  if (!obj) {
    // Modal on its own: offer a short useful sentence.
    const en = subject === "i" ? (id === "want" ? "I want something." : id === "need" ? "I need something." : "I like that.") : "I would like something.";
    const ml = `${d.ml} എന്തെങ്കിലും ${id === "like" || id === "dislike" ? "ഇഷ്ടമാണ്" : "വേണം"}.`;
    const hi = `${d.hi} कुछ चाहिए।`;
    return { en, ml: finish(ml), hi: finish(hi), confident: false, intent: `${subject}:${id}` };
  }

  // "Yes" and "No" answer the previous question. Used after want/need/like they
  // mean "that", so the sentence keeps the answer instead of dropping it and
  // saying only "I want something."
  if (obj.id === "yes" || obj.id === "no") {
    const negative = obj.id === "no" || negated;
    const positive =
      id === "want" || id === "need"
        ? subject === "i"
          ? "I want that."
          : "We want that."
        : subject === "i"
          ? "I like that."
          : "We like that.";
    const negativeEn =
      id === "want" || id === "need"
        ? subject === "i"
          ? "I do not want that."
          : "We do not want that."
        : subject === "i"
          ? "I do not like that."
          : "We do not like that.";
    const mlPositive = id === "want" || id === "need" ? `${d.ml} അത് വേണം` : `${d.ml} അത് ഇഷ്ടമാണ്`;
    const mlNegative = id === "want" || id === "need" ? `${d.ml} അത് വേണ്ട` : `${d.ml} അത് ഇഷ്ടമല്ല`;
    const hiPositive = id === "want" || id === "need" ? `${d.hi} वह चाहिए` : `${d.hi} वह पसंद है`;
    const hiNegative = id === "want" || id === "need" ? `${d.hi} वह नहीं चाहिए` : `${d.hi} वह पसंद नहीं है`;
    return {
      en: negative ? negativeEn : positive,
      ml: finish(negative ? mlNegative : mlPositive),
      hi: finish(negative ? hiNegative : hiPositive),
      confident: true,
      intent: `${subject}:${id}:answer:${obj.id}`,
    };
  }

  const npEn = englishNounPhrase(obj, attrs, { demonstrative });
  const npMl = mlNounPhrase(obj, attrs);
  const npHi = hiNounPhrase(obj, attrs);
  const intent = `${subject}:${negated ? "not:" : ""}${id}:${obj.id}`;

  if (subject === "you") {
    if (id === "want") {
      return {
        en: negated ? `Do you not want ${npEn}?` : `Would you like ${npEn}?`,
        ml: `${d.ml} ${npMl} ${negated ? "വേണ്ടേ" : "വേണോ"}?`,
        hi: `क्या ${d.hi} ${npHi} ${negated ? "नहीं " : ""}चाहिए?`,
        confident: true,
        intent,
      };
    }
    return {
      en: `Do you like ${npEn}?`,
      ml: `${d.ml} ${npMl} ${negated ? "ഇഷ്ടമല്ലേ" : "ഇഷ്ടമാണോ"}?`,
      hi: `क्या ${d.hi} ${npHi} ${negated ? "पसंद नहीं " : "पसंद "}है?`,
      confident: true,
      intent,
    };
  }

  const sEn = subject === "we" ? "We" : "I";
  let en: string;
  let ml: string;
  let hi: string;

  if (id === "want") {
    en = negated ? `${sEn} do not want ${npEn}` : `${sEn} want ${npEn}`;
    ml = negated ? `${d.ml} ${npMl} വേണ്ട` : `${d.ml} ${npMl} വേണം`;
    hi = negated ? `${d.hi} ${npHi} नहीं चाहिए` : `${d.hi} ${npHi} चाहिए`;
  } else if (id === "need") {
    en = negated ? `${sEn} do not need ${npEn}` : `${sEn} need ${npEn}`;
    ml = negated ? `${d.ml} ${npMl} വേണ്ട` : `${d.ml} ${npMl} വേണം`;
    hi = negated ? `${d.hi} ${npHi} की ज़रूरत नहीं है` : `${d.hi} ${npHi} की ज़रूरत है`;
  } else if (id === "like" || id === "dislike") {
    const negative = negated || id === "dislike";
    en = negative ? `${sEn} do not like ${npEn}` : `${sEn} like ${npEn}`;
    ml = negative ? `${d.ml} ${npMl} ഇഷ്ടമല്ല` : `${d.ml} ${npMl} ഇഷ്ടമാണ്`;
    hi = negative ? `${d.hi} ${npHi} पसंद नहीं है` : `${d.hi} ${npHi} पसंद है`;
  } else {
    return fallbackSentence([modal, ...attrs, obj]);
  }

  return { en: finish(en), ml: finish(ml), hi: finish(hi), confident: true, intent };
}

function placePhrase(place: Concept): { en: string; ml: string; hi: string } {
  const ml = locLabel(place, "ml");
  const hi = locLabel(place, "hi");
  if (NO_PREPOSITION_PLACES.has(place.id)) {
    return { en: label(place, "en").toLowerCase(), ml, hi };
  }
  return { en: `to the ${label(place, "en").toLowerCase()}`, ml, hi };
}

function verbSentence(
  subject: Subject,
  verb: Concept,
  negated: boolean,
  objects: Concept[],
  attrs: Concept[],
  modal?: Concept
): SentenceResult {
  const obj = objects[0];
  const d = DATIVE[subject];
  const sEn = subject === "we" ? "We" : subject === "you" ? "You" : "I";
  const intent = `${subject}:${negated ? "not:" : ""}${verb.id}${obj ? `:${obj.id}` : ""}`;
  const npEn = obj ? englishNounPhrase(obj, attrs) : "";
  const npMl = obj ? mlNounPhrase(obj, attrs) : "";
  const npHi = obj ? hiNounPhrase(obj, attrs) : "";

  // "I need to ..." keeps the modal the person actually chose.
  const intentWord = modal?.id === "need" ? "need to" : "want to";
  const build = (en: string, ml: string, hi: string, confident = true): SentenceResult => ({
    en: finish(en),
    ml: finish(ml),
    hi: finish(hi),
    confident,
    intent,
  });

  if (negated) {
    const enVerb = verb.id === "go" ? "go" : verb.id === "eat" ? "eat" : verb.id === "drink" ? "drink" : verb.labels.en.toLowerCase();
    return build(`Please do not ask me to ${enVerb}`, `എനിക്ക് ${verb.labels.ml} വേണ്ട`, `मुझे ${verb.labels.hi} नहीं है`, false);
  }

  switch (verb.id) {
    case "give":
      return obj
        ? build(`Please give me ${npEn}`, `ദയവായി ${d.ml} ${npMl} തരൂ`, `कृपया ${d.hi} ${npHi} दीजिए`)
        : build("Please give it to me.", "ദയവായി അത് എനിക്ക് തരൂ.", "कृपया वह मुझे दीजिए।");
    case "take":
      return obj
        ? build(`${sEn} ${intentWord} take ${npEn}`, `${sEn === "I" ? "ഞാൻ" : "ഞങ്ങൾ"} ${npMl} എടുക്കണം`, `${d.hi} ${npHi} लेना है`)
        : build("Please take it.", "ദയവായി അത് എടുക്കൂ.", "कृपया वह ले लीजिए।");
    case "see":
      return obj
        ? build(`${sEn} ${intentWord} see ${npEn}`, `${d.ml} ${npMl} കാണണം`, `${d.hi} ${npHi} देखना है`)
        : build(`${sEn} want to see.`, `${d.ml} കാണണം`, `${d.hi} देखना है`);
    case "go": {
      if (obj && PLACES.has(obj.id)) {
        const p = placePhrase(obj);
        return build(`${sEn} ${intentWord} go ${p.en}`, `${d.ml} ${p.ml} പോകണം`, `${d.hi} ${p.hi} जाना है`);
      }
      return build(`${sEn} ${intentWord} go.`, `${d.ml} പോകണം`, `${d.hi} जाना है`);
    }
    case "come":
      return obj ? build(`Please come to ${npEn}`, `ദയവായി ${npMl} വരൂ`, `कृपया ${npHi} आइए`) : build("Please come here.", "ദയവായി ഇവിടെ വരൂ.", "कृपया यहाँ आइए।");
    case "eat":
      return obj ? build(`${sEn} ${intentWord} eat ${npEn}`, `${d.ml} ${npMl} കഴിക്കണം`, `${d.hi} ${npHi} खाना है`) : build(`${sEn} ${intentWord} eat.`, `${d.ml} കഴിക്കണം`, `${d.hi} खाना है`);
    case "drink":
      return obj ? build(`${sEn} ${intentWord} drink ${npEn}`, `${d.ml} ${npMl} കുടിക്കണം`, `${d.hi} ${npHi} पीना है`) : build(`${sEn} ${intentWord} drink.`, `${d.ml} കുടിക്കണം`, `${d.hi} पीना है`);
    case "walk":
      return build(`${sEn} want to go for a walk.`, `${d.ml} നടക്കണം`, `${d.hi} टहलने जाना है`);
    case "sit":
      return build(`${sEn} want to sit down.`, `${d.ml} ഇരിക്കണം`, `${d.hi} बैठना है`);
    case "stand":
      return build(`${sEn} want to stand up.`, `${d.ml} എഴുന്നേൽക്കണം`, `${d.hi} खड़ा होना है`);
    case "read":
      return obj ? build(`${sEn} ${intentWord} read ${npEn}`, `${d.ml} ${npMl} വായിക്കണം`, `${d.hi} ${npHi} पढ़ना है`) : build(`${sEn} want to read.`, `${d.ml} വായിക്കണം`, `${d.hi} पढ़ना है`);
    case "write":
      return build(`${sEn} want to write.`, `${d.ml} എഴുതണം`, `${d.hi} लिखना है`);
    case "watch":
      return obj ? build(`${sEn} ${intentWord} watch ${npEn}`, `${d.ml} ${npMl} കാണണം`, `${d.hi} ${npHi} देखना है`) : build(`${sEn} ${intentWord} watch something.`, `${d.ml} എന്തെങ്കിലും കാണണം`, `${d.hi} कुछ देखना है`);
    case "play":
      return build(`${sEn} want to play.`, `${d.ml} കളിക്കണം`, `${d.hi} खेलना है`);
    case "wash":
      return build(`${sEn} want to wash.`, `${d.ml} കഴുകണം`, `${d.hi} धोना है`);
    case "rest":
      return build(`${sEn} need to rest.`, `${d.ml} വിശ്രമിക്കണം`, `${d.hi} आराम करना है`);
    case "study":
      return build(`${sEn} want to study.`, `${d.ml} പഠിക്കണം`, `${d.hi} पढ़ाई करनी है`);
    case "talk":
      return build(`${sEn} want to talk with you.`, `${d.ml} നിങ്ങളോട് സംസാരിക്കണം`, `${d.hi} आपसे बात करनी है`);
    case "call":
      return build(`${sEn} want to make a phone call.`, `${d.ml} ഫോൺ വിളിക്കണം`, `${d.hi} फ़ोन करना है`);
    case "music":
      return build(`${sEn} want to listen to music.`, `${d.ml} സംഗീതം കേൾക്കണം`, `${d.hi} संगीत सुनना है`);
    case "think":
      return obj ? build(`${sEn} think ${npEn} is right.`, `${d.ml} ${npMl} ശരിയാണെന്ന് തോന്നുന്നു`, `${d.hi} मुझे लगता है ${npHi} सही है`, false) : build(`${sEn} think so.`, `എനിക്ക് അങ്ങനെ തോന്നുന്നു.`, `मुझे ऐसा लगता है।`);
    case "know":
      return obj ? build(`${sEn} know ${npEn}.`, `${d.ml} ${npMl} അറിയാം`, `${d.hi} मुझे ${npHi} पता है`) : build(`${sEn} know.`, "എനിക്കറിയാം.", "मुझे पता है।");
    default:
      return fallbackSentence([verb, ...attrs, ...objects]);
  }
}

function fallbackSentence(tokens: Concept[]): SentenceResult {
  return {
    en: finish(tokens.map(x => label(x, "en")).join(" ")),
    ml: finish(tokens.map(x => label(x, "ml")).join(" ")),
    hi: finish(tokens.map(x => label(x, "hi")).join(" ")),
    confident: false,
    intent: tokens.map(x => x.id).join("+"),
  };
}

/**
 * Turn a sequence of selected concepts into one sentence in each language.
 * Deterministic: the same picks always produce the same words.
 */
export function buildSentence(tokens: Concept[]): SentenceResult | null {
  const result = buildSentenceRaw(tokens);
  if (!result) return null;
  // Hindi sentences end with the Devanagari danda rather than a full stop.
  return { ...result, hi: result.hi.replace(/\.$/, "।") };
}

function buildSentenceRaw(tokens: Concept[]): SentenceResult | null {
  if (!tokens.length) return null;

  if (tokens.length === 1) {
    const only = tokens[0];
    const fixed = fixedFor(only);
    if (fixed) return fixed;
    if (only.role === "feeling") return feelingSentence(only, false);
    if (only.id === "pain") return painSentence(undefined, false);
    return fallbackSentence(tokens);
  }

  const negated = tokens.some(x => x.id === "not");
  const subjectToken = tokens.find(x => x.role === "pronoun");
  const subject: Subject = subjectToken?.id === "you" ? "you" : subjectToken?.id === "we" ? "we" : "i";
  const modal = tokens.find(x => x.role === "modal");
  const question = tokens.find(x => x.role === "question");
  const pain = tokens.find(x => x.id === "pain");
  const feeling = tokens.find(x => x.role === "feeling");
  const verb = tokens.find(x => x.role === "verb" && x.id !== "feel");
  const attrs = tokens.filter(x => x.role === "attr");
  const objects = tokens.filter(x => x.role === "noun");
  const fixedTokens = tokens.filter(x => x.role === "particle" && x.id !== "not");
  const answer = tokens.find(x => x.id === "yes" || x.id === "no");

  if (pain) return painSentence(objects.find(o => o.category === "body" && o.id !== "pain"), negated);

  if (feeling) return feelingSentence(feeling, negated);

  if (question) {
    const q = questionSentence(question, objects, attrs);
    if (q) return q;
  }

  if (verb) return verbSentence(subject, verb, negated, objects, attrs, modal);

  if (modal) return modalSentence(subject, modal, negated, objects[0] ?? answer, attrs);

  if (objects.length) {
    const main = objects[0];
    const npEn = englishNounPhrase(main, attrs);
    return {
      en: finish(npEn),
      ml: finish(mlNounPhrase(main, attrs)),
      hi: finish(hiNounPhrase(main, attrs)),
      confident: false,
      intent: `noun:${main.id}`,
    };
  }

  if (fixedTokens.length === 1) {
    const fixed = fixedFor(fixedTokens[0]);
    if (fixed) return fixed;
  }

  return fallbackSentence(tokens);
}

/** Pick the right text out of a multilingual option. */
export function optionText(option: MessageOption, lang: Lang): string {
  return option[`text_${lang}` as keyof MessageOption] as string;
}
