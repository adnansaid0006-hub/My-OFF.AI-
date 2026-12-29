import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  ImagePlus,
  Loader2,
  Menu,
  Palette,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface EnhancerViewProps {
  onOpenMobileMenu: () => void;
}

const TARGET_PRESETS: Array<{ label: string; sub: string; maxDim: number }> = [
  { label: 'Original Size', sub: 'Quality Only', maxDim: 0 },
  { label: '2K (2560px)', sub: 'Balanced', maxDim: 2560 },
  { label: '4K UHD (3840px)', sub: 'Max Crisp', maxDim: 3840 },
];

type EnhanceProfile = 'face-pro' | 'crisp-photo' | 'balanced';

const PROFILES: Array<{ id: EnhanceProfile; label: string; desc: string }> = [
  {
    id: 'face-pro',
    label: 'Face-Preserving Pro',
    desc: 'Remini-style eye, hair & fabric clarity — face shape & identity 100% same',
  },
  {
    id: 'crisp-photo',
    label: 'Ultra Crisp Detail',
    desc: 'Strong micro-contrast for blurred photos, documents, landscapes & text',
  },
  {
    id: 'balanced',
    label: 'Natural Clean',
    desc: 'Gentle pixel cleanup & denoise with true-to-life natural skin texture',
  },
];

type ColorGradeId =
  | 'natural'
  | 'studio'
  | 'warm'
  | 'vivid'
  | 'cool'
  | 'cinematic'
  | 'bw';

interface ColorGrade {
  id: ColorGradeId;
  label: string;
  swatch: string;
  cssFilter: string;
  rgbGain: [number, number, number];
  satBoost: number;
}

const COLOR_GRADES: ColorGrade[] = [
  {
    id: 'natural',
    label: 'Natural',
    swatch: 'from-slate-300 to-sky-200',
    cssFilter: 'contrast(1.02) saturate(1.03)',
    rgbGain: [1, 1, 1],
    satBoost: 1.0,
  },
  {
    id: 'studio',
    label: 'Studio Pro',
    swatch: 'from-white via-sky-200 to-blue-400',
    cssFilter: 'contrast(1.06) saturate(1.06) brightness(1.01)',
    rgbGain: [1.01, 1.01, 1.015],
    satBoost: 1.04,
  },
  {
    id: 'warm',
    label: 'Warm Glow',
    swatch: 'from-amber-200 via-orange-300 to-rose-300',
    cssFilter: 'contrast(1.04) saturate(1.08)',
    rgbGain: [1.06, 1.015, 0.94],
    satBoost: 1.06,
  },
  {
    id: 'vivid',
    label: 'Vivid Pop',
    swatch: 'from-emerald-300 via-cyan-300 to-fuchsia-400',
    cssFilter: 'contrast(1.08) saturate(1.2)',
    rgbGain: [1.02, 1.02, 1.02],
    satBoost: 1.15,
  },
  {
    id: 'cool',
    label: 'Cool Crisp',
    swatch: 'from-cyan-200 via-sky-300 to-indigo-400',
    cssFilter: 'contrast(1.05) saturate(1.04)',
    rgbGain: [0.95, 1.0, 1.07],
    satBoost: 1.03,
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    swatch: 'from-teal-400 via-slate-500 to-amber-400',
    cssFilter: 'contrast(1.1) saturate(1.05)',
    rgbGain: [1.04, 1.0, 0.97],
    satBoost: 0.98,
  },
  {
    id: 'bw',
    label: 'B&W Studio',
    swatch: 'from-white via-slate-400 to-slate-900',
    cssFilter: 'grayscale(1) contrast(1.14)',
    rgbGain: [1, 1, 1],
    satBoost: 0,
  },
];

interface LightingReport {
  shadowLift: number;
  highlightTame: number;
  whiteBalanced: boolean;
  summary: string;
}

export const EnhancerView: React.FC<EnhancerViewProps> = ({ onOpenMobileMenu }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [originalSize, setOriginalSize] = useState<{ w: number; h: number } | null>(null);
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [enhancedSize, setEnhancedSize] = useState<{ w: number; h: number } | null>(null);
  const [targetMax, setTargetMax] = useState<number>(3840);
  const [profile, setProfile] = useState<EnhanceProfile>('face-pro');
  const [colorGrade, setColorGrade] = useState<ColorGradeId>('studio');
  const [autoLighting, setAutoLighting] = useState<boolean>(true);
  const [lightStrength, setLightStrength] = useState<number>(60);
  const [sharpness, setSharpness] = useState<number>(62);
  const [denoise, setDenoise] = useState<number>(42);
  const [comparePos, setComparePos] = useState<number>(50);
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [stageText, setStageText] = useState<string>('');
  const [lightingReport, setLightingReport] = useState<LightingReport | null>(null);
  const [isEnhancing, setIsEnhancing] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('enhanced-photo');
  const [shareNote, setShareNote] = useState<string | null>(null);

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setFileName(file.name.replace(/\.[^.]+$/, '') || 'enhanced-photo');
    setEnhancedUrl(null);
    setEnhancedSize(null);
    setLightingReport(null);
    setProgress(0);
    setStageText('');
    setShareNote(null);
    setZoomed(false);

    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? '');
      const img = new Image();
      img.onload = () => {
        setOriginalSize({ w: img.width, h: img.height });
        setOriginalUrl(url);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  // Stage 1: Automatic Exposure, Backlight Shadow Recovery, Highlight Roll-off & Gentle White Balance
  const applyAutoLightingAndColor = (
    src: Uint8ClampedArray,
    width: number,
    height: number,
    enableAutoLight: boolean,
    strengthPct: number,
    grade: ColorGrade
  ): LightingReport => {
    const totalPixels = width * height;
    const sampleStep = Math.max(1, Math.floor(totalPixels / 65000));
    const hist = new Uint32Array(256);

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumLuma = 0;
    let sampleCount = 0;
    let darkCount = 0;
    let brightCount = 0;

    for (let p = 0; p < totalPixels; p += sampleStep) {
      const idx = p * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      const luma = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
      hist[luma < 0 ? 0 : luma > 255 ? 255 : luma]++;
      sumR += r;
      sumG += g;
      sumB += b;
      sumLuma += luma;
      if (luma < 65) darkCount++;
      if (luma > 218) brightCount++;
      sampleCount++;
    }

    const avgLuma = sampleCount > 0 ? sumLuma / sampleCount : 128;
    const avgR = sampleCount > 0 ? sumR / sampleCount : 128;
    const avgG = sampleCount > 0 ? sumG / sampleCount : 128;
    const avgB = sampleCount > 0 ? sumB / sampleCount : 128;
    const avgAll = (avgR + avgG + avgB) / 3 || 128;

    const darkRatio = sampleCount > 0 ? darkCount / sampleCount : 0;
    const brightRatio = sampleCount > 0 ? brightCount / sampleCount : 0;

    // Detect cumulative percentiles (2% black point & 98% white point) for clean dynamic range
    let accum = 0;
    let pLow = 0;
    let pHigh = 255;
    for (let i = 0; i < 256; i++) {
      accum += hist[i];
      if (accum >= sampleCount * 0.015) {
        pLow = i;
        break;
      }
    }
    accum = 0;
    for (let i = 255; i >= 0; i--) {
      accum += hist[i];
      if (accum >= sampleCount * 0.015) {
        pHigh = i;
        break;
      }
    }

    const strength = enableAutoLight ? strengthPct / 100 : 0;

    // Detect backlighting / underexposure (lots of dark pixels or low average luminance)
    const needsShadowLift = darkRatio > 0.22 || avgLuma < 116;
    const shadowLiftAmt = enableAutoLight
      ? Math.min(0.68, (needsShadowLift ? (122 - Math.min(122, avgLuma)) / 122 + 0.14 : 0.08) * strength)
      : 0;

    // Detect overexposure / harsh backlight highlights
    const needsHighlightTame = brightRatio > 0.16 || avgLuma > 158;
    const highlightTameAmt = enableAutoLight
      ? Math.min(0.55, (needsHighlightTame ? (brightRatio * 1.15 + Math.max(0, avgLuma - 145) / 140) : 0.06) * strength)
      : 0;

    // Gentle auto white balance (max ±11% correction so natural skin & sunset mood stay faithful)
    const wbBlend = enableAutoLight ? 0.38 * strength : 0;
    const wbR = Math.max(0.89, Math.min(1.11, 1 + (avgAll / Math.max(40, avgR) - 1) * wbBlend));
    const wbG = Math.max(0.92, Math.min(1.08, 1 + (avgAll / Math.max(40, avgG) - 1) * wbBlend));
    const wbB = Math.max(0.89, Math.min(1.11, 1 + (avgAll / Math.max(40, avgB) - 1) * wbBlend));
    const whiteBalanced =
      enableAutoLight &&
      (Math.abs(wbR - 1) > 0.02 || Math.abs(wbB - 1) > 0.02);

    // Precompute fast 256-entry tone curve LUT (shadow recovery + highlight compression + subtle levels)
    const lowCut = enableAutoLight ? Math.min(28, pLow * 0.45 * strength) : 0;
    const highCut = enableAutoLight ? Math.max(232, 255 - (255 - pHigh) * 0.35 * strength) : 255;
    const span = Math.max(120, highCut - lowCut);

    const toneLut = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      let x = (i - lowCut) / span;
      if (x < 0) x = 0;
      if (x > 1) x = 1;

      // Smooth shadow lift (targets darks & backlit subjects without washing out blacks)
      if (shadowLiftAmt > 0) {
        const shadowMask = (1 - x) * (1 - x) * Math.min(1, x * 4.5);
        x += shadowMask * shadowLiftAmt * 0.55;
      }

      // Smooth highlight roll-off (recovers bright sky / overexposed faces)
      if (highlightTameAmt > 0 && x > 0.52) {
        const hiMask = ((x - 0.52) / 0.48) ** 1.6;
        x -= hiMask * highlightTameAmt * 0.24;
      }

      // Subtle filmic S-curve for studio depth
      if (enableAutoLight) {
        const sCurve = x - Math.sin(x * Math.PI * 2) * (0.024 * strength);
        x = sCurve;
      }

      toneLut[i] = x < 0 ? 0 : x > 1 ? 255 : x * 255;
    }

    const totalGainR = wbR * grade.rgbGain[0];
    const totalGainG = wbG * grade.rgbGain[1];
    const totalGainB = wbB * grade.rgbGain[2];
    const sat = grade.satBoost;
    const isBw = grade.id === 'bw';

    for (let i = 0; i < src.length; i += 4) {
      let r = src[i];
      let g = src[i + 1];
      let b = src[i + 2];

      const origLuma = r * 0.299 + g * 0.587 + b * 0.114;
      const mappedLuma = toneLut[Math.min(255, Math.max(0, origLuma | 0))];
      // Ratio-preserving luminance scaling keeps natural skin tones & prevents clipped hues!
      const ratio = origLuma > 3 ? mappedLuma / origLuma : 1;

      r = r * ratio * totalGainR;
      g = g * ratio * totalGainG;
      b = b * ratio * totalGainB;

      if (isBw) {
        const gray = r * 0.299 + g * 0.587 + b * 0.114;
        r = gray;
        g = gray;
        b = gray;
      } else if (sat !== 1) {
        const l = r * 0.299 + g * 0.587 + b * 0.114;
        r = l + (r - l) * sat;
        g = l + (g - l) * sat;
        b = l + (b - l) * sat;
      }

      src[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
      src[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
      src[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
    }

    const parts: string[] = [];
    if (shadowLiftAmt > 0.14) parts.push('Backlight/Shadows balanced');
    if (highlightTameAmt > 0.12) parts.push('Overexposure tamed');
    if (whiteBalanced) parts.push('Color cast auto-corrected');
    parts.push(`${grade.label} tone applied`);

    return {
      shadowLift: Math.round(shadowLiftAmt * 100),
      highlightTame: Math.round(highlightTameAmt * 100),
      whiteBalanced,
      summary: parts.join(' • '),
    };
  };

  // Stage 2: Edge-aware smoothing + selective luminance unsharp mask (identity-safe Remini-style detail boost)
  const applyFacePreservingSharpen = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    sharpAmount: number,
    smoothAmount: number,
    mode: EnhanceProfile,
    enableAutoLight: boolean,
    lightPct: number,
    grade: ColorGrade
  ): LightingReport => {
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;

    // First run automatic lighting / backlight / color grade right in linear pixel buffer
    const report = applyAutoLightingAndColor(
      src,
      width,
      height,
      enableAutoLight,
      lightPct,
      grade
    );

    const out = new Uint8ClampedArray(src.length);
    const edgeThreshold = mode === 'face-pro' ? 28 : mode === 'balanced' ? 20 : 12;
    const smoothWeight = (smoothAmount / 100) * (mode === 'face-pro' ? 0.56 : 0.34);
    const sharpK = (sharpAmount / 100) * (mode === 'crisp-photo' ? 0.92 : 0.68);
    const rowStride = width * 4;

    for (let y = 0; y < height; y++) {
      const yOffset = y * rowStride;
      for (let x = 0; x < width; x++) {
        const idx = yOffset + x * 4;
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          out[idx] = src[idx];
          out[idx + 1] = src[idx + 1];
          out[idx + 2] = src[idx + 2];
          out[idx + 3] = src[idx + 3];
          continue;
        }

        const up = idx - rowStride;
        const down = idx + rowStride;
        const left = idx - 4;
        const right = idx + 4;

        // Weighted luma neighborhood gradient distinguishes flat skin noise from eyes/hair/clothing weave
        const cLuma = src[idx] * 0.299 + src[idx + 1] * 0.587 + src[idx + 2] * 0.114;
        const nLuma =
          ((src[up] + src[down] + src[left] + src[right]) * 0.299 +
            (src[up + 1] + src[down + 1] + src[left + 1] + src[right + 1]) * 0.587 +
            (src[up + 2] + src[down + 2] + src[left + 2] + src[right + 2]) * 0.114) *
          0.25;
        const diff = Math.abs(cLuma - nLuma);

        const isEdge = diff > edgeThreshold * 0.52;
        const adaptiveSharp = isEdge
          ? sharpK * Math.min(1.32, diff / Math.max(10, edgeThreshold))
          : sharpK * 0.2;

        // Luminance-only sharpening avoids color fringes/halos around eyes and bright hair edges
        const lumaDetail = cLuma - nLuma;

        for (let c = 0; c < 3; c++) {
          const avgNeighbor = (src[up + c] + src[down + c] + src[left + c] + src[right + c]) * 0.25;
          const colorDiff = Math.abs(src[idx + c] - avgNeighbor);
          let val = src[idx + c];

          if (smoothWeight > 0 && colorDiff < edgeThreshold) {
            const w = smoothWeight * (1 - colorDiff / edgeThreshold);
            val = val * (1 - w) + avgNeighbor * w;
          }

          if (adaptiveSharp > 0) {
            const localDetail = src[idx + c] - avgNeighbor;
            // Blend 70% luma detail + 30% channel detail for razor-sharp texture without rainbow halos
            val += (lumaDetail * 0.7 + localDetail * 0.3) * adaptiveSharp;
          }

          out[idx + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
        }
        out[idx + 3] = src[idx + 3];
      }
    }

    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
    return report;
  };

  const handleEnhance = async () => {
    if (!originalUrl || !originalSize) return;
    setIsEnhancing(true);
    setShareNote(null);
    setLightingReport(null);
    setProgress(12);
    setStageText('Stage 1/3: Reading original photo (100% on-device)...');

    await new Promise((r) => setTimeout(r, 45));

    try {
      const img = new Image();
      img.src = originalUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed.'));
      });

      const currentMax = Math.max(img.width, img.height);
      const targetW =
        targetMax === 0
          ? img.width
          : Math.min(3840, Math.round(img.width * Math.max(1, targetMax / currentMax)));
      const targetH =
        targetMax === 0
          ? img.height
          : Math.min(3840, Math.round(img.height * Math.max(1, targetMax / currentMax)));

      setProgress(32);
      setStageText(
        targetMax === 0
          ? `Stage 2/3: Preparing original resolution ${targetW} × ${targetH}...`
          : `Stage 2/3: Multi-step upscaling to ${targetW} × ${targetH}...`
      );
      await new Promise((r) => setTimeout(r, 45));

      let stepCanvas = document.createElement('canvas');
      stepCanvas.width = img.width;
      stepCanvas.height = img.height;
      const startCtx = stepCanvas.getContext('2d')!;
      startCtx.drawImage(img, 0, 0);

      let curW = img.width;
      let curH = img.height;
      while (curW < targetW * 0.72 || curH < targetH * 0.72) {
        curW = Math.min(targetW, Math.round(curW * 1.45));
        curH = Math.min(targetH, Math.round(curH * 1.45));
        const nextCanvas = document.createElement('canvas');
        nextCanvas.width = curW;
        nextCanvas.height = curH;
        const nctx = nextCanvas.getContext('2d')!;
        nctx.imageSmoothingEnabled = true;
        nctx.imageSmoothingQuality = 'high';
        nctx.drawImage(stepCanvas, 0, 0, curW, curH);
        stepCanvas = nextCanvas;
      }

      const activeGrade = COLOR_GRADES.find((g) => g.id === colorGrade) || COLOR_GRADES[0];

      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = targetW;
      finalCanvas.height = targetH;
      const fctx = finalCanvas.getContext('2d')!;
      fctx.imageSmoothingEnabled = true;
      fctx.imageSmoothingQuality = 'high';
      fctx.filter = activeGrade.cssFilter;
      fctx.drawImage(stepCanvas, 0, 0, targetW, targetH);
      fctx.filter = 'none';

      setProgress(65);
      setStageText(
        autoLighting
          ? 'Stage 3/3: Auto lighting balance, white balance & identity-safe 4K sharpening...'
          : 'Stage 3/3: Edge-aware denoise & micro-detail sharpening...'
      );
      await new Promise((r) => setTimeout(r, 45));

      const report = applyFacePreservingSharpen(
        fctx,
        targetW,
        targetH,
        sharpness,
        profile === 'crisp-photo' ? Math.round(denoise * 0.4) : denoise,
        profile,
        autoLighting,
        lightStrength,
        activeGrade
      );

      setProgress(92);
      setStageText('Saving crisp studio-grade PNG...');
      await new Promise((r) => setTimeout(r, 40));

      const dataUrl = finalCanvas.toDataURL('image/png');
      setEnhancedUrl(dataUrl);
      setEnhancedSize({ w: targetW, h: targetH });
      setLightingReport(report);
      setProgress(100);
      setStageText(`Ready — ${targetW} × ${targetH} enhanced without altering face or clothing.`);
    } catch {
      setStageText('Enhancement fail hui. Koi chhoti JPG ya PNG image try karein.');
      setProgress(0);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (!enhancedUrl) return;
    setShareNote(null);
    const filename = `${fileName}-4k-enhanced.png`;
    try {
      const blob = await (await fetch(enhancedUrl)).blob();
      const file = new File([blob], filename, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
      };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({
          files: [file],
          title: 'OFF.Ai 4K Enhanced Photo',
        });
        setShareNote('Share sheet khul gayi — "Save Image" choose karke gallery mein save karein.');
        return;
      }
    } catch {
      // Fallback to direct download below
    }
    const anchor = document.createElement('a');
    anchor.href = enhancedUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setShareNote('Enhanced 4K PNG aap ke device par download ho gayi.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col luma-ambient overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-sky-200/12 px-4 sm:px-6 bg-[#060f22]/75 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-200 hover:bg-sky-900/40"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight text-white truncate">
              4K Studio Photo Enhancer
            </h1>
            <p className="text-xs text-sky-200/75 truncate">
              Remini-style identity-safe 4K + auto backlight fix + studio color tones
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6 pb-8">
          <section className="rounded-2xl bg-[#0a1730]/88 p-5 ring-1 ring-sky-200/15 space-y-5 backdrop-blur-sm">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleSelectFile}
              className="hidden"
            />

            {!originalUrl ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-sky-300/35 bg-[#061024]/75 py-14 px-6 text-center transition-colors hover:border-sky-200/65 hover:bg-[#091834]"
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-400/18 text-sky-200 ring-1 ring-sky-300/35">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="text-sm font-semibold text-white">
                  Photo Select Karein (4K Pro + Color Fix)
                </div>
                <div className="mt-1 max-w-md text-xs text-sky-100/70">
                  Chehra, kapde aur asli shape bilkul change nahi hota. Backlight, zyada roshni,
                  noise aur blur khud-ba-khud theek ho kar studio 4K quality ban jati hai.
                </div>
              </button>
            ) : (
              <div className="space-y-5">
                {/* Interactive Before / After Comparison Slider */}
                {enhancedUrl ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-sky-100 font-medium">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-sky-300" />
                        <span>Before / After Comparison</span>
                      </span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setZoomed((z) => !z)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-400/15 px-2.5 py-1 text-[11px] font-medium text-sky-100 ring-1 ring-sky-300/30 hover:bg-sky-400/25"
                        >
                          {zoomed ? (
                            <>
                              <ZoomOut className="h-3.5 w-3.5" />
                              <span>Reset Zoom</span>
                            </>
                          ) : (
                            <>
                              <ZoomIn className="h-3.5 w-3.5" />
                              <span>Zoom Check (2.2×)</span>
                            </>
                          )}
                        </button>
                        <span className="font-mono text-sky-200 tabular-nums">
                          {originalSize?.w}×{originalSize?.h} → {enhancedSize?.w}×{enhancedSize?.h}
                        </span>
                      </div>
                    </div>

                    <div className="relative mx-auto max-h-[420px] overflow-hidden rounded-xl bg-[#040a18] ring-1 ring-sky-300/30 select-none">
                      <div
                        className={`transition-transform duration-300 origin-center ${
                          zoomed ? 'scale-[2.2] cursor-zoom-out' : 'scale-100 cursor-zoom-in'
                        }`}
                        onClick={() => setZoomed((z) => !z)}
                      >
                        <img
                          src={enhancedUrl}
                          alt="Enhanced 4K result"
                          className="block max-h-[420px] w-full object-contain"
                        />
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                        >
                          <img
                            src={originalUrl}
                            alt="Original photo"
                            className="block max-h-[420px] w-full object-contain"
                          />
                        </div>
                      </div>
                      <div
                        className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                        style={{ left: `${comparePos}%` }}
                      />
                      <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white">
                        Before
                      </span>
                      <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-md bg-sky-500/85 px-2 py-0.5 text-[10px] font-semibold text-slate-950">
                        After Enhanced
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={comparePos}
                      onChange={(e) => setComparePos(Number(e.target.value))}
                      aria-label="Before and after comparison slider"
                      className="w-full accent-sky-300"
                    />

                    {lightingReport && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[11.5px] text-emerald-100 ring-1 ring-emerald-400/25">
                        <Sun className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        <span>{lightingReport.summary}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-sky-100/75">
                        <span>Original</span>
                        {originalSize && (
                          <span className="font-mono tabular-nums text-white">
                            {originalSize.w} × {originalSize.h}
                          </span>
                        )}
                      </div>
                      <img
                        src={originalUrl}
                        alt="Original upload"
                        className="max-h-72 w-full rounded-xl object-contain bg-[#040a18] ring-1 ring-sky-200/15"
                      />
                    </div>
                    <div className="flex min-h-[200px] items-center justify-center rounded-xl bg-[#040a18] px-4 text-center text-xs text-sky-100/55 ring-1 ring-sky-200/12">
                      Color tone aur options select kar ke &quot;Enhance Photo&quot; dabayein
                    </div>
                  </div>
                )}

                {/* Stage 1: Profile Mode Presets */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-2 border-t border-sky-200/12">
                  {PROFILES.map((item) => {
                    const active = profile === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setProfile(item.id)}
                        className={`rounded-xl p-3 text-left ring-1 transition-all ${
                          active
                            ? 'bg-sky-400/20 text-white ring-sky-300/55'
                            : 'bg-[#061024] text-slate-300 ring-sky-200/12 hover:ring-sky-300/30'
                        }`}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="mt-1 text-[11px] leading-snug text-sky-100/70">
                          {item.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Stage 2: Color Grade / Tone Options */}
                <div className="space-y-2.5 pt-2 border-t border-sky-200/12">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-100">
                      <Palette className="h-3.5 w-3.5 text-sky-300" />
                      <span>Color &amp; Tone Style</span>
                    </span>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-sky-100">
                      <input
                        type="checkbox"
                        checked={autoLighting}
                        onChange={(e) => setAutoLighting(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-sky-400"
                      />
                      <Sun className="h-3.5 w-3.5 text-amber-300" />
                      <span>Auto Backlight &amp; Exposure Fix</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                    {COLOR_GRADES.map((grade) => {
                      const active = colorGrade === grade.id;
                      return (
                        <button
                          key={grade.id}
                          type="button"
                          onClick={() => setColorGrade(grade.id)}
                          className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 transition-all ${
                            active
                              ? 'bg-sky-400/20 text-white ring-sky-300/60'
                              : 'bg-[#061024] text-slate-300 ring-sky-200/12 hover:ring-sky-300/35'
                          }`}
                        >
                          <div className="relative flex h-6 w-6 items-center justify-center rounded-full overflow-hidden ring-1 ring-white/25">
                            <div className={`h-full w-full bg-gradient-to-br ${grade.swatch}`} />
                            {active && (
                              <Check className="absolute h-3.5 w-3.5 text-slate-950 drop-shadow" />
                            )}
                          </div>
                          <span className="text-[11px] font-medium whitespace-nowrap">
                            {grade.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Stage 3: Resolution + Sliders */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-sky-200/12">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <div className="text-xs font-medium text-sky-100 mb-2">Output Size</div>
                    <div className="flex flex-col gap-1.5">
                      {TARGET_PRESETS.map((preset) => (
                        <button
                          key={preset.maxDim}
                          type="button"
                          onClick={() => setTargetMax(preset.maxDim)}
                          className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-medium ring-1 transition-colors ${
                            targetMax === preset.maxDim
                              ? 'bg-sky-400/25 text-white ring-sky-300/55'
                              : 'bg-[#061024] text-slate-300 ring-sky-200/15 hover:text-white'
                          }`}
                        >
                          <span>{preset.label}</span>
                          <span className="text-[10px] opacity-70">{preset.sub}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-sky-100 mb-2">
                      <label htmlFor="sharp-range">Eye &amp; Edge Clarity</label>
                      <span className="font-mono text-sky-200">{sharpness}%</span>
                    </div>
                    <input
                      id="sharp-range"
                      type="range"
                      min="0"
                      max="100"
                      value={sharpness}
                      onChange={(e) => setSharpness(Number(e.target.value))}
                      className="w-full accent-sky-300"
                    />
                    <p className="mt-1 text-[10.5px] text-sky-100/55">
                      Aankhein, baal, text aur kapdon ki sharp lines
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-sky-100 mb-2">
                      <label htmlFor="denoise-range">Skin Denoise</label>
                      <span className="font-mono text-sky-200">{denoise}%</span>
                    </div>
                    <input
                      id="denoise-range"
                      type="range"
                      min="0"
                      max="100"
                      value={denoise}
                      onChange={(e) => setDenoise(Number(e.target.value))}
                      className="w-full accent-sky-300"
                    />
                    <p className="mt-1 text-[10.5px] text-sky-100/55">
                      Grain aur pixel blotches saaf karta hai
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-sky-100 mb-2">
                      <label htmlFor="light-range">Light Balance</label>
                      <span className="font-mono text-sky-200">
                        {autoLighting ? `${lightStrength}%` : 'Off'}
                      </span>
                    </div>
                    <input
                      id="light-range"
                      type="range"
                      min="10"
                      max="100"
                      disabled={!autoLighting}
                      value={lightStrength}
                      onChange={(e) => setLightStrength(Number(e.target.value))}
                      className="w-full accent-amber-300 disabled:opacity-40"
                    />
                    <p className="mt-1 text-[10.5px] text-sky-100/55">
                      Peeche ki roshni &amp; andhera equalize karta hai
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                {(isEnhancing || progress > 0) && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-100">{stageText}</span>
                      <span className="font-mono tabular-nums text-sky-200">{progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-200 via-sky-400 to-blue-500 transition-all duration-200"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {shareNote && (
                  <div className="rounded-lg bg-sky-400/15 px-3 py-2 text-xs text-sky-100 ring-1 ring-sky-300/30">
                    {shareNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isEnhancing}
                    onClick={handleEnhance}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-sky-200 via-sky-400 to-blue-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-60"
                  >
                    {isEnhancing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>
                      {isEnhancing
                        ? 'Enhancing...'
                        : targetMax === 0
                          ? 'Enhance Quality (Same Size)'
                          : `Enhance to ${targetMax === 3840 ? '4K' : '2K'}`}
                    </span>
                  </button>

                  {enhancedUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSaveToGallery()}
                        className="inline-flex items-center gap-2 rounded-xl bg-sky-400/20 px-4 py-2.5 text-xs font-medium text-white ring-1 ring-sky-300/40 hover:bg-sky-400/30 transition-colors"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Save to Gallery / Share</span>
                      </button>
                      <a
                        href={enhancedUrl}
                        download={`${fileName}-4k-enhanced.png`}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-800/85 px-4 py-2.5 text-xs font-medium text-slate-100 ring-1 ring-slate-600 hover:bg-slate-700 transition-colors"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download PNG</span>
                      </a>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/75 px-3.5 py-2.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700 transition-colors"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Change Photo</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          <div className="rounded-xl bg-[#07122a]/85 p-4 ring-1 ring-sky-200/12 text-xs leading-relaxed text-sky-100/70">
            <strong className="text-white">Dual-Stage Identity-Safe Engine:</strong> Yeh enhancer
            aap ki photo ke chehre, kapdon aur shape ko badle baghair pixel clarity, backlight
            exposure aur color tones ko studio level par balance karta hai — 100% free aur aap ke
            apne device par.
          </div>
        </div>
      </div>
    </div>
  );
};
