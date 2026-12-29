import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSearch,
  Layers,
  Loader2,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { CameraModal } from './CameraModal';

interface PaymentCheckViewProps {
  geminiOnlineEnabled: boolean;
  isBrowserOnline: boolean;
  onOpenMobileMenu: () => void;
  onEnableOnline: () => void;
}

interface ForensicCheckItem {
  label: string;
  status: string;
  detail: string;
}

interface ClientForensics {
  width: number;
  height: number;
  fileSizeKB: number;
  editorTags: string[];
  elaAnomalyScore: number;
  elaHeatmapUrl: string | null;
}

interface PaymentAnalysisResult {
  platform: string;
  verdict: string;
  riskLevel: string;
  confidence: number;
  amount: string;
  fee: string;
  transactionId: string;
  bankRef: string;
  sender: string;
  receiver: string;
  timestamp: string;
  officialVerifyChannel: string;
  summary: string;
  editedAreas: string[];
  checks: ForensicCheckItem[];
  redFlags: string[];
  passedChecks: string[];
  nextSteps: string[];
}

const EDITOR_SIGNATURES: Array<{ token: string; label: string }> = [
  { token: 'photoshop', label: 'Adobe Photoshop' },
  { token: 'adobe image', label: 'Adobe Editor' },
  { token: 'canva', label: 'Canva' },
  { token: 'picsart', label: 'PicsArt' },
  { token: 'pixellab', label: 'PixelLab' },
  { token: 'gimp', label: 'GIMP' },
  { token: 'photopea', label: 'Photopea' },
  { token: 'figma', label: 'Figma' },
  { token: 'snapseed', label: 'Snapseed' },
  { token: 'inshot', label: 'InShot' },
  { token: 'capcut', label: 'CapCut' },
  { token: 'lightroom', label: 'Adobe Lightroom' },
  { token: 'affinity', label: 'Affinity Photo' },
  { token: 'paint.net', label: 'Paint.NET' },
  { token: 'corel', label: 'Corel' },
  { token: 'remini', label: 'Remini' },
  { token: 'fakepay', label: 'FakePay' },
];

// Real binary scan for editing software tags embedded in JPEG/PNG headers
function scanEditorSignaturesFromDataUrl(dataUrl: string): {
  editorTags: string[];
  fileSizeKB: number;
} {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return { editorTags: [], fileSizeKB: 0 };
    const b64 = dataUrl.slice(commaIdx + 1);
    const approxBytes = Math.round((b64.length * 3) / 4);
    const fileSizeKB = Math.round(approxBytes / 1024);

    // Inspect first 160 KB + last 32 KB (where EXIF/XMP/PNG tEXt chunks live)
    const headChars = Math.min(b64.length, 210000);
    const headBin = atob(b64.slice(0, headChars - (headChars % 4)));
    let tailBin = '';
    if (b64.length > headChars + 1024) {
      const tailStart = Math.max(0, b64.length - 42000);
      const aligned = tailStart - (tailStart % 4);
      tailBin = atob(b64.slice(aligned));
    }

    const haystack = (headBin + ' ' + tailBin).toLowerCase();
    const found: string[] = [];
    for (const sig of EDITOR_SIGNATURES) {
      if (haystack.includes(sig.token) && !found.includes(sig.label)) {
        found.push(sig.label);
      }
    }
    return { editorTags: found, fileSizeKB };
  } catch {
    return { editorTags: [], fileSizeKB: 0 };
  }
}

// Real Error Level Analysis (ELA) compression mismatch heatmap generator
async function computeElaForensics(dataUrl: string): Promise<ClientForensics> {
  const { editorTags, fileSizeKB } = scanEditorSignaturesFromDataUrl(dataUrl);

  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image load failed'));
  });

  const width = img.width;
  const height = img.height;

  // Work on a bounded analysis size for instant mobile responsiveness
  const maxSide = 520;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const aw = Math.max(32, Math.round(width * scale));
  const ah = Math.max(32, Math.round(height * scale));

  const origCanvas = document.createElement('canvas');
  origCanvas.width = aw;
  origCanvas.height = ah;
  const octx = origCanvas.getContext('2d')!;
  octx.drawImage(img, 0, 0, aw, ah);
  const origData = octx.getImageData(0, 0, aw, ah).data;

  // Re-save at JPEG 0.88 and decode back
  const recompressedUrl = origCanvas.toDataURL('image/jpeg', 0.88);
  const reImg = new Image();
  reImg.src = recompressedUrl;
  await new Promise<void>((resolve, reject) => {
    reImg.onload = () => resolve();
    reImg.onerror = () => reject(new Error('ELA decode failed'));
  });

  const reCanvas = document.createElement('canvas');
  reCanvas.width = aw;
  reCanvas.height = ah;
  const rctx = reCanvas.getContext('2d')!;
  rctx.drawImage(reImg, 0, 0, aw, ah);
  const reData = rctx.getImageData(0, 0, aw, ah).data;

  // Render thermal ELA heatmap & measure spatial variance across 8x8 blocks
  const heatCanvas = document.createElement('canvas');
  heatCanvas.width = aw;
  heatCanvas.height = ah;
  const hctx = heatCanvas.getContext('2d')!;
  const heatImg = hctx.createImageData(aw, ah);
  const hd = heatImg.data;

  const blockSize = 16;
  const cols = Math.ceil(aw / blockSize);
  const rows = Math.ceil(ah / blockSize);
  const blockSum = new Float32Array(cols * rows);
  const blockCnt = new Uint32Array(cols * rows);

  for (let y = 0; y < ah; y++) {
    const by = Math.floor(y / blockSize);
    for (let x = 0; x < aw; x++) {
      const idx = (y * aw + x) * 4;
      const dr = Math.abs(origData[idx] - reData[idx]);
      const dg = Math.abs(origData[idx + 1] - reData[idx + 1]);
      const db = Math.abs(origData[idx + 2] - reData[idx + 2]);
      const diff = (dr + dg + db) / 3;

      const bIdx = by * cols + Math.floor(x / blockSize);
      blockSum[bIdx] += diff;
      blockCnt[bIdx]++;

      // Thermal palette: low error -> dark navy, mid -> cyan/amber, high outlier -> hot red
      const v = Math.min(255, diff * 13);
      if (v < 70) {
        hd[idx] = 8;
        hd[idx + 1] = Math.round(18 + v * 1.1);
        hd[idx + 2] = Math.round(45 + v * 2.1);
      } else if (v < 155) {
        const t = (v - 70) / 85;
        hd[idx] = Math.round(20 + t * 230);
        hd[idx + 1] = Math.round(95 + t * 120);
        hd[idx + 2] = Math.round(192 - t * 155);
      } else {
        const t = (v - 155) / 100;
        hd[idx] = 255;
        hd[idx + 1] = Math.round(215 - t * 185);
        hd[idx + 2] = Math.round(35 - t * 25);
      }
      hd[idx + 3] = 255;
    }
  }

  hctx.putImageData(heatImg, 0, 0);

  // Measure anomaly score based on how spiky the block-level error distribution is
  const blockMeans: number[] = [];
  let sumMean = 0;
  for (let i = 0; i < blockSum.length; i++) {
    if (blockCnt[i] > 0) {
      const m = blockSum[i] / blockCnt[i];
      blockMeans.push(m);
      sumMean += m;
    }
  }
  const avg = blockMeans.length > 0 ? sumMean / blockMeans.length : 0;
  let sqDiff = 0;
  for (const m of blockMeans) {
    sqDiff += (m - avg) * (m - avg);
  }
  const stdDev = blockMeans.length > 0 ? Math.sqrt(sqDiff / blockMeans.length) : 0;
  let hotBlocks = 0;
  for (const m of blockMeans) {
    if (m > avg + stdDev * 2.2 && m > 3.5) hotBlocks++;
  }
  const hotRatio = blockMeans.length > 0 ? hotBlocks / blockMeans.length : 0;
  const rawScore = Math.round(Math.min(100, stdDev * 11 + hotRatio * 240));

  return {
    width,
    height,
    fileSizeKB,
    editorTags,
    elaAnomalyScore: rawScore,
    elaHeatmapUrl: heatCanvas.toDataURL('image/png'),
  };
}

export const PaymentCheckView: React.FC<PaymentCheckViewProps> = ({
  geminiOnlineEnabled,
  isBrowserOnline,
  onOpenMobileMenu,
  onEnableOnline,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [forensics, setForensics] = useState<ClientForensics | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [isScanningLocal, setIsScanningLocal] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PaymentAnalysisResult | null>(null);
  const [copiedTid, setCopiedTid] = useState(false);

  const loadScreenshot = async (dataUrl: string) => {
    setImageUrl(dataUrl);
    setResult(null);
    setErrorMsg(null);
    setForensics(null);
    setShowHeatmap(false);
    setIsScanningLocal(true);
    try {
      const local = await computeElaForensics(dataUrl);
      setForensics(local);
    } catch {
      // Non-fatal fallback
    } finally {
      setIsScanningLocal(false);
    }
  };

  const handleSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => void loadScreenshot(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!imageUrl) return;
    setErrorMsg(null);
    setResult(null);

    if (!isBrowserOnline) {
      setErrorMsg(
        'Abhi internet offline hai. Full AI forensic check ke liye internet connect karein. (Upar Local Metadata + ELA Heatmap phir bhi active hai!)'
      );
      return;
    }

    if (!geminiOnlineEnabled) {
      setErrorMsg(
        'Gemini Online mode band hai. Upar "Enable Online" dabayein taake 6-layer forensic AI audit chal sake.'
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      let currentForensics = forensics;
      if (!currentForensics) {
        currentForensics = await computeElaForensics(imageUrl).catch(() => null);
        if (currentForensics) setForensics(currentForensics);
      }

      const res = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: { dataUrl: imageUrl },
          forensics: currentForensics
            ? {
                width: currentForensics.width,
                height: currentForensics.height,
                fileSizeKB: currentForensics.fileSizeKB,
                editorTags: currentForensics.editorTags,
                elaAnomalyScore: currentForensics.elaAnomalyScore,
              }
            : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<PaymentAnalysisResult> & {
        error?: string;
      };
      if (!res.ok || !data.verdict) {
        throw new Error(data.error || 'Payment screenshot analyze nahi ho saka.');
      }
      setResult({
        platform: data.platform || 'Unknown',
        verdict: data.verdict,
        riskLevel: data.riskLevel || 'Medium',
        confidence: typeof data.confidence === 'number' ? data.confidence : 0,
        amount: data.amount || 'Not visible',
        fee: data.fee || 'Not visible',
        transactionId: data.transactionId || 'Not visible',
        bankRef: data.bankRef || 'Not visible',
        sender: data.sender || 'Not visible',
        receiver: data.receiver || 'Not visible',
        timestamp: data.timestamp || 'Not visible',
        officialVerifyChannel:
          data.officialVerifyChannel || 'Official app statement / 8558 (JazzCash) / 3737 (EasyPaisa)',
        summary: data.summary || '',
        editedAreas: Array.isArray(data.editedAreas) ? data.editedAreas : [],
        checks: Array.isArray(data.checks) ? data.checks : [],
        redFlags: Array.isArray(data.redFlags) ? data.redFlags : [],
        passedChecks: Array.isArray(data.passedChecks) ? data.passedChecks : [],
        nextSteps: Array.isArray(data.nextSteps) ? data.nextSteps : [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Screenshot verification fail hui. Dobara try karein.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyTid = async (tid: string) => {
    try {
      await navigator.clipboard.writeText(tid);
      setCopiedTid(true);
      setTimeout(() => setCopiedTid(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const verdictStyle = (verdict: string) => {
    const v = verdict.toLowerCase();
    if (v.includes('fake') || v.includes('edited')) {
      return {
        bg: 'bg-rose-500/15',
        ring: 'ring-rose-400/45',
        text: 'text-rose-200',
        Icon: ShieldAlert,
      };
    }
    if (v.includes('suspicious') || v.includes('manual')) {
      return {
        bg: 'bg-amber-500/15',
        ring: 'ring-amber-400/45',
        text: 'text-amber-200',
        Icon: AlertTriangle,
      };
    }
    return {
      bg: 'bg-emerald-500/15',
      ring: 'ring-emerald-400/40',
      text: 'text-emerald-200',
      Icon: ShieldCheck,
    };
  };

  const checkBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === 'fail') {
      return {
        Icon: XCircle,
        cls: 'bg-rose-500/12 ring-rose-400/30 text-rose-200',
        iconCls: 'text-rose-300',
      };
    }
    if (s === 'warn') {
      return {
        Icon: AlertTriangle,
        cls: 'bg-amber-500/12 ring-amber-400/30 text-amber-200',
        iconCls: 'text-amber-300',
      };
    }
    return {
      Icon: CheckCircle2,
      cls: 'bg-emerald-500/10 ring-emerald-400/25 text-emerald-100',
      iconCls: 'text-emerald-300',
    };
  };

  const activeStyle = result ? verdictStyle(result.verdict) : null;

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
              Payment Fraud Detector (6-Layer)
            </h1>
            <p className="text-xs text-sky-200/75 truncate">
              JazzCash, EasyPaisa, Meezan, ABL, HBL, UBL, SadaPay, NayaPay &amp; Raast
            </p>
          </div>
        </div>

        {!geminiOnlineEnabled && (
          <button
            type="button"
            onClick={onEnableOnline}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400/20 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-sky-300/35 hover:bg-sky-400/30"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Enable Online</span>
          </button>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6 pb-8">
          <section className="rounded-2xl bg-[#0a1730]/88 p-5 ring-1 ring-sky-200/15 space-y-5 backdrop-blur-sm">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleSelectFile}
              className="hidden"
            />

            {!imageUrl ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sky-300/35 bg-[#061024]/70 py-12 px-6 text-center space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-400/18 text-sky-200 ring-1 ring-sky-300/35">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Payment Receipt ya Screenshot Upload Karein
                  </div>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-sky-100/70">
                    OCR + Metadata Editor Scan + Error Level (ELA) Edit Heatmap + 6-Layer Font &amp;
                    Layout Forensic Check — fake ya edited receipt foran pakarta hai.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-sky-300 to-blue-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Upload Screenshot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-400/15 px-4 py-2.5 text-xs font-medium text-sky-100 ring-1 ring-sky-300/30 hover:bg-sky-400/25 transition-colors"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture with Camera</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Screenshot / ELA Heatmap Toggle */}
                {forensics?.elaHeatmapUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-[#061024] p-0.5 ring-1 ring-sky-200/15">
                      <button
                        type="button"
                        onClick={() => setShowHeatmap(false)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          !showHeatmap
                            ? 'bg-sky-400/25 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Original</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHeatmap(true)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          showHeatmap
                            ? 'bg-amber-400/25 text-amber-100'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>ELA Edit Heatmap</span>
                      </button>
                    </div>
                    <span className="text-[11px] text-sky-200/75 font-mono tabular-nums">
                      {forensics.width}×{forensics.height} • {forensics.fileSizeKB} KB
                    </span>
                  </div>
                )}

                <div className="relative flex justify-center rounded-xl bg-[#040a18] p-3 ring-1 ring-sky-200/15">
                  <img
                    src={showHeatmap && forensics?.elaHeatmapUrl ? forensics.elaHeatmapUrl : imageUrl}
                    alt={showHeatmap ? 'ELA forensic compression heatmap' : 'Payment screenshot preview'}
                    className="max-h-80 rounded-lg object-contain"
                  />
                  {showHeatmap && (
                    <span className="pointer-events-none absolute left-3 bottom-3 rounded-md bg-black/75 px-2.5 py-1 text-[10.5px] text-amber-200 ring-1 ring-amber-400/30">
                      Bright Red/Yellow spots = uneven compression / possible edited overlay
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(null);
                      setForensics(null);
                      setShowHeatmap(false);
                      setResult(null);
                      setErrorMsg(null);
                    }}
                    aria-label="Remove screenshot"
                    className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/90 text-slate-200 ring-1 ring-sky-200/25 hover:bg-rose-500 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Instant On-Device Binary Forensics Strip */}
                {isScanningLocal ? (
                  <div className="flex items-center gap-2 rounded-xl bg-[#061024] px-3.5 py-2.5 text-xs text-sky-200 ring-1 ring-sky-200/12">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Scanning file metadata &amp; building ELA heatmap on device...</span>
                  </div>
                ) : forensics ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div
                      className={`rounded-xl px-3.5 py-2.5 ring-1 text-xs ${
                        forensics.editorTags.length > 0
                          ? 'bg-rose-500/15 ring-rose-400/40 text-rose-100'
                          : 'bg-[#061024] ring-sky-200/12 text-emerald-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-wider opacity-75">
                        <FileSearch className="h-3.5 w-3.5" />
                        <span>Editor Metadata Scan</span>
                      </div>
                      <div className="mt-1 font-medium">
                        {forensics.editorTags.length > 0
                          ? `Alert: ${forensics.editorTags.join(', ')} signature mila!`
                          : 'Koi editing app tag nahi mila'}
                      </div>
                    </div>

                    <div
                      className={`rounded-xl px-3.5 py-2.5 ring-1 text-xs ${
                        forensics.elaAnomalyScore >= 62
                          ? 'bg-rose-500/15 ring-rose-400/40 text-rose-100'
                          : forensics.elaAnomalyScore >= 38
                            ? 'bg-amber-500/15 ring-amber-400/35 text-amber-100'
                            : 'bg-[#061024] ring-sky-200/12 text-sky-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] uppercase tracking-wider opacity-75">
                        <span>ELA Compression Mismatch</span>
                        <span className="font-mono font-semibold">{forensics.elaAnomalyScore}/100</span>
                      </div>
                      <div className="mt-1 font-medium">
                        {forensics.elaAnomalyScore >= 62
                          ? 'High mismatch — Heatmap check karein!'
                          : forensics.elaAnomalyScore >= 38
                            ? 'Moderate difference — dhyan se dekhein'
                            : 'Normal uniform compression'}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void handleAnalyze()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-sky-300 to-blue-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>{isAnalyzing ? 'Running 6-Layer Forensic Audit...' : 'Run Full Verification'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800/85 px-3.5 py-2.5 text-xs font-medium text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Change Image</span>
                  </button>
                </div>
              </div>
            )}

            {!isBrowserOnline && (
              <div className="flex items-center gap-2 rounded-xl bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200 ring-1 ring-amber-400/30">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>
                  Offline mode mein local Metadata + ELA Heatmap chalta hai. Full OCR &amp; font
                  forensics ke liye internet connect karein.
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 ring-1 ring-rose-400/30">
                {errorMsg}
              </div>
            )}
          </section>

          {result && activeStyle && (
            <section className="animate-fade-up rounded-2xl bg-[#0a1730]/92 p-5 ring-1 ring-sky-200/18 space-y-5 backdrop-blur-sm">
              {/* Verdict Banner */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ring-1 ${activeStyle.bg} ${activeStyle.ring}`}
              >
                <div className="flex items-center gap-3">
                  <activeStyle.Icon className={`h-6 w-6 shrink-0 ${activeStyle.text}`} />
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-white/75">
                      {result.platform} • Risk: {result.riskLevel}
                    </div>
                    <div className={`text-base font-semibold ${activeStyle.text}`}>
                      {result.verdict}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-white/65">Forensic Confidence</div>
                  <div className="font-mono text-lg font-semibold text-white tabular-nums">
                    {result.confidence}%
                  </div>
                </div>
              </div>

              {/* Roman Urdu Summary */}
              {result.summary && (
                <p className="text-sm leading-relaxed text-sky-50">{result.summary}</p>
              )}

              {/* Edited / Suspicious Regions */}
              {result.editedAreas.length > 0 && (
                <div className="rounded-xl bg-rose-500/12 p-3.5 ring-1 ring-rose-400/35 space-y-1.5">
                  <div className="text-xs font-semibold text-rose-200">
                    Suspected Edited / Artificial Areas
                  </div>
                  <ul className="space-y-1 text-xs text-rose-100 list-disc pl-4">
                    {result.editedAreas.map((area, idx) => (
                      <li key={idx}>{area}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Extracted Receipt OCR Fields */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  { label: 'Amount', value: result.amount },
                  { label: 'Fee / Charges', value: result.fee },
                  { label: 'Transaction ID (TID)', value: result.transactionId, copyable: true },
                  { label: 'Bank Ref / Stan', value: result.bankRef },
                  { label: 'Sender', value: result.sender },
                  { label: 'Receiver', value: result.receiver },
                  { label: 'Date / Time', value: result.timestamp },
                  { label: 'Official Verify Channel', value: result.officialVerifyChannel },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-2 rounded-xl bg-[#061024] px-3.5 py-2.5 ring-1 ring-sky-200/12"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] uppercase tracking-wider text-sky-200/65">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-white break-words">
                        {item.value}
                      </div>
                    </div>
                    {item.copyable &&
                      item.value &&
                      item.value.toLowerCase() !== 'not visible' && (
                        <button
                          type="button"
                          onClick={() => void handleCopyTid(item.value)}
                          aria-label="Copy Transaction ID"
                          className="shrink-0 rounded-md p-1.5 text-sky-200 hover:bg-sky-400/20"
                        >
                          {copiedTid ? (
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                  </div>
                ))}
              </div>

              {/* 6-Layer Forensic Breakdown */}
              {result.checks.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                    Forensic Inspection Layers ({result.checks.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {result.checks.map((chk, idx) => {
                      const st = checkBadge(chk.status);
                      return (
                        <div
                          key={idx}
                          className={`flex items-start gap-2.5 rounded-xl p-3 ring-1 ${st.cls}`}
                        >
                          <st.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${st.iconCls}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">{chk.label}</div>
                            <div className="mt-0.5 text-[11px] leading-snug opacity-90">
                              {chk.detail}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Red Flags */}
              {result.redFlags.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                    Suspicious Clues ({result.redFlags.length})
                  </h3>
                  <ul className="space-y-1.5">
                    {result.redFlags.map((flag, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-100 ring-1 ring-rose-400/20"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Passed Checks */}
              {result.passedChecks.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Consistent Visual Checks ({result.passedChecks.length})
                  </h3>
                  <ul className="space-y-1.5">
                    {result.passedChecks.map((check, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100 ring-1 ring-emerald-400/20"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        <span>{check}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Safe Next Steps */}
              {result.nextSteps.length > 0 && (
                <div className="rounded-xl bg-[#061024] p-4 ring-1 ring-sky-300/20 space-y-2">
                  <h3 className="text-xs font-semibold text-sky-200">
                    Paisa Confirm Karne Ke Safe Tareeqe
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-200 list-disc pl-4">
                    {result.nextSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <div className="rounded-xl bg-[#07122a]/85 p-4 ring-1 ring-sky-200/12 text-xs leading-relaxed text-sky-100/70">
            <strong className="text-white">Ahem Sach (Bank Verification):</strong> Koi bhi AI ya
            screenshot tool directly JazzCash, EasyPaisa, Meezan ya ABL ke private bank server
            ko check nahi kar sakta jab tak official merchant API connected na ho. Yeh tool OCR +
            Metadata Scan + ELA Heatmap + 6-Layer Forensics se nakli edits pakarta hai — lekin final
            settlement hamesha official SMS (<strong className="text-sky-200">8558</strong> /{' '}
            <strong className="text-sky-200">3737</strong>) ya apni bank app balance se confirm
            karein.
          </div>
        </div>
      </div>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(url) => void loadScreenshot(url)}
      />
    </div>
  );
};
