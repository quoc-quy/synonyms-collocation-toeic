export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  const enUs = voices.filter((v) => v.lang.toLowerCase().startsWith("en-us"));
  if (enUs.length > 0) return enUs;
  return voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
}

export function speakText(
  text: string,
  options?: { voiceName?: string; rate?: number }
): boolean {
  if (!isSpeechSupported()) return false;
  const clean = text.replace(/\s*\([^)]*\)/g, "").trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-US";
    utterance.rate = options?.rate ?? 1.0;

    const voices = getEnglishVoices();
    if (voices.length > 0) {
      const preferred =
        (options?.voiceName &&
          voices.find((v) => v.name === options.voiceName)) ||
        voices.find((v) => v.lang === "en-US" && v.localService) ||
        voices[0];
      if (preferred) utterance.voice = preferred;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
