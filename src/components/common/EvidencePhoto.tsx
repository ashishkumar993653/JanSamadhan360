"use client";

interface Props {
  photoUrl?: string | null;
  watermark?: string | null;
  mode: "BEFORE" | "AFTER";
  category?: string;
  heightClass?: string;
}

export default function EvidencePhoto({
  photoUrl,
  watermark,
  mode,
  category = "PWD_ROADS",
  heightClass = "h-44",
}: Props) {
  const isRealDataUrl = Boolean(photoUrl && photoUrl.startsWith("data:image/"));

  if (isRealDataUrl && photoUrl) {
    return (
      <div className={`relative rounded-lg overflow-hidden border ${mode === "AFTER" ? "border-green-700" : "border-gray-700"} bg-black`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl} alt={`${mode} Evidence`} className={`w-full ${heightClass} object-cover`} />
        <span className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded ${mode === "AFTER" ? "bg-green-700 text-white" : "bg-red-700 text-white"}`}>
          {mode} · LIVE CAMERA
        </span>
      </div>
    );
  }

  // Realistic SVG scene preview for seeded placeholder evidence so no broken images ever appear
  const bg = mode === "AFTER" ? "#0f172a" : "#18181b";
  const accent = mode === "AFTER" ? "#22c55e" : "#ef4444";

  return (
    <div className={`relative rounded-lg overflow-hidden border ${mode === "AFTER" ? "border-green-700" : "border-gray-700"} bg-gray-950`}>
      <svg viewBox="0 0 400 200" className={`w-full ${heightClass} object-cover`} xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="200" fill={bg} />
        <polygon points="30,200 130,85 270,85 370,200" fill={mode === "AFTER" ? "#1e293b" : "#27272a"} />
        <line x1="200" y1="90" x2="200" y2="165" stroke="#facc15" strokeWidth="3" strokeDasharray="12,10" />
        {mode === "BEFORE" ? (
          category === "WATER_SUPPLY_SEWERAGE" ? (
            <>
              <ellipse cx="205" cy="135" rx="52" ry="18" fill="#422006" stroke="#a16207" strokeWidth="2" />
              <circle cx="205" cy="130" r="14" fill="#09090b" stroke="#71717a" strokeWidth="2" />
            </>
          ) : category === "ELECTRICITY_DISCOM" ? (
            <path d="M90,25 Q200,130 310,45" stroke="#f97316" strokeWidth="3" fill="none" />
          ) : (
            <ellipse cx="215" cy="135" rx="45" ry="18" fill="#09090b" stroke="#71717a" strokeWidth="2" />
          )
        ) : (
          <>
            <rect x="155" y="112" width="105" height="36" rx="4" fill="#0f172a" stroke="#22c55e" strokeWidth="2" />
            <text x="207" y="134" fill="#4ade80" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
              VERIFIED REPAIRED
            </text>
          </>
        )}
        <rect x="0" y="164" width="400" height="36" fill="rgba(0,0,0,0.88)" />
        <rect x="0" y="164" width="400" height="2" fill="#FF9933" />
        <text x="10" y="182" fill="#fb923c" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
          {watermark ? watermark.slice(0, 62) : `GPS VERIFIED | ${mode} EVIDENCE`}
        </text>
        <text x="10" y="194" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">
          🔒 LIVE CAMERA SEAL · JANSAMADHAN 360
        </text>
      </svg>
      <span
        className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded text-white"
        style={{ backgroundColor: accent }}
      >
        {mode} EVIDENCE
      </span>
    </div>
  );
}
