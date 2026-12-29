import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, RefreshCw, RotateCcw, X } from 'lucide-react';

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
}

function compressImageToDataUrl(
  source: HTMLVideoElement | HTMLImageElement,
  maxSize = 1024,
  quality = 0.78
): string {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcWidth || !srcHeight) return '';

  let width = srcWidth;
  let height = srcHeight;
  if (width > maxSize || height > maxSize) {
    if (width >= height) {
      height = Math.round((height * maxSize) / width);
      width = maxSize;
    } else {
      width = Math.round((width * maxSize) / height);
      height = maxSize;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export const CameraModal: React.FC<CameraModalProps> = ({ open, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          'Live camera preview is unavailable here. Use the phone camera / photo button below.'
        );
        return;
      }

      setIsStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was denied. Allow camera access or pick a photo using the button below.'
          );
        } else {
          setCameraError(
            'Could not open live camera. Use the button below to snap or upload a photo.'
          );
        }
      } finally {
        setIsStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (open && !previewUrl) {
      startCamera(facingMode);
    }
    return () => {
      if (!open) {
        stopStream();
      }
    };
  }, [open, facingMode, previewUrl, startCamera, stopStream]);

  useEffect(() => {
    if (!open) {
      setPreviewUrl(null);
      setCameraError(null);
      stopStream();
    }
  }, [open, stopStream]);

  if (!open) return null;

  const handleShutter = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const dataUrl = compressImageToDataUrl(video, 1024, 0.8);
    if (dataUrl) {
      setPreviewUrl(dataUrl);
      stopStream();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const compressed = compressImageToDataUrl(img, 1024, 0.8);
        setPreviewUrl(compressed || result);
        stopStream();
      };
      img.onerror = () => {
        setPreviewUrl(result);
        stopStream();
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleUsePhoto = () => {
    if (!previewUrl) return;
    onCapture(previewUrl);
    setPreviewUrl(null);
    onClose();
  };

  const handleClose = () => {
    stopStream();
    setPreviewUrl(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Camera capture"
    >
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-[#0c1118] ring-1 ring-slate-700/80 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Camera className="h-4 w-4 text-teal-300" />
            <span>OF.Ai Camera</span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Viewfinder / Preview */}
        <div className="relative aspect-[4/3] w-full bg-black flex items-center justify-center overflow-hidden">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Captured preview"
              className="h-full w-full object-contain bg-black"
            />
          ) : cameraError ? (
            <div className="p-6 text-center max-w-sm">
              <Camera className="mx-auto mb-3 h-9 w-9 text-slate-600" />
              <p className="text-sm text-slate-300 leading-relaxed">{cameraError}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />
              {isStarting && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-slate-300">
                  Starting camera...
                </div>
              )}
            </>
          )}
        </div>

        {/* Hidden native camera/photo picker for reliable mobile support */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800/80 px-4 py-3.5 bg-[#0a0f16]">
          {previewUrl ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={handleUsePhoto}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-teal-400 to-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all"
              >
                <Check className="h-4 w-4 stroke-[2.5]" />
                <span>Attach Photo</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <ImagePlus className="h-4 w-4 text-teal-300" />
                <span>Phone Camera / Photo</span>
              </button>

              {!cameraError && (
                <button
                  type="button"
                  onClick={handleShutter}
                  disabled={isStarting}
                  aria-label="Take photo"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-950 ring-4 ring-teal-400/40 hover:scale-105 active:scale-95 transition-transform disabled:opacity-50"
                >
                  <div className="h-9 w-9 rounded-full border-2 border-slate-900/20" />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                aria-label="Switch camera"
                title="Switch front/back camera"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/90 text-slate-200 hover:bg-slate-700 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
