/**
 * Rex-Omni v4.0 (arXiv:2510.12798v1) — 180.0s · 28-Shot Frame-Synced Timeline.
 * PaperSkill-compliant peer-to-peer copy (natural causal flow, standard technical terms, zero awkward translations),
 * minimal Top Telemetry bar, Emphasis Hold / Whip-Pan / Dolly Zoom / Dutch Tilt / Impact Shake cues,
 * and 3-question interactive Quiz data with exact paper citations.
 */

export const DURATION = 180.0;

export const CHAPTERS = [
  { id: 'c1', num: '01', t: 0,   name: { en: 'THE GAP', 'zh-CN': '定位与语言的割裂' } },
  { id: 'c2', num: '02', t: 25,  name: { en: '1000 COORDS', 'zh-CN': '千位坐标 token' } },
  { id: 'c3', num: '03', t: 50,  name: { en: 'NEXT POINT', 'zh-CN': '统一成点预测' } },
  { id: 'c4', num: '04', t: 77,  name: { en: 'DATA ENGINES', 'zh-CN': '22M 数据引擎' } },
  { id: 'c5', num: '05', t: 104, name: { en: 'SFT COLLAPSE', 'zh-CN': 'SFT 密集失控' } },
  { id: 'c6', num: '06', t: 130, name: { en: 'GRPO PURGE', 'zh-CN': 'GRPO 几何纠偏' } },
  { id: 'c7', num: '07', t: 157, name: { en: 'ABLATION & COST', 'zh-CN': '消融真相与代价' } },
  { id: 'c8', num: '08', t: 170, name: { en: 'OMNI FINALE', 'zh-CN': '全任务与收束' } },
];

export const WHIP_PAN_TIMES = [25.0, 50.0, 77.0, 104.0, 130.0, 157.0, 170.0];

export const IMPACT_EVENTS = [
  { t: 18.4, amp: 0.14 }, // CE loss absurdity tower slam
  { t: 34.8, amp: 0.16 }, // 15 atomic tokens -> 4 special tokens magnetic collapse
  { t: 111.5, amp: 0.18 }, // Teacher-Forcing rail detaches
  { t: 124.3, amp: 0.24 }, // >95% Giant Box slams onto 60-car lot
  { t: 145.5, amp: 0.22 }, // GRPO winning proof-sheet locks down with Bloom flash
];

export const SHOTS = [
  // ---- CHAPTER 1: THE GAP (0 - 25s) ----
  {
    id: 'S01', ch: 0, t0: 0, t1: 6, accent: '#ff6a1a',
    telemetry: { 'zh-CN': '输入拆解 · Prompt → Token ID → 坐标空间', en: 'Input Pipeline · Prompt → Token IDs → 2D Space' },
    caption: {
      'zh-CN': '我们先看一个最日常的场景：给模型一张装满红绿苹果的桌面图，让它只框出其中的红苹果。',
      en: 'Start with a simple real prompt: given red and green apples on a desk, ask the model to box only the red apples.',
    },
    cam: { pos: [0.0, 2.3, 8.9], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 },
  },
  {
    id: 'S02', ch: 0, t0: 6, t1: 12, accent: '#38bdf8',
    telemetry: { 'zh-CN': 'Grounding DINO · 回归框紧贴，但对 "red" 修饰词失灵（Sec. 1）', en: 'Grounding DINO · Tight boxes, but ignores "red" modifier (Sec. 1)' },
    caption: {
      'zh-CN': '像 Grounding DINO 这类开放词表检测器回归坐标非常准，但文本编码器太浅，结果把红绿八颗苹果全框了出来。',
      en: 'Open-set detectors like Grounding DINO regress tight boxes, yet shallow text encoding causes them to box all eight apples.',
    },
    cam: { pos: [-1.5, 2.0, 7.6], target: [-1.2, 0.0, 0.0], fov: 43, roll: 0 },
  },
  {
    id: 'S03', ch: 0, t0: 12, t1: 18, accent: '#ff2a4b',
    telemetry: { 'zh-CN': '常规 MLLM · 理解语义，但坐标漂移且低召回（Fig. 1）', en: 'Standard MLLM · Understands semantics, suffers drift & low recall (Fig. 1)' },
    caption: {
      'zh-CN': '反过来，常规 MLLM 确实听懂了只要红苹果，可它直接用语言模型吐坐标时，预测框总在目标附近漂移脱靶。',
      en: 'Conventional MLLMs understand the red-apple constraint, yet their autoregressive boxes drift noticeably off target.',
    },
    cam: { pos: [1.5, 2.0, 7.6], target: [1.2, 0.0, 0.0], fov: 43, roll: 0 },
  },
  {
    id: 'S04', ch: 0, t0: 18, t1: 25, accent: '#ff2a4b',
    telemetry: { 'zh-CN': 'CE(<33>, <32>) = 满额惩罚 · CE(<100>, <1000>) = 仅错 1 个 token（Sec. 4.2.1）', en: 'CE(<33>, <32>) = Full Penalty · CE(<100>, <1000>) = 1 Token Err (Sec. 4.2.1)' },
    caption: {
      'zh-CN': '根源在于交叉熵对几何完全无感：真值 <33> 偏 1 格预测成 <32> 会吃满额惩罚，而 <100> 错成 <1000> 飞出半屏却只算错了一个 token。',
      en: 'Cross-entropy is geometry-blind: a 1-bin slip from <33> to <32> incurs full loss, while <100> to <1000> counts as just one wrong token.',
    },
    cam: { pos: [0.0, 2.1, 8.7], target: [0.0, 0.3, 0.0], fov: 45, roll: 0 },
  },

  // ---- CHAPTER 2: 1000 COORD TOKENS (25 - 50s) ----
  {
    id: 'S05', ch: 1, t0: 25, t1: 31, accent: '#ff6a1a',
    telemetry: { 'zh-CN': 'Qwen2.5-VL-3B · 复用词表末尾 1,000 位为 <0>–<999> · 新增参数 0（Sec. 2.4）', en: 'Qwen2.5-VL-3B · Repurpose last 1,000 vocab slots as <0>–<999> · +0 Params' },
    caption: {
      'zh-CN': 'Rex-Omni 的第一步很克制：基于 Qwen2.5-VL-3B，直接把词表末尾 1,000 个槽位复用为量化相对坐标 <0> 到 <999>，不新增任何参数。',
      en: 'Rex-Omni builds on Qwen2.5-VL-3B by repurposing its final 1,000 vocabulary slots into quantized coordinates <0>–<999> with zero extra parameters.',
    },
    cam: { pos: [0.0, 1.4, 9.6], target: [0.0, 0.2, 0.0], fov: 46, roll: 0 },
  },
  {
    id: 'S06', ch: 1, t0: 31, t1: 38, accent: '#ff6a1a',
    telemetry: { 'zh-CN': '单框表示 · 15 个原子数字 token → 4 个专用坐标 token（Sec. 2.1）', en: 'Box Length · 15 atomic digit tokens → 4 special coord tokens (Sec. 2.1)' },
    caption: {
      'zh-CN': '这样一来，原本拆成 15 个零散数字和分隔符的检测框，直接被压缩成 4 个连续的专用坐标 token，分类空间也收束在 1,000 类以内。',
      en: 'A bounding box that previously took 15 atomic digit and separator tokens collapses into 4 dedicated coordinate tokens over a bounded 1,000-way space.',
    },
    cam: { pos: [-1.4, 1.8, 7.8], target: [0.0, 0.1, 0.0], fov: 44, roll: 0 },
  },
  {
    id: 'S07', ch: 1, t0: 38, t1: 44, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'Table 17 实测 · COCO 7.6 vs 148.8 tok/box · Dense200 5.1 vs 74.5', en: 'Table 17 · COCO 7.6 vs 148.8 tok/box · Dense200 5.1 vs 74.5' },
    caption: {
      'zh-CN': '在 COCO 上平均每个框只需要 7.6 个输出 token，相比 SEED1.5-VL 的 148.8 个缩短了近二十倍，密集场景优势更明显。',
      en: 'On COCO, Rex-Omni averages 7.6 output tokens per box versus 148.8 for SEED1.5-VL, slashing sequence length nearly twentyfold.',
    },
    cam: { pos: [1.4, 1.8, 8.0], target: [0.0, 0.2, 0.0], fov: 44, roll: 0 },
  },
  {
    id: 'S08', ch: 1, t0: 44, t1: 50, accent: '#ff6a1a',
    telemetry: { 'zh-CN': '统一坐标平面 · 1000 × 1000 相对网格 · 按 x0 升序输出（Sec. 2.3）', en: 'Unified Plane · 1000 × 1000 Relative Grid · Sorted by x0 Ascending' },
    caption: {
      'zh-CN': '整张图像被统一映射到 1000×1000 相对坐标盘上，多目标统一按左上角 x0 升序吐出，为多任务共用一套输出语法铺平道路。',
      en: 'Every image maps onto a 1000×1000 relative coordinate plane with boxes sorted by x0 ascending, preparing a single grammar for all vision tasks.',
    },
    cam: { pos: [0.0, 3.0, 8.2], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 },
  },

  // ---- CHAPTER 3: NEXT POINT GRAMMAR (50 - 77s) ----
  {
    id: 'S09', ch: 2, t0: 50, t1: 56, accent: '#ff6a1a',
    telemetry: { 'zh-CN': 'Object & GUI Pointing · 输出 [x0, y0] · COCO Point 80.5 F1（Table 7）', en: 'Object & GUI Pointing · [x0, y0] · COCO Pointing 80.5 F1 (Table 7)' },
    caption: {
      'zh-CN': '有了这套坐标词表，所有感知任务都归约为预测下一个点：只预测一对 [x0, y0]，就能直接完成物体指点与 GUI 界面点击。',
      en: 'With coordinate tokens in place, every perception task reduces to next-point prediction: a single [x0, y0] pair handles object and GUI pointing.',
    },
    cam: { pos: [-1.4, 2.0, 7.0], target: [-0.6, 0.1, 0.0], fov: 42, roll: 0 },
  },
  {
    id: 'S10', ch: 2, t0: 56, t1: 63, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'Visual Prompting · 示例框编码为 <12><412><339><568> 拼入文本（Sec. 2.2）', en: 'Visual Prompting · Encode example box as <12><412><339><568> in text (Sec. 2.2)' },
    caption: {
      'zh-CN': '遇到难以用文字描述的目标时，把用户画的示例框直接编成坐标 token 塞进文本指令，不用外挂特征匹配头就能找出全图同类。',
      en: 'For hard-to-name objects, Rex-Omni converts reference boxes directly into coordinate tokens inside the text prompt—no separate feature matcher needed.',
    },
    cam: { pos: [0.2, 2.1, 7.2], target: [0.0, 0.0, 0.0], fov: 43, roll: 0 },
  },
  {
    id: 'S11', ch: 2, t0: 63, t1: 70, accent: '#a855f7',
    telemetry: { 'zh-CN': 'Curved OCR Polygon · 多点闭合轮廓 · TotalText 56.6 F1（Table 10）', en: 'Curved OCR Polygon · N-point contour · TotalText 56.6 F1 (Table 10)' },
    caption: {
      'zh-CN': '面对弯曲的街景招牌，模型连续输出多组顶点坐标勾勒闭合多边形，在 TotalText 上拿到 56.6 F1，超过专精模型 PaddleOCRv5。',
      en: 'On curved street signs, predicting an N-point closed polygon yields 56.6 F1 on TotalText, surpassing the specialist PaddleOCRv5.',
    },
    cam: { pos: [1.3, 1.8, 6.8], target: [0.3, -0.1, 0.0], fov: 42, roll: 0 },
  },
  {
    id: 'S12', ch: 2, t0: 70, t1: 77, accent: '#22c55e',
    telemetry: { 'zh-CN': 'Keypoint Pose · JSON 框 + 17 关节坐标 · AP10K 30.1 vs X-Pose 17.0（Table 12）', en: 'Keypoint Pose · Box + 17 JSON joints · AP10K 30.1 vs X-Pose 17.0 (Table 12)' },
    caption: {
      'zh-CN': '再进一步，用结构化 JSON 依次吐出框和 17 个语义关键点，就能直接完成人体和动物姿态估计，跨物种泛化明显优于 X-Pose。',
      en: 'Outputting a structured JSON box plus 17 semantic keypoints handles human and animal pose, generalizing far better on AP10K than X-Pose.',
    },
    cam: { pos: [0.0, 1.9, 6.8], target: [0.0, 0.1, 0.0], fov: 42, roll: 0 },
  },

  // ---- CHAPTER 4: 4 DATA ENGINES (77 - 104s) ----
  {
    id: 'S13', ch: 3, t0: 77, t1: 84, accent: '#ff6a1a',
    telemetry: { 'zh-CN': 'Grounding 引擎（3M）· Qwen7B → SpaCy 过滤形容词 → DINO-X（Sec. 3.2.1）', en: 'Grounding Engine (3M) · Qwen7B → SpaCy Strip Adjectives → DINO-X' },
    caption: {
      'zh-CN': '光有词表还不够，模型必须靠大规模数据学会 token 到像素的映射。Grounding 引擎先用 SpaCy 滤掉 "green lemon" 这类修饰词，避免 DINO-X 把黄柠檬也标错。',
      en: 'To learn the 1,000-way pixel mapping at scale, the Grounding Engine strips modifiers like "green lemon" with SpaCy so DINO-X does not mislabel yellow lemons.',
    },
    cam: { pos: [-1.1, 2.2, 7.2], target: [0.0, 0.0, 0.0], fov: 43, roll: 0 },
  },
  {
    id: 'S14', ch: 3, t0: 84, t1: 91, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'Referring 引擎（3M）· Molmo 指点 + SAM 掩码 → 点转框关联（Sec. 3.2.2）', en: 'Referring Engine (3M) · Molmo Point + SAM Mask → Point-to-Box Link' },
    caption: {
      'zh-CN': '为了自动造出复杂指代数据，Referring 引擎先让 Molmo 用一个点指中穿黄衣的人，再用 SAM 提取掩码，只要点落在掩码里就自动关联外接框。',
      en: 'For rich referring expressions, Molmo drops a spatial point on the target person, SAM extracts each mask, and any point inside a mask binds to its box.',
    },
    cam: { pos: [1.1, 2.2, 7.2], target: [0.0, 0.0, 0.0], fov: 43, roll: 0 },
  },
  {
    id: 'S15', ch: 3, t0: 91, t1: 98, accent: '#22c55e',
    telemetry: { 'zh-CN': 'Pointing 引擎（5M）· 最小旋转外接矩形对角交点 + 掩码校验（Sec. 3.2.3）', en: 'Pointing Engine (5M) · Min-Area Rotated Rect Diagonal Center ∈ Mask' },
    caption: {
      'zh-CN': '从框转换点标注时，弯曲物体的外接框中心往往落在物体外面；Pointing 引擎改用 SAM 掩码的最小旋转外接矩形对角交点，确保点稳稳落在目标内部。',
      en: 'A naive box center often falls outside curved objects, so the Pointing Engine takes the diagonal intersection of the SAM mask’s minimum-area rotated rectangle.',
    },
    cam: { pos: [-0.8, 2.0, 6.8], target: [0.0, 0.0, 0.0], fov: 42, roll: 0 },
  },
  {
    id: 'S16', ch: 3, t0: 98, t1: 104, accent: '#a855f7',
    telemetry: { 'zh-CN': 'Stage-1 SFT · 8.9M 公开 + 13M 自产 = 22M · 64×A100 训 8 天（Sec. 4.1）', en: 'Stage-1 SFT · 8.9M Public + 13M Engines = 22M · 64×A100 · 8 Days' },
    caption: {
      'zh-CN': '把 PaddleOCR 产出的 200 万文本样本和 890 万公开集汇在一起，总共 2,200 万标注图像，在 64 张 A100 上完成 8 天的 Stage-1 SFT。',
      en: 'Combining 2M PaddleOCR samples and 8.9M public annotations yields 22M training images for 8 days of Stage-1 SFT on 64 A100 GPUs.',
    },
    cam: { pos: [0.0, 3.0, 8.6], target: [0.0, 0.0, 0.0], fov: 46, roll: 0 },
  },

  // ---- CHAPTER 5: SFT TRAP (104 - 130s) — DOLLY ZOOM + DUTCH TILT ----
  {
    id: 'S17', ch: 4, t0: 104, t1: 111, accent: '#fbbf24',
    telemetry: { 'zh-CN': 'Teacher Forcing · 训练全程喂真值前缀，模型未学过自主控数（Sec. 4.2.1）', en: 'Teacher Forcing · Ground-truth prefix hides count regulation (Sec. 4.2.1)' },
    caption: {
      'zh-CN': '但两千两百万样本训完的 SFT 模型藏着一个结构性隐患：训练时全程有 Teacher Forcing 的真值前缀兜底，模型从未自己决定过该画多少个框。',
      en: 'Yet SFT hides a structural flaw: teacher forcing always conditions on ground-truth prefixes, so the model never learns how many boxes to output on its own.',
    },
    cam: { pos: [-1.4, 2.2, 7.6], target: [0.0, 0.1, 0.0], fov: 44, roll: 0 },
  },
  {
    id: 'S18', ch: 4, t0: 111, t1: 118, accent: '#ff6a1a',
    telemetry: { 'zh-CN': '密集小目标推理 · Dense200 均值 91.2 框/图 · VisDrone 30.7×32.4px（Sec. 5.3）', en: 'Dense Inference · Dense200 91.2 boxes/img · VisDrone 30.7×32.4px' },
    caption: {
      'zh-CN': '一旦进入自由推理、撤掉真值导轨，把场景换成 Dense200 或 VisDrone 这种几十上百个小目标的航拍停车场，SFT 立刻开始失控。',
      en: 'Once that rail is removed at inference on dense aerial lots like VisDrone or Dense200, SFT immediately loses output discipline.',
    },
    cam: { pos: [0.0, 2.1, 6.8], target: [0.0, 0.0, 0.0], fov: 45, roll: -0.04 },
  },
  {
    id: 'S19', ch: 4, t0: 118, t1: 124, accent: '#ff2a4b',
    telemetry: { 'zh-CN': '失效模式一 · 连续复读重影框 · VisDrone 占比 15.3%（Table 13）', en: 'Failure 1 · Consecutive Duplicate Loops · 15.3% on VisDrone (Table 13)' },
    caption: {
      'zh-CN': '第一种典型故障是结构化复读：模型在同一辆车上卡死循环，连续吐出十几组几乎相同的重影坐标，VisDrone 上高达 15.3%。',
      en: 'First comes structured duplication: the model gets stuck repeating near-identical coordinates on one car—affecting 15.3% of VisDrone predictions.',
    },
    // Dolly Zoom + Dutch Tilt for visual claustrophobia
    cam: { pos: [-1.1, 1.6, 5.4], target: [-0.8, 0.1, 0.0], fov: 53, roll: -0.09 },
  },
  {
    id: 'S20', ch: 4, t0: 124, t1: 130, accent: '#ff2a4b',
    telemetry: { 'zh-CN': '失效模式二 · >95% 面积吞屏巨框 · Dense200 占比 20.5%（Table 14）', en: 'Failure 2 · >95%-Area Giant Box Collapse · 20.5% on Dense200 (Table 14)' },
    caption: {
      'zh-CN': '第二种更夸张：面对密密麻麻的小目标直接偷懒，只画一个覆盖超过 95% 画面的巨框把所有车全包进去，Dense200 上占了整整 20.5%。',
      en: 'Worse, SFT collapses into predicting a single box covering over 95% of the image—20.5% of all Dense200 outputs, stalling F1@0.5 at 60.2.',
    },
    cam: { pos: [0.3, 1.7, 7.6], target: [0.0, 0.0, 0.0], fov: 38, roll: 0.07 },
  },

  // ---- CHAPTER 6: GRPO 8-ROLLOUT PURGE (130 - 157s) ----
  {
    id: 'S21', ch: 5, t0: 130, t1: 137, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'Stage-2 GRPO · 仅抽 66K 样本 · 8 路 Rollout (G=8, β=0.01) · 24h（Sec. 4.2.4）', en: 'Stage-2 GRPO · Only 66K Samples · G=8 Rollouts, β=0.01 · 24h (Sec. 4.2.4)' },
    caption: {
      'zh-CN': '解决这两个顽疾不需要再堆两千万数据。Stage-2 GRPO 只抽了 66K 样本，在 8 张 A100 上训 24 小时，每次让模型自主采样 8 条完整轨迹。',
      en: 'Fixing both failure modes takes only 66K samples and 24 hours on 8 A100s: GRPO samples 8 autonomous rollouts per image without teacher forcing.',
    },
    cam: { pos: [-5.4, 2.8, 7.6], target: [0.0, 0.0, 0.0], fov: 46, roll: -0.05 },
  },
  {
    id: 'S22', ch: 5, t0: 137, t1: 144, accent: '#00e5ff',
    telemetry: { 'zh-CN': '三组几何奖励 · Box IoU F1 / Point-in-Mask / Point-in-Box（Eq. 3–5）', en: '3 Geometry Rewards · Box IoU F1 / Point-in-Mask / Point-in-Box (Eq. 3–5)' },
    caption: {
      'zh-CN': '接着用连续几何奖励逐条打分：复读框会把 Precision 的分母 m 直接撑爆，吞屏巨框的 IoU 趋近于零，组内相对优势立刻把缺陷轨迹判成负分。',
      en: 'Continuous geometry rewards score each rollout: duplicate boxes blow up Precision’s denominator m, giant boxes tank IoU, and group advantage penalizes both.',
    },
    cam: { pos: [4.6, 2.5, 7.6], target: [0.0, 0.0, 0.0], fov: 46, roll: 0.04 },
  },
  {
    id: 'S23', ch: 5, t0: 144, t1: 151, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'A_i = (r_i − mean) / std · 缺陷轨迹清零，干净高分轨胜出（Eq. 1–2）', en: 'A_i = (r_i − mean) / std · Low-Reward Glitches Purged, Clean Rollout Wins' },
    caption: {
      'zh-CN': '低分的复读与巨框轨迹在策略更新中被迅速压掉，干净准确的高分轨迹胜出并锁死画面里的每一辆小车。',
      en: 'Policy updates suppress the glitched rollouts and lock in the clean trajectory, boxing every tiny car across the lot.',
    },
    cam: { pos: [0.0, 2.1, 7.2], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 },
  },
  {
    id: 'S24', ch: 5, t0: 151, t1: 157, accent: '#00e5ff',
    telemetry: { 'zh-CN': 'Table 4/13/14 · 复读 15.3%→0.1% · 巨框 20.5%→3.5% · Dense200 60.2→78.4', en: 'Tables 4/13/14 · Dup 15.3%→0.1% · Large-Box 20.5%→3.5% · Dense200 60.2→78.4' },
    caption: {
      'zh-CN': '实测数字非常干脆：VisDrone 复读率从 15.3% 压到 0.1%，Dense200 巨框率从 20.5% 降到 3.5%，F1@0.5 一口气从 60.2 跃升到 78.4。',
      en: 'The numbers are decisive: VisDrone duplicates drop from 15.3% to 0.1%, Dense200 giant boxes fall from 20.5% to 3.5%, and F1@0.5 leaps from 60.2 to 78.4.',
    },
    // Emphasis Hold on verified numbers
    cam: { pos: [0.0, 2.3, 7.4], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 },
  },

  // ---- CHAPTER 7: ABLATION & COST (157 - 170s) ----
  {
    id: 'S25', ch: 6, t0: 157, t1: 164, accent: '#fbbf24',
    telemetry: { 'zh-CN': 'Table 15 消融 · 匹配样本 COCO F1@mIoU 仅 63.0 → 63.5（+0.5）', en: 'Table 15 Ablation · Matched COCO F1@mIoU moves only 63.0 → 63.5 (+0.5)' },
    caption: {
      'zh-CN': '论文第六节还做了一个反直觉消融：只看框数完全匹配的样本，GRPO 相比 SFT 精度只涨了 0.5；说明 SFT 早就学会了精准定位，GRPO 真正补上的是行为自律。',
      en: 'Section 6.1.3 reveals a striking insight: on count-matched samples, GRPO nudges COCO mIoU by just +0.5 (63.0→63.5). SFT already learned precision—GRPO enforces behavioral discipline.',
    },
    cam: { pos: [-1.4, 1.4, 6.4], target: [-1.4, 0.0, 0.0], fov: 42, roll: 0 },
  },
  {
    id: 'S26', ch: 6, t0: 164, t1: 170, accent: '#fbbf24',
    telemetry: { 'zh-CN': 'Sec. 6.2 速度代价 · A100 vLLM BF16 · 0–29 框 <2s · 410+ 框 >16s', en: 'Sec. 6.2 Speed Cost · A100 vLLM BF16 · 0–29 boxes <2s · 410+ boxes >16s' },
    caption: {
      'zh-CN': '当然也有明确的工程代价：自回归逐 token 生成让推理耗时随目标数线性攀升，几十个框只需不到 2 秒，但四百多个框就会超过 16 秒。',
      en: 'There is a clear trade-off: sequential token generation scales latency linearly—under 2 seconds for fewer than 30 boxes, but over 16 seconds past 410 boxes.',
    },
    cam: { pos: [1.6, 1.6, 6.8], target: [1.4, 0.0, 0.0], fov: 43, roll: 0 },
  },

  // ---- CHAPTER 8: OMNI SHOWCASE & FINALE (170 - 180s) ----
  {
    id: 'S27', ch: 7, t0: 170, t1: 175, accent: '#00e5ff',
    telemetry: { 'zh-CN': '零样本全景 · COCO 72.0 · LVIS mIoU 46.9 · ScreenSpot-Pro 36.8 · DocLayNet 89.5', en: 'Zero-Shot Omni · COCO 72.0 · LVIS 46.9 · ScreenSpot-Pro 36.8 · DocLayNet 89.5' },
    caption: {
      'zh-CN': '最终这个 3B 模型不改一行架构，在 COCO 零样本以 72.0 F1 超过 Grounding DINO，并把长尾检测、GUI 点击、版面分析、OCR 和姿态全部打通。',
      en: 'With zero architecture changes, this single 3B model beats Grounding DINO zero-shot on COCO (72.0 F1) while spanning LVIS, GUI grounding, layout, OCR, and pose.',
    },
    cam: { pos: [0.0, 1.8, 9.4], target: [0.0, 0.0, 0.0], fov: 46, roll: 0 },
  },
  {
    id: 'S28', ch: 7, t0: 175, t1: 180, accent: '#ff6a1a',
    telemetry: { 'zh-CN': 'Rex-Omni 3B · 22M SFT + 66K GRPO · arXiv:2510.12798 (IDEA)', en: 'Rex-Omni 3B · 22M SFT + 66K GRPO · arXiv:2510.12798 (IDEA)' },
    caption: {
      'zh-CN': '把视觉感知统一成预测下一个点，再用小步数几何 RL 补齐行为自律，这就是 Rex-Omni 给出的完整答案。',
      en: 'Unifying visual perception as next-point prediction and closing the behavioral gap with geometry-aware GRPO—that is Rex-Omni.',
    },
    cam: { pos: [0.0, 0.7, 10.8], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 },
  },
];

export const CAMERA_KEYFRAMES = SHOTS.map((s) => ({
  t: s.t0,
  pos: s.cam.pos,
  target: s.cam.target,
  fov: s.cam.fov,
  roll: s.cam.roll || 0,
})).concat([{ t: DURATION, pos: [0.0, 0.6, 11.4], target: [0.0, 0.0, 0.0], fov: 44, roll: 0 }]);

/**
 * 3-Question Peer-Level Interactive Quiz grounded in arXiv:2510.12798v1.
 */
export const QUIZ_DATA = [
  {
    id: 'q1',
    question: {
      'zh-CN': '1. Rex-Omni 为什么复用 Qwen2.5-VL-3B 词表末尾 1,000 个 token，而不是沿用绝对像素数字字符？',
      en: '1. Why does Rex-Omni repurpose the final 1,000 vocab tokens instead of predicting raw absolute pixel digits?',
    },
    options: [
      {
        'zh-CN': 'A. 把坐标收束在 0–999 有界分类空间，且单框从 15 个原子 token 压缩至 4 个（零新增参数）',
        en: 'A. Bounds coordinates to 1,000 classes and shrinks each box from 15 atomic tokens to 4 with zero extra params',
      },
      {
        'zh-CN': 'B. 因为 Qwen2.5-VL 无法输出阿拉伯数字字符',
        en: 'B. Because Qwen2.5-VL cannot tokenize Arabic digits',
      },
      {
        'zh-CN': 'C. 为了在推理时完全取代视觉编码器 ViT',
        en: 'C. To remove the Vision Transformer encoder during inference',
      },
    ],
    correct: 0,
    explain: {
      'zh-CN': '正确！依据原文 Sec. 2.1 & Table 17：专用相对坐标 token 既降低了 1,000 类空间映射难度，又把 COCO 平均输出从 SEED1.5-VL 的 148.8 tok/box 压缩到 7.6 tok/box，且零新增参数。',
      en: 'Correct! Per Sec. 2.1 & Table 17, 1,000 dedicated relative coordinate tokens bound classification difficulty and cut COCO output from 148.8 (SEED1.5-VL) to 7.6 tok/box with zero new parameters.',
    },
  },
  {
    id: 'q2',
    question: {
      'zh-CN': '2. Grounding 数据引擎在调用 DINO-X 标注前，为什么专门用 SpaCy 滤掉 "green lemon" 这类带形容词的短语？',
      en: '2. Why does the Grounding Data Engine use SpaCy to filter out adjective phrases like "green lemon" before running DINO-X?',
    },
    options: [
      {
        'zh-CN': 'A. 为了减少 SpaCy 分词耗时',
        en: 'A. To reduce SpaCy CPU runtime',
      },
      {
        'zh-CN': 'B. 传统开放词表检测器难懂细粒度修饰词，输入 "green lemon" 会把黄柠檬也错框进来引入脏标签',
        en: 'B. Open-set detectors struggle with modifiers and would box yellow lemons too, injecting noisy labels',
      },
      {
        'zh-CN': 'C. 因为 Rex-Omni 训练时不支持颜色词汇',
        en: 'C. Because Rex-Omni does not support color words during training',
      },
    ],
    correct: 1,
    explain: {
      'zh-CN': '正确！依据原文 Sec. 3.2.1：当前 grounding 检测器对颜色/属性修饰理解较浅，保留形容词会导致严重误标；剔除修饰词只标干净名词，复杂语义指代则交给 Referring 引擎（Molmo + SAM）负责。',
      en: 'Correct! Per Sec. 3.2.1, open-vocabulary grounders often ignore modifiers and box every instance of the base noun; rich attribute referring is delegated to the Molmo + SAM Referring Engine.',
    },
  },
  {
    id: 'q3',
    question: {
      'zh-CN': '3. Table 15 消融显示，在框数匹配的样本上 GRPO 相比 SFT 的 COCO F1@mIoU 只涨了 +0.5（63.0→63.5）。这说明 GRPO 真正的贡献是什么？',
      en: '3. Table 15 shows GRPO only improves count-matched COCO F1@mIoU by +0.5 (63.0→63.5) over SFT. What is GRPO’s primary contribution?',
    },
    options: [
      {
        'zh-CN': 'A. 说明 GRPO 几乎没有作用，Dense200 提升来自随机噪声',
        en: 'A. GRPO has almost no effect; Dense200 gains are random noise',
      },
      {
        'zh-CN': 'B. 大幅提升了 ViT 图像输入分辨率',
        en: 'B. It significantly increases ViT input resolution',
      },
      {
        'zh-CN': 'C. SFT 已有精准定位底子，GRPO 核心贡献是行为纠偏——根治复读重影（15.3%→0.1%）与 >95% 巨框（20.5%→3.5%）',
        en: 'C. SFT already learned localization precision; GRPO enforces behavioral discipline—eliminating duplicates (15.3%→0.1%) and >95% giant boxes (20.5%→3.5%)',
      },
    ],
    correct: 2,
    explain: {
      'zh-CN': '正确！依据原文 Sec. 6.1.2–6.1.3（Tables 13–15）：SFT 因 Teacher Forcing 缺乏输出数量自律，GRPO 仅用 66K 样本就彻底清除了复读与吞屏巨框，把 Dense200 F1@0.5 从 60.2 拉升至 78.4。',
      en: 'Correct! Per Sec. 6.1.2–6.1.3 (Tables 13–15), SFT suffers from teacher-forcing behavioral collapse; GRPO fixes duplication and large-box collapse with just 66K samples, lifting Dense200 F1@0.5 from 60.2 to 78.4.',
    },
  },
];

export const SOUND_MARKS = [
  { t: 0.4, type: 'type', freq: 580, pan: -0.1 },
  { t: 1.4, type: 'type', freq: 620, pan: 0.1 },
  { t: 2.5, type: 'type', freq: 660, pan: -0.05 },
  { t: 4.2, type: 'chime', freq: 440, pan: 0 },
  { t: 6.2, type: 'laser', freq: 520, pan: -0.4 },
  { t: 12.2, type: 'glitch', freq: 190, pan: 0.4 },
  { t: 14.0, type: 'collapse', freq: 480, pan: 0 },
  { t: 18.4, type: 'alarm', freq: 150, pan: 0 },
  { t: 25.2, type: 'sweep', freq: 440, pan: 0 },
  { t: 34.8, type: 'collapse', freq: 560, pan: 0 },
  { t: 38.4, type: 'laser', freq: 720, pan: 0.3 },
  { t: 50.3, type: 'laser', freq: 660, pan: -0.3 },
  { t: 56.3, type: 'laser', freq: 740, pan: 0 },
  { t: 63.3, type: 'laser', freq: 820, pan: 0.3 },
  { t: 70.3, type: 'chime', freq: 587, pan: 0 },
  { t: 77.4, type: 'filter', freq: 400, pan: -0.3 },
  { t: 84.4, type: 'chime', freq: 493, pan: 0.3 },
  { t: 91.4, type: 'chime', freq: 554, pan: -0.2 },
  { t: 104.4, type: 'chime', freq: 440, pan: 0 },
  { t: 111.5, type: 'glitch', freq: 160, pan: 0 },
  { t: 118.2, type: 'glitch', freq: 130, pan: -0.3 },
  { t: 124.3, type: 'alarm', freq: 105, pan: 0 },
  { t: 130.3, type: 'split', freq: 310, pan: 0 },
  { t: 137.4, type: 'sweep', freq: 460, pan: 0 },
  { t: 145.5, type: 'purge', freq: 523.25, pan: 0 },
  { t: 157.4, type: 'chime', freq: 659.25, pan: -0.2 },
  { t: 164.4, type: 'chime', freq: 587.33, pan: 0.2 },
  { t: 170.3, type: 'chime', freq: 523.25, pan: 0 },
  { t: 175.4, type: 'finale', freq: 261.63, pan: 0 },
];

export function getShotIndex(t) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    if (t >= SHOTS[i].t0) return i;
  }
  return 0;
}

export function getActIndex(t) {
  return SHOTS[getShotIndex(t)].ch;
}

export function formatTimecode(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
