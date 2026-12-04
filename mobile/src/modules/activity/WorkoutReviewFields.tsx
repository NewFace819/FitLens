import React, { type ReactNode, useContext, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { WorkoutSummaryAction } from './WorkoutSummaryAction';
import { WorkoutEffortEditor, effortBand } from './WorkoutEffortEditor';

export type ReviewFields = { effort: number | null; note: string };

type Editor = 'effort' | 'note';

const ink = '#222420';
const muted = '#60645D';
const surface = '#F0F0ED';
function glyphPath(name: 'close' | 'check' | 'note') {
  switch (name) {
    case 'close':
      return 'M5 5l10 10M15 5 5 15';
    case 'check':
      return 'm4 10 4 4 8-8';
    case 'note':
      return 'M9.2 3.9H4.7c-.7 0-1.2.5-1.2 1.2v10.2c0 .7.5 1.2 1.2 1.2h10.2c.7 0 1.2-.5 1.2-1.2v-4.6M8.6 11.7l.5-2 5.8-5.8c.5-.5 1.1-.5 1.6 0l.4.5c.5.4.5 1 0 1.5l-5.8 5.8z';
  }
}

function Glyph({
  name,
  color = ink,
}: {
  name: Parameters<typeof glyphPath>[0];
  color?: string;
}) {
  return (
    <Svg width={19} height={19} viewBox="0 0 20 20">
      <Path
        d={glyphPath(name)}
        fill="none"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function Bars({ value, color }: { value: number | null; color?: string }) {
  const filled = Math.ceil((value ?? 0) / 2.5);
  return (
    <Svg width={27} height={16} viewBox="0 0 27 16">
      {[4, 7, 11, 15].map((height, index) => (
        <Rect
          key={height}
          x={index * 6 + 2}
          y={15 - height}
          width={4}
          height={height}
          rx={0.9}
          fill={index < filled ? color : '#C7CAC2'}
        />
      ))}
    </Svg>
  );
}

function CircleButton({
  icon,
  label,
  onPress,
}: {
  icon: 'close' | 'check';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.circle,
        icon === 'check' && styles.confirm,
        pressed && styles.pressed,
      ]}
    >
      <Glyph name={icon} color={icon === 'check' ? '#fff' : ink} />
    </Pressable>
  );
}

export function WorkoutReviewFields({
  fields,
  checkIn,
  onLayout,
  onChange,
  disabled,
}: {
  fields: ReviewFields;
  checkIn: ReactNode;
  onLayout: (event: LayoutChangeEvent) => void;
  onChange: (fields: ReviewFields) => Promise<void>;
  disabled: boolean;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [note, setNote] = useState('');
  const [effort, setEffort] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  const insets = useContext(SafeAreaInsetsContext);
  const noteInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const band = fields.effort == null ? null : effortBand(fields.effort);
  const hasNote = fields.note.trim().length > 0;

  function show(next: Editor) {
    setNote(fields.note);
    setEffort(fields.effort ?? 1);
    setError(false);
    setEditor(next);
  }

  async function commit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onChange(
        editor === 'note' ? { ...fields, note } : { ...fields, effort },
      );
      setEditor(null);
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <View style={styles.actions} onLayout={onLayout}>
        {checkIn}
        <WorkoutSummaryAction
          icon={<Bars value={fields.effort} color={band?.color} />}
          label={band ? fields.effort + ' ' + band.title : 'Effort'}
          accessibilityLabel={
            band
              ? 'Edit effort, ' + fields.effort + ' ' + band.title
              : 'Add Effort'
          }
          disabled={disabled}
          onPress={() => show('effort')}
        />
        <WorkoutSummaryAction
          icon={<Glyph name="note" color={fields.note ? '#355E45' : muted} />}
          label="Note"
          accessibilityLabel={hasNote ? 'Edit note' : 'Add Note'}
          accessibilityValue={hasNote ? fields.note : undefined}
          disabled={disabled}
          onPress={() => show('note')}
        />
      </View>
      {editor === 'effort' && (
        <WorkoutEffortEditor
          value={effort}
          onChange={setEffort}
          onClose={() => setEditor(null)}
          onSave={commit}
          submitting={submitting}
          error={error}
        />
      )}
      <Modal
        visible={editor === 'note'}
        transparent
        animationType="slide"
        onShow={() => {
          if (editor === 'note') noteInput.current?.focus();
        }}
        onRequestClose={() => {
          if (!submitting) setEditor(null);
        }}
      >
        <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets?.bottom ?? 0, 16) },
            ]}
          >
            <View style={styles.editorHeader}>
              <CircleButton
                icon="close"
                label="Cancel edit"
                onPress={() => {
                  if (!submitting) setEditor(null);
                }}
              />
              <Text accessibilityRole="header" style={styles.editorTitle}>
                Note
              </Text>
              <CircleButton icon="check" label="Save note" onPress={commit} />
            </View>
            <TextInput
              ref={noteInput}
              multiline
              maxLength={500}
              textAlignVertical="top"
              accessibilityLabel="Workout note"
              value={note}
              onChangeText={setNote}
              placeholder="How did it go?"
              placeholderTextColor={muted}
              style={styles.input}
            />
            {error && (
              <Text accessibilityLiveRegion="polite" style={styles.label}>
                Couldn’t save. Please try again.
              </Text>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 6 },
  label: { color: muted, fontFamily: 'SFProText-Medium', fontSize: 12 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#12172048',
  },
  sheet: {
    backgroundColor: '#FAFAF8',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 12,
  },
  editorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EEEFEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirm: { backgroundColor: ink },
  pressed: { opacity: 0.72 },
  editorTitle: {
    color: ink,
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 22,
  },
  input: {
    minHeight: 124,
    maxHeight: 195,
    padding: 14,
    backgroundColor: surface,
    borderRadius: 15,
    color: ink,
    fontFamily: 'SFProText-Regular',
    fontSize: 17,
  },
});
