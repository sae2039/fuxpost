/** @file trafficLight.ts — Deterministic traffic light of a letter, computed in app code, never by the AI (spec E5). */
import type { Letter, TrafficLight } from './types';
import type { MessageKey } from '../i18n/translate';
import { calcDueDate } from './dueDate';
import { daysBetween } from './dates';

const URGENT_DAYS = 14;
const CYCLE: TrafficLight[] = ['red', 'yellow', 'green'];

/** Message keys of the words shown next to the traffic-light dot. */
export const TRAFFIC_LIGHT_KEY: Record<TrafficLight, MessageKey> = {
  red: 'traffic.red',
  yellow: 'traffic.yellow',
  green: 'traffic.green',
};

/**
 * Computes the traffic light; a manual choice of the user always wins.
 * @param l Letter. @param today Current date.
 */
export const calcTrafficLight = (l: Letter, today: Date): TrafficLight => {
  if (l.trafficLightManual) return l.trafficLightManual;
  if (!l.actionRequired || l.amountKind === 'refund') return 'green';
  const due = calcDueDate(l);
  if (due && daysBetween(today, due) < URGENT_DAYS) return 'red';
  return 'yellow';
};

/**
 * Returns the next traffic light for a tap on the chip (red → yellow → green → red).
 * @param t Current traffic light.
 */
export const nextTrafficLight = (t: TrafficLight): TrafficLight => CYCLE[(CYCLE.indexOf(t) + 1) % CYCLE.length];
