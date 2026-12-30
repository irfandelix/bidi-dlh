import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSeqForYear, computeNextSeqForYear } from '../stage-numbering.ts';

test('extractSeqForYear parses matching year and ignores other years or invalid formats', () => {
  assert.equal(extractSeqForYear('600.4.5/001.1/17/BA.P.UKLUPL/2027', '2027'), 1);
  assert.equal(extractSeqForYear('600.4.5/190.12/17/RPD.AMDAL/2027', '2027'), 190);
  assert.equal(extractSeqForYear('600.4.5/238.12/17/BA.P.UKLUPL/2026', '2027'), null);
  assert.equal(extractSeqForYear('600.4.5/005.1/17/BA.V.SPPL/2027', '2026'), null);
  assert.equal(extractSeqForYear('', '2027'), null);
  assert.equal(extractSeqForYear(null, '2027'), null);
  assert.equal(extractSeqForYear('INVALID/2027', '2027'), null);
});

test('computeNextSeqForYear resets to 1 on new year and increments max for matching year', () => {
  const existing2026 = [
    '600.4.5/190.12/17/BA.P.UKLUPL/2026',
    '600.4.5/238.12/17/BA.P.AMDAL/2026',
  ];
  assert.equal(computeNextSeqForYear(existing2026, '2027'), 1);

  const mixed = [
    ...existing2026,
    '600.4.5/001.1/17/BA.P.UKLUPL/2027',
    '600.4.5/004.1/17/BA.P.DPLH/2027',
    '600.4.5/002.1/17/BA.P.SPPL/2027',
  ];
  assert.equal(computeNextSeqForYear(mixed, '2027'), 5);
});
