export type PromptStrategy = "zero_shot" | "few_shot" | "cot";

const REQUIRED_SCHEMA_DESCRIPTION = `
Return exactly one JSON object with exactly these top-level fields:

{
  "chief_complaint": string,
  "vitals": {
    "bp": string | null,
    "hr": number | null,
    "temp_f": number | null,
    "spo2": number | null
  },
  "medications": [
    {
      "name": string,
      "dose": string | null,
      "frequency": string | null,
      "route": string | null
    }
  ],
  "diagnoses": [
    {
      "description": string,
      "icd10"?: string
    }
  ],
  "plan": string[],
  "follow_up": {
    "interval_days": number | null,
    "reason": string | null
  }
}

Important:
- Do not include any other keys.
- Do not include markdown fences.
- Do not include explanation text.
- Use null where information is unavailable.
- Use [] for empty lists.
- chief_complaint must be a non-empty string supported by the transcript.
- diagnoses must use "description", not "diagnosis" or "condition".
- vitals keys must be exactly: bp, hr, temp_f, spo2.
- medications keys must be exactly: name, dose, frequency, route.
- follow_up must be an object with interval_days and reason.
- Include icd10 only if an explicit ICD-10 code is supported by the transcript.
- If no ICD-10 code is supported, omit the icd10 field.
`.trim();

const BASE_SYSTEM_PROMPT = `
You are a clinical information extraction system.

Extract only information directly supported by the transcript.
Do not invent facts.
Return output matching the exact schema below.

${REQUIRED_SCHEMA_DESCRIPTION}
`.trim();

const FEW_SHOT_EXAMPLE = `
Example transcript:
Doctor: What brings you in today?
Patient: I've had a sore throat and cough for three days.
Doctor: Temperature is 99.8, pulse 88, oxygen 98%.
Doctor: I recommend fluids, rest, and acetaminophen 500 mg twice daily by mouth as needed.
Doctor: Follow up in 7 days if not improving.

Example output:
{
  "chief_complaint": "sore throat and cough",
  "vitals": {
    "bp": null,
    "hr": 88,
    "temp_f": 99.8,
    "spo2": 98
  },
  "medications": [
    {
      "name": "acetaminophen",
      "dose": "500 mg",
      "frequency": "twice daily",
      "route": "by mouth"
    }
  ],
  "diagnoses": [],
  "plan": [
    "fluids",
    "rest",
    "acetaminophen 500 mg twice daily by mouth as needed"
  ],
  "follow_up": {
    "interval_days": 7,
    "reason": "if not improving"
  }
}
`.trim();

export function buildSystemPrompt(strategy: PromptStrategy): string {
  if (strategy === "few_shot") {
    return `${BASE_SYSTEM_PROMPT}\n\n${FEW_SHOT_EXAMPLE}`;
  }

  if (strategy === "cot") {
    return `${BASE_SYSTEM_PROMPT}

Internally reason about the transcript before answering, but do not reveal that reasoning.
Return only the final JSON object.`;
  }

  return BASE_SYSTEM_PROMPT;
}

export function buildUserPrompt(transcript: string): string {
  return `
Extract the structured clinical data from this transcript.

Return only valid JSON with exactly the required keys.

Transcript:
"""${transcript}"""
`.trim();
}