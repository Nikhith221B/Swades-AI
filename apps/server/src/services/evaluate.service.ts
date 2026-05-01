import type {
    ClinicalExtraction,
    Diagnosis,
    Medication,
  } from "@test-evals/shared";
  
  type PRF1 = {
    precision: number;
    recall: number;
    f1: number;
  };
  
  export type CaseEvaluation = {
    overallScore: number;
    chiefComplaintScore: number;
    vitalsScore: number;
    medicationScore: PRF1;
    diagnosisScore: PRF1 & { icdBonus: number };
    planScore: PRF1;
    followUpScore: number;
    hallucinationCount: number;
    hallucinations: string[];
  };
  
  function normalizeText(value: string | null | undefined): string {
    return (value ?? "")
      .toLowerCase()
      .replace(/[^\w\s.%/:-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  
  function tokenize(value: string | null | undefined): string[] {
    const normalized = normalizeText(value);
    if (!normalized) return [];
    return normalized.split(" ").filter(Boolean);
  }
  
  function unique<T>(items: T[]): T[] {
    return [...new Set(items)];
  }
  
  export function tokenSetSimilarity(a: string, b: string): number {
    const aTokens = new Set(tokenize(a));
    const bTokens = new Set(tokenize(b));
  
    if (aTokens.size === 0 && bTokens.size === 0) return 1;
    if (aTokens.size === 0 || bTokens.size === 0) return 0;
  
    let overlap = 0;
    for (const token of aTokens) {
      if (bTokens.has(token)) overlap++;
    }
  
    const denom = Math.max(aTokens.size, bTokens.size);
    return overlap / denom;
  }
  
  function fuzzyMatch(a: string, b: string, threshold = 0.7): boolean {
    return tokenSetSimilarity(a, b) >= threshold;
  }
  
  function exactOrBothNull(a: unknown, b: unknown): boolean {
    return a === b;
  }
  
  function numericToleranceMatch(
    a: number | null | undefined,
    b: number | null | undefined,
    tolerance: number,
  ): boolean {
    if (a == null && b == null) return true;
    if (a == null || b == null) return false;
    return Math.abs(a - b) <= tolerance;
  }
  
  export function computePRF1(tp: number, fp: number, fn: number): PRF1 {
    const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
    const f1 =
      precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  
    return { precision, recall, f1 };
  }
  
  export function normalizeFrequency(value: string | null | undefined): string {
    const v = normalizeText(value);
    if (!v) return "";
  
    if (["bid", "twice daily", "2 times daily", "two times daily"].includes(v)) {
      return "bid";
    }
    if (["tid", "three times daily", "3 times daily"].includes(v)) {
      return "tid";
    }
    if (["qd", "daily", "once daily", "every day"].includes(v)) {
      return "daily";
    }
  
    return v;
  }
  
  export function normalizeDose(value: string | null | undefined): string {
    return normalizeText(value).replace(/\s+/g, "");
  }
  
  export function medicationMatch(pred: Medication, gold: Medication): boolean {
    const nameOk = fuzzyMatch(pred.name, gold.name, 0.8);
    const doseOk = normalizeDose(pred.dose) === normalizeDose(gold.dose);
    const freqOk =
      normalizeFrequency(pred.frequency) === normalizeFrequency(gold.frequency);
  
    return nameOk && doseOk && freqOk;
  }
  
  function evaluateMedications(
    predicted: Medication[],
    gold: Medication[],
  ): PRF1 {
    const matchedGold = new Set<number>();
    let tp = 0;
  
    for (const predMed of predicted) {
      const idx = gold.findIndex(
        (goldMed, i) => !matchedGold.has(i) && medicationMatch(predMed, goldMed),
      );
  
      if (idx !== -1) {
        tp++;
        matchedGold.add(idx);
      }
    }
  
    const fp = predicted.length - tp;
    const fn = gold.length - tp;
  
    return computePRF1(tp, fp, fn);
  }
  
  function diagnosisMatch(pred: Diagnosis, gold: Diagnosis): boolean {
    return fuzzyMatch(pred.description, gold.description, 0.75);
  }
  
  function evaluateDiagnoses(
    predicted: Diagnosis[],
    gold: Diagnosis[],
  ): PRF1 & { icdBonus: number } {
    const matchedGold = new Set<number>();
    const matchedPairs: Array<{ pred: Diagnosis; gold: Diagnosis }> = [];
    let tp = 0;
  
    for (const predDx of predicted) {
      const idx = gold.findIndex(
        (goldDx, i) => !matchedGold.has(i) && diagnosisMatch(predDx, goldDx),
      );
  
      if (idx !== -1) {
        tp++;
        matchedGold.add(idx);
        matchedPairs.push({ pred: predDx, gold: gold[idx] });
      }
    }
  
    const fp = predicted.length - tp;
    const fn = gold.length - tp;
  
    let icdMatches = 0;
    let icdEligible = 0;
  
    for (const pair of matchedPairs) {
      if (pair.gold.icd10) {
        icdEligible++;
        if (normalizeText(pair.pred.icd10) === normalizeText(pair.gold.icd10)) {
          icdMatches++;
        }
      }
    }
  
    const base = computePRF1(tp, fp, fn);
    const icdBonus = icdEligible === 0 ? 0 : icdMatches / icdEligible;
  
    return {
      ...base,
      icdBonus,
    };
  }
  
  function evaluatePlan(predicted: string[], gold: string[]): PRF1 {
    const matchedGold = new Set<number>();
    let tp = 0;
  
    for (const predItem of predicted) {
      const idx = gold.findIndex(
        (goldItem, i) => !matchedGold.has(i) && fuzzyMatch(predItem, goldItem, 0.7),
      );
  
      if (idx !== -1) {
        tp++;
        matchedGold.add(idx);
      }
    }
  
    const fp = predicted.length - tp;
    const fn = gold.length - tp;
  
    return computePRF1(tp, fp, fn);
  }
  
  function evaluateVitals(
    predicted: ClinicalExtraction["vitals"],
    gold: ClinicalExtraction["vitals"],
  ): number {
    const checks = [
      exactOrBothNull(predicted.bp, gold.bp) ? 1 : 0,
      exactOrBothNull(predicted.hr, gold.hr) ? 1 : 0,
      numericToleranceMatch(predicted.temp_f, gold.temp_f, 0.2) ? 1 : 0,
      exactOrBothNull(predicted.spo2, gold.spo2) ? 1 : 0,
    ];
  
    return checks.reduce((sum, value) => sum + value, 0) / checks.length;
  }
  
  function evaluateFollowUp(
    predicted: ClinicalExtraction["follow_up"],
    gold: ClinicalExtraction["follow_up"],
  ): number {
    const intervalScore = exactOrBothNull(predicted.interval_days, gold.interval_days)
      ? 1
      : 0;
  
    const reasonScore =
      predicted.reason == null && gold.reason == null
        ? 1
        : fuzzyMatch(predicted.reason ?? "", gold.reason ?? "", 0.7)
          ? 1
          : 0;
  
    return (intervalScore + reasonScore) / 2;
  }
  
  function groundingCheck(transcript: string, value: string): boolean {
    const t = normalizeText(transcript);
    const v = normalizeText(value);
  
    if (!v) return true;
  
    // exact normalized substring
    if (t.includes(v)) return true;
  
    const transcriptTokens = unique(tokenize(t));
    const valueTokens = tokenize(v).filter((token) => token.length > 2);
  
    if (valueTokens.length === 0) return true;
  
    let matched = 0;
    for (const token of valueTokens) {
      if (transcriptTokens.includes(token)) matched++;
    }
  
    const ratio = matched / valueTokens.length;
  
    // easier acceptance for longer phrases
    if (valueTokens.length >= 4 && ratio >= 0.6) return true;
    if (valueTokens.length >= 2 && ratio >= 0.75) return true;
  
    return false;
  }
  
  function collectGroundableStrings(extraction: ClinicalExtraction): string[] {
    const values: string[] = [];
  
    if (
        extraction.chief_complaint &&
        normalizeText(extraction.chief_complaint) !== "unknown"
      ) {
        values.push(extraction.chief_complaint);
      }
    if (extraction.vitals.bp) values.push(extraction.vitals.bp);
    if (extraction.vitals.hr != null) values.push(String(extraction.vitals.hr));
    if (extraction.vitals.temp_f != null) values.push(String(extraction.vitals.temp_f));
    if (extraction.vitals.spo2 != null) values.push(String(extraction.vitals.spo2));
  
    for (const med of extraction.medications) {
      if (med.name) values.push(med.name);
      if (med.dose) values.push(med.dose);
      if (med.frequency) values.push(med.frequency);
      if (med.route) values.push(med.route);
    }
  
    for (const dx of extraction.diagnoses) {
      if (dx.description) values.push(dx.description);
    }
  
    for (const item of extraction.plan) {
      values.push(item);
    }
  
    if (extraction.follow_up.interval_days != null) {
      values.push(String(extraction.follow_up.interval_days));
    }
    if (extraction.follow_up.reason) values.push(extraction.follow_up.reason);
  
    return values;
  }
  
  export function detectHallucinations(
    transcript: string,
    extraction: ClinicalExtraction,
  ): { count: number; items: string[] } {
    const values = unique(collectGroundableStrings(extraction)).filter(Boolean);
  
    const hallucinations = values.filter((value) => !groundingCheck(transcript, value));
  
    return {
      count: hallucinations.length,
      items: hallucinations,
    };
  }
  
  export function evaluateCase(
    transcript: string,
    predicted: ClinicalExtraction,
    gold: ClinicalExtraction,
  ): CaseEvaluation {
    const chiefComplaintScore = tokenSetSimilarity(
      predicted.chief_complaint,
      gold.chief_complaint,
    );
  
    const vitalsScore = evaluateVitals(predicted.vitals, gold.vitals);
    const medicationScore = evaluateMedications(predicted.medications, gold.medications);
    const diagnosisScore = evaluateDiagnoses(predicted.diagnoses, gold.diagnoses);
    const planScore = evaluatePlan(predicted.plan, gold.plan);
    const followUpScore = evaluateFollowUp(predicted.follow_up, gold.follow_up);
  
    const hallucinationResult = detectHallucinations(transcript, predicted);
  
    const overallScore =
      (
        chiefComplaintScore +
        vitalsScore +
        medicationScore.f1 +
        diagnosisScore.f1 +
        planScore.f1 +
        followUpScore
      ) / 6;
  
    return {
      overallScore,
      chiefComplaintScore,
      vitalsScore,
      medicationScore,
      diagnosisScore,
      planScore,
      followUpScore,
      hallucinationCount: hallucinationResult.count,
      hallucinations: hallucinationResult.items,
    };
  }