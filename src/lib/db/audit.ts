import crypto from "node:crypto";
import type { DbClient } from "@/lib/db";

export interface AuditEntryInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
}

export async function writeAuditLog(db: DbClient, entry: AuditEntryInput): Promise<void> {
  await db`
    INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, previous_value, new_value)
    VALUES (
      ${crypto.randomUUID()},
      ${entry.actorUserId},
      ${entry.action},
      ${entry.entityType},
      ${entry.entityId ?? null},
      ${entry.previousValue !== undefined ? JSON.stringify(entry.previousValue) : null},
      ${entry.newValue !== undefined ? JSON.stringify(entry.newValue) : null}
    )
  `;
}
