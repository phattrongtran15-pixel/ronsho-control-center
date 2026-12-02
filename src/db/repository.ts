import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { aiAnalyses, users, type AiAnalysisRecord, type UserRecord } from './schema.ts';

export interface SaveAnalysisInput {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  featureType: string;
  title: string;
  inputSummary: string;
  resultJson: string;
}

export async function getOrCreateUser(
  uid: string,
  email?: string | null,
  displayName?: string | null
): Promise<UserRecord> {
  try {
    const [record] = await db
      .insert(users)
      .values({
        uid,
        email: email ?? null,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email ?? null,
          displayName: displayName ?? null,
        },
      })
      .returning();

    if (!record) {
      throw new Error('Failed to upsert operator record');
    }
    return record;
  } catch (error) {
    throw new Error('Unable to synchronize operator profile', { cause: error });
  }
}

export async function saveAiAnalysis(input: SaveAnalysisInput): Promise<AiAnalysisRecord> {
  try {
    const user = await getOrCreateUser(input.uid, input.email, input.displayName);
    const [created] = await db
      .insert(aiAnalyses)
      .values({
        userId: user.id,
        featureType: input.featureType,
        title: input.title,
        inputSummary: input.inputSummary,
        resultJson: input.resultJson,
      })
      .returning();

    if (!created) {
      throw new Error('Failed to store analysis record');
    }
    return created;
  } catch (error) {
    throw new Error('Unable to save analysis record', { cause: error });
  }
}

export async function listAiAnalysesByUid(uid: string, limit = 30): Promise<AiAnalysisRecord[]> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return [];

    return await db
      .select()
      .from(aiAnalyses)
      .where(eq(aiAnalyses.userId, user.id))
      .orderBy(desc(aiAnalyses.createdAt))
      .limit(limit);
  } catch (error) {
    throw new Error('Unable to fetch saved records', { cause: error });
  }
}

export async function deleteAiAnalysisByUid(uid: string, recordId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return false;

    const deleted = await db
      .delete(aiAnalyses)
      .where(and(eq(aiAnalyses.id, recordId), eq(aiAnalyses.userId, user.id)))
      .returning({ id: aiAnalyses.id });

    return deleted.length > 0;
  } catch (error) {
    throw new Error('Unable to delete saved record', { cause: error });
  }
}
