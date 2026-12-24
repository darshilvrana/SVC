import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface AuditEntryInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
}

export function writeAuditLog(db: DatabaseSync, entry: AuditEntryInput): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, previous_value, new_value)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    entry.actorUserId,
    entry.action,
    entry.entityType,
    entry.entityId ?? null,
    entry.previousValue !== undefined ? JSON.stringify(entry.previousValue) : null,
    entry.newValue !== undefined ? JSON.stringify(entry.newValue) : null
  );
}
