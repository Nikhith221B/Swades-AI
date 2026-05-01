export const extractionToolSchema = {
    type: "object",
    properties: {
      chief_complaint: { type: "string", minLength: 1 },
      vitals: {
        type: "object",
        properties: {
          bp: { type: ["string", "null"] },
          hr: { type: ["number", "null"] },
          temp_f: { type: ["number", "null"] },
          spo2: { type: ["number", "null"] },
        },
        required: ["bp", "hr", "temp_f", "spo2"],
        additionalProperties: false,
      },
      medications: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            dose: { type: ["string", "null"] },
            frequency: { type: ["string", "null"] },
            route: { type: ["string", "null"] },
          },
          required: ["name", "dose", "frequency", "route"],
          additionalProperties: false,
        },
      },
      diagnoses: {
        type: "array",
        items: {
          type: "object",
          properties: {
            description: { type: "string" },
            icd10: { type: "string" },
          },
          required: ["description"],
          additionalProperties: false,
        },
      },
      plan: {
        type: "array",
        items: { type: "string" },
      },
      follow_up: {
        type: "object",
        properties: {
          interval_days: { type: ["integer", "null"] },
          reason: { type: ["string", "null"] },
        },
        required: ["interval_days", "reason"],
        additionalProperties: false,
      },
    },
    required: [
      "chief_complaint",
      "vitals",
      "medications",
      "diagnoses",
      "plan",
      "follow_up",
    ],
    additionalProperties: false,
  } as const;