/** @file trafficLight.test.ts — Tests for the automatic traffic light (spec E5). */
import { calcTrafficLight, nextTrafficLight, TRAFFIC_LIGHT_LABEL } from '../trafficLight';
import { makeLetter, day } from './fixtures';

const today = day(2026, 11, 15);

describe('calcTrafficLight', () => {
  it('is red when action is needed and the deadline is under 14 days', () => {
    expect(calcTrafficLight(makeLetter({ dueDate: '2026-11-18' }), today)).toBe('red');
  });
  it('is red when the deadline has passed', () => {
    expect(calcTrafficLight(makeLetter({ dueDate: '2026-11-10' }), today)).toBe('red');
  });
  it('is yellow at 14 days or more', () => {
    expect(calcTrafficLight(makeLetter({ dueDate: '2026-11-29' }), today)).toBe('yellow');
  });
  it('is yellow without a concrete date', () => {
    expect(calcTrafficLight(makeLetter({ dueDate: null }), today)).toBe('yellow');
  });
  it('is green without action', () => {
    expect(calcTrafficLight(makeLetter({ actionRequired: false }), today)).toBe('green');
  });
  it('is green for refunds', () => {
    expect(calcTrafficLight(makeLetter({ amountKind: 'refund' }), today)).toBe('green');
  });
  it('lets the manual choice win', () => {
    expect(calcTrafficLight(makeLetter({ trafficLightManual: 'yellow' }), today)).toBe('yellow');
  });
});

describe('nextTrafficLight and labels', () => {
  it('cycles red → yellow → green → red', () => {
    expect(nextTrafficLight('red')).toBe('yellow');
    expect(nextTrafficLight('yellow')).toBe('green');
    expect(nextTrafficLight('green')).toBe('red');
  });
  it('uses the German words', () => {
    expect(TRAFFIC_LIGHT_LABEL).toEqual({ red: 'Dringend', yellow: 'Bald erledigen', green: 'Nur Info' });
  });
});
