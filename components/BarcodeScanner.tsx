"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import {
  Box, Wine, Flashlight, FlashlightOff, Keyboard,
  RotateCw, ScanLine, ZoomIn,
} from "lucide-react";

// ---- Tipos ----------------------------------------------------------------

type Mode = "caja" | "botella";

interface Capabilities {
  zoom?: { min: number; max: number; step: number };
  torch?: boolean;
  focusMode?: string[];
}

interface Props {
  onDetected: (code: string) => void;
  className?: string;
  initialMode?: Mode;
}

// ---- Componente -----------------------------------------------------------

export default function BarcodeScanner({
  onDetected,
  className = "",
  initialMode = "caja",
}: Props) {
  const videoRef    = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef   = useRef<BrowserMultiFormatReader | null>(null);

  const [mode, setMode]           = useState<Mode>(initialMode);
  const [devices, setDevices]     = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId]   = useState<string | undefined>();
  const [caps, setCaps]           = useState<Capabilities>({});
  const [zoom, setZoom]           = useState<number>(1);
  const [torchOn, setTorchOn]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualCode, setManualCode] = useState("");

  // 1) Lector: limitar formatos para mejorar velocidad y precisión
  useEffect(() => {
    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.QR_CODE,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    readerRef.current = new BrowserMultiFormatReader(hints, {
      delayBetweenScanAttempts: 250,
      delayBetweenScanSuccess: 1000,
    });
    return () => {
      stopAll();
      readerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) Enumerar cámaras y elegir la trasera principal
  useEffect(() => {
    (async () => {
      try {
        // probe para obtener permiso (sin él, enumerateDevices no devuelve labels)
        const probe = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } }, audio: false,
        });
        probe.getTracks().forEach(t => t.stop());

        const all = await navigator.mediaDevices.enumerateDevices();
        const cams = all.filter(d => d.kind === "videoinput");
        const noFront = cams.filter(c => !/front|user|selfie|frontal/i.test(c.label));
        const list = noFront.length ? noFront : cams;
        setDevices(list);

        const main = list.find(c => /back|rear|trasera|environment|wide/i.test(c.label))
                  ?? list[0];
        setDeviceId(main?.deviceId);
      } catch (e: any) {
        setError(e?.name === "NotAllowedError"
          ? "Permití el acceso a la cámara en el navegador."
          : (e?.message ?? "Cámara no disponible."));
      }
    })();
  }, []);

  // 3) Cuando cambia cámara o modo: reiniciar escaneo
  useEffect(() => {
    if (!deviceId) return;
    startScan(deviceId, mode);
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, mode]);

  // --- Funciones ---

  function stopAll() {
    try { controlsRef.current?.stop(); } catch {}
    controlsRef.current = null;
    const v = videoRef.current;
    if (v && v.srcObject) {
      const s = v.srcObject as MediaStream;
      s.getTracks().forEach(t => { try { t.stop(); } catch {} });
      v.srcObject = null;
    }
    setTorchOn(false);
  }

  const startScan = useCallback(async (devId: string, m: Mode) => {
    stopAll();
    if (!videoRef.current || !readerRef.current) return;

    const constraints: MediaStreamConstraints = {
      audio: false,
      video: {
        deviceId: { exact: devId },
        // Resolución alta. Para códigos chicos pedimos 1920×1080;
        // para cajas con 1280×720 alcanza y es más rápido.
        width:  { ideal: m === "botella" ? 1920 : 1280 },
        height: { ideal: m === "botella" ? 1080 : 720  },
        frameRate: { ideal: 30 },
      } as MediaTrackConstraints,
    };

    try {
      const ctrls = await readerRef.current.decodeFromConstraints(
        constraints,
        videoRef.current,
        (result) => {
          if (!result) return;
          const code = result.getText();
          stopAll();
          onDetected(code);
        },
      );
      controlsRef.current = ctrls;
      setError(null);

      // Una vez que la cámara está corriendo, leemos capacidades y aplicamos ajustes
      const stream = videoRef.current.srcObject as MediaStream | null;
      const track  = stream?.getVideoTracks?.()[0];
      if (!track) return;

      const c: any = (track as any).getCapabilities?.() ?? {};
      setCaps({
        zoom: c.zoom
          ? { min: c.zoom.min, max: c.zoom.max, step: c.zoom.step ?? 0.1 }
          : undefined,
        torch: !!c.torch,
        focusMode: Array.isArray(c.focusMode) ? c.focusMode : undefined,
      });

      // Autofocus continuo si está disponible
      if (Array.isArray(c.focusMode) && c.focusMode.includes("continuous")) {
        try {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] as any });
        } catch {}
      }

      // Zoom inicial razonable
      if (c.zoom) {
        const min = c.zoom.min;
        const wanted = m === "botella"
          ? Math.min(Math.max(1.5, min), c.zoom.max)
          : Math.max(1, min);
        try {
          await track.applyConstraints({ advanced: [{ zoom: wanted }] as any });
          setZoom(wanted);
        } catch {}
      } else {
        setZoom(1);
      }
    } catch (e: any) {
      setError(e?.message ?? "No se pudo iniciar la cámara.");
    }
  }, [onDetected]);

  async function applyZoom(val: number) {
    setZoom(val);
    const stream = videoRef.current?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks?.()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ zoom: val }] as any }); } catch {}
  }

  async function toggleTorch() {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn }] as any });
      setTorchOn(!torchOn);
    } catch {
      // En iOS Safari no se puede; no hacemos nada
    }
  }

  function rotateCamera() {
    if (devices.length <= 1) return;
    const idx = devices.findIndex(d => d.deviceId === deviceId);
    const next = devices[(idx + 1) % devices.length];
    setDeviceId(next.deviceId);
  }

  function submitManual() {
    const code = manualCode.trim();
    if (!code) return;
    stopAll();
    onDetected(code);
  }

  // ---- Render ---------------------------------------------------------------

  if (manualMode) {
    return (
      <div className={"card p-4 " + className}>
        <h3 className="font-display text-lg">Ingresar código manualmente</h3>
        <p className="text-sm text-ink-500 mt-1 mb-3">
          Si el escáner no lo lee, escribilo a mano.
        </p>
        <input
          className="input"
          autoFocus
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder="Ej: 7790036000123"
          inputMode="numeric"
          onKeyDown={(e) => { if (e.key === "Enter") submitManual(); }}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button className="btn-secondary" onClick={() => setManualMode(false)}>
            Volver al escáner
          </button>
          <button className="btn-primary" onClick={submitManual}>
            Buscar producto
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={"space-y-2 " + className}>
      {/* Toggle de modo */}
      <div className="flex p-1 bg-paper-100 rounded-full">
        <button
          onClick={() => setMode("caja")}
          className={`flex-1 py-2 rounded-full text-sm font-medium flex items-center justify-center gap-2 transition ${
            mode === "caja" ? "bg-ink-900 text-paper-50" : "text-ink-700"
          }`}
        >
          <Box size={16}/> Código de caja
        </button>
        <button
          onClick={() => setMode("botella")}
          className={`flex-1 py-2 rounded-full text-sm font-medium flex items-center justify-center gap-2 transition ${
            mode === "botella" ? "bg-ink-900 text-paper-50" : "text-ink-700"
          }`}
        >
          <Wine size={16}/> Código de botella
        </button>
      </div>

      {/* Video */}
      <div className="relative aspect-[3/4] bg-ink-900 rounded-2xl overflow-hidden grid place-items-center">
        {error ? (
          <div className="text-paper-50 p-6 text-center text-sm">
            <ScanLine className="mx-auto mb-2" size={28}/>
            <p>{error}</p>
            <p className="opacity-70 mt-2">
              Asegurate de permitir la cámara y usar HTTPS.
            </p>
          </div>
        ) : (
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted playsInline autoPlay
          />
        )}

        {/* Marco visual (más chico en modo botella) */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div
            className={`border-2 border-paper-50/85 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.28)] ${
              mode === "botella" ? "w-3/5 h-1/3" : "w-3/4 h-1/2"
            }`}
          />
        </div>

        {/* Ayuda visual */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 text-center">
          <p className="text-paper-50 text-xs bg-ink-900/55 inline-block px-3 py-1.5 rounded-full">
            {mode === "botella"
              ? "No acerques demasiado. Alejá 20-30 cm y ajustá zoom."
              : "Ubicá el código dentro del recuadro."}
          </p>
        </div>

        {/* Botones flotantes */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          {caps.torch && (
            <button
              onClick={toggleTorch}
              className={`w-10 h-10 rounded-full grid place-items-center transition ${
                torchOn ? "bg-paper-50 text-ink-900" : "bg-ink-900/55 text-paper-50"
              }`}
              aria-label="Linterna"
            >
              {torchOn ? <Flashlight size={18}/> : <FlashlightOff size={18}/>}
            </button>
          )}
          {devices.length > 1 && (
            <button
              onClick={rotateCamera}
              className="w-10 h-10 rounded-full bg-ink-900/55 text-paper-50 grid place-items-center"
              aria-label="Cambiar cámara"
            >
              <RotateCw size={18}/>
            </button>
          )}
        </div>
      </div>

      {/* Slider de zoom (sólo si hay capacidad real) */}
      {caps.zoom && (
        <div className="card p-3 flex items-center gap-3">
          <ZoomIn size={18} className="text-ink-500"/>
          <input
            type="range"
            min={caps.zoom.min}
            max={caps.zoom.max}
            step={caps.zoom.step}
            value={zoom}
            onChange={(e) => applyZoom(parseFloat(e.target.value))}
            className="flex-1 accent-ink-900"
            aria-label="Zoom"
          />
          <span className="w-12 text-right text-sm tabular-nums">{zoom.toFixed(1)}×</span>
        </div>
      )}

      {/* Selector de cámara (sólo si hay más de una) */}
      {devices.length > 1 && (
        <select
          value={deviceId ?? ""}
          onChange={(e) => setDeviceId(e.target.value)}
          className="input"
          aria-label="Cámara"
        >
          {devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `Cámara ${i + 1}`}
            </option>
          ))}
        </select>
      )}

      {/* Fallback manual */}
      <button className="btn-secondary w-full" onClick={() => setManualMode(true)}>
        <Keyboard size={16}/> Ingresar código a mano
      </button>
    </div>
  );
}
