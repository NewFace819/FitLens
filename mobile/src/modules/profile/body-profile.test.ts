import { clearAll, hydrate } from '../../shared/storage';
import {
  bodyModel,
  estimatedDistanceKm,
  getBodyProfile,
  parseBodyProfile,
  restingEnergyEstimate,
  saveBodyModel,
  saveBodyProfile,
  yearNow,
} from './body-profile';
beforeEach(async () => {
  await hydrate(null);
  clearAll();
});
test('optional fields stay unset; invalid values are rejected', async () => {
  expect(getBodyProfile()).toEqual({});
  expect(await saveBodyProfile({ heightCm: -1 })).toBe(false);
  expect(
    parseBodyProfile({ weightKg: 80, sex: 'invalid', birthYear: 12 }),
  ).toEqual({ weightKg: 80 });
});
test('measurements save independently, clear and preserve previous values', async () => {
  expect(await saveBodyProfile({ heightCm: 170, weightKg: 65 })).toBe(true);
  expect(await saveBodyProfile({ sex: 'female' })).toBe(true);
  expect(getBodyProfile()).toEqual({
    heightCm: 170,
    weightKg: 65,
    sex: 'female',
  });
  expect(bodyModel()).toBe('female');
  saveBodyModel('male');
  expect(bodyModel()).toBe('male');
  await saveBodyProfile({ weightKg: null });
  expect(getBodyProfile().weightKg).toBeUndefined();
  expect(getBodyProfile().heightCm).toBe(170);
});
test('distance respects measured step length, and resting energy uses adult profile', () => {
  expect(estimatedDistanceKm(1000, {})).toBeNull();
  expect(estimatedDistanceKm(1000, { heightCm: 170, sex: 'male' })).toBeCloseTo(
    0.7055,
  );
  expect(estimatedDistanceKm(1000, { heightCm: 170, stepLengthCm: 80 })).toBe(
    0.8,
  );
  expect(
    restingEnergyEstimate({
      sex: 'female',
      birthYear: yearNow() - 30,
      heightCm: 170,
      weightKg: 65,
    }),
  ).toBe(1402);
  expect(
    restingEnergyEstimate({
      sex: 'female',
      birthYear: yearNow() - 15,
      heightCm: 170,
      weightKg: 65,
    }),
  ).toBeNull();
});
