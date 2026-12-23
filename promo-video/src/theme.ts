export const THEME = {
  paper: '#F7F3EC',
  paperDeep: '#EDE7DC',
  surface: '#EEEFE7',
  sageLight: '#E5EDDF',
  sageBorder: '#CFD9C6',
  card: '#FFFDF7',
  cardBorder: '#DCE3D4',
  forest: '#365B48',
  forestDark: '#243B30',
  forestDeep: '#182921',
  ink: '#213129',
  muted: '#617165',
  mint: '#5CA978',
  lime: '#8FD14F',
  amber: '#D9822B',
  amberBg: '#FDF3E3',
  coral: '#D65745',
  coralBg: '#FCECE9',
  blue: '#3A7CA5',
  blueBg: '#E6F1F8',
  fontDisplay: "'SF Pro Display', 'Segoe UI', system-ui, -apple-system, sans-serif",
  fontBody: "'SF Pro Text', 'Segoe UI', system-ui, -apple-system, sans-serif",
} as const;

export const VIDEO = {
  width: 1920,
  height: 1080,
  fps: 30,
  // 7 scenes totaling 3150 frames (105s = 1m45s) accounting for 6x15f transitions (-90f)
  // Raw sum = 3240 frames -> final duration = 3150 frames (105.0s)
  transitionFrames: 15,
  scenes: {
    hook: 390,        // 13s
    onboarding: 390,  // 13s
    plan: 570,        // 19s
    camera: 570,      // 19s
    runSteps: 495,    // 16.5s
    checkin: 495,     // 16.5s
    outro: 330,       // 11s
  },
} as const;
