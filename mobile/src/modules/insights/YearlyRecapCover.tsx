import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, {
  Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient,
  Rect, Stop, Text as SvgText,
} from 'react-native-svg';
import { SQUIRCLE_PATH } from './year-paths';

const stars = [
  [22, 16, 0.9], [102, 21, 0.75], [146, 31, 1], [190, 19, 0.8], [209, 40, 1.05],
  [238, 79, 0.9], [253, 17, 0.9], [264, 103, 1], [305, 18, 1.15], [320, 39, 0.85],
  [334, 54, 1.08], [341, 101, 0.95], [225, 115, 0.8], [310, 114, 0.9],
];

const mainBurst = 'M1 -8Q2 -18 5 -35 M7 -6Q15 -20 25 -27 M10 -2Q21 -9 36 -11 M10 4Q22 4 35 10 M7 9Q16 17 22 29 M1 10Q4 23 4 35 M-4 8Q-10 20 -16 28 M-9 4Q-21 10 -33 13 M-9 -2Q-23 -7 -34 -11 M-6 -7Q-16 -17 -22 -25 M-2 -9Q-6 -23 -8 -33';
const smallBurst = 'M0 -4Q0 -9 2 -15 M3 -3Q6 -8 11 -10 M4 0Q8 -2 14 0 M4 3Q9 5 11 10 M0 4Q1 10 0 14 M-3 3Q-7 7 -9 12 M-4 0Q-9 2 -14 1 M-3 -3Q-8 -6 -10 -10';

/** The cover line fits about 12 letters; a longer given name falls back to "YOUR". */
const COVER_NAME_MAX = 12;

export function YearlyRecapCover({ year, givenName, width, height }: { year: number; givenName?: string; width: number; height: number }) {
  const owner = givenName && givenName.length <= COVER_NAME_MAX ? `${givenName}’s` : 'Your';
  const prefix = 'yearly-cover-' + year;
  const fill = (name: string) => `url(#${prefix}-${name})`;
  const clipTransform = `scale(1, ${height / 200})`;
  const android = Platform.OS === 'android';
  return (
    <View style={StyleSheet.absoluteFill} aria-hidden={true} importantForAccessibility="no" pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Defs>
          <ClipPath id={prefix + '-clip'}>
            <Path d={SQUIRCLE_PATH} transform={clipTransform} />
          </ClipPath>
          <LinearGradient id={prefix + '-sky'} x1="0%" y1="5%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#11132C" />
            <Stop offset={0.53} stopColor="#242043" />
            <Stop offset="1" stopColor="#4C3659" />
          </LinearGradient>
          <RadialGradient id={prefix + '-glow'} cx="79%" cy="48%" rx="30%" ry="44%">
            <Stop offset="0" stopColor="#ED97B5" stopOpacity={0.22} />
            <Stop offset="1" stopColor="#ED97B5" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={prefix + '-type'} x1="0%" y1="0%" x2="100%" y2="44%">
            <Stop offset="0" stopColor="#F9EEA8" />
            <Stop offset={0.52} stopColor="#FFC8A8" />
            <Stop offset="1" stopColor="#E4B7F6" />
          </LinearGradient>
          <LinearGradient id={prefix + '-grass'} x1="0%" y1="0%" x2="88%" y2="100%">
            <Stop offset="0" stopColor="#243D42" />
            <Stop offset="1" stopColor="#142A31" />
          </LinearGradient>
          <LinearGradient id={prefix + '-weights'} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#C5BEFC" />
            <Stop offset="1" stopColor="#837BB7" />
          </LinearGradient>
        </Defs>
        <G clipPath={fill('clip')}>
          <Rect width={width} height={height} fill={fill('sky')} />
          <Rect width={width} height={height} fill={fill('glow')} />
          <G fill="#EDE1FD" opacity={0.53}>
            {stars.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} />)}
          </G>
          <Path d="M185 36q4-1 5-5 1 4 5 5-4 1-5 5-1-4-5-5 M323 16q3-1 4-4 1 3 4 4-3 1-4 4-1-3-4-4"
            fill="#C9BDE9" opacity={0.48} />
          <G transform="translate(291 67)">
            <Path d={mainBurst} stroke="#F2A3CE" strokeWidth={1.75} strokeLinecap="round" fill="none" />
            <Path d="M3-20 5-34 M24-8 35-11 M27 7 35 10 M13 16 21 27 M-19 9-32 13 M-16-18-22-25"
              stroke="#FFE1B4" strokeWidth={1.45} strokeLinecap="round" />
            <Circle r={2.4} fill="#FFE7CB" />
          </G>
          <G transform="translate(226 44) rotate(-12)">
            <Path d={smallBurst} stroke="#F3D889" strokeWidth={1.35} strokeLinecap="round" fill="none" />
            <Circle r={1.25} fill="#FFF1BB" />
          </G>
          <Path d="M320 111q4-1 5-5 1 4 5 5-4 1-5 5-1-4-5-5" fill="#A7E2D8" opacity={0.83} />

          <G transform="translate(0 12)">
            <Path d="M0 142C49 130 99 153 155 147C219 140 241 104 301 113C324 117 339 125 352 124V180H0Z" fill="#47466A" />
            <Path d="M0 157C44 138 101 154 150 157C214 162 243 133 288 136C320 138 339 146 352 149V180H0Z" fill={fill('grass')} />
            <Path d="M0 171C48 163 82 168 122 173C161 179 207 166 243 160C292 153 324 162 352 166V180H0Z" fill="#14242F" />
            <Path d="M71 170q-4-8-10-11 4 7 4 11m9-2q4-9 10-10-4 5-5 9m22 4q-2-6-6-8q3 5 2 8m92 4q-4-8-10-9 4 4 4 9m9-2q2-4 7-7-1 4-1 6m35-10q-4-7-8-8 2 3 2 9m103 5q1-9 7-13-3 6-2 12m5 1q4-8 9-9-3 5-3 9"
              stroke="#577C68" strokeWidth={1.35} strokeLinecap="round" fill="none" />

            <G transform="translate(271 140) rotate(-12)">
              <Ellipse cx={1} cy={14} rx={25} ry={5.2} fill="#0D1924" opacity={0.62} />
              <Path d="M-11 -5-13-15C-15-26 14-27 14-16L12-5H7L9-15C11-21-10-21-8-15L-6-5Z" fill="#DDD3F5" />
              <Path d="M-16 -7C-24 0-22 11-15 14C-10 17 10 17 15 14C23 10 24 0 16-7C10-12-10-12-16-7Z" fill={fill('weights')} />
              <Path d="M-19 9C-11 13 10 15 19 9C18 12 15 15 11 16H-11C-15 15-18 12-19 9Z" fill="#6C638E" />
              <Path d="M-13-5Q-8-9 1-8" stroke="#F2E8FE" strokeWidth={1.3} strokeLinecap="round" fill="none" />
            </G>
            <G transform="translate(313 155) rotate(13)">
              <Ellipse cy={5} rx={23} ry={3.2} fill="#0D1924" opacity={0.55} />
              <Rect x={-14} y={-2} width={28} height={4} rx={2} fill="#EDE3C8" />
              <Rect x={-18} y={-7} width={9} height={14} rx={3} fill="#81B9A5" />
              <Rect x={9} y={-7} width={9} height={14} rx={3} fill="#81B9A5" />
              <Path d="M-16-6V5 M16-6V5" stroke="#B8DBC6" strokeWidth={1.4} strokeLinecap="round" />
            </G>

          </G>

          <SvgText x={25} y={28} fill="#E4DFC3" fontFamily="SFProRounded-Semibold"
            fontWeight={android ? undefined : '600'} fontSize={11} letterSpacing={2}>
            {owner.toUpperCase()}
          </SvgText>
          <SvgText x={24} y={56} fill="#F4EAF4" fontFamily="SFProRounded-Bold"
            fontWeight={android ? undefined : '700'} fontSize={22} letterSpacing={0.85}>
            Activity Recap
          </SvgText>
          <SvgText x={19} y={153} fill={fill('type')} fontFamily="SFProRounded-Heavy"
            fontWeight={android ? undefined : '800'} fontSize={112} letterSpacing={3.5}>
            {String(year).slice(-2)}
          </SvgText>
          <Circle cx={32} cy={170} r={9} fill="#F7E3E8" opacity={0.16} />
          <Path d="M30 166L35.5 170L30 174Z" fill="#FFF3DE" />
        </G>
      </Svg>
    </View>
  );
}
