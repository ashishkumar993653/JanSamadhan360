"use client";
import { useState, useRef } from "react";
import { Mic, MicOff, Sparkles } from "lucide-react";

interface Props {
  onTranscript: (text: string) => void;
  currentText?: string;
}

const VOICE_SAMPLES: Record<string, string> = {
  "🛣️ Road Pothole":
    "Sigra Stadium gate ke bahar bahut gehra gaddha ho gaya hai, kal raat ek scooter wala gir gaya. Sadak pichle saal hi bani thi.",
  "💧 Sewage Overflow":
    "Bhelupur ward mein nali aur manhole se ganda paani sadak par beh raha hai, bachon ko school jaane mein dikkat ho rahi hai.",
  "⚡ Fallen Wire":
    "Godowlia Luxa road par bijli ka high voltage taar toot kar latak raha hai, turant bijli band karwayein.",
};

export default function AudioRecorder({ onTranscript, currentText = "" }: Props) {
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<"en-IN" | "hi-IN">("hi-IN");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      setStatusMsg("Voice note captured.");
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setStatusMsg("Browser speech API unavailable — use a quick voice sample below or type.");
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let full = "";
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + " ";
      }
      onTranscript((currentText ? currentText + " " : "") + full.trim());
    };

    recognition.onerror = () => {
      setListening(false);
      setStatusMsg("Microphone unavailable or blocked. Use quick Hindi/English voice sample.");
    };

    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    setStatusMsg(`Listening (${lang === "hi-IN" ? "Hindi / Hinglish" : "Indian English"})...`);
  };

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              listening
                ? "bg-red-600 hover:bg-red-500 text-white animate-pulse"
                : "bg-indigo-600 hover:bg-indigo-500 text-white"
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {listening ? "Stop Recording" : "🎙️ Voice-to-Text"}
          </button>

          <select
            aria-label="Voice recognition language"
            value={lang}
            onChange={(e) => setLang(e.target.value as "en-IN" | "hi-IN")}
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200"
          >
            <option value="hi-IN">🇮🇳 Hindi / Hinglish</option>
            <option value="en-IN">🇮🇳 English (India)</option>
          </select>
        </div>

        <span className="text-[11px] text-gray-400">
          {statusMsg || "Speak in Hindi or English"}
        </span>
      </div>

      {/* Quick demo voice transcripts */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] text-gray-500 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-orange-400" /> Demo Voice Samples:
        </span>
        {Object.entries(VOICE_SAMPLES).map(([label, text]) => (
          <button
            key={label}
            type="button"
            onClick={() => onTranscript(text)}
            className="text-[11px] px-2 py-0.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
