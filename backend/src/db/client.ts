import { BigQuery, Query } from '@google-cloud/bigquery';

const bq = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'hackothon-500509',
});

// NOT process.env.VERTEX_AI_LOCATION — that's where the Gemini model runs (us-central1), a
// separate concern from where the BigQuery dataset itself lives (the bharat_sarthi dataset is
// in the "US" multi-region; a job location of "us-central1" can't query a "US" multi-region
// dataset, so these must stay independently configurable).
const location = process.env.BIGQUERY_LOCATION || 'US';
const datasetId = process.env.BIGQUERY_DATASET || 'bharat_sarthi';

// BigQuery param type inference fails on empty arrays ("Cannot infer schema for empty array").
// Callers binding an ARRAY<STRING>/ARRAY<INTEGER> param should pass its BigQuery type at that
// position, e.g. types: [undefined, ['STRING']] pins the 2nd positional param as ARRAY<STRING>
// (a nested single-element array denotes an ARRAY of that type); leave a position `undefined`
// to let the client infer it from the value as usual.
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  types?: Array<string | string[] | undefined>
): Promise<T[]> {
  try {
    const [job] = await bq.createQueryJob({
      query: sql,
      location,
      defaultDataset: { datasetId, projectId: process.env.GOOGLE_CLOUD_PROJECT || 'hackothon-500509' },
      params,
      types: types as Query['types'],
      parameterMode: 'POSITIONAL',
    });

    // Without parseJSON, the client returns JSON-typed columns as raw JSON-text strings, not
    // parsed objects/arrays — confirmed live (emotion_scores came back as `"{\"joy\":0.7}"`).
    const [rows] = await job.getQueryResults({ parseJSON: true });
    return rows as T[];
  } catch (error) {
    console.error('[API] BigQuery execution failed:', error);
    throw error;
  }
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  types?: Array<string | string[] | undefined>
): Promise<T | null> {
  const rows = await query<T>(sql, params, types);
  return rows[0] ?? null;
}

// Defensive parse for JSON we construct/stringify ourselves in JS and pass around without a
// DB round-trip (parseJSON above already handles values that did come back from a query).
export function parseJsonColumn<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}
