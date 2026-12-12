"use client";

import { useSyncExternalStore } from "react";
import { Volume2 } from "lucide-react";
import clsx from "clsx";
import { isSpeechSupported, speakText } from "@/lib/speech";
import { useAppState } from "./useAppState";

interface SpeakButtonProps {
  text: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

function subscribeSpeech(cb: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return () => {};
  }
  window.speechSynthesis.addEventListener?.("voiceschanged", cb);
  return () => {
    window.speechSynthesis.removeEventListener?.("voiceschanged", cb);
  };
}

function getSpeechServerSnapshot() {
  return false;
}

export function SpeakButton({
  text,
  label,
  size = "md",
  className,
}: SpeakButtonProps) {
  const { state } = useAppState();
  const supported = useSyncExternalStore(
    subscribeSpeech,
    isSpeechSupported,
    getSpeechServerSnapshot
  );

  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speakText(text, {
          voiceName: state.settings.speechVoice,
          rate: state.settings.speechRate,
        });
      }}
      aria-label={label ?? `Nghe phát âm ${text}`}
      title={`Nghe phát âm ${text}`}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-[6px] border border-rule bg-sheet text-ink-2 transition-colors hover:border-biro hover:text-biro",
        size === "sm" ? "h-11 w-11" : "h-11 min-w-11 px-3 gap-2",
        className
      )}
    >
      <Volume2 className="h-4 w-4" strokeWidth={1.75} />
      {size === "md" && label && (
        <span className="text-[14px] font-medium">{label}</span>
      )}
    </button>
  );
}
