import { BigQuery } from '@google-cloud/bigquery';

// Explicitly pass the projectId from your environment variables
const bq = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'hackothon-500509',
});

export async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  try {
    const [job] = await bq.createQueryJob({
      query: sql,
      location: process.env.VERTEX_AI_LOCATION || 'us-central1', 
      params: params,
      parameterMode: 'POSITIONAL', 
    });

    const [rows] = await job.getQueryResults();
    return rows as T[];
  } catch (error) {
    console.error('[API] BigQuery execution failed:', error);
    throw error;
  }
}