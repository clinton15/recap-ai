"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }

  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
}

type VoiceNotesButtonProps = {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
};

export function VoiceNotesButton({
  value,
  onChange,
  disabled = false,
}: VoiceNotesButtonProps) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseNotesRef = useRef("");
  const finalizedRef = useRef("");
  // Keep latest value available to start() without re-creating recognition each render.
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionConstructor()));

    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  function startListening() {
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setError("Voice input isn’t supported in this browser. Try Chrome or Edge.");
      return;
    }

    setError(null);
    baseNotesRef.current = valueRef.current.trimEnd();
    finalizedRef.current = "";

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let interim = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? "";

        if (result.isFinal) {
          finalizedRef.current += transcript;
        } else {
          interim += transcript;
        }
      }

      const spoken = `${finalizedRef.current}${interim}`.trim();
      const next = baseNotesRef.current
        ? spoken
          ? `${baseNotesRef.current} ${spoken}`
          : baseNotesRef.current
        : spoken;

      onChange(next);
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") {
        return;
      }

      if (event.error === "not-allowed") {
        setError("Microphone access was blocked. Allow mic permission and try again.");
      } else {
        setError("Couldn’t capture speech. Check your mic and try again.");
      }
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("Couldn’t start voice input. Try again.");
      setListening(false);
    }
  }

  if (!supported) {
    return (
      <p className="text-xs text-muted-foreground">
        Voice input needs Chrome or Edge (Safari support is limited).
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={listening ? "destructive" : "outline"}
        size="sm"
        disabled={disabled}
        onClick={() => {
          if (listening) {
            stopListening();
          } else {
            startListening();
          }
        }}
      >
        {listening ? (
          <>
            <MicOff className="mr-2 h-4 w-4" />
            Stop recording
          </>
        ) : (
          <>
            <Mic className="mr-2 h-4 w-4" />
            Record instead of typing
          </>
        )}
      </Button>
      {listening && (
        <p className="text-xs text-muted-foreground">
          Listening… speak your notes. Text appears in the box as you talk.
        </p>
      )}
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
