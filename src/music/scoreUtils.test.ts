import test from 'node:test';
import assert from 'node:assert/strict';
import {
  midiToFrequency,
  noteNameToMidi,
  beatsToSeconds,
  secondsToBeats,
  getBarBeatPosition,
  getDynamicGain,
  stepDynamicMark,
  getConductingPatternPoint,
} from './scoreUtils';

test('midiToFrequency returns standard concert A4 and octaves', () => {
  assert.ok(Math.abs(midiToFrequency(69) - 440) < 0.001);
  assert.ok(Math.abs(midiToFrequency(81) - 880) < 0.001);
  assert.ok(Math.abs(midiToFrequency(60) - 261.6256) < 0.01);
});

test('noteNameToMidi parses sharps, flats, and octaves accurately', () => {
  assert.equal(noteNameToMidi('C4'), 60);
  assert.equal(noteNameToMidi('A4'), 69);
  assert.equal(noteNameToMidi('F#4'), 66);
  assert.equal(noteNameToMidi('Bb3'), 58);
});

test('beatsToSeconds and secondsToBeats are inverse operations', () => {
  assert.ok(Math.abs(beatsToSeconds(4, 120) - 2) < 0.0001);
  assert.ok(Math.abs(secondsToBeats(2, 120) - 4) < 0.0001);
  assert.equal(beatsToSeconds(1, 10), beatsToSeconds(1, 40)); // clamped at 40 BPM
});

test('getBarBeatPosition calculates 1-indexed measure and beat cleanly', () => {
  assert.deepEqual(getBarBeatPosition(0, 4, 24).measure, 1);
  assert.deepEqual(getBarBeatPosition(0, 4, 24).beat, 1);
  assert.deepEqual(getBarBeatPosition(4.5, 4, 24).measure, 2);
  assert.deepEqual(getBarBeatPosition(4.5, 4, 24).beat, 1);
  assert.ok(Math.abs(getBarBeatPosition(4.5, 4, 24).beatPhase - 0.5) < 0.001);
  assert.equal(getBarBeatPosition(999, 4, 24).measure, 24);
});

test('dynamic mark gains increase monotonically and step safely', () => {
  assert.ok(getDynamicGain('pp') < getDynamicGain('p'));
  assert.ok(getDynamicGain('p') < getDynamicGain('mp'));
  assert.ok(getDynamicGain('mp') < getDynamicGain('mf'));
  assert.ok(getDynamicGain('mf') < getDynamicGain('f'));
  assert.ok(getDynamicGain('f') < getDynamicGain('ff'));
  assert.equal(stepDynamicMark('pp', -1), 'pp');
  assert.equal(stepDynamicMark('ff', 1), 'ff');
  assert.equal(stepDynamicMark('mf', 1), 'f');
});

test('conducting pattern stays bounded and hits downbeat lowest at beat 1', () => {
  const prep = getConductingPatternPoint(4, 0);
  const ictus = getConductingPatternPoint(4, 1);
  const left = getConductingPatternPoint(4, 2);
  const right = getConductingPatternPoint(4, 3);
  assert.ok(prep.y > 0.7);
  assert.ok(ictus.y < -0.7);
  assert.ok(left.x < -0.5);
  assert.ok(right.x > 0.5);
});

test('conducting pattern handles 2, 3, 4, 5, 6, 7, 12, and invalid meters without throwing', () => {
  for (const bpm of [2, 3, 4, 5, 6, 7, 12]) {
    for (let step = 0; step <= bpm * 4; step++) {
      const beat = step * 0.25;
      const pt = getConductingPatternPoint(bpm, beat);
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `non-finite for ${bpm} at ${beat}`);
      assert.ok(Math.abs(pt.x) <= 1.2 && Math.abs(pt.y) <= 1.3, `out of bounds for ${bpm} at ${beat}`);
    }
  }
  const fallback = getConductingPatternPoint(0, Number.NaN);
  assert.ok(Number.isFinite(fallback.x) && Number.isFinite(fallback.y));
});

