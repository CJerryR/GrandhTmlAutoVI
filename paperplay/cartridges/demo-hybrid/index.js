import timeline from './timeline.json' with { type: 'json' };
import Puzzle3DScene from './scenes/Puzzle3DScene.js';
import MathCurve2DScene from './scenes/MathCurve2DScene.js';

export default {
  timeline,
  scenes: [Puzzle3DScene, MathCurve2DScene],
};
