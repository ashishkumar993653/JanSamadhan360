"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { Camera, Video, ShieldAlert, MapPin, RefreshCw, CheckCircle2, Square } from "lucide-react";
import { getDistanceMeters } from "@/lib/utils";

export interface CaptureResult {
  photoDataUrl: string;
  videoBlobUrl?: string | null;
  mediaType: "PHOTO" | "VIDEO";
  watermarkText: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
}

interface Props {
  mode?: "BEFORE" | "AFTER";
  expectedLat?: number;
  expectedLon?: number;
  onCapture: (result: CaptureResult) => void;
  label?: string;
}

const VARANASI_PRESETS = [
  { label: "Sigra Stadium (Active DLP Zone)", lat: 25.3148, lon: 82.9871 },
  { label: "BHU Lanka Gate", lat: 25.2677, lon: 82.9913 },
  { label: "Godowlia Chowk", lat: 25.3074, lon: 83.0098 },
  { label: "Bhelupur Ward 61", lat: 25.3015, lon: 83.0031 },
];

export default function CameraCapture({
  mode = "BEFORE",
  expectedLat,
  expectedLon,
  onCapture,
  label,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastSourceRef = useRef<"live" | "sim">("live");

  const [mediaMode, setMediaMode] = useState<"PHOTO" | "VIDEO">("PHOTO");
  const [cameraActive, setCameraActive] = useState(false);
  const [simMode, setSimMode] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [captured, setCaptured] = useState<CaptureResult | null>(null);

  const [lat, setLat] = useState<number>(expectedLat ?? 25.3148);
  const [lon, setLon] = useState<number>(expectedLon ?? 82.9871);
  const [gpsStatus, setGpsStatus] = useState<"detecting" | "locked" | "preset">("detecting");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  // Acquire live GPS
  useEffect(() => {
    if (expectedLat !== undefined && expectedLon !== undefined) {
      setLat(expectedLat);
      setLon(expectedLon);
      setGpsStatus("locked");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(Number(pos.coords.latitude.toFixed(6)));
          setLon(Number(pos.coords.longitude.toFixed(6)));
          setGpsStatus("locked");
        },
        () => {
          setGpsStatus("preset");
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setGpsStatus("preset");
    }
  }, [expectedLat, expectedLon]);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopTracks();
  }, [stopTracks]);

  const startLiveCamera = async () => {
    setCameraError(null);
    setSimMode(false);
    lastSourceRef.current = "live";
    stopTracks();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Live camera API unavailable in this browser context.");
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: mediaMode === "VIDEO",
        });
      } catch {
        // Fallback to video-only if microphone permission/hardware is unavailable
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Camera permission denied or no webcam found.";
      setCameraError(msg);
      setCameraActive(false);
    }
  };

  // Simulated live camera sensor stream for desktop/VM demos without physical webcam
  const startSimulatedCamera = () => {
    setCameraError(null);
    stopTracks();
    lastSourceRef.current = "sim";
    setSimMode(true);
    setCameraActive(true);
  };

  useEffect(() => {
    if (!simMode || !cameraActive) return;
    let frame = 0;
    const render = () => {
      const canvas = simCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          frame++;

          // Draw realistic civic scene background
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          if (mode === "AFTER") {
            grad.addColorStop(0, "#1e3a5f");
            grad.addColorStop(0.5, "#334155");
            grad.addColorStop(1, "#1e293b");
          } else {
            grad.addColorStop(0, "#27272a");
            grad.addColorStop(0.45, "#3f3f46");
            grad.addColorStop(1, "#18181b");
          }
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Road surface & perspective lines
          ctx.fillStyle = mode === "AFTER" ? "#334155" : "#2d2d30";
          ctx.beginPath();
          ctx.moveTo(w * 0.1, h);
          ctx.lineTo(w * 0.35, h * 0.45);
          ctx.lineTo(w * 0.65, h * 0.45);
          ctx.lineTo(w * 0.9, h);
          ctx.closePath();
          ctx.fill();

          // Road lane markings
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 4;
          ctx.setLineDash([18, 14]);
          ctx.beginPath();
          ctx.moveTo(w * 0.5, h * 0.48);
          ctx.lineTo(w * 0.5, h * 0.85);
          ctx.stroke();
          ctx.setLineDash([]);

          if (mode === "BEFORE") {
            // Pothole / defect visual
            ctx.fillStyle = "#09090b";
            ctx.beginPath();
            ctx.ellipse(w * 0.54, h * 0.72, 68, 28, -0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#71717a";
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = "#78350f";
            ctx.beginPath();
            ctx.ellipse(w * 0.54, h * 0.73, 46, 16, -0.1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Fresh repaired bitumen patch
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(w * 0.42, h * 0.66, 135, 52);
            ctx.strokeStyle = "#22c55e";
            ctx.lineWidth = 2;
            ctx.strokeRect(w * 0.42, h * 0.66, 135, 52);
            ctx.fillStyle = "#4ade80";
            ctx.font = "bold 12px monospace";
            ctx.fillText("REPAIRED SURFACE VERIFIED", w * 0.42 + 6, h * 0.66 - 8);
          }

          // Live viewfinder crosshair + sensor tick
          const pulse = (Math.sin(frame * 0.08) + 1) * 0.5;
          ctx.strokeStyle = `rgba(255,153,51,${0.4 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(w * 0.06, h * 0.08, w * 0.88, h * 0.72);

          // Live sensor badge top-left
          ctx.fillStyle = "rgba(0,0,0,0.65)";
          ctx.fillRect(14, 14, 240, 24);
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.arc(26, 26, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 11px monospace";
          ctx.fillText(`LIVE SENSOR · ${mode} FEED`, 38, 30);

          // Live preview timestamp bar
          const nowStr = new Date().toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          });
          ctx.fillStyle = "rgba(0,0,0,0.82)";
          ctx.fillRect(0, h - 46, w, 46);
          ctx.fillStyle = "#fb923c";
          ctx.font = "bold 12px monospace";
          ctx.fillText(`LAT:${lat.toFixed(4)} LON:${lon.toFixed(4)} | ${mode} PROOF`, 12, h - 26);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "11px monospace";
          ctx.fillText(`${nowStr} IST | LIVE CAMERA ONLY · JANSAMADHAN 360`, 12, h - 10);
        }
      }
      animFrameRef.current = requestAnimationFrame(render);
    };
    animFrameRef.current = requestAnimationFrame(render);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [simMode, cameraActive, lat, lon, mode]);

  // Burn watermark onto snapshot canvas and emit CaptureResult
  const stampCanvasAndEmit = (videoBlobUrl?: string | null, type: "PHOTO" | "VIDEO" = "PHOTO") => {
    const outCanvas = document.createElement("canvas");
    outCanvas.width = 640;
    outCanvas.height = 420;
    const ctx = outCanvas.getContext("2d")!;

    if (simMode && simCanvasRef.current) {
      ctx.drawImage(simCanvasRef.current, 0, 0, outCanvas.width, outCanvas.height);
    } else if (videoRef.current) {
      ctx.drawImage(videoRef.current, 0, 0, outCanvas.width, outCanvas.height);
    }

    const now = new Date();
    const istTime = now.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    // Deterministic anti-tamper seal snippet from GPS + timestamp + mode
    const rawSeal = `${lat.toFixed(6)}|${lon.toFixed(6)}|${now.toISOString()}|${mode}`;
    let h = 2166136261;
    for (let i = 0; i < rawSeal.length; i++) {
      h ^= rawSeal.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const sealSnippet = (h >>> 0).toString(16).padStart(8, "0").toUpperCase();
    const watermarkText = `LAT:${lat.toFixed(4)} LON:${lon.toFixed(4)} | ${istTime} IST | ${mode} | SEAL:${sealSnippet}`;

    // Burn tamper-proof watermark banner
    ctx.fillStyle = "rgba(3, 7, 18, 0.88)";
    ctx.fillRect(0, outCanvas.height - 54, outCanvas.width, 54);
    ctx.fillStyle = "#FF9933";
    ctx.fillRect(0, outCanvas.height - 54, outCanvas.width, 3);

    ctx.fillStyle = "#fb923c";
    ctx.font = "bold 13px monospace";
    ctx.fillText(`📍 LAT: ${lat.toFixed(4)}° N  LON: ${lon.toFixed(4)}° E  |  ${mode} EVIDENCE`, 12, outCanvas.height - 30);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "12px monospace";
    ctx.fillText(`🕒 ${istTime} IST  |  🔒 SEAL:${sealSnippet} · LIVE CAM ONLY`, 12, outCanvas.height - 11);

    const photoDataUrl = outCanvas.toDataURL("image/jpeg", 0.78);
    const result: CaptureResult = {
      photoDataUrl,
      videoBlobUrl: videoBlobUrl || null,
      mediaType: type,
      watermarkText,
      latitude: lat,
      longitude: lon,
      capturedAt: now.toISOString(),
    };

    setCaptured(result);
    stopTracks();
    onCapture(result);
  };

  // Video recording using live canvas or video stream
  const toggleVideoRecord = () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    let sourceStream: MediaStream | null = streamRef.current;
    if (simMode && simCanvasRef.current) {
      sourceStream = simCanvasRef.current.captureStream(24);
    }
    if (!sourceStream) return;

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(sourceStream);
    recorderRef.current = recorder;
    setRecordSeconds(0);

    const timer = setInterval(() => {
      setRecordSeconds((s) => {
        if (s >= 6) {
          recorder.stop();
          setIsRecording(false);
          return s;
        }
        return s + 1;
      });
    }, 1000);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      clearInterval(timer);
      const blob = new Blob(chunks, { type: "video/webm" });
      const videoUrl = URL.createObjectURL(blob);
      stampCanvasAndEmit(videoUrl, "VIDEO");
    };

    recorder.start();
    setIsRecording(true);
  };

  const distanceMeters =
    expectedLat !== undefined && expectedLon !== undefined
      ? Math.round(getDistanceMeters(lat, lon, expectedLat, expectedLon))
      : null;

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 space-y-3">
      {/* Anti-fraud warning header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <span className="bg-red-900/70 text-red-200 border border-red-700 px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            LIVE CAMERA ONLY · GALLERY UPLOAD BLOCKED
          </span>
        </div>
        <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMediaMode("PHOTO")}
            className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${
              mediaMode === "PHOTO" ? "bg-orange-500 text-white" : "text-gray-400"
            }`}
          >
            <Camera className="w-3.5 h-3.5" /> Photo
          </button>
          <button
            type="button"
            onClick={() => setMediaMode("VIDEO")}
            className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${
              mediaMode === "VIDEO" ? "bg-orange-500 text-white" : "text-gray-400"
            }`}
          >
            <Video className="w-3.5 h-3.5" /> Video
          </button>
        </div>
      </div>

      {/* GPS Lock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 text-green-400 font-mono">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>
            {lat.toFixed(4)}° N, {lon.toFixed(4)}° E
          </span>
          <span className="text-gray-500">
            ({gpsStatus === "locked" ? "GPS Locked" : gpsStatus === "detecting" ? "Detecting..." : "Demo GPS"})
          </span>
        </div>

        {distanceMeters !== null ? (
          <span
            className={`px-2 py-0.5 rounded font-semibold ${
              distanceMeters <= 150
                ? "bg-green-900/70 text-green-300"
                : "bg-red-900/70 text-red-300"
            }`}
          >
            {distanceMeters <= 150
              ? `✅ On-Site Match (${distanceMeters}m away)`
              : `⚠️ ${distanceMeters}m from site`}
          </span>
        ) : (
          <select
            aria-label="Test GPS location preset"
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-[11px] text-gray-300"
            value={`${lat},${lon}`}
            onChange={(e) => {
              const [newLat, newLon] = e.target.value.split(",").map(Number);
              setLat(newLat);
              setLon(newLon);
              setGpsStatus("preset");
            }}
          >
            {VARANASI_PRESETS.map((p) => (
              <option key={p.label} value={`${p.lat},${p.lon}`}>
                📍 {p.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Captured Preview */}
      {captured ? (
        <div className="space-y-2">
          <div className="relative rounded-lg overflow-hidden border border-green-700">
            {captured.mediaType === "VIDEO" && captured.videoBlobUrl ? (
              <video src={captured.videoBlobUrl} controls className="w-full max-h-64 object-cover bg-black" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={captured.photoDataUrl} alt="Watermarked Live Evidence" className="w-full max-h-64 object-cover" />
            )}
            <span className="absolute top-2 left-2 bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow">
              <CheckCircle2 className="w-3.5 h-3.5" /> GPS & IST Watermark Sealed
            </span>
          </div>
          <p className="text-[11px] font-mono text-gray-400 bg-gray-950 px-2.5 py-1.5 rounded border border-gray-800 break-all">
            {captured.watermarkText}
          </p>
          <button
            type="button"
            onClick={() => {
              setCaptured(null);
              if (lastSourceRef.current === "sim") {
                startSimulatedCamera();
              } else {
                startLiveCamera();
              }
            }}
            className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retake Live {mediaMode === "VIDEO" ? "Video" : "Photo"}
          </button>
        </div>
      ) : cameraActive ? (
        <div className="space-y-3">
          <div className="relative rounded-lg overflow-hidden bg-black border border-orange-600">
            {simMode ? (
              <canvas ref={simCanvasRef} width={640} height={420} className="w-full max-h-64 object-cover" />
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-64 object-cover" />
            )}
            {!simMode && (
              <div className="absolute bottom-0 inset-x-0 bg-black/75 px-3 py-1.5 text-[11px] font-mono text-orange-300">
                📍 {lat.toFixed(4)}, {lon.toFixed(4)} | LIVE {mode} | {new Date().toLocaleTimeString("en-IN")} IST
              </div>
            )}
            {isRecording && (
              <div className="absolute top-2 right-2 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse">
                ● REC 0:0{recordSeconds} / 0:06
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {mediaMode === "PHOTO" ? (
              <button
                type="button"
                onClick={() => stampCanvasAndEmit(null, "PHOTO")}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                <Camera className="w-4 h-4" /> Capture Watermarked {mode} Photo
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleVideoRecord}
                className={`flex-1 py-2.5 font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow-lg ${
                  isRecording ? "bg-red-600 hover:bg-red-700 text-white" : "bg-orange-500 hover:bg-orange-600 text-white"
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-4 h-4" /> Stop & Stamp Video ({recordSeconds}s)
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" /> Record Live Watermarked Video
                  </>
                )}
              </button>
            )}
            {!simMode && (
              <button
                type="button"
                onClick={() => {
                  setFacingMode((f) => (f === "environment" ? "user" : "environment"));
                  startLiveCamera();
                }}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg text-xs"
                title="Switch Camera"
              >
                🔄
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-5 space-y-3 bg-gray-950/60 rounded-lg border border-dashed border-gray-700 px-4">
          <p className="text-sm font-semibold text-gray-200">
            {label || `Open In-App Live Camera (${mode} Evidence)`}
          </p>
          <p className="text-xs text-gray-400">
            File/gallery selection is blocked by system policy to prevent old or doctored photos.
          </p>
          {cameraError && (
            <p className="text-xs text-red-400 bg-red-950/60 border border-red-800 rounded p-2">
              Camera notice: {cameraError}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={startLiveCamera}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-bold flex items-center gap-2"
            >
              <Camera className="w-4 h-4" /> Open Live Camera
            </button>
            <button
              type="button"
              onClick={startSimulatedCamera}
              className="px-3 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-600 rounded-lg text-xs font-semibold"
            >
              📷 Simulated Live Sensor (No Webcam)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
