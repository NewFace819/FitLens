import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

export function Button({ label, onPress, kind = 'primary', testID, disabled }: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; testID?: string; disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles[kind], disabled && styles.disabled]}>
      <Text style={[styles.buttonText, kind === 'primary' && styles.buttonTextPrimary, kind === 'danger' && styles.buttonTextDanger]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle} accessibilityRole="header">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function Heading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.h1} accessibilityRole="header">{title}<Text style={styles.dot}>.</Text></Text>
    </View>
  );
}

export function ConfirmDialog({
  visible,
  eyebrow,
  title,
  message,
  note,
  cancelLabel = 'Cancel',
  confirmLabel,
  tone = 'caution',
  onCancel,
  onConfirm,
  cancelTestID,
  confirmTestID,
}: {
  visible: boolean;
  eyebrow?: string;
  title: string;
  message: string;
  note?: string;
  cancelLabel?: string;
  confirmLabel: string;
  tone?: 'caution' | 'danger';
  onCancel: () => void;
  onConfirm: () => void;
  cancelTestID?: string;
  confirmTestID?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.dialogBackdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
        />
        <View style={styles.dialogCard}>
          {eyebrow ? (
            <View style={styles.dialogPill}>
              <Text style={styles.dialogPillText}>{eyebrow}</Text>
            </View>
          ) : null}
          <Text style={styles.dialogTitle} accessibilityRole="header">{title}</Text>
          <Text style={styles.dialogMessage}>{message}</Text>
          {note ? (
            <View style={styles.dialogNoteBox}>
              <Text style={styles.dialogNoteText}>{note}</Text>
            </View>
          ) : null}
          <View style={styles.dialogActions}>
            <Pressable
              testID={cancelTestID}
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.dialogBtn, styles.dialogCancelBtn]}
            >
              <Text style={styles.dialogCancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              testID={confirmTestID}
              accessibilityRole="button"
              onPress={onConfirm}
              style={[
                styles.dialogBtn,
                tone === 'danger' ? styles.dialogDangerBtn : styles.dialogConfirmBtn,
              ]}
            >
              <Text style={styles.dialogConfirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 16, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  primary: { backgroundColor: colors.ink },
  secondary: { backgroundColor: '#e8eddc', borderColor: colors.line },
  danger: { backgroundColor: colors.blushSoft, borderColor: '#efc9bb' },
  disabled: { opacity: 0.45 },
  buttonText: { fontSize: 14, fontWeight: '900', color: colors.ink },
  buttonTextPrimary: { color: colors.white },
  buttonTextDanger: { color: colors.danger },
  chip: { backgroundColor: colors.accentSoft, borderColor: colors.line, borderWidth: 1, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 12 },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: '800', color: colors.ink },
  chipTextOn: { color: colors.white },
  backdrop: { flex: 1, backgroundColor: '#18382c66', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 28, maxHeight: '85%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 22, fontWeight: '900', color: colors.ink },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e3ead8', alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 20, color: colors.ink, fontWeight: '900' },
  heading: { paddingTop: 12, paddingBottom: 8 },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 2, color: colors.muted },
  h1: { fontSize: 34, fontWeight: '900', color: colors.ink, marginTop: 6 },
  dot: { color: colors.accent },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 22,
    gap: 12,
    elevation: 6,
  },
  dialogPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.blushSoft,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  dialogPillText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: colors.danger,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.ink,
  },
  dialogMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
  },
  dialogNoteBox: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 12,
  },
  dialogNoteText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  dialogBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogCancelBtn: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dialogCancelText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  dialogConfirmBtn: {
    backgroundColor: colors.accent,
  },
  dialogDangerBtn: {
    backgroundColor: colors.danger,
  },
  dialogConfirmText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
});
