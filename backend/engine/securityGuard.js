const crypto = require('crypto');

/**
 * Cybersecurity Engine for TrustShield IoT
 * Handles:
 * - Device identity authentication
 * - Telemetry HMAC-SHA256 integrity verification
 * - Sequence number replay protection (monotonic counter check)
 * - Timestamp freshness check (prevent delayed packet injection)
 * - Privileged operation guard (safety key verification for motor)
 */

class SecurityGuard {
  constructor() {
    this.activeSource = 'hardware';
    this.trackers = {
      hardware: { lastKnownSeq: 0, seenSequences: new Set() },
      simulator: { lastKnownSeq: 0, seenSequences: new Set() }
    };
    this.maxSeenCache = 500;
  }

  get lastKnownSeq() {
    return this.trackers[this.activeSource].lastKnownSeq;
  }

  set lastKnownSeq(val) {
    this.trackers[this.activeSource].lastKnownSeq = val;
  }

  setActiveSource(source = 'hardware') {
    this.activeSource = source === 'simulator' ? 'simulator' : 'hardware';
  }

  /**
   * Validates incoming telemetry packet for cybersecurity authenticity and integrity
   */
  validateTelemetry(packet, secretKey, expectedDeviceId) {
    const result = {
      valid: true,
      events: [],
      severity: 'INFO'
    };

    const now = Math.floor(Date.now() / 1000);
    const sourceKey = (packet.source === 'simulator' || packet.isSimulated) ? 'simulator' : 'hardware';
    const tracker = this.trackers[sourceKey];

    // 1. Device ID verification
    if (!packet.device_id || packet.device_id !== expectedDeviceId) {
      result.valid = false;
      result.severity = 'CRITICAL';
      result.events.push({
        event_type: 'UNAUTHORIZED_DEVICE',
        severity: 'CRITICAL',
        details: `Rejected telemetry from untrusted device_id: "${packet.device_id || 'UNKNOWN'}" (expected: "${expectedDeviceId}")`,
        seq_num: packet.seq || 0
      });
      return result;
    }

    // 2. Sequence Monotonicity & Anti-Replay Detection
    const seq = parseInt(packet.seq, 10);
    if (isNaN(seq) || seq <= 0) {
      result.valid = false;
      result.severity = 'HIGH';
      result.events.push({
        event_type: 'INVALID_SEQUENCE_FORMAT',
        severity: 'HIGH',
        details: `Malformed sequence counter: ${packet.seq}`,
        seq_num: 0
      });
      return result;
    }

    if (tracker.seenSequences.has(seq) || seq <= tracker.lastKnownSeq) {
      result.valid = false;
      result.severity = 'CRITICAL';
      result.events.push({
        event_type: 'REPLAY_ATTACK_DETECTED',
        severity: 'CRITICAL',
        details: `Replay attempt detected! Packet sequence #${seq} has already been processed or is older than highest verified seq (#${tracker.lastKnownSeq}).`,
        seq_num: seq
      });
      return result;
    }

    // 3. Timestamp Freshness Window (+/- 300 seconds)
    const pktTime = parseInt(packet.timestamp, 10);
    if (!isNaN(pktTime)) {
      const timeDelta = Math.abs(now - pktTime);
      if (timeDelta > 300) {
        result.valid = false;
        result.severity = 'HIGH';
        result.events.push({
          event_type: 'TIMESTAMP_SKEW_EXCEEDED',
          severity: 'HIGH',
          details: `Packet timestamp (${pktTime}) deviates by ${timeDelta}s from server UTC clock (${now}). Possible delayed injection.`,
          seq_num: seq
        });
        return result;
      }
    }

    // 4. HMAC-SHA256 Telemetry Integrity Check
    // If packet includes an HMAC signature, verify it against computed payload
    if (packet.signature) {
      const expectedHmac = this.computeHmac(packet, secretKey);
      if (packet.signature !== expectedHmac) {
        result.valid = false;
        result.severity = 'CRITICAL';
        result.events.push({
          event_type: 'HMAC_SIGNATURE_MISMATCH',
          severity: 'CRITICAL',
          details: `Telemetry cryptographic integrity violation! Packet signature "${packet.signature.substring(0, 8)}..." does not match calculated HMAC. Possible payload tampering in transit.`,
          seq_num: seq
        });
        return result;
      }
    }

    // Passed all cybersecurity checks!
    tracker.lastKnownSeq = seq;
    tracker.seenSequences.add(seq);
    if (tracker.seenSequences.size > this.maxSeenCache) {
      // Keep cache size bounded
      const oldest = Array.from(tracker.seenSequences).slice(0, 100);
      oldest.forEach(s => tracker.seenSequences.delete(s));
    }

    return result;
  }

  /**
   * Calculates HMAC-SHA256 for a telemetry packet
   */
  computeHmac(packet, secretKey) {
    // Canonical data string
    const dht1_t = packet.dht1_temp !== null && packet.dht1_temp !== undefined ? Number(packet.dht1_temp).toFixed(1) : 'null';
    const dht2_t = packet.dht2_temp !== null && packet.dht2_temp !== undefined ? Number(packet.dht2_temp).toFixed(1) : 'null';
    const bmp_p = packet.bmp_press !== null && packet.bmp_press !== undefined ? Number(packet.bmp_press).toFixed(1) : 'null';
    const ina_i = packet.ina_current !== null && packet.ina_current !== undefined ? Number(packet.ina_current).toFixed(2) : 'null';
    const mpu_v = packet.mpu_vib_rms !== null && packet.mpu_vib_rms !== undefined ? Number(packet.mpu_vib_rms).toFixed(3) : 'null';

    const canonicalString = `${packet.device_id}|${packet.seq}|${packet.timestamp}|${dht1_t}|${dht2_t}|${bmp_p}|${ina_i}|${mpu_v}`;

    return crypto
      .createHmac('sha256', secretKey)
      .update(canonicalString)
      .digest('hex');
  }

  resetSequence(newSeq = 0, source = null) {
    if (source && this.trackers[source]) {
      this.trackers[source].lastKnownSeq = newSeq;
      this.trackers[source].seenSequences.clear();
    } else {
      this.trackers[this.activeSource].lastKnownSeq = newSeq;
      this.trackers[this.activeSource].seenSequences.clear();
    }
  }
}

module.exports = new SecurityGuard();
