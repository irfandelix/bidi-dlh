import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSeqTokenForYear, resolveRegisterSeqToken } from '../stage-numbering.ts';

test('extractSeqTokenForYear parses plain and .x tokens and ignores other years', () => {
  assert.deepEqual(extractSeqTokenForYear('600.4.5/001.1/17/BA.P.UKLUPL/2027', '2027'), {
    base: 1,
    suffix: null,
    token: '001',
  });
  assert.deepEqual(extractSeqTokenForYear('600.4.5/001.1.1/17/BA.P.UKLUPL/2027', '2027'), {
    base: 1,
    suffix: 1,
    token: '001.1',
  });
  assert.deepEqual(extractSeqTokenForYear('600.4.5/190.2.12/17/RPD.AMDAL/2027', '2027'), {
    base: 190,
    suffix: 2,
    token: '190.2',
  });
  assert.equal(extractSeqTokenForYear('600.4.5/190.12/17/BA.P.UKLUPL/2026', '2027'), null);
  assert.equal(extractSeqTokenForYear('', '2027'), null);
  assert.equal(extractSeqTokenForYear(null, '2027'), null);
});

test('resolveRegisterSeqToken follows register number and appends .1/.2 only on collision', () => {
  assert.equal(resolveRegisterSeqToken(1, [], '2027'), '001');
  assert.equal(
    resolveRegisterSeqToken(1, ['600.4.5/001.12/17/BA.P.UKLUPL/2026'], '2027'),
    '001'
  );
  assert.equal(
    resolveRegisterSeqToken(1, ['600.4.5/001.1/17/BA.P.UKLUPL/2027'], '2027'),
    '001.1'
  );
  assert.equal(
    resolveRegisterSeqToken(
      1,
      ['600.4.5/001.1/17/BA.P.UKLUPL/2027', '600.4.5/001.1.2/17/BA.P.DPLH/2027'],
      '2027'
    ),
    '001.2'
  );
  assert.equal(
    resolveRegisterSeqToken(
      1,
      ['600.4.5/001.1/17/BA.P.UKLUPL/2027'],
      '2027',
      '600.4.5/001.1/17/BA.P.UKLUPL/2027'
    ),
    '001'
  );
  assert.equal(
    resolveRegisterSeqToken(
      190,
      ['600.4.5/190.1/17/RPD.UKLUPL/2027', '600.4.5/190.1.5/17/RPD.SPPL/2027'],
      '2027'
    ),
    '190.2'
  );
});
