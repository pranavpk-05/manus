import { Camera, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { captureVideoFrame, fileToDataUrl } from "../lib/image";
import { useApp } from "../state/AppState";

interface CameraCaptureProps {
  onCapture: (dataUrl: string) => void;
  onCancel: () => void;
  /** Allow choosing an existing photo; on by default. */
  allowUpload?: boolean;
}

/** Real camera capture with a clear permission fallback to photo upload. */
export function CameraCapture({ onCapture, onCancel, allowUpload = true }: CameraCaptureProps) {
  const { t, speakText } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<"starting" | "live" | "denied" | "unsupported" | "error">("starting");

  useEffect(() => {
    let cancelled = false;
    const stop = () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("unsupported");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus("live");
      } catch (error) {
        const name = error instanceof DOMException ? error.name : "";
        setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "error");
      }
    }

    void start();
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  useEffect(() => {
    if (status === "denied" || status === "unsupported" || status === "error") {
      void speakText(t("cameraDenied"));
    }
  }, [status, speakText, t]);

  const takePhoto = () => {
    if (!videoRef.current || status !== "live") return;
    try {
      const dataUrl = captureVideoFrame(videoRef.current);
      onCapture(dataUrl);
    } catch {
      setStatus("error");
    }
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      onCapture(dataUrl);
    } catch {
      setStatus("error");
    }
  };

  return (
    <section className="panel overflow-hidden" aria-label={t("takePhoto")}>
      <div className="relative aspect-[4/3] w-full bg-black/85">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label={t("takePhoto")}
          className="h-full w-full object-cover"
          style={{ display: status === "live" ? "block" : "none" }}
        />
        {status !== "live" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <Camera className="h-10 w-10" aria-hidden="true" />
            <p className="max-w-sm text-base font-medium">
              {status === "starting" ? t("loading") : status === "denied" ? t("cameraDenied") : t("noCamera")}
            </p>
          </div>
        ) : null}
      </div>
      <div className="grid gap-2 p-3 sm:grid-cols-2">
        {status === "live" ? (
          <button type="button" data-scan className="btn btn-primary btn-lg sm:col-span-2" onClick={takePhoto}>
            <Camera className="h-6 w-6" aria-hidden="true" />
            {t("takePhoto")}
          </button>
        ) : null}
        {allowUpload ? (
          <button type="button" data-scan className="btn btn-lg" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
            {t("choosePhoto")}
          </button>
        ) : null}
        <button type="button" data-scan className="btn btn-lg" onClick={onCancel}>
          <X className="h-6 w-6" aria-hidden="true" />
          {t("close")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={event => {
            void chooseFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
