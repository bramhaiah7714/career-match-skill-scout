import { createServerFn } from "@tanstack/react-start";
import { generateChatCompletion, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const AnalyzeInputSchema = z.object({
  resumeText: z.string().trim().min(30, "Resume text is too short to analyze.").max(40000),
  jobDescription: z
    .string()
    .trim()
    .min(20, "Please paste a job description (at least 20 characters).")
    .max(20000),
});

const AnalysisResultSchema = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string().min(1),
  matchingSkills: z.array(z.string().min(1)),
  missingSkills: z.array(z.string().min(1)),
  suggestions: z.array(z.string().min(1)).length(5),
});

export type ResumeAnalysisResult = z.infer<typeof AnalysisResultSchema>;

export type AnalyzeResumeResponse =
  | { ok: true; data: ResumeAnalysisResult }
  | { ok: false; error: string };

export const analyzeResume = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AnalyzeInputSchema.parse(input))
  .handler(async ({ data }): Promise<AnalyzeResumeResponse> => {
    try {
      const completion = await generateChatCompletion({
        model: "google/gemini-3.8-flash",
        temperature: 0.2,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "ats_resume_analysis",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: [
                "score",
                "summary",
                "matchingSkills",
                "missingSkills",
                "suggestions",
              ],
              properties: {
                score: {
                  type: "integer",
                  description: "Overall ATS match score from 0 to 100.",
                },
                summary: {
                  type: "string",
                  description: "One concise sentence explaining the match score.",
                },
                matchingSkills: {
                  type: "array",
                  items: { type: "string" },
                  description:
                    "Skills and keywords found in both the resume and the job description.",
                },
                missingSkills: {
                  type: "array",
                  items: { type: "string" },
                  description:
                    "Important skills, tools, or keywords from the job description missing from the resume.",
                },
                suggestions: {
                  type: "array",
                  minItems: 5,
                  maxItems: 5,
                  items: { type: "string" },
                  description:
                    "Exactly 5 specific, actionable suggestions to improve the resume for this role.",
                },
              },
            },
          },
        },
        messages: [
          {
            role: "system",
            content:
              "You are an experienced technical recruiter and ATS (Applicant Tracking System) evaluator helping students improve their resumes. Compare the candidate's resume against the job description objectively. Return strict JSON matching the schema: an integer match score (0-100), a one-sentence summary, matching skills found in both, missing skills/keywords from the job description, and exactly 5 concrete, actionable suggestions tailored to this resume and role.",
          },
          {
            role: "user",
            content: `RESUME:\n${data.resumeText}\n\nJOB DESCRIPTION:\n${data.jobDescription}`,
          },
        ],
      });

      const rawContent = completion.choices[0]?.message?.content;
      const text = typeof rawContent === "string" ? rawContent : "";
      if (!text) {
        return { ok: false, error: "The AI model returned an empty response. Please try again." };
      }

      const parsed = AnalysisResultSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        return {
          ok: false,
          error: "Could not parse the analysis result. Please try again.",
        };
      }

      return { ok: true, data: parsed.data };
    } catch (err) {
      if (err instanceof GatewayError) {
        if (err.httpStatus === 429) {
          return { ok: false, error: "Too many requests right now. Please wait a moment and try again." };
        }
        if (err.httpStatus === 402) {
          return { ok: false, error: "AI usage limit reached. Please add credits to continue." };
        }
        return { ok: false, error: "The AI analysis service is temporarily unavailable. Please try again." };
      }
      console.error("Resume analysis error:", err);
      return { ok: false, error: "Something went wrong while analyzing your resume. Please try again." };
    }
  });