import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { HealthConnectAdapter } from '../health/health-connect';
import { ActivityWheel, WheelTray } from '../activity/ActivityWheel';
import {
  getBodyProfile,
  saveBodyProfile,
  stepLengthCm,
  restingEnergyEstimate,
  yearNow,
  validBodyValue,
  type BodyProfile,
  type BodyPatch,
} from './body-profile';

type Field = keyof BodyProfile;
const LABELS: Record<Field, string> = {
  sex: 'Sex',
  birthYear: 'Year of birth',
  heightCm: 'Height',
  weightKg: 'Weight',
  stepLengthCm: 'Step length',
};
const FIELDS: Field[] = ['sex', 'birthYear', 'heightCm', 'weightKg'];
const format = (v: number) => Number(v.toFixed(1)).toString();
const numText = (v: number | undefined, suffix: string) =>
  v == null ? 'Choose' : `${format(v)} ${suffix}`;
function valueLabel(profile: BodyProfile, field: Field): string {
  if (field === 'sex')
    return profile.sex === 'male'
      ? 'Male'
      : profile.sex === 'female'
      ? 'Female'
      : 'Choose';
  if (field === 'birthYear') return profile.birthYear?.toString() ?? 'Choose';
  if (field === 'heightCm') return numText(profile.heightCm, 'cm');
  if (field === 'weightKg') return numText(profile.weightKg, 'kg');
  const step = stepLengthCm(profile);
  return profile.stepLengthCm
    ? numText(profile.stepLengthCm, 'cm')
    : step == null
    ? 'Automatic'
    : `Auto: ${format(step)} cm`;
}
export function BodyProfileFields({
  profile,
  onChange,
  imported = [],
  settings = false,
  disabled = false,
}: {
  profile: BodyProfile;
  onChange: (patch: BodyPatch) => Promise<boolean>;
  imported?: Field[];
  settings?: boolean;
  disabled?: boolean;
}) {
  const [field, setField] = useState<Field | null>(null);
  const all = settings ? [...FIELDS, 'stepLengthCm' as const] : FIELDS;
  const energy = settings ? restingEnergyEstimate(profile) : null;
  return (
    <View style={s.group}>
      <View style={s.card}>
        {all.map((key, index) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${LABELS[key]}, ${valueLabel(profile, key)}`}
            disabled={disabled}
            onPress={() => setField(key)}
            style={({ pressed }) => [
              s.row,
              index > 0 && s.divider,
              pressed && s.pressed,
            ]}
          >
            <View style={s.rowLabel}>
              <Text style={s.label}>{LABELS[key]}</Text>
              {imported.includes(key) && profile[key] != null && (
                <Text style={s.imported}>From Health Connect</Text>
              )}
            </View>
            <Text style={[s.value, profile[key] == null && s.empty]}>
              {valueLabel(profile, key)}
            </Text>
            <Svg width={15} height={15} viewBox="0 0 24 24">
              <Path
                d="m9 5 7 7-7 7"
                fill="none"
                stroke="#8290a4"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        ))}
      </View>
      {energy !== null && (
        <View style={s.energy}>
          <Text style={s.label}>Estimated resting energy</Text>
          <Text style={s.energyNumber}>
            {energy.toLocaleString('en-US')} kcal/day
          </Text>
          <Text style={s.help}>
            Approximate adult resting expenditure, based on your body profile.
            Not a calorie goal.
          </Text>
        </View>
      )}
      {field && (
        <BodyFieldSheet
          key={field}
          field={field}
          value={profile[field]}
          onClose={() => setField(null)}
          onSave={async value => {
            const ok = await onChange({ [field]: value });
            if (ok) setField(null);
            return ok;
          }}
        />
      )}
    </View>
  );
}
function BodyFieldSheet({
  field,
  value,
  onClose,
  onSave,
}: {
  field: Field;
  value: BodyProfile[Field];
  onClose: () => void;
  onSave: (v: BodyProfile[Field] | null) => Promise<boolean>;
}) {
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric');
  const [selected, setSelected] = useState<BodyProfile[Field]>(
    value ??
      (field === 'birthYear'
        ? yearNow() - 25
        : field === 'heightCm'
        ? 170
        : field === 'weightKg'
        ? 65
        : field === 'stepLengthCm'
        ? 70
        : undefined),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const canSwitch =
    field === 'heightCm' || field === 'weightKg' || field === 'stepLengthCm';
  const isHeight = field === 'heightCm' || field === 'stepLengthCm';
  const ratio = unit === 'metric' ? 1 : isHeight ? 2.54 : 0.45359237;
  const min =
    field === 'birthYear' ? yearNow() - 120 : field === 'heightCm' ? 50 : 20;
  const max =
    field === 'birthYear'
      ? yearNow()
      : field === 'heightCm'
      ? 250
      : field === 'weightKg'
      ? 400
      : 150;
  const step = field === 'birthYear' || unit === 'imperial' ? 1 : 0.1;
  const start = Math.ceil(min / ratio / step) * step;
  const count = Math.floor((max / ratio - start) / step + 1e-8) + 1;
  const index = Math.max(
    0,
    Math.min(
      count - 1,
      Math.round(((Number(selected) || min) / ratio - start) / step),
    ),
  );
  const number = (i: number) => start + i * step;
  const display = (i: number) =>
    field === 'birthYear'
      ? `${yearNow() - i}`
      : field === 'heightCm' && unit === 'imperial'
      ? `${Math.floor(number(i) / 12)} ft ${number(i) % 12} in`
      : `${format(number(i))} ${
          unit === 'metric' ? (isHeight ? 'cm' : 'kg') : isHeight ? 'in' : 'lb'
        }`;
  const current =
    field === 'birthYear'
      ? Math.max(0, Math.min(count - 1, yearNow() - Number(selected)))
      : index;
  async function save(v: BodyProfile[Field] | null) {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      if (!(await onSave(v))) setError(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <View style={s.overlay}>
        <Pressable
          accessibilityLabel="Close picker"
          style={StyleSheet.absoluteFill}
          onPress={() => !saving && onClose()}
        />
        <SafeAreaView edges={['bottom']} style={s.sheet}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.sheetContent}
          >
            <View style={s.handle} />
            <View style={s.sheetHeader}>
              <Text accessibilityRole="header" style={s.title}>
                {LABELS[field]}
              </Text>
              <Pressable
                accessibilityLabel="Cancel"
                onPress={onClose}
                disabled={saving}
                style={s.close}
              >
                <Text style={s.closeText}>×</Text>
              </Pressable>
            </View>
            {field === 'sex' ? (
              <>
                <Text style={s.help}>
                  Used for energy estimates and the default body illustration.
                  Optional.
                </Text>
                {(['female', 'male'] as const).map(option => (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected === option }}
                    onPress={() => setSelected(option)}
                    style={[s.choice, selected === option && s.chosen]}
                  >
                    <Text style={s.label}>
                      {option === 'male' ? 'Male' : 'Female'}
                    </Text>
                    <Text style={s.value}>
                      {selected === option ? '✓' : '○'}
                    </Text>
                  </Pressable>
                ))}
              </>
            ) : (
              <>
                {canSwitch && (
                  <View style={s.unitRow}>
                    {(['metric', 'imperial'] as const).map(u => (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: unit === u }}
                        key={u}
                        onPress={() => setUnit(u)}
                        style={[s.unit, unit === u && s.unitActive]}
                      >
                        <Text
                          style={[s.unitText, unit === u && s.unitTextActive]}
                        >
                          {u === 'metric'
                            ? isHeight
                              ? 'cm'
                              : 'kg'
                            : field === 'heightCm'
                            ? 'ft / in'
                            : isHeight
                            ? 'in'
                            : 'lb'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                <WheelTray>
                  <ActivityWheel
                    key={`${field}-${unit}`}
                    value={current}
                    count={count}
                    display={display}
                    label={LABELS[field]}
                    onChange={i =>
                      setSelected(
                        field === 'birthYear'
                          ? yearNow() - i
                          : Math.round(number(i) * ratio * 100) / 100,
                      )
                    }
                    textStyle={s.wheelText}
                  />
                </WheelTray>
              </>
            )}
            {error && (
              <Text accessibilityRole="alert" style={s.error}>
                Could not save. Try again.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save"
              disabled={saving || selected == null}
              onPress={() =>
                save(
                  field === 'sex'
                    ? selected ?? null
                    : field === 'birthYear'
                    ? yearNow() - current
                    : Math.round(number(current) * ratio * 100) / 100,
                )
              }
              style={[s.save, saving || selected == null ? s.disabled : null]}
            >
              <Text style={s.saveText}>Save</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => save(null)}
              style={s.secondary}
            >
              <Text style={s.value}>
                {field === 'stepLengthCm' ? 'Use automatic' : 'Not specified'}
              </Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
export function BodyProfileSettings({
  onBack,
  adapter,
}: {
  onBack: () => void;
  adapter?: HealthConnectAdapter;
}) {
  const [profile, setProfile] = useState(getBodyProfile);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [imported, setImported] = useState<Field[]>([]);
  async function importMeasurements() {
    if (
      !adapter?.requestProfilePermissions ||
      !adapter.getBodyMeasurements ||
      busy
    )
      return;
    setBusy(true);
    setMessage('');
    try {
      if ((await adapter.getSdkStatus()) !== 'available') {
        setMessage(
          'Health Connect is unavailable. You can still enter measurements manually.',
        );
        return;
      }
      await adapter.requestProfilePermissions();
      const records = await adapter.getBodyMeasurements();
      const existing = getBodyProfile();
      const patch: BodyPatch = {};
      for (const key of ['heightCm', 'weightKg'] as const) {
        if (existing[key] == null && validBodyValue(key, records[key]))
          patch[key] = records[key];
      }
      const keys = Object.keys(patch) as Field[];
      if (!keys.length) {
        setMessage('No new measurements available.');
        return;
      }
      if (!(await saveBodyProfile(patch))) {
        setMessage('Could not save measurements. Try again.');
        return;
      }
      setProfile(getBodyProfile());
      setImported(previous => [...new Set([...previous, ...keys])]);
      setMessage('Measurements imported.');
    } catch {
      setMessage('Could not import measurements. You can enter them manually.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={s.settings} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={s.settingsContent}>
        <Pressable onPress={onBack} accessibilityRole="button" style={s.back}>
          <Text style={s.value}>‹ Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={s.title}>
          Body Profile
        </Text>
        <Text style={s.help}>
          Used for activity estimates and muscle maps. All fields are optional.
        </Text>
        <BodyProfileFields
          settings
          profile={profile}
          imported={imported}
          disabled={busy}
          onChange={async p => {
            const ok = await saveBodyProfile(p);
            if (ok) {
              setProfile(getBodyProfile());
              setImported(previous => previous.filter(k => !(k in p)));
            }
            return ok;
          }}
        />
        {adapter?.requestProfilePermissions &&
          (!profile.heightCm || !profile.weightKg) && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={importMeasurements}
              style={[s.choice, busy && s.disabled]}
            >
              <Text style={s.label}>
                {busy ? 'Importing…' : 'Import from Health Connect'}
              </Text>
            </Pressable>
          )}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={s.help}>
            {message}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  group: { gap: 12 },
  card: {
    backgroundColor: '#FFFEFC',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E4E0D9',
    overflow: 'hidden',
  },
  row: {
    minHeight: 49,
    paddingHorizontal: 15,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  rowLabel: { flex: 1 },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2DFDA',
  },
  pressed: { backgroundColor: '#EEF0F7' },
  label: { fontSize: 16, fontWeight: '600', color: '#273046' },
  value: { fontSize: 15, color: '#505B70' },
  empty: { color: '#6A788F' },
  imported: { fontSize: 11, color: '#3C7851', marginTop: 2 },
  energy: { padding: 16, backgroundColor: '#FFFFFF', borderRadius: 18, gap: 6 },
  energyNumber: { fontSize: 23, fontWeight: '700', color: '#273046' },
  help: { fontSize: 14, lineHeight: 20, color: '#505B70' },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#202B3E55',
  },
  sheet: {
    backgroundColor: '#F7F3EC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  sheetContent: { padding: 24, gap: 14 },
  handle: {
    width: 34,
    height: 4,
    backgroundColor: '#D1D4DB',
    borderRadius: 3,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#273046',
    letterSpacing: -0.6,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E5E6E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 26, color: '#273046' },
  unitRow: {
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: '#E6E8EE',
    borderRadius: 14,
    padding: 3,
  },
  unit: { paddingVertical: 8, paddingHorizontal: 22, borderRadius: 11 },
  unitActive: { backgroundColor: '#FFFFFF' },
  unitText: { fontWeight: '600', color: '#505B70' },
  unitTextActive: { color: '#273046' },
  wheelText: { fontSize: 23, fontWeight: '700', color: '#273046' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    backgroundColor: '#FFFEFC',
    borderWidth: 1,
    borderColor: '#DDDCE0',
    borderRadius: 15,
  },
  chosen: { borderColor: '#4F68D5', backgroundColor: '#E9EDFC' },
  save: {
    minHeight: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F68D5',
  },
  disabled: { opacity: 0.5 },
  saveText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  secondary: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#8A3D28' },
  settings: { flex: 1, backgroundColor: '#F2F1F6' },
  settingsContent: { padding: 24, gap: 14 },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
