import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGesture,
  amplitudeToDynamic,
  azimuthToSection,
} from './gestureMath';

test('amplitudeToDynamic maps narrow to soft and wide to loud', () => {
  assert.equal(amplitudeToDynamic(0.35), 'pp');
  assert.equal(amplitudeToDynamic(0.55), 'p');
  assert.equal(amplitudeToDynamic(0.75), 'mp');
  assert.equal(amplitudeToDynamic(0.9), 'mf');
  assert.equal(amplitudeToDynamic(1.1), 'f');
  assert.equal(amplitudeToDynamic(1.35), 'ff');
});

test('classifyGesture detects downward beat accent', () => {
  const samples = [
    { x: 0, y: 0.7, t: 0 },
    { x: 0, y: 0.4, t: 60 },
    { x: 0, y: 0.05, t: 120 },
    { x: 0, y: -0.35, t: 180 },
  ];
  const res = classifyGesture(samples, 1000, 0);
  assert.equal(res.command.type, 'downbeat');
});

test('classifyGesture detects upward preparation sweep', () => {
  const samples = [
    { x: 0, y: -0.4, t: 0 },
    { x: 0, y: -0.1, t: 60 },
    { x: 0, y: 0.2, t: 120 },
    { x: 0, y: 0.55, t: 180 },
  ];
  const res = classifyGesture(samples, 1000, 0);
  assert.equal(res.command.type, 'preparation');
});

test('classifyGesture detects horizontal cut-off stop gesture', () => {
  const samples = [
    { x: -0.7, y: 0.05, t: 0 },
    { x: -0.2, y: 0.08, t: 80 },
    { x: 0.25, y: 0.04, t: 160 },
    { x: 0.65, y: 0.06, t: 240 },
  ];
  const res = classifyGesture(samples, 1000, 0);
  assert.equal(res.command.type, 'stop');
});

test('azimuthToSection matches orchestral seating positions', () => {
  assert.equal(azimuthToSection(-0.85, 0.2), 'additional');
  assert.equal(azimuthToSection(-0.45, 0.25), 'strings');
  assert.equal(azimuthToSection(0.0, 0.4), 'woodwinds');
  assert.equal(azimuthToSection(-0.5, 0.8), 'percussion');
  assert.equal(azimuthToSection(0.2, 0.8), 'brass');
});
