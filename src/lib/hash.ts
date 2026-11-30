// SHA-256 hash & chain integrity verification utilities
import crypto from "crypto";

export function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function buildAuditHash(
  previousHash: string,
  timestamp: Date,
  action: string,
  performedBy: string,
  notes: string = ""
): string {
  return sha256(`${previousHash}${timestamp.toISOString()}${action}${performedBy}${notes}`);
}

export interface VerifiableAuditBlock {
  timestamp: Date | string;
  action: string;
  performedBy: string;
  notes?: string | null;
  previousHash: string;
  currentHash: string;
}

export interface ChainVerificationResult {
  verified: boolean;
  checkedBlocks: number;
  brokenAtIndex?: number;
  reason?: string;
}

/**
 * Recomputes SHA-256 hashes across an entire complaint audit trail on the server
 * to detect any retroactive DB or payload tampering.
 */
export function verifyAuditChain(
  events: VerifiableAuditBlock[],
  expectedTimelineHash?: string | null,
  expectedGenesisHash?: string | null
): ChainVerificationResult {
  if (!events || events.length === 0) {
    return {
      verified: false,
      checkedBlocks: 0,
      reason: "No audit trail blocks found.",
    };
  }

  if (expectedGenesisHash && events[0].previousHash !== expectedGenesisHash) {
    return {
      verified: false,
      checkedBlocks: 0,
      brokenAtIndex: 0,
      reason: "Genesis block previousHash does not match expected root.",
    };
  }

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (i > 0 && ev.previousHash !== events[i - 1].currentHash) {
      return {
        verified: false,
        checkedBlocks: i,
        brokenAtIndex: i,
        reason: `Broken chain link at block #${i + 1}`,
      };
    }

    const ts = ev.timestamp instanceof Date ? ev.timestamp : new Date(ev.timestamp);
    const recomputed = buildAuditHash(
      ev.previousHash,
      ts,
      ev.action,
      ev.performedBy,
      ev.notes ?? ""
    );
    if (recomputed !== ev.currentHash) {
      return {
        verified: false,
        checkedBlocks: i,
        brokenAtIndex: i,
        reason: `Hash mismatch at block #${i + 1}`,
      };
    }
  }

  const lastHash = events[events.length - 1].currentHash;
  if (expectedTimelineHash && lastHash !== expectedTimelineHash) {
    return {
      verified: false,
      checkedBlocks: events.length,
      brokenAtIndex: events.length - 1,
      reason: "Final complaint timelineHash does not match tail block.",
    };
  }

  return {
    verified: true,
    checkedBlocks: events.length,
  };
}
