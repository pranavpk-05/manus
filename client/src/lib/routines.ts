import type { Labels, Lang, Routine, RoutineStep } from "./types";

/**
 * Built-in routine guides. They are written once and stored on the device when
 * the person chooses one; nothing is generated at runtime and no account is
 * needed. Every step can be edited, replaced with a personal photo, removed or
 * extended before it is saved. The text is practical guidance, not medical
 * advice.
 */

export interface RoutineTemplate {
  id: string;
  title: string;
  icon: string;
  steps: { text: Labels; icon: string }[];
}

const L = (en: string, ml: string, hi: string): Labels => ({ en, ml, hi });

export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    id: "morning",
    title: "My morning",
    icon: "sun",
    steps: [
      { icon: "bed", text: L("Sit up slowly and take a breath.", "പതുക്കെ എഴുന്നേറ്റ് ഒരു ശ്വാസം എടുക്കുക.", "धीरे से उठिए और एक साँस लीजिए।") },
      { icon: "water", text: L("Drink a glass of water.", "ഒരു ഗ്ലാസ് വെള്ളം കുടിക്കുക.", "एक ग्लास पानी पीजिए।") },
      { icon: "wash", text: L("Wash your face.", "മുഖം കഴുകുക.", "मुँह धोइए।") },
      { icon: "toothbrush", text: L("Brush your teeth.", "പല്ല് തേക്കുക.", "दाँत ब्रश कीजिए।") },
      { icon: "shirt", text: L("Get dressed.", "വസ്ത്രം ധരിക്കുക.", "कपड़े पहनिए।") },
      { icon: "food", text: L("Eat breakfast.", "പ്രഭാതഭക്ഷണം കഴിക്കുക.", "नाश्ता कीजिए।") },
    ],
  },
  {
    id: "tea",
    title: "Make tea",
    icon: "drink",
    steps: [
      { icon: "water", text: L("Fill the kettle with water.", "കെറ്റിലിൽ വെള്ളം നിറയ്ക്കുക.", "केतली में पानी भरिए।") },
      { icon: "help", text: L("Ask someone before using a hot stove.", "ചൂടുള്ള അടുപ്പ് ഉപയോഗിക്കുന്നതിന് മുൻപ് ആരോടെങ്കിലും ചോദിക്കുക.", "गर्म चूल्हा इस्तेमाल करने से पहले किसी से पूछिए।") },
      { icon: "cup", text: L("Put a tea bag in a cup.", "കപ്പിൽ ഒരു ടീ ബാഗ് ഇടുക.", "कप में टी बैग रखिए।") },
      { icon: "water", text: L("Pour the hot water carefully.", "ചൂടുവെള്ളം സൂക്ഷിച്ച് ഒഴിക്കുക.", "गर्म पानी ध्यान से डालिए।") },
      { icon: "clock", text: L("Wait three minutes.", "മൂന്ന് മിനിറ്റ് കാത്തിരിക്കുക.", "तीन मिनट रुकिए।") },
      { icon: "drink", text: L("Add milk if you like it.", "ഇഷ്ടമെങ്കിൽ പാൽ ചേർക്കുക.", "पसंद हो तो दूध डालिए।") },
    ],
  },
  {
    id: "phone",
    title: "Use my phone",
    icon: "phone",
    steps: [
      { icon: "phone", text: L("Press the side button to wake the screen.", "സ്ക്രീൻ ഓൺ ചെയ്യാൻ സൈഡ് ബട്ടൺ അമർത്തുക.", "स्क्रीन जगाने के लिए साइड बटन दबाइए।") },
      { icon: "phone", text: L("Swipe up to unlock.", "അൺലോക്ക് ചെയ്യാൻ മുകളിലേക്ക് സ്വൈപ്പ് ചെയ്യുക.", "अनलॉक करने के लिए ऊपर स्वाइप कीजिए।") },
      { icon: "numbers", text: L("Find the app you want on the home screen.", "ഹോം സ്ക്രീനിൽ നിങ്ങൾക്ക് വേണ്ട ആപ്പ് കണ്ടെത്തുക.", "होम स्क्रीन पर अपना ऐप खोजिए।") },
      { icon: "hand", text: L("Tap it once to open it.", "തുറക്കാൻ ഒരു തവണ അമർത്തുക.", "खोलने के लिए एक बार दबाइए।") },
      { icon: "again", text: L("Press the square button to go back.", "തിരികെ പോകാൻ ചതുര ബട്ടൺ അമർത്തുക.", "वापस जाने के लिए चौकोर बटन दबाइए।") },
      { icon: "key", text: L("Press the side button to lock the screen.", "സ്ക്രീൻ ലോക്ക് ചെയ്യാൻ സൈഡ് ബട്ടൺ അമർത്തുക.", "स्क्रीन लॉक करने के लिए साइड बटन दबाइए।") },
    ],
  },
  {
    id: "videocall",
    title: "Make a video call",
    icon: "tv",
    steps: [
      { icon: "tv", text: L("Open the video call app.", "വീഡിയോ കോൾ ആപ്പ് തുറക്കുക.", "वीडियो कॉल ऐप खोलिए।") },
      { icon: "family", text: L("Choose the person you want to call.", "വിളിക്കേണ്ട വ്യക്തിയെ തിരഞ്ഞെടുക്കുക.", "जिसे कॉल करना है उसे चुनिए।") },
      { icon: "eye", text: L("Check that the camera faces you.", "ക്യാമറ നിങ്ങളെ നോക്കുന്നുണ്ടെന്ന് പരിശോധിക്കുക.", "देखिए कि कैमरा आपकी ओर है।") },
      { icon: "phone", text: L("Press the green call button.", "പച്ച കോൾ ബട്ടൺ അമർത്തുക.", "हरा कॉल बटन दबाइए।") },
      { icon: "hand", text: L("Say hello and look at the camera.", "ഹലോ പറഞ്ഞ് ക്യാമറയിലേക്ക് നോക്കുക.", "हैलो कहिए और कैमरे की ओर देखिए।") },
      { icon: "stop", text: L("Press the red button to end the call.", "കോൾ അവസാനിപ്പിക്കാൻ ചുവന്ന ബട്ടൺ അമർത്തുക.", "कॉल खत्म करने के लिए लाल बटन दबाइए।") },
    ],
  },
  {
    id: "online",
    title: "Stay safe online",
    icon: "no",
    steps: [
      { icon: "key", text: L("Never share your PIN or password.", "നിങ്ങളുടെ പിൻ അല്ലെങ്കിൽ പാസ്‌വേഡ് ഒരിക്കലും പങ്കിടരുത്.", "अपना पिन या पासवर्ड कभी साझा न कीजिए।") },
      { icon: "look", text: L("Check the website address before you type anything.", "എന്തെങ്കിലും ടൈപ്പ് ചെയ്യുന്നതിന് മുൻപ് വെബ് വിലാസം പരിശോധിക്കുക.", "कुछ लिखने से पहले वेबसाइट का पता जाँचिए।") },
      { icon: "stop", text: L("If a message asks for money, stop.", "പണം ആവശ്യപ്പെടുന്ന സന്ദേശം വന്നാൽ നിർത്തുക.", "पैसे माँगने वाला संदेश हो तो रुकिए।") },
      { icon: "family", text: L("Ask a trusted person to look at it with you.", "വിശ്വസിക്കുന്ന ഒരാളോട് ഒരുമിച്ച് നോക്കാൻ പറയുക.", "भरोसेमंद किसी व्यक्ति से साथ देखने को कहिए।") },
      { icon: "close", text: L("Close the page if you feel unsure.", "സംശയം തോന്നിയാൽ പേജ് അടയ്ക്കുക.", "संदेह हो तो पेज बंद कीजिए।") },
    ],
  },
];

export function templateToRoutine(template: RoutineTemplate, now = Date.now()): Routine {
  return {
    id: `routine-${template.id}-${now.toString(36)}`,
    title: template.title,
    icon: template.icon,
    source: "template",
    steps: template.steps.map((step, index) => ({
      id: `step-${now.toString(36)}-${index}`,
      text: { ...step.text },
      icon: step.icon,
    })),
    createdAt: now,
    updatedAt: now,
  };
}

/** Navigation is one-based for display but zero-based here. */
export function nextRoutineStep(index: number, total: number): number {
  return Math.min(index + 1, Math.max(0, total - 1));
}

export function previousRoutineStep(index: number): number {
  return Math.max(0, index - 1);
}

/** Skip and Next both move on; Skip is recorded separately by the player. */
export function skipRoutineStep(index: number, total: number): number {
  return nextRoutineStep(index, total);
}

export function isLastRoutineStep(index: number, total: number): boolean {
  return total > 0 && index >= total - 1;
}

export function stepText(step: RoutineStep, lang: Lang): string {
  return step.text[lang] || step.text.en;
}
