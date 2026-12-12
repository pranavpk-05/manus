import type { Labels, RehearsalOption, RehearsalStep, SituationPack } from "./types";

/**
 * A guided, branching rehearsal built only from an approved situation pack.
 *
 * The practice partner's opening lines come from the pack's practice prompts.
 * The person chooses one of the pack's own phrases; the partner then answers
 * with a different likely question depending on which option was chosen, so
 * different choices lead down different (short) branches. Nothing is scored:
 * the person can say whether the phrase felt right, and that preference is
 * stored locally and offered first next time.
 *
 * The partner's replies are practice material, not a prediction of what a real
 * person will say.
 */

const ACK: Labels[] = [
  { en: "Thank you. That helps.", ml: "നന്ദി. അത് സഹായകമാണ്.", hi: "धन्यवाद। इससे मदद मिली।" },
  { en: "Okay. Let me check.", ml: "ശരി. ഞാൻ നോക്കട്ടെ.", hi: "ठीक है। मैं देखता हूँ।" },
  { en: "All right. Take your time.", ml: "ശരി. സമയമെടുക്കാം.", hi: "ठीक है। आराम से।" },
];

const DEFAULT_PROMPT: Labels = {
  en: "Hello. How can I help you today?",
  ml: "ഹലോ. ഇന്ന് ഞാൻ എങ്ങനെ സഹായിക്കാം?",
  hi: "नमस्ते। आज मैं कैसे मदद कर सकता हूँ?",
};

const MAX_STEPS = 4;
const OPTIONS_PER_STEP = 3;

export function buildRehearsal(pack: SituationPack | null): RehearsalStep[] {
  if (!pack) return [];
  const phrases = pack.groups.flatMap(group => group.phrases);
  if (!phrases.length) return [];

  const prompts = pack.practice.length
    ? pack.practice.map(item => item.prompt)
    : pack.likelyQuestions.length
      ? pack.likelyQuestions.map(item => item.question)
      : [DEFAULT_PROMPT];

  const questions = pack.likelyQuestions.map(item => item.question);

  return prompts.slice(0, MAX_STEPS).map((prompt, stepIndex) => {
    const options: RehearsalOption[] = [];
    const seen = new Set<string>();
    for (let offset = 0; offset < phrases.length && options.length < OPTIONS_PER_STEP; offset++) {
      const phrase = phrases[(stepIndex * OPTIONS_PER_STEP + offset) % phrases.length];
      if (seen.has(phrase.id)) continue;
      seen.add(phrase.id);
      options.push({
        id: `${phrase.id}-${stepIndex}-${options.length}`,
        label: phrase.labels,
        phrase: phrase.phrase,
        icon: phrase.icon,
        // Each option reaches a different branch of the conversation. When the
        // pack has fewer likely questions than options, acknowledgements fill
        // the remaining branches so two options never get the same reply.
        reply:
          questions.length > options.length
            ? questions[(stepIndex * OPTIONS_PER_STEP + options.length) % questions.length]
            : ACK[options.length % ACK.length],
      });
    }
    return { id: `step-${stepIndex}`, partner: prompt, options };
  });
}

/** Move the option the person chose last time to the front. */
export function orderRehearsalOptions(options: RehearsalOption[], preferredId?: string | null): RehearsalOption[] {
  if (!preferredId) return options;
  const index = options.findIndex(option => option.id === preferredId);
  if (index <= 0) return options;
  return [options[index], ...options.slice(0, index), ...options.slice(index + 1)];
}
