/** @file analysisSchema.ts — Strict JSON schema and validator for the AI analysis result (spec Kap. 11); sent to every AI provider. */
import type { LetterType, AmountKind, PaymentMethod } from './types';

/** Structured analysis of one letter as returned by the AI. */
export type AnalysisResult = {
  isLetter: boolean;
  sender: { name: string; address: string };
  title: string;
  letterType: LetterType;
  folderSuggestion: string;
  actionRequired: boolean;
  due: { date: string | null; relativeDays: number | null; source: string | null };
  amount: { value: number | null; currency: string; kind: AmountKind; paymentMethod: PaymentMethod; paymentReference: string | null; source: string | null };
  reference: string | null;
  todo: string;
  explanation: string;
  letterLanguage: string;
  explanationNative: string;
  todoNative: string;
  confidence: { due: number; amount: number };
};

/** Thrown when the AI answer does not match the schema. */
export class AnalysisValidationError extends Error {
  /**
   * Creates the error with the failing field path.
   * @param path Dotted path of the invalid field.
   */
  constructor(path: string) {
    super(`Ungültige Analyse: ${path}`);
    this.name = 'AnalysisValidationError';
  }
}

const LETTER_TYPES: LetterType[] = ['invoice', 'reminder_notice', 'assessment', 'hearing', 'contract', 'appointment', 'info', 'advertising'];
const AMOUNT_KINDS: AmountKind[] = ['to_pay', 'refund', 'installment_info', 'threatened', 'none'];
const PAYMENT_METHODS: PaymentMethod[] = ['transfer', 'direct_debit', 'already_paid', 'none'];

const str = { type: 'string' };
const nullableStr = { type: ['string', 'null'] };

/**
 * Builds a strict object schema where every property is required.
 * @param properties Property schemas.
 */
export const strictObject = (properties: Record<string, object>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/** JSON schema sent to the LLM (strict mode: all fields required, no extras). */
export const ANALYSIS_JSON_SCHEMA = strictObject({
  isLetter: { type: 'boolean' },
  sender: strictObject({ name: str, address: str }),
  title: str,
  letterType: { type: 'string', enum: LETTER_TYPES },
  folderSuggestion: str,
  actionRequired: { type: 'boolean' },
  due: strictObject({ date: nullableStr, relativeDays: { type: ['integer', 'null'] }, source: nullableStr }),
  amount: strictObject({
    value: { type: ['number', 'null'] },
    currency: str,
    kind: { type: 'string', enum: AMOUNT_KINDS },
    paymentMethod: { type: 'string', enum: PAYMENT_METHODS },
    paymentReference: nullableStr,
    source: nullableStr,
  }),
  reference: nullableStr,
  todo: str,
  explanation: str,
  letterLanguage: str,
  explanationNative: str,
  todoNative: str,
  confidence: strictObject({ due: { type: 'number' }, amount: { type: 'number' } }),
});

type Obj = Record<string, unknown>;

/**
 * Reads a nested object or throws.
 * @param v Value. @param path Field path for the error.
 */
const obj = (v: unknown, path: string): Obj => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new AnalysisValidationError(path);
  return v as Obj;
};

/**
 * Reads a string (or null if allowed) or throws.
 * @param o Object. @param key Field. @param path Parent path. @param nullable Whether null is allowed.
 */
function text(o: Obj, key: string, path: string, nullable: true): string | null;
function text(o: Obj, key: string, path: string, nullable?: false): string;
function text(o: Obj, key: string, path: string, nullable = false): string | null {
  const v = o[key];
  if (typeof v === 'string') return v;
  if (nullable && v === null) return null;
  throw new AnalysisValidationError(`${path}${key}`);
}

/**
 * Reads a boolean or throws.
 * @param o Object. @param key Field. @param path Parent path.
 */
const bool = (o: Obj, key: string, path: string): boolean => {
  if (typeof o[key] !== 'boolean') throw new AnalysisValidationError(`${path}${key}`);
  return o[key] as boolean;
};

/**
 * Reads a finite number (or null if allowed) or throws.
 * @param o Object. @param key Field. @param path Parent path. @param nullable Whether null is allowed.
 */
const num = (o: Obj, key: string, path: string, nullable: boolean): number | null => {
  const v = o[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (nullable && v === null) return null;
  throw new AnalysisValidationError(`${path}${key}`);
};

/**
 * Reads one value of an enum or throws.
 * @param o Object. @param key Field. @param path Parent path. @param allowed Allowed values.
 */
const oneOf = <T extends string>(o: Obj, key: string, path: string, allowed: T[]): T => {
  const v = o[key];
  if (typeof v !== 'string' || !allowed.includes(v as T)) throw new AnalysisValidationError(`${path}${key}`);
  return v as T;
};

/**
 * Reads a confidence value in 0..1 or throws.
 * @param o Object. @param key Field.
 */
const confidence = (o: Obj, key: string): number => {
  const v = num(o, key, 'confidence.', false) as number;
  if (v < 0 || v > 1) throw new AnalysisValidationError(`confidence.${key}`);
  return v;
};

/**
 * Validates untrusted AI output and returns a typed analysis.
 * @param json Parsed JSON from the AI.
 */
export const parseAnalysis = (json: unknown): AnalysisResult => {
  const o = obj(json, 'root');
  const sender = obj(o.sender, 'sender');
  const due = obj(o.due, 'due');
  const amount = obj(o.amount, 'amount');
  const conf = obj(o.confidence, 'confidence');
  const dueDate = text(due, 'date', 'due.', true);
  if (dueDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new AnalysisValidationError('due.date');
  return {
    isLetter: bool(o, 'isLetter', ''),
    sender: { name: text(sender, 'name', 'sender.'), address: text(sender, 'address', 'sender.') },
    title: text(o, 'title', ''),
    letterType: oneOf(o, 'letterType', '', LETTER_TYPES),
    folderSuggestion: text(o, 'folderSuggestion', ''),
    actionRequired: bool(o, 'actionRequired', ''),
    due: { date: dueDate, relativeDays: num(due, 'relativeDays', 'due.', true), source: text(due, 'source', 'due.', true) },
    amount: {
      value: num(amount, 'value', 'amount.', true),
      currency: text(amount, 'currency', 'amount.'),
      kind: oneOf(amount, 'kind', 'amount.', AMOUNT_KINDS),
      paymentMethod: oneOf(amount, 'paymentMethod', 'amount.', PAYMENT_METHODS),
      paymentReference: text(amount, 'paymentReference', 'amount.', true),
      source: text(amount, 'source', 'amount.', true),
    },
    reference: text(o, 'reference', '', true),
    todo: text(o, 'todo', ''),
    explanation: text(o, 'explanation', ''),
    letterLanguage: text(o, 'letterLanguage', ''),
    explanationNative: text(o, 'explanationNative', ''),
    todoNative: text(o, 'todoNative', ''),
    confidence: { due: confidence(conf, 'due'), amount: confidence(conf, 'amount') },
  };
};
