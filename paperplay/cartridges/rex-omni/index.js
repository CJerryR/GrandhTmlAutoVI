import timeline from './timeline.json' with { type: 'json' };
import { Stage01GapScene, Stage01CELossScene } from './scenes/Stage01GapScene.js';
import { Stage02TokensScene, Stage02PlaneScene } from './scenes/Stage02TokensScene.js';
import { Stage03PointVPScene, Stage03OcrPoseScene } from './scenes/Stage03NextPointScene.js';
import { Stage04GroundingRefScene, Stage04Pointing22MScene } from './scenes/Stage04FactoryScene.js';
import { Stage05CollapseScene } from './scenes/Stage05CollapseScene.js';
import { Stage06GrpoPurgeScene } from './scenes/Stage06GrpoPurgeScene.js';
import { Stage07AblationScene } from './scenes/Stage07AblationScene.js';
import { Stage08FinaleScene } from './scenes/Stage08FinaleScene.js';

export default {
  timeline,
  scenes: [
    Stage01GapScene,
    Stage01CELossScene,
    Stage02TokensScene,
    Stage02PlaneScene,
    Stage03PointVPScene,
    Stage03OcrPoseScene,
    Stage04GroundingRefScene,
    Stage04Pointing22MScene,
    Stage05CollapseScene,
    Stage06GrpoPurgeScene,
    Stage07AblationScene,
    Stage08FinaleScene,
  ],
};
