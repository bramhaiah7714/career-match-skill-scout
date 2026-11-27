import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { extractTextFromPdf, type ExtractedPdf } from "@/lib/extract-pdf";
import { analyzeResume, type ResumeAnalysisResult } from "@/lib/resume-analysis.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ATSCheck — AI Resume Analyzer & ATS Score Checker" },
      {
        name: "description",
        content:
          "Upload your PDF resume and paste a job description to see your ATS match score, matching skills, missing keywords, and 5 actionable suggestions.",
      },
      { property: "og:title", content: "ATSCheck — AI Resume Analyzer & ATS Score Checker" },
      {
        property: "og:description",
        content:
          "Upload your PDF resume and paste a job description to see your ATS match score, matching skills, missing keywords, and 5 actionable suggestions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function getScoreLabel(score: number): { label: string; strokeClass: string; textClass: string } {
  if (score >= 75) {
    return { label: "Strong Match", strokeClass: "stroke-match", textClass: "text-match" };
  }
  if (score >= 50) {
    return { label: "Moderate Match", strokeClass: "stroke-score-mid", textClass: "text-score-mid" };
  }
  return { label: "Needs Tailoring", strokeClass: "stroke-gap", textClass: "text-gap" };
}

function Index() {
  const runAnalysis = useServerFn(analyzeResume);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedPdf | null>(null);
  const [readingPdf, setReadingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResumeAnalysisResult | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setReadingPdf(true);
    try {
      const pdf = await extractTextFromPdf(file);
      setFileName(file.name);
      setExtracted(pdf);
      setResult(null);
    } catch (err) {
      setFileName(null);
      setExtracted(null);
      setError(err instanceof Error ? err.message : "Could not read that PDF file.");
    } finally {
      setReadingPdf(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    void handleFile(e.target.files?.[0]);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    void handleFile(e.dataTransfer.files[0]);
  }

  function clearFile() {
    setFileName(null);
    setExtracted(null);
    setResult(null);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!extracted) {
      setError("Please upload your resume as a PDF first.");
      return;
    }
    if (jobDescription.trim().length < 20) {
      setError("Please paste the job description (at least 20 characters).");
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const response = await runAnalysis({
        data: { resumeText: extracted.text, jobDescription: jobDescription.trim() },
      });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setResult(response.data);
    } catch {
      setError("Could not complete the analysis. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  const scoreMeta = result ? getScoreLabel(result.score) : null;
  const ringCircumference = 2 * Math.PI * 44;
  const ringOffset = result ? ringCircumference * (1 - result.score / 100) : ringCircumference;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-baseline gap-3">
            <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-foreground">
              ATSCheck
            </h1>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              AI Resume Analyzer &amp; ATS Score Checker
            </span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">Powered by Gemini</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="mb-8 max-w-2xl">
          <h2 className="font-[var(--font-display)] text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            See how your resume scores before you apply
          </h2>
          <p className="mt-2 text-base text-muted-foreground">
            Upload your PDF resume and paste the job description to get your ATS match score,
            matched skills, missing keywords, and 5 targeted improvements.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-border bg-card p-6 lg:col-span-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-foreground">
                1. Upload Resume (PDF)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Upload resume PDF"
              />
              {extracted && fileName ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-match-border bg-match-surface px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-5 w-5 shrink-0 text-match" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{fileName}</p>
                      <p className="text-xs text-muted-foreground">
                        {extracted.pageCount} {extracted.pageCount === 1 ? "page" : "pages"} ·{" "}
                        {extracted.wordCount} words extracted
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearFile}
                    aria-label="Remove uploaded resume"
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors ${
                    isDragging
                      ? "border-primary bg-accent"
                      : "border-input bg-background hover:border-primary/60 hover:bg-accent/40"
                  }`}
                >
                  {readingPdf ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <p className="mt-2 text-sm font-medium text-foreground">Reading PDF…</p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-muted-foreground" />
                      <p className="mt-2 text-sm font-medium text-foreground">
                        Click to upload or drag and drop
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">PDF only, up to 10 MB</p>
                    </>
                  )}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="job-description"
                className="mb-2 block text-sm font-semibold text-foreground"
              >
                2. Paste Job Description
              </label>
              <textarea
                id="job-description"
                rows={9}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description, required skills, and responsibilities here..."
                className="w-full resize-y rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={analyzing || readingPdf}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Resume…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze ATS Match
                </>
              )}
            </button>
          </form>

          <section aria-live="polite" className="lg:col-span-7">
            {result && scoreMeta ? (
              <div className="space-y-6">
                <div className="flex flex-col items-center gap-6 rounded-xl border border-border bg-card p-6 sm:flex-row">
                  <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                    <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        strokeWidth="8"
                        className="stroke-muted"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className={`${scoreMeta.strokeClass} transition-all duration-700`}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-[var(--font-display)] text-3xl font-bold leading-none text-foreground">
                        {result.score}
                      </span>
                      <span className="mt-0.5 text-xs text-muted-foreground">/ 100</span>
                    </div>
                  </div>
                  <div className="text-center sm:text-left">
                    <p className={`text-sm font-semibold ${scoreMeta.textClass}`}>
                      {scoreMeta.label}
                    </p>
                    <h3 className="mt-1 font-[var(--font-display)] text-xl font-semibold text-foreground">
                      ATS Match Score
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {result.summary}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-card p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-match" />
                      <h3 className="text-sm font-semibold text-foreground">
                        Matching Skills ({result.matchingSkills.length})
                      </h3>
                    </div>
                    {result.matchingSkills.length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {result.matchingSkills.map((skill) => (
                          <li
                            key={skill}
                            className="rounded-md border border-match-border bg-match-surface px-2.5 py-1 text-xs font-medium text-match"
                          >
                            {skill}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No direct skill matches found.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-border bg-card p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-gap" />
                      <h3 className="text-sm font-semibold text-foreground">
                        Missing Skills &amp; Keywords ({result.missingSkills.length})
                      </h3>
                    </div>
                    {result.missingSkills.length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {result.missingSkills.map((skill) => (
                          <li
                            key={skill}
                            className="rounded-md border border-gap-border bg-gap-surface px-2.5 py-1 text-xs font-medium text-gap"
                          >
                            {skill}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Great coverage — no major keywords missing.
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-6">
                  <h3 className="text-base font-semibold text-foreground">
                    5 Suggestions to Improve Your Resume
                  </h3>
                  <ol className="mt-4 space-y-3">
                    {result.suggestions.map((suggestion, index) => (
                      <li key={index} className="flex items-start gap-3 text-sm leading-relaxed">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                          {index + 1}
                        </span>
                        <span className="pt-0.5 text-foreground">{suggestion}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-[var(--font-display)] text-xl font-semibold text-foreground">
                  Your ATS report will appear here
                </h3>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Upload a PDF resume and paste a job description on the left to see your match
                  score out of 100, matching skills, missing keywords, and 5 tailored suggestions.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
