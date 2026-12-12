import type { Labels, Passport } from "./types";

/**
 * The passport contains only what the person chooses to put on it. There is no
 * diagnosis field, no medical history and no automatic inclusion of anything
 * from the rest of the app.
 */

export const INTERACTION_OPTIONS: { id: string; labels: Labels }[] = [
  { id: "app", labels: { en: "I use this app to speak", ml: "സംസാരിക്കാൻ ഞാൻ ഈ ആപ്പ് ഉപയോഗിക്കുന്നു", hi: "बोलने के लिए मैं यह ऐप उपयोग करता हूँ" } },
  { id: "time", labels: { en: "Please give me time to answer", ml: "മറുപടി പറയാൻ സമയം തരിക", hi: "जवाब देने के लिए समय दीजिए" } },
  { id: "slow", labels: { en: "Please speak slowly and clearly", ml: "പതുക്കെയും വ്യക്തമായും സംസാരിക്കുക", hi: "धीरे और स्पष्ट बोलिए" } },
  { id: "repeat", labels: { en: "Please repeat or say it another way", ml: "ആവർത്തിക്കുകയോ മറ്റൊരു രീതിയിൽ പറയുകയോ ചെയ്യുക", hi: "दोहराइए या दूसरे शब्दों में कहिए" } },
  { id: "gestures", labels: { en: "I use gestures, pointing or signs", ml: "ഞാൻ ആംഗ്യങ്ങളോ ചൂണ്ടലോ സൂചനകളോ ഉപയോഗിക്കുന്നു", hi: "मैं इशारे, इंगित या संकेत उपयोग करता हूँ" } },
  { id: "write", labels: { en: "Please write it down", ml: "അത് എഴുതി തരിക", hi: "उसे लिखकर दीजिए" } },
  { id: "yesno", labels: { en: "I answer yes or no with my eyes or head", ml: "ഞാൻ കണ്ണുകളോ തലയോ കൊണ്ട് അതെ/ഇല്ല പറയുന്നു", hi: "मैं आँखों या सिर से हाँ/नहीं बताता हूँ" } },
];

export const ASSISTANCE_OPTIONS: { id: string; labels: Labels }[] = [
  { id: "read", labels: { en: "Reading forms or letters", ml: "ഫോമുകളോ കത്തുകളോ വായിക്കാൻ", hi: "फ़ॉर्म या पत्र पढ़ने में" } },
  { id: "pay", labels: { en: "Paying or counting money", ml: "പണം നൽകാനോ എണ്ണാനോ", hi: "पैसे देने या गिनने में" } },
  { id: "directions", labels: { en: "Finding the way", ml: "വഴി കണ്ടെത്താൻ", hi: "रास्ता खोजने में" } },
  { id: "doors", labels: { en: "Opening doors or carrying things", ml: "വാതിലുകൾ തുറക്കാനോ സാധനങ്ങൾ ചുമക്കാനോ", hi: "दरवाज़े खोलने या सामान उठाने में" } },
  { id: "phone", labels: { en: "Using a phone or video call", ml: "ഫോൺ അല്ലെങ്കിൽ വീഡിയോ കോൾ ഉപയോഗിക്കാൻ", hi: "फ़ोन या वीडियो कॉल उपयोग करने में" } },
];

export function optionLabel(list: { id: string; labels: Labels }[], id: string, lang: keyof Labels): string {
  return list.find(item => item.id === id)?.labels[lang] ?? id;
}

/** The card never includes a diagnosis, even if one were added to the data. */
export function safePassport(passport: Passport): Passport {
  const allowed = new Set(["name", "preferredLang", "otherLangs", "interaction", "assistance", "contactName", "contactPhone", "updatedAt"]);
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(passport)) {
    if (allowed.has(key)) copy[key] = (passport as unknown as Record<string, unknown>)[key];
  }
  return copy as unknown as Passport;
}
