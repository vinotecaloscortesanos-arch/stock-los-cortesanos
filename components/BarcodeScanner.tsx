"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { Camera } from "lucide-react";

interface Props {
  onDetected: (code: string) => void;
  className?: string;
}

export default function BarcodeScanner({ onDetected, className }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const reader = new BrowserMultiFormatReader();
    (async () => {
      try {
        const devices = await BrowserMultiFormatReader.listVideoInputDevices();
        // Preferir cámara trasera si existe
        const back = devices.find(d => /back|rear|environment/i.test(d.label)) ?? devices[devices.length - 1];
        const deviceId = back?.deviceId;
        if (!videoRef.current) return;
        const ctrls = await reader.decodeFromVideoDevice(
          deviceId,
          videoRef.current,
          (result) => {
            if (result && !cancelled) {
              const code = result.getText();
              ctrls.stop();
              onDetected(code);
            }
          },
        );
        controlsRef.current = ctrls;
      } catch (e: any) {
        setError(e?.message ?? "No se pudo acceder a la cámara");
      }
    })();
    return () => {
      cancelled = true;
      try { controlsRef.current?.stop(); } catch {}
    };
  }, [onDetected]);

  return (
    <div className={"relative " + (className ?? "")}>
      <div className="aspect-[3/4] bg-ink-900 rounded-2xl overflow-hidden grid place-items-center">
        {error ? (
          <div className="text-paper-50 p-6 text-center text-sm">
            <Camera className="mx-auto mb-2" size={28}/>
            <p>{error}</p>
            <p className="opacity-70 mt-2">Permití el acceso a la cámara en el navegador.</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted playsInline
          />
        )}
      </div>
      {/* Marco visual */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="w-3/4 h-1/2 border-2 border-paper-50/80 rounded-2xl
                        shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]"/>
      </div>
    </div>
  );
}
