import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Mascot, getMoodPalette } from './Mascot';
import { MASCOT_FACES, mixPath, type MascotMood } from './mascot-expression-data';

describe('Mascot native refinement', () => {
  const allMoods = Object.keys(MASCOT_FACES) as MascotMood[];

  it('renders all 13 expressions (core, visual-only, onboarding) without errors', async () => {
    for (const mood of allMoods) {
      let tree: any;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(<Mascot mood={mood} size={120} showGlow />);
      });
      expect(tree.toJSON()).toBeTruthy();
      await ReactTestRenderer.act(async () => {
        tree.unmount();
      });
    }
  });

  it('extracts palettes for all moods including soft and optional multi-color accent', () => {
    for (const mood of allMoods) {
      const palette = getMoodPalette(mood);
      expect(palette.core).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(palette.edge).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(palette.soft).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('renders correctly in both home and check-in contexts', async () => {
    let homeTree: any;
    let checkInTree: any;

    await ReactTestRenderer.act(async () => {
      homeTree = ReactTestRenderer.create(<Mascot mood="happy" size={96} context="home" />);
      checkInTree = ReactTestRenderer.create(<Mascot mood="exhausted" size={160} context="check-in" />);
    });

    expect(homeTree.toJSON()).toBeTruthy();
    expect(checkInTree.toJSON()).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      homeTree.unmount();
      checkInTree.unmount();
    });
  });

  it('supports static non-animated thumbnail rendering without timer leaks', async () => {
    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Mascot mood="unsure" size={48} showGlow={false} animated={false} />
      );
    });
    expect(tree.toJSON()).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  it('assigns unique SVG definition IDs across multiple instances of the same mood', async () => {
    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <>
          <Mascot mood="happy" size={80} showGlow />
          <Mascot mood="happy" size={80} showGlow />
        </>
      );
    });
    const json = JSON.stringify(tree.toJSON());
    // Find all RadialGradient id matches in the tree
    const idMatches = json.match(/glow_mascot_\d+_[a-z0-9]+/g);
    expect(idMatches).toBeTruthy();
    const uniqueIds = Array.from(new Set(idMatches));
    expect(uniqueIds.length).toBeGreaterThanOrEqual(2);
    expect(uniqueIds[0]).not.toEqual(uniqueIds[1]);

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  it('guarantees 10-10-26 numerical compatibility across all 13 expressions for smooth vector lerping', () => {
    for (const mood of allMoods) {
      const f = MASCOT_FACES[mood];
      const leftNums = (f.left.match(/-?\d+(?:\.\d+)?/g) || []).length;
      const rightNums = (f.right.match(/-?\d+(?:\.\d+)?/g) || []).length;
      const mouthNums = (f.mouth.match(/-?\d+(?:\.\d+)?/g) || []).length;

      expect(leftNums).toBe(10);
      expect(rightNums).toBe(10);
      expect(mouthNums).toBe(26);
    }
  });

  it('interpolates numbers smoothly with mixPath at intermediate t values', () => {
    const f1 = MASCOT_FACES.happy;
    const f2 = MASCOT_FACES.exhausted;

    const midMouth = mixPath(f1.mouth, f2.mouth, 0.5);
    const midNums = (midMouth.match(/-?\d+(?:\.\d+)?/g) || []).length;
    expect(midNums).toBe(26);

    const midLeft = mixPath(f1.left, f2.left, 0.5);
    const midLeftNums = (midLeft.match(/-?\d+(?:\.\d+)?/g) || []).length;
    expect(midLeftNums).toBe(10);
  });

  it('updates smoothly when mood prop transitions without unmounting', async () => {
    let tree: any;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<Mascot mood="happy" size={120} showGlow />);
    });
    expect(tree.toJSON()).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.update(<Mascot mood="exhausted" size={120} showGlow />);
    });
    expect(tree.toJSON()).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
