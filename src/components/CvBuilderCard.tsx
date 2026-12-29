import React, { useState } from 'react';
import { Check, FileDown, FileText, Sparkles } from 'lucide-react';
import { CvData, CvTemplateId } from '../types/assistant';
import { CV_TEMPLATES, exportCvAsDocx, exportCvAsPdf } from '../utils/docExport';

interface CvBuilderCardProps {
  initialData?: Partial<CvData>;
}

export const CvBuilderCard: React.FC<CvBuilderCardProps> = ({ initialData }) => {
  const [template, setTemplate] = useState<CvTemplateId>('modern-blue');
  const [downloading, setDownloading] = useState<'pdf' | 'docx' | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const [cv, setCv] = useState<CvData>({
    fullName: initialData?.fullName ?? '',
    jobTitle: initialData?.jobTitle ?? '',
    phone: initialData?.phone ?? '',
    email: initialData?.email ?? '',
    city: initialData?.city ?? '',
    summary: initialData?.summary ?? '',
    education: initialData?.education ?? '',
    experience: initialData?.experience ?? '',
    skills: initialData?.skills ?? '',
    languages: initialData?.languages ?? 'English, Urdu',
  });

  const updateField = (key: keyof CvData, value: string) => {
    setCv((prev) => ({ ...prev, [key]: value }));
  };

  const handleDownload = async (format: 'pdf' | 'docx') => {
    setDownloading(format);
    setDoneMsg(null);
    try {
      if (format === 'pdf') {
        exportCvAsPdf(cv, template);
        setDoneMsg('PDF CV downloaded!');
      } else {
        await exportCvAsDocx(cv, template);
        setDoneMsg('Word (.docx) CV downloaded!');
      }
    } finally {
      setDownloading(null);
    }
  };

  const inputClass =
    'w-full rounded-lg bg-[#081226]/75 px-2.5 py-1.5 text-xs text-slate-100 ring-1 ring-sky-200/18 placeholder:text-slate-400/75 focus:outline-none focus:ring-sky-400/60';

  return (
    <div className="mt-3 rounded-2xl bg-[#0a1730]/90 p-3.5 ring-1 ring-sky-300/25 space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span>Static CV Builder — Choose a Format</span>
      </div>

      {/* 4 Selectable CV Templates */}
      <div className="grid grid-cols-2 gap-1.5">
        {CV_TEMPLATES.map((tpl) => {
          const active = template === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTemplate(tpl.id)}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left transition-all ring-1 ${
                active
                  ? 'bg-sky-500/20 ring-sky-300 ring-2'
                  : 'bg-[#081226]/70 ring-sky-200/15 hover:ring-sky-300/40'
              }`}
            >
              <span
                className={`h-5 w-5 shrink-0 rounded-full bg-gradient-to-br ${tpl.swatch} ring-1 ring-white/40`}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-semibold text-white">{tpl.label}</div>
                <div className="truncate text-[9.5px] text-slate-400">{tpl.subtitle}</div>
              </div>
              {active && <Check className="h-3.5 w-3.5 shrink-0 text-sky-300" />}
            </button>
          );
        })}
      </div>

      {/* Editable CV Fields */}
      <div className="space-y-2 border-t border-sky-200/12 pt-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={cv.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            placeholder="Full Name"
            className={inputClass}
          />
          <input
            type="text"
            value={cv.jobTitle}
            onChange={(e) => updateField('jobTitle', e.target.value)}
            placeholder="Role / Title (e.g. Cyber Security Student)"
            className={inputClass}
          />
          <input
            type="text"
            value={cv.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="Phone Number"
            className={inputClass}
          />
          <input
            type="email"
            value={cv.email}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="Email Address"
            className={inputClass}
          />
        </div>

        <input
          type="text"
          value={cv.city}
          onChange={(e) => updateField('city', e.target.value)}
          placeholder="City / Country"
          className={inputClass}
        />

        <textarea
          rows={2}
          value={cv.summary}
          onChange={(e) => updateField('summary', e.target.value)}
          placeholder="Short Professional Summary..."
          className={`${inputClass} resize-none`}
        />

        <textarea
          rows={2}
          value={cv.education}
          onChange={(e) => updateField('education', e.target.value)}
          placeholder="Education (one per line, e.g. Matric 2023, FSc 2026)..."
          className={`${inputClass} resize-none`}
        />

        <textarea
          rows={2}
          value={cv.experience}
          onChange={(e) => updateField('experience', e.target.value)}
          placeholder="Experience / Projects (one per line)..."
          className={`${inputClass} resize-none`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={cv.skills}
            onChange={(e) => updateField('skills', e.target.value)}
            placeholder="Skills (comma separated)"
            className={inputClass}
          />
          <input
            type="text"
            value={cv.languages}
            onChange={(e) => updateField('languages', e.target.value)}
            placeholder="Languages (e.g. English, Urdu)"
            className={inputClass}
          />
        </div>
      </div>

      {/* Export Buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          disabled={downloading !== null}
          onClick={() => void handleDownload('pdf')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors disabled:opacity-60"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span>{downloading === 'pdf' ? 'Building...' : 'Download CV (PDF)'}</span>
        </button>

        <button
          type="button"
          disabled={downloading !== null}
          onClick={() => void handleDownload('docx')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-60"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{downloading === 'docx' ? 'Building...' : 'Download CV (Word .docx)'}</span>
        </button>

        {doneMsg && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
            <Check className="h-3 w-3" />
            {doneMsg}
          </span>
        )}
      </div>
    </div>
  );
};
