/**
 * Platform-safe SF Pro Rounded & SF Pro Text font helpers for Insights & Monthly Recap.
 * On Android, static `.otf` assets are bound strictly by filename without `fontWeight`,
 * otherwise Android falls back to regular weight.
 */
import { Platform, type TextStyle } from 'react-native';

export type RoundedWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy';
export type TextWeight = 'regular' | 'medium' | 'semibold' | 'bold';

const ROUNDED_FAMILIES: Record<RoundedWeight, string> = {
  regular: 'SFProRounded-Regular',
  medium: 'SFProRounded-Medium',
  semibold: 'SFProRounded-Semibold',
  bold: 'SFProRounded-Bold',
  heavy: 'SFProRounded-Heavy',
};

const TEXT_FAMILIES: Record<TextWeight, string> = {
  regular: 'SFProText-Regular',
  medium: 'SFProText-Medium',
  semibold: 'SFProText-Semibold',
  bold: 'SFProText-Bold',
};

const IOS_ROUNDED_WEIGHTS: Record<RoundedWeight, TextStyle['fontWeight']> = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
};

const IOS_TEXT_WEIGHTS: Record<TextWeight, TextStyle['fontWeight']> = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};

export function insightsRounded(weight: RoundedWeight = 'regular'): TextStyle {
  if (Platform.OS === 'android') {
    return { fontFamily: ROUNDED_FAMILIES[weight] };
  }
  return { fontFamily: ROUNDED_FAMILIES[weight], fontWeight: IOS_ROUNDED_WEIGHTS[weight] };
}

export function insightsText(weight: TextWeight = 'regular'): TextStyle {
  if (Platform.OS === 'android') {
    return { fontFamily: TEXT_FAMILIES[weight] };
  }
  return { fontFamily: TEXT_FAMILIES[weight], fontWeight: IOS_TEXT_WEIGHTS[weight] };
}
