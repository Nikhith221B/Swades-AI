import { readFile } from "node:fs/promises";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import type { ErrorObject, ValidateFunction } from "ajv";
import addFormats from "ajv-formats";

type ValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

let validateExtractionFn: ValidateFunction | null = null;
let schemaCache: unknown = null;

function resolveDataDir(): string {
  const cwd = process.cwd();

  // Running from repo root
  if (cwd.endsWith("test-evals")) {
    return path.join(cwd, "data");
  }

  // Running from apps/server
  if (cwd.endsWith(path.join("test-evals", "apps", "server"))) {
    return path.resolve(cwd, "..", "..", "data");
  }

  // Fallback
  return path.resolve(cwd, "data");
}

const SCHEMA_PATH = path.join(resolveDataDir(), "schema.json");

function formatAjvError(error: ErrorObject): string {
  const location = error.instancePath || "/";
  return `${location} ${error.message ?? "is invalid"}`.trim();
}

export async function loadExtractionSchema(): Promise<unknown> {
  if (schemaCache) return schemaCache;

  const raw = await readFile(SCHEMA_PATH, "utf-8");
  schemaCache = JSON.parse(raw);
  return schemaCache;
}

export async function getExtractionValidator(): Promise<ValidateFunction> {
  if (validateExtractionFn) return validateExtractionFn;

  const schema = await loadExtractionSchema();

  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
  });

  addFormats(ajv);

  validateExtractionFn = ajv.compile(schema);
  return validateExtractionFn;
}

export async function validateExtraction(data: unknown): Promise<ValidationResult> {
  const validate = await getExtractionValidator();
  const valid = validate(data);

  if (valid) {
    return { ok: true };
  }

  const errors = (validate.errors ?? []).map(formatAjvError);
  return {
    ok: false,
    errors,
  };
}