/**
 * The languages of TinyASR (Telegram, Apache-2.0), and which model file speaks each.
 * One file holds several related languages, so the person picks a language and the app fetches the file.
 * `code` is the name the model gives the language inside the file; the run checks it against the file.
 */
export interface Spoken {
  value: string;
  label: string;
  /** The file in the TinyASR repository's `models/`, without `.tzf.gz`. */
  pack: string;
  code: string;
  /** Written without spaces between words. */
  solid?: boolean;
}

const row = (value: string, label: string, pack: string, code = value, solid = false): Spoken => ({ value, label, pack, code, solid });

export const SPOKEN: Spoken[] = [
  row("en", "English", "en-ru-uk"),
  row("es", "Spanish", "en-es-it-pt"),
  row("fr", "French", "fr-de"),
  row("de", "German", "fr-de"),
  row("it", "Italian", "en-es-it-pt"),
  row("pt", "Portuguese", "en-es-it-pt"),
  row("nl", "Dutch", "nl-sv-no-da-is-af"),
  row("sv", "Swedish", "nl-sv-no-da-is-af"),
  row("da", "Danish", "nl-sv-no-da-is-af"),
  row("no", "Norwegian (Bokmål)", "nl-sv-no-da-is-af", "no-Bokmål"),
  row("nn", "Norwegian (Nynorsk)", "nl-sv-no-da-is-af", "no-Nynorsk"),
  row("is", "Icelandic", "nl-sv-no-da-is-af"),
  row("af", "Afrikaans", "nl-sv-no-da-is-af"),
  row("pl", "Polish", "pl-cs-sk"),
  row("cs", "Czech", "pl-cs-sk"),
  row("sk", "Slovak", "pl-cs-sk"),
  row("ru", "Russian", "en-ru-uk"),
  row("uk", "Ukrainian", "en-ru-uk"),
  row("be", "Belarusian", "be"),
  row("bg", "Bulgarian", "bg-sr-hr-bs-sl-mk"),
  row("sr", "Serbian (Cyrillic)", "bg-sr-hr-bs-sl-mk"),
  row("sr-latn", "Serbian (Latin)", "bg-sr-hr-bs-sl-mk", "sr_latn"),
  row("hr", "Croatian", "bg-sr-hr-bs-sl-mk"),
  row("bs", "Bosnian", "bg-sr-hr-bs-sl-mk"),
  row("sl", "Slovenian", "bg-sr-hr-bs-sl-mk"),
  row("mk", "Macedonian", "bg-sr-hr-bs-sl-mk"),
  row("ro", "Romanian", "ro-sq"),
  row("sq", "Albanian", "ro-sq"),
  row("hu", "Hungarian", "hu-fi-et"),
  row("fi", "Finnish", "hu-fi-et"),
  row("et", "Estonian", "hu-fi-et"),
  row("lt", "Lithuanian", "lt-lv"),
  row("lv", "Latvian", "lt-lv"),
  row("el", "Greek", "el"),
  row("ka", "Georgian", "ka-hy"),
  row("hy", "Armenian", "ka-hy"),
  row("tr", "Turkish", "tr-az"),
  row("az", "Azerbaijani", "tr-az"),
  row("hi", "Hindi", "hi-mr-ur"),
  row("mr", "Marathi", "hi-mr-ur"),
  row("ur", "Urdu", "hi-mr-ur"),
  row("bn", "Bengali", "bn"),
  row("gu", "Gujarati", "gu-bn-pa-si-or-as"),
  row("pa", "Punjabi", "gu-bn-pa-si-or-as"),
  row("si", "Sinhala", "gu-bn-pa-si-or-as"),
  row("or", "Odia", "gu-bn-pa-si-or-as"),
  row("as", "Assamese", "gu-bn-pa-si-or-as"),
  row("ta", "Tamil", "ta-te-kn-ml"),
  row("te", "Telugu", "ta-te-kn-ml"),
  row("kn", "Kannada", "ta-te-kn-ml"),
  row("ml", "Malayalam", "ta-te-kn-ml"),
  row("ar", "Arabic", "ar"),
  row("fa", "Persian", "fa"),
  row("he", "Hebrew", "he"),
  row("ku-kurmanji", "Kurdish (Kurmanji)", "ku", "ku-Kurmanji"),
  row("ku-sorani", "Kurdish (Sorani)", "ku", "ku-Sorani"),
  row("kk", "Kazakh", "kk-ky"),
  row("ky", "Kyrgyz", "kk-ky"),
  row("uz", "Uzbek (Latin)", "uz", "uz-Latn"),
  row("uz-cyrl", "Uzbek (Cyrillic)", "uz", "uz-Cyrl"),
  row("tg", "Tajik", "tg"),
  row("tk", "Turkmen", "tk"),
  row("tt", "Tatar", "tt-ba"),
  row("ba", "Bashkir", "tt-ba"),
  row("mn", "Mongolian", "mn"),
  row("id", "Indonesian", "id-ms"),
  row("ms", "Malay", "id-ms"),
  row("vi", "Vietnamese", "vi"),
  row("th", "Thai", "th-lo", "th", true),
  row("lo", "Lao", "th-lo", "lo", true),
  row("km", "Khmer", "en-km"),
  row("my", "Burmese", "my"),
  row("zh", "Chinese (Simplified)", "zh", "zh-Hans", true),
  row("zh-hant", "Chinese (Traditional)", "zh", "zh-Hant", true),
  row("yue", "Cantonese", "yue", "yue", true),
  row("ja", "Japanese", "ja", "ja", true),
  row("ko", "Korean", "ko"),
  row("am", "Amharic", "am"),
];

export const spoken = (value: string) => SPOKEN.find((entry) => entry.value === value);
