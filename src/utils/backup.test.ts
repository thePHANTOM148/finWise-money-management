import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupFilename,
  buildBackupPayload,
  computeBackupCounts,
  hasBackupableData,
  isDailyBackupRequired,
  parseAndValidateBackup,
} from './backup';
import { buildEmptyFinanceState, buildSampleFinanceState } from './sampleData';

test('empty ledger does not require a mandatory daily backup', () => {
  const empty = buildEmptyFinanceState('local-user');
  assert.equal(hasBackupableData(empty), false);
  assert.equal(isDailyBackupRequired(empty, '2026-12-31'), false);
});

test('non-empty ledger requires daily backup when lastBackupDate is missing or older', () => {
  const sample = buildSampleFinanceState('local-user');
  assert.equal(hasBackupableData(sample), true);
  assert.equal(isDailyBackupRequired(sample, '2026-12-31'), true);

  sample.profile.lastBackupDate = '2026-12-30';
  assert.equal(isDailyBackupRequired(sample, '2026-12-31'), true);

  sample.profile.lastBackupDate = '2026-12-31';
  assert.equal(isDailyBackupRequired(sample, '2026-12-31'), false);
});

test('buildBackupPayload stamps export date and accurate counts', () => {
  const sample = buildSampleFinanceState('local-user');
  const now = new Date('2026-12-31T08:30:00.000Z');
  const payload = buildBackupPayload(sample, now);

  assert.equal(payload.app, 'FinWise');
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.exportedDate, '2026-12-31');
  assert.equal(payload.data.profile.lastBackupDate, '2026-12-31');
  assert.equal(payload.counts.total, computeBackupCounts(sample).total);
  assert.equal(buildBackupFilename('2026-12-31'), 'finwise-backup-2026-12-31.json');
});

test('parseAndValidateBackup round-trips valid backups and rejects invalid files', () => {
  const sample = buildSampleFinanceState('local-user');
  const payload = buildBackupPayload(sample, new Date('2026-12-30T10:00:00.000Z'));
  const parsed = parseAndValidateBackup(JSON.stringify(payload));

  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.payload.counts.transactions, sample.transactions.length);
    assert.equal(parsed.payload.data.profile.lastBackupDate, '2026-12-30');
    assert.equal(parsed.payload.data.assets.length, sample.assets.length);
  }

  // Legacy MoneyTrack backups must continue restoring cleanly
  const legacyParsed = parseAndValidateBackup(JSON.stringify({ ...payload, app: 'MoneyTrack' }));
  assert.equal(legacyParsed.ok, true);

  assert.equal(parseAndValidateBackup('{not json').ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'OtherApp' })).ok, false);
  assert.equal(
    parseAndValidateBackup(JSON.stringify({ ...payload, schemaVersion: 99 })).ok,
    false
  );
  assert.equal(
    parseAndValidateBackup(
      JSON.stringify({
        ...payload,
        data: { ...payload.data, transactions: [{ id: 'bad', type: 'invalid', amount: -5, date: '2026-12-31' }] },
      })
    ).ok,
    false
  );
});
