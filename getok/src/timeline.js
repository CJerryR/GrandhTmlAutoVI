/**
 * GETok v7.0 — PaperSkill Peer-Grade Interactive 3D Explainer (160.0s / 2:40)
 * Tone: Senior researcher / lab-meeting walkthrough — precise technical Chinese,
 * zero forced folk translations, zero telegraphic fragments, strict causal flow.
 * Grounded in GETok: Grounding Everything in Tokens (arXiv:2512.10554v1).
 */

export const TOTAL_DURATION = 160.0;

/** 12 visual chapters grouped under GETok's 5-Act core-contradiction arc (de-templated titles) */
export const GETOK_CHAPTERS = [
  { t: 0.0, num: '01', actGroup: 'I', zhName: '1D 坐标的拓扑失效', enName: '1D Serialization Failure' },
  { t: 13.5, num: '02', actGroup: 'II', zhName: '原生 2D 空间词表', enName: 'Native 2D Spatial Vocab' },
  { t: 25.0, num: '03', actGroup: 'II', zhName: 'Resize 与 2D 拓扑激活', enName: 'Resize & 2D Attention' },
  { t: 38.0, num: '04', actGroup: 'II', zhName: '贪心掩码稀疏压缩', enName: 'Greedy Mask Compression' },
  { t: 51.0, num: '05', actGroup: 'III', zhName: '词表瓶颈与形态学分区', enName: 'Vocab Bottleneck & Pools' },
  { t: 65.5, num: '06', actGroup: 'III', zhName: 'Offset 与 Delete 精修', enName: 'Offset + Delete Climax' },
  { t: 85.0, num: '07', actGroup: 'IV', zhName: '多目标与双向泛化', enName: 'Multi-Task Generalization' },
  { t: 96.0, num: '08', actGroup: 'IV', zhName: '低熵 2D 地形上的 GRPO', enName: 'Geometry-Aware GRPO' },
  { t: 113.0, num: '09', actGroup: 'IV', zhName: '两阶段奖励消融', enName: 'Reward Ablations' },
  { t: 121.0, num: '10', actGroup: 'V', zhName: '无掩码解码器登顶基准', enName: 'SOTA Benchmarks' },
  { t: 131.0, num: '11', actGroup: 'V', zhName: '真实城市场景多几何落地', enName: 'Real Urban Driving' },
  { t: 143.0, num: '12', actGroup: 'V', zhName: '即插即用解码器与复盘', enName: 'Plug-and-Play & Recap' },
];

/**
 * 36 causally connected, peer-grade narration beats (zh-CN / en)
 * - Keeps standard terms: token, MLLM, IoU, SFT, GRPO, SAM/SAM2, grid token, offset token, <DELETE>
 * - Eliminates telegraphic fragments & template questions
 * - Preserves exact paper sections, tables, figures, equations, and metrics
 */
export const BEATS = [
  // === Act I: 1D 序列化瓶颈 (0.0 – 13.5s) ===
  {
    t0: 0.0, t1: 3.5, act: 0, pacing: 'FAST',
    zh: '在 840×840 图像上同时定位三个目标，传统 1D 文本坐标需要串联 36 个 token。',
    en: 'Locating three objects on an 840×840 image requires 36 sequential text tokens.',
    formula: 'Sec. A.2 · 3 boxes = 36 text tokens',
  },
  {
    t0: 3.5, t1: 7.5, act: 0, pacing: 'BUILD',
    zh: '即便单 token 准确率达到 98%，连续预测 36 步后的格式有效率也会指数衰减至 48.3%。',
    en: 'Even at 98% per-token accuracy, sequence validity decays exponentially to 48.3% over 36 tokens.',
    formula: 'Sec. A.2 · <i>P</i>(valid) = 0.98<sup>36</sup> &asymp; <b>48.3%</b>',
  },
  {
    t0: 7.5, t1: 13.5, act: 0, pacing: 'HOLD',
    zh: '更致命的是目标函数失配：把 "124" 首位错判为 "7" 在 cross-entropy 上只差一个 token，预测框却在图像上跳变 600px。',
    en: 'Worse, flipping "124" to "724" is a single-token cross-entropy error yet causes a 600px spatial jump.',
    formula: 'Sec. 1 & A.2 · "124" &rarr; "724" (&Delta;x = <b>+600px</b>)',
  },

  // === Act II: 原生 2D 空间词表与稀疏编码 (13.5 – 51.0s) ===
  {
    t0: 13.5, t1: 17.0, act: 1, pacing: 'FAST',
    zh: '对比纯词表级方案，1D 文本（92.9）与 1D bin token（92.3）都割裂了二维邻接关系，而 2D grid token 升至 93.0。',
    en: 'Among vocabulary-only schemes, 1D text (92.9) and 1D bin tokens (92.3) break 2D adjacency, whereas 2D grid tokens reach 93.0.',
    formula: 'Table 9 · Text 92.9 · Bin 92.3 · <b>Grid 93.0</b>',
  },
  {
    t0: 17.0, t1: 21.5, act: 1, pacing: 'BUILD',
    zh: 'GETok 保持 Qwen2.5-VL-7B 自回归架构不变，仅在词表末尾追加 32×32 个可学习 grid token 与 10 个精修 token。',
    en: 'Without altering Qwen2.5-VL-7B, GETok appends 32×32 learnable grid tokens and 10 refinement tokens to the vocabulary.',
    formula: 'Sec. 3.1 · <i>V</i> = <i>V</i><sub>LLM</sub> &cup; <i>T</i><sub>grid</sub>(1024) &cup; <i>T</i><sub>offset</sub>(10)',
  },
  {
    t0: 21.5, t1: 25.0, act: 1, pacing: 'FAST',
    zh: '这 1,024 个 grid token 直接对应图像平面上的均匀 2D 空间锚点，让模型以原生词元表达二维位置。',
    en: 'These 1,024 grid tokens map directly to uniform 2D anchors over the image plane as native spatial pronouns.',
    formula: 'Sec. 3.1 · &lt;grid<sub>0,0</sub>&gt; &hellip; &lt;grid<sub>31,31</sub>&gt;',
  },
  {
    t0: 25.0, t1: 29.5, act: 2, pacing: 'BUILD',
    zh: '在预处理消融中，Padding 灰边稀释有效区域（85.9）、Center Crop 会截断边缘目标（86.2），直接 Resize 取得最高的 87.4。',
    en: 'In preprocessing ablations, Padding wastes area (85.9) and Center Crop clips peripheral targets (86.2); simple Resize peaks at 87.4.',
    formula: 'Table 10 (RefCOCOg) · Pad 85.9 · Crop 86.2 · <b>Resize 87.4</b>',
  },
  {
    t0: 29.5, t1: 34.0, act: 2, pacing: 'BUILD',
    zh: '聚合位置 token 与图像 patch 的注意力图可以看到，1D 方案响应零散，而 grid token 会沿目标轮廓形成平滑局部激活。',
    en: 'Aggregating location-to-patch attention shows fragmented 1D responses versus smooth, contour-aligned 2D grid activations.',
    formula: 'Fig. 9 · Topology-Aligned 2D Spatial Attention',
  },
  {
    t0: 34.0, t1: 38.0, act: 2, pacing: 'BUILD',
    zh: '不过对于镂空自行车这类凹形目标，矩形框会混入大量背景像素，因此需要将稠密掩码转换为稀疏 grid token 序列。',
    en: 'For hollow concave objects like this bicycle, bounding boxes include mostly background, requiring sparse mask-to-token conversion.',
    formula: 'Sec. 3.2.1 · Sparse Geometry for Dense Masks',
  },
  {
    t0: 38.0, t1: 42.0, act: 3, pacing: 'BUILD',
    zh: 'GETok 以 32×32 网格点提示冻结的 SAM，零训练生成候选掩码池，每个候选掩码唯一关联回对应的 grid token。',
    en: 'GETok prompts frozen SAM with 32×32 grid points to generate candidate masks without extra training, mapping each mask to its anchor.',
    formula: 'Sec. 3.2.1 & Fig. 5 · SAM(<i>I</i>, <i>n</i><sup>2</sup>) &rarr; {<b>M</b><sub>1</sub> &hellip; <b>M</b><sub>K</sub>}',
  },
  {
    t0: 42.0, t1: 46.5, act: 3, pacing: 'BUILD',
    zh: '随后按与真值掩码的 IoU 降序排列并贪心求并：只有让并集 IoU 严格提升的候选才保留，冗余重叠直接剔除。',
    en: 'Proposals are sorted by descending IoU and merged greedily: only masks that strictly improve union IoU are kept.',
    formula: 'Eq. (1) · min ||<b>&pi;</b>||<sub>0</sub> s.t. IoU(<b>M</b><sub>gt</sub>, &cup;<b>M</b><sub>&theta;(k)</sub>) &ge; &tau;',
  },
  {
    t0: 46.5, t1: 51.0, act: 3, pacing: 'BUILD',
    zh: '这套免训练贪心算法将复杂掩码平均压缩至 8.7 个 grid token，明显短于 64×64 网格所需的 14.6 个 token。',
    en: 'This training-free greedy conversion compresses dense masks to 8.7 tokens on average, versus 14.6 at 64×64 resolution.',
    formula: 'Table 3 · 32&times;32: <b>8.7</b> tok/mask vs 64&times;64: 14.6',
  },

  // === Act III: 词表爆炸与 Propose-and-Refine 精修 (51.0 – 85.0s) ===
  {
    t0: 51.0, t1: 55.0, act: 4, pacing: 'BUILD',
    zh: '然而聚焦到细窄轮胎边缘就会暴露 32×32 的离散量化误差，粗网格中心难以精准贴合细微轮廓。',
    en: 'Zooming into the thin tire rim reveals 32×32 quantization error, where coarse cell centers miss fine boundaries.',
    formula: 'Sec. 1 & 4.3 · Resolution vs Vocabulary Trade-off',
  },
  {
    t0: 55.0, t1: 59.5, act: 4, pacing: 'BUILD',
    zh: '若直接把网格翻倍到 64×64，新增词表会按平方级暴涨 3,072 个槽位，同时拖长解码序列并增加优化负担。',
    en: 'Doubling the grid to 64×64 inflates the vocabulary quadratically by 3,072 extra slots and lengthens mask sequences.',
    formula: 'Sec. 1 · 64<sup>2</sup> &minus; 32<sup>2</sup> = <b>+3,072</b> vocab slots',
  },
  {
    t0: 59.5, t1: 65.5, act: 4, pacing: 'HOLD',
    zh: '为此，GETok 用形态学侵蚀 E、膨胀环带 D 与边界窄带 B 将锚点划入四类区域，引导第一轮粗提案聚焦边界样本。',
    en: 'GETok applies morphological erosion E, dilation ring D, and boundary ribbon B to partition anchors into four supervision pools.',
    formula: 'Sec. 3.2.2 Eq. (2)–(5) · Inside(<b>E</b>) / Ring(<b>D</b>) / Hard-Del(<b>B</b>) / Far',
  },
  {
    t0: 65.5, t1: 69.5, act: 5, pacing: 'BUILD',
    zh: '在第二轮精修阶段，模型只需额外引入 9 个 3×3 方向位移 offset token 与 1 个 <DELETE> token，即可完成由粗到精的纠偏。',
    en: 'In stage two, adding only nine 3×3 displacement offset tokens plus one <DELETE> token enables coarse-to-fine self-correction.',
    formula: 'Sec. 3.1 · <i>T</i><sub>offset</sub> = {&lt;OFF<sub>&delta;u,&delta;v</sub>&gt;} &cup; {&lt;DELETE&gt;}',
  },
  {
    t0: 69.5, t1: 74.0, act: 5, pacing: 'HOLD',
    zh: '位于 Inside 区的 4 个锚点输出 <OFF_0,0> 保持稳态，而 Ring 区的边界锚点经 3×3 邻域探测后由 offset 向量拉回轮胎内部。',
    en: 'Interior anchors hold steady via <OFF_0,0>, while Ring anchors probe their 3×3 neighborhood and shift onto the tire via offset vectors.',
    formula: 'Fig. 7 & 16 · Step <i>s<sub>x</sub></i>=W/64, <i>s<sub>y</sub></i>=H/64',
  },
  {
    t0: 74.0, t1: 78.0, act: 5, pacing: 'BUILD',
    zh: '对于 3×3 邻域内无前景交集的 Far 与 Hard-Delete 误检点，模型直接触发 <DELETE> 将其剔除，避免噪声放大掩码误差。',
    en: 'When an anchor’s 3×3 neighborhood misses the mask entirely, <DELETE> purges the false positive before mask decoding.',
    formula: 'Alg. 1 & Eq. (13) · <i>N</i><sub>3&times;3</sub> &cap; <b>M</b> = &empty; &rarr; &lt;DELETE&gt;',
  },
  {
    t0: 78.0, t1: 85.0, act: 5, pacing: 'HOLD',
    zh: '仅增 10 个 token 便让 32×32 网格达到 64×64 等效精度并省下 3,072 个词表位，REC 与 RES 同步升至 72.6 与 68.2。',
    en: 'With only +10 tokens, 32×32 reaches 64×64 effective precision, saving 3,072 vocab slots and lifting REC to 72.6 and RES to 68.2.',
    formula: 'Table 3 · REC 70.9&rarr;<b>72.6</b> · RES 67.2&rarr;<b>68.2</b> · Avg 9.2 tok',
  },

  // === Act IV: 低熵 2D 动作空间与自改进 GRPO (85.0 – 121.0s) ===
  {
    t0: 85.0, t1: 89.0, act: 6, pacing: 'BUILD',
    zh: '同一套 2D 词表天然支持多实例扩展，在 gRefCOCO 多目标分割上无需专用掩码解码器即达到 69.0 cIoU。',
    en: 'The same 2D lexicon scales naturally to multi-instance gRefCOCO segmentation, reaching 69.0 cIoU without a mask decoder.',
    formula: 'Table 7 (gRES) · GETok-RL <b>69.0</b> cIoU (SOTA)',
  },
  {
    t0: 89.0, t1: 92.5, act: 6, pacing: 'FAST',
    zh: '该表示同样支持双向输入：将目标区域的 grid token 喂回 MLLM 进行区域描述，在 RefCOCOg 上取得 110.5 CIDEr。',
    en: 'Spatial tokens also work as inputs: feeding region grid tokens back into the MLLM achieves 110.5 CIDEr on RefCOCOg.',
    formula: 'Table 6 (Captioning) · RefCOCOg CIDEr <b>110.5</b>',
  },
  {
    t0: 92.5, t1: 96.0, act: 6, pacing: 'FAST',
    zh: '在密集目标指点任务中，每个目标只需单个 grid token 而非多字符坐标串，在 HumanRef 上达到 70.7 F1。',
    en: 'For dense object pointing, a single grid token replaces multi-character coordinates, reaching 70.7 F1 on HumanRef.',
    formula: 'Table 8 (Pointing) · HumanRef <b>70.7</b> vs Qwen2.5-VL 65.1',
  },
  {
    t0: 96.0, t1: 100.0, act: 7, pacing: 'BUILD',
    zh: '进一步引入强化学习时，1D 文本坐标的微小 token 变动会引发剧烈空间跳变，使奖励地形布满高熵尖刺断崖。',
    en: 'Under reinforcement learning, tiny 1D token edits trigger abrupt spatial jumps, producing jagged, high-entropy reward cliffs.',
    formula: 'Sec. A.2 & Fig. 10 · 1D Text Reward Instability',
  },
  {
    t0: 100.0, t1: 104.0, act: 7, pacing: 'BUILD',
    zh: '相比之下，GETok 的 2D 网格将 token 偏移平滑映射到局部空间位移，构成了低熵、连续可探索的奖励地形。',
    en: 'In contrast, GETok’s 2D lattice maps token shifts smoothly to local spatial motion, forming a low-entropy reward landscape.',
    formula: 'Sec. 3.3 & Fig. 10 · Smooth 2D Policy Landscape',
  },
  {
    t0: 104.0, t1: 107.5, act: 7, pacing: 'FAST',
    zh: '第一阶段 GRPO 每 prompt 采样 8 条轨迹（KL=1e-2），通过饱和项与线性惩罚约束语义关键点的命中率与空间分布。',
    en: 'Stage-1 GRPO samples G=8 rollouts per prompt (KL=1e-2), balancing point hit ratio and spatial spread via saturation and linear penalties.',
    formula: 'Eq. (10)–(12) · <i>S</i>(<i>m<sub>p</sub></i>)=1&minus;e<sup>&minus;m<sub>p</sub>/5</sup> &minus; 0.02<i>m<sub>p</sub></i>',
  },
  {
    t0: 107.5, t1: 113.0, act: 7, pacing: 'HOLD',
    zh: '第二阶段精修仅需 200 步且无需 <think> 推理，以三值点奖励（+1 移入/稳态/有效删除，−1 移出）将 RES 均值推至 72.7。',
    en: 'Stage-2 refinement needs only 200 steps without <think>, using ternary point rewards ({−1, 0, +1}) to boost RES Avg to 72.7.',
    formula: 'Table 1 & Eq. (13) · GETok-R1 <b>72.7</b> (<b>+4.5%</b> over SFT)',
  },
  {
    t0: 113.0, t1: 117.5, act: 8, pacing: 'BUILD',
    zh: '奖励消融显示三项缺一不可：去掉 Box 奖励点云发散（57.2），去掉语义关键点奖励则退化扎堆（58.6），完整版达 60.1。',
    en: 'Grid reward ablations confirm all terms matter: removing Box scatters points (57.2), removing Sem-Points clumps them (58.6), Full hits 60.1.',
    formula: 'Table 11 (ReasonSeg) · 57.2 &rarr; 58.6 &rarr; <b>60.1</b>',
  },
  {
    t0: 117.5, t1: 121.0, act: 8, pacing: 'FAST',
    zh: '在精修阶段叠加点精修、框增益与掩码 IoU 增益三项奖励后，ReasonSeg 进一步提升至 62.8。',
    en: 'Stacking point refinement, box gain, and mask IoU gain rewards in stage two lifts ReasonSeg further to 62.8.',
    formula: 'Table 11 (Offset) · 60.5 &rarr; 61.2 &rarr; <b>62.8</b>',
  },

  // === Act V: 基准验证、驾驶落地与即插即用边界 (121.0 – 160.0s) ===
  {
    t0: 121.0, t1: 126.5, act: 9, pacing: 'HOLD',
    zh: '在不训练专用掩码解码器的前提下，GETok-R1 以 72.7 RES 均值超越 LISA（64.2）、Qwen2.5-VL（65.7）与 VisionReasoner（70.7）。',
    en: 'Without training a mask decoder, GETok-R1 achieves 72.7 RES Avg, outperforming LISA (64.2), Qwen2.5-VL (65.7), and VisionReasoner (70.7).',
    formula: 'Table 1 · GETok-R1 <b>72.7</b> SOTA (No Mask Decoder)',
  },
  {
    t0: 126.5, t1: 131.0, act: 9, pacing: 'BUILD',
    zh: '在更严苛的 REC Acc@0.8 指标下，offset 精修的细粒度优势进一步放大，达到 74.4（较 Qwen2.5-VL 基线 69.3 提升 5.1%）。',
    en: 'Under strict REC Acc@0.8, offset refinement widens the margin to 74.4 — a +5.1% gain over the Qwen2.5-VL baseline (69.3).',
    formula: 'Table 2 (Acc@0.8) · Qwen 69.3 &rarr; <b>74.4 (+5.1%)</b>',
  },
  {
    t0: 131.0, t1: 135.0, act: 10, pacing: 'BUILD',
    zh: '在自建真实城市驾驶数据集（1,988 训练 / 980 测试样本）中，GETok 用同一词表统一混合折线、框与关键点标注。',
    en: 'On a real urban driving dataset (1,988 train / 980 test samples), GETok unifies polylines, boxes, and keypoints in one lexicon.',
    formula: 'Sec. 4.4 & App. B · 1,988 Train / 980 Test Scenes',
  },
  {
    t0: 135.0, t1: 139.0, act: 10, pacing: 'BUILD',
    zh: '将连续车道线回归转为离散网格选点后，弯道折线检测 F1 从 0.48 提至 0.58，其中 Recall 显著提升 18%。',
    en: 'Casting lane regression as discrete grid selection raises curved lane polyline F1 from 0.48 to 0.58 with +18% Recall.',
    formula: 'Table 5 · Lane F1 0.48&rarr;<b>0.58</b> (Recall <b>+18%</b>)',
  },
  {
    t0: 139.0, t1: 143.0, act: 10, pacing: 'BUILD',
    zh: '同时静态障碍物分类准确率升至 89.64%（+7.95%），交通标志颜色识别从 71.43% 跃升至 83.67%（+12.24%）。',
    en: 'Static obstacle classification reaches 89.64% (+7.95%), while traffic sign color recognition climbs from 71.43% to 83.67% (+12.24%).',
    formula: 'Table 4 · Obstacle <b>89.64%</b> · Sign Color <b>83.67%</b>',
  },
  {
    t0: 143.0, t1: 147.5, act: 11, pacing: 'BUILD',
    zh: '工程边界上，GETok 将空间推理词表与外置分割解码器完全解耦，推理时无需修改或重训 MLLM 主干即可替换解码器。',
    en: 'Architecturally, GETok decouples spatial tokens from the external segmenter, allowing zero-retraining decoder upgrades at inference.',
    formula: 'Sec. A.2 · Decoupled Plug-and-Play Decoder',
  },
  {
    t0: 147.5, t1: 153.5, act: 11, pacing: 'HOLD',
    zh: '直接将推理期 SAM 替换为 SAM2，零重训即可在 refCOCO val 上再获 +0.8% cIoU 增益，而耦合解码器方案必须全量重训。',
    en: 'Swapping SAM for SAM2 at inference adds +0.8% cIoU on refCOCO val with zero retraining, unlike coupled decoder architectures.',
    formula: 'Sec. A.2 · SAM &rarr; SAM2 Zero-Shot: <b>+0.8% cIoU</b>',
  },
  {
    t0: 153.5, t1: 160.0, act: 11, pacing: 'HOLD',
    zh: '不改自回归架构，仅靠 2D grid token 与 10 个 offset/delete token，GETok 建立了面向多模态大模型的原生二维空间表示。',
    en: 'With an unchanged autoregressive Transformer, 2D grid tokens plus 10 offset/delete tokens establish native 2D spatial reasoning.',
    formula: 'arXiv:2512.10554v1 · SJTU & Huawei Noah’s Ark Lab',
  },
];

/** 3-Question Finale Self-Check Quiz (PaperSkill Section 6 requirement) */
export const QUIZ_ITEMS = [
  {
    qZh: '1. 相比直接把网格升到 64×64，GETok 用「32×32 + 10 个 offset/delete token」的核心收益是什么？',
    qEn: '1. Why does GETok use 32×32 + 10 offset/delete tokens instead of a 64×64 grid?',
    optionsZh: [
      'A. 省下 3,072 个词表位，同时保持更短的掩码序列（9.2 vs 14.6）并取得更高的 REC/RES',
      'B. 减少视觉编码器 ViT 的图像输入分辨率以降低显存',
      'C. 免去了所有 SFT 训练步骤，完全依靠零样本推理',
    ],
    optionsEn: [
      'A. Saves 3,072 vocab slots, keeps sequences shorter (9.2 vs 14.6), and achieves higher REC/RES',
      'B. Reduces ViT image input resolution to cut VRAM',
      'C. Eliminates SFT entirely in favor of zero-shot inference',
    ],
    answer: 0,
    explainZh: '正确！Table 3 表明 32×32 + offset 仅需平均 9.2 token/mask（64×64 为 14.6），省下 64²−32²=3,072 个词表位且 REC(72.6) 与 RES(68.2) 全面超过 64×64。',
    explainEn: 'Correct! Table 3 shows 32×32 + offset averages 9.2 tok/mask (vs 14.6), saves 3,072 vocab slots, and beats 64×64 on both REC (72.6) and RES (68.2).',
  },
  {
    qZh: '2. 为什么 GETok 在 Stage-2 GRPO 的 offset 精修阶段主动省略了 <think> 推理链？',
    qEn: '2. Why does Stage-2 GRPO offset refinement omit the <think> reasoning preamble?',
    optionsZh: [
      'A. Qwen2.5-VL-7B 架构不支持在第二轮对话生成 <think> 标签',
      'B. 消融显示加或不加 <think> 仅差 0.1% gIoU，且模型只会复读第一轮语义而非解释点位微调',
      'C. 加上 <think> 会导致 SAM 掩码解码器无法解析坐标',
    ],
    optionsEn: [
      'A. Qwen2.5-VL-7B cannot emit <think> in multi-turn dialogues',
      'B. Ablation shows only 0.1% gIoU gap, and the model merely repeats Stage-1 text instead of explaining point shifts',
      'C. Adding <think> breaks SAM mask decoding',
    ],
    answer: 1,
    explainZh: '正确！Sec. A.3 消融实验证实精修阶段保留与省略 <think> 的 gIoU 差异仅 0.1%，且模型很少输出有意义的点位微调解释，省略后仅需 200 步即可高效收敛。',
    explainEn: 'Correct! Sec. A.3 shows only a 0.1% gIoU gap; omitting <think> avoids repetitive verbalization and converges cleanly in 200 steps.',
  },
  {
    qZh: '3. 推理阶段将 SAM 替换为 SAM2 时，为什么 GETok 无需重新训练即可获得 +0.8% cIoU？',
    qEn: '3. Why does swapping SAM for SAM2 add +0.8% cIoU with zero retraining in GETok?',
    optionsZh: [
      'A. 因为 SAM2 的权重与 Qwen2.5-VL 完全共享',
      'B. 因为 GETok 输出的是与解码器解耦的离散 2D 空间锚点 token，解码器为即插即用外置模块',
      'C. 因为 GETok 在训练时已经同时蒸馏了 SAM2 的掩码特征',
    ],
    optionsEn: [
      'A. SAM2 shares weights with Qwen2.5-VL',
      'B. GETok outputs discrete 2D anchor tokens decoupled from an external plug-and-play mask decoder',
      'C. GETok distilled SAM2 features during SFT',
    ],
    answer: 1,
    explainZh: '正确！Sec. A.2 指出 GETok 不像 LISA 那样依赖耦合的隐状态掩码解码头，而是直接输出离散 2D 坐标点提示，因此解码器可随时无痛升级。',
    explainEn: 'Correct! Per Sec. A.2, GETok outputs discrete spatial prompts rather than coupled mask embeddings (like LISA), enabling zero-retraining decoder swaps.',
  },
];

export const CAMERA_KEYFRAMES = [
  // Ch 01 (0 - 13.5s): Establishing -> Push -> Dutch Tilt HOLD on "1"->"7"
  { t: 0.0, pos: [0.4, 0.35, 12.2], lookAt: [0.0, 0.0, 0.0], fov: 40, roll: 0.0, ease: 'smooth' },
  { t: 5.5, pos: [1.1, 0.25, 10.6], lookAt: [0.0, 0.0, 0.0], fov: 38, roll: 0.02, ease: 'smooth' },
  { t: 7.7, pos: [-1.4, 0.2, 9.2], lookAt: [0.7, 0.1, 0.0], fov: 35, roll: 0.135, ease: 'whip' },
  { t: 13.5, pos: [-1.55, 0.18, 9.0], lookAt: [0.75, 0.1, 0.0], fov: 34.5, roll: 0.125, ease: 'hold' },

  // Ch 02 (13.5 - 25.0s)
  { t: 14.0, pos: [0.0, 1.3, 11.4], lookAt: [0.0, 0.4, 0.0], fov: 44, roll: 0.0, ease: 'whip' },
  { t: 17.4, pos: [2.6, 2.2, 9.2], lookAt: [0.2, 0.7, 0.0], fov: 38, roll: 0.0, ease: 'whip' },
  { t: 21.5, pos: [1.2, 2.6, 9.0], lookAt: [0.0, 0.5, 0.0], fov: 39, roll: 0.0, ease: 'smooth' },
  { t: 25.0, pos: [0.0, 6.2, 8.8], lookAt: [0.0, -0.1, 0.0], fov: 43, roll: 0.0, ease: 'smooth' },

  // Ch 03 (25.0 - 38.0s)
  { t: 25.5, pos: [0.0, 7.6, 4.2], lookAt: [0.0, 0.0, 0.0], fov: 40, roll: 0.0, ease: 'whip' },
  { t: 29.8, pos: [2.4, 5.2, 7.6], lookAt: [0.2, 0.0, 0.0], fov: 39, roll: 0.0, ease: 'smooth' },
  { t: 34.2, pos: [-1.6, 4.2, 7.0], lookAt: [0.0, 0.0, 0.0], fov: 35, roll: -0.055, ease: 'whip' },
  { t: 38.0, pos: [-1.75, 4.1, 6.85], lookAt: [0.0, 0.0, 0.0], fov: 35, roll: -0.05, ease: 'hold' },

  // Ch 04 (38.0 - 51.0s)
  { t: 38.5, pos: [-3.4, 4.5, 8.2], lookAt: [0.0, 0.6, 0.0], fov: 41, roll: 0.0, ease: 'whip' },
  { t: 43.0, pos: [4.2, 4.2, 7.4], lookAt: [0.0, 0.7, 0.0], fov: 40, roll: 0.0, ease: 'smooth' },
  { t: 47.2, pos: [5.4, 3.8, -5.8], lookAt: [0.0, 0.5, 0.0], fov: 39, roll: 0.0, ease: 'smooth' },
  { t: 51.0, pos: [1.6, 3.2, 6.4], lookAt: [0.3, 0.0, 0.1], fov: 38, roll: 0.0, ease: 'smooth' },

  // Ch 05 (51.0 - 65.5s): Macro Rim -> Dolly Zoom 64² Tower -> Morphology -> Ruby Hold
  { t: 51.5, pos: [1.2, 2.0, 4.4], lookAt: [0.5, 0.0, 0.1], fov: 34, roll: 0.0, ease: 'whip' },
  { t: 55.2, pos: [0.0, 3.4, 14.2], lookAt: [0.0, 1.4, 0.0], fov: 28, roll: 0.0, ease: 'whip' },
  { t: 59.2, pos: [0.0, 3.4, 7.6], lookAt: [0.0, 1.4, 0.0], fov: 54, roll: 0.055, ease: 'smooth', dollyZoom: true },
  { t: 60.0, pos: [1.6, 3.4, 6.2], lookAt: [0.1, 0.0, 0.0], fov: 39, roll: 0.0, ease: 'whip' },
  { t: 65.5, pos: [1.1, 2.3, 4.9], lookAt: [0.3, 0.0, 0.1], fov: 37, roll: 0.0, ease: 'hold' },

  // Ch 06 (65.5 - 85.0s, CLIMAX)
  { t: 66.0, pos: [0.7, 1.55, 3.8], lookAt: [0.45, 0.0, 0.08], fov: 33, roll: 0.0, ease: 'whip' },
  { t: 74.0, pos: [0.85, 1.48, 3.65], lookAt: [0.5, 0.0, 0.05], fov: 32, roll: 0.0, ease: 'hold' },
  { t: 76.6, pos: [-0.5, 2.0, 4.6], lookAt: [0.1, 0.0, 0.1], fov: 49, roll: -0.075, ease: 'smooth', dollyZoom: true },
  { t: 78.6, pos: [-0.2, 2.3, 5.2], lookAt: [0.05, 0.0, 0.05], fov: 37, roll: 0.0, ease: 'smooth' },
  { t: 85.0, pos: [0.0, 4.8, 8.8], lookAt: [0.0, 0.2, 0.0], fov: 43, roll: 0.0, ease: 'hold' },

  // Ch 07 (85.0 - 96.0s)
  { t: 85.5, pos: [0.0, 5.6, 8.6], lookAt: [0.0, 0.0, 0.0], fov: 42, roll: 0.0, ease: 'whip' },
  { t: 89.4, pos: [-2.6, 3.8, 8.2], lookAt: [0.0, 1.0, 0.0], fov: 41, roll: 0.0, ease: 'whip' },
  { t: 92.9, pos: [2.2, 5.2, 7.8], lookAt: [0.0, 0.0, 0.0], fov: 40, roll: 0.0, ease: 'whip' },
  { t: 96.0, pos: [2.0, 5.1, 7.65], lookAt: [0.0, 0.0, 0.0], fov: 40, roll: 0.0, ease: 'hold' },

  // Ch 08 (96.0 - 113.0s)
  { t: 96.5, pos: [-4.6, 4.8, 6.8], lookAt: [-2.9, 0.3, 0.0], fov: 44, roll: -0.085, ease: 'whip' },
  { t: 100.0, pos: [-5.2, 2.4, 5.4], lookAt: [-2.9, -0.4, 0.0], fov: 48, roll: -0.105, ease: 'smooth' },
  { t: 100.7, pos: [4.2, 4.6, 7.6], lookAt: [2.6, 0.6, 0.0], fov: 39, roll: 0.0, ease: 'whip' },
  { t: 107.5, pos: [3.2, 5.2, 7.8], lookAt: [2.4, 0.7, 0.0], fov: 39, roll: 0.0, ease: 'smooth' },
  { t: 113.0, pos: [2.9, 5.3, 8.0], lookAt: [2.4, 0.7, 0.0], fov: 38, roll: 0.0, ease: 'hold' },

  // Ch 09 (113.0 - 121.0s)
  { t: 113.5, pos: [-2.2, 2.6, 10.2], lookAt: [0.0, 0.9, 0.0], fov: 42, roll: 0.0, ease: 'whip' },
  { t: 121.0, pos: [2.4, 2.8, 9.6], lookAt: [0.0, 1.0, 0.0], fov: 39, roll: 0.0, ease: 'smooth' },

  // Ch 10 (121.0 - 131.0s)
  { t: 121.5, pos: [-1.8, 0.85, 10.2], lookAt: [0.5, 1.4, 0.0], fov: 36, roll: 0.0, ease: 'whip' },
  { t: 126.5, pos: [0.6, 1.0, 9.6], lookAt: [0.6, 1.5, 0.0], fov: 35, roll: 0.0, ease: 'hold' },
  { t: 131.0, pos: [2.0, 1.2, 9.4], lookAt: [0.4, 1.4, 0.0], fov: 36, roll: 0.0, ease: 'smooth' },

  // Ch 11 (131.0 - 143.0s)
  { t: 131.5, pos: [0.0, 1.5, 10.2], lookAt: [0.0, 0.4, -4.0], fov: 51, roll: 0.045, ease: 'whip' },
  { t: 137.0, pos: [-1.1, 1.6, 6.8], lookAt: [0.6, 0.45, -7.0], fov: 52, roll: 0.08, ease: 'smooth' },
  { t: 143.0, pos: [0.9, 2.1, 4.4], lookAt: [0.0, 0.5, -9.0], fov: 49, roll: -0.065, ease: 'smooth' },

  // Ch 12 (143.0 - 160.0s)
  { t: 143.5, pos: [1.6, 1.0, 8.6], lookAt: [0.0, 0.2, 0.0], fov: 37, roll: 0.0, ease: 'whip' },
  { t: 153.5, pos: [0.0, 0.6, 10.8], lookAt: [0.0, 0.15, 0.0], fov: 40, roll: 0.0, ease: 'smooth' },
  { t: 160.0, pos: [0.0, 0.35, 12.2], lookAt: [0.0, 0.15, 0.0], fov: 39, roll: 0.0, ease: 'hold' },
];

export const IMPACT_SHAKES = [
  { t: 7.75, duration: 0.55, intensity: 0.16, freq: 38, decay: 6.5, rollKick: 0.025 },
  { t: 58.4, duration: 0.65, intensity: 0.18, freq: 30, decay: 5.8, rollKick: -0.02 },
  { t: 75.2, duration: 0.65, intensity: 0.22, freq: 44, decay: 6.0, rollKick: 0.032 },
  { t: 76.6, duration: 0.65, intensity: 0.22, freq: 44, decay: 6.0, rollKick: -0.032 },
  { t: 149.2, duration: 0.35, intensity: 0.09, freq: 48, decay: 9.0, rollKick: 0.01 },
];

export const LOCALE_UI = {
  'zh-CN': {
    badge: 'ARXIV:2512.10554 · GETOK',
    autoplay: '播放',
    pause: '暂停',
    soundOn: '配乐开',
    soundOff: '静音',
    quizBtn: '自测',
    quizTitle: '核心机制自测（3 题）',
    quizClose: '返回动画',
    hint: '滚轮浏览 · 空格播放/暂停 · 右侧 12 幕直达',
    hud: [
      { stage: 'I · 1D 序列化瓶颈', m1k: '3-BOX VALID', m1v: '48.3%', m2k: 'TOKENS', m2v: '36 TOK', m3k: 'DIGIT FLIP', m3v: '+600 PX' },
      { stage: 'II · 原生 2D 词表', m1k: 'GRID TOKENS', m1v: '32 × 32', m2k: 'VS BIN/TXT', m2v: '93.0 TOP', m3k: 'ARCH MOD', m3v: 'ZERO' },
      { stage: 'II · Resize 与注意力', m1k: 'RESIZE', m1v: '87.4', m2k: 'PAD / CROP', m2v: '85.9 / 86.2', m3k: 'ATTENTION', m3v: 'SMOOTH 2D' },
      { stage: 'II · 贪心掩码压缩', m1k: 'TOK / MASK', m1v: '8.7 AVG', m2k: 'VS 64×64', m2v: '14.6 TOK', m3k: 'DECODER', m3v: 'FROZEN SAM' },
      { stage: 'III · 词表瓶颈与分区', m1k: '64² COST', m1v: '+3,072', m2k: '4 POOLS', m2v: 'E/D/B/FAR', m3k: 'PROPOSE', m3v: '8 ANCHORS' },
      { stage: 'III · OFFSET 精修', m1k: 'EFF. RES', m1v: '64 × 64', m2k: 'VOCAB SAVED', m2v: '3,072', m3k: 'ADDED', m3v: '+10 TOK' },
      { stage: 'IV · 多任务与双向', m1k: 'GRES CIOU', m1v: '69.0', m2k: 'CAPTION', m2v: '110.5 CIDEr', m3k: 'POINT F1', m3v: '70.7' },
      { stage: 'IV · 几何奖励 GRPO', m1k: 'RES AVG', m1v: '72.7', m2k: 'VS SFT', m2v: '+4.5%', m3k: 'STAGE-2', m3v: 'G=8 / 200' },
      { stage: 'IV · 奖励消融验证', m1k: 'GRID FULL', m1v: '60.1', m2k: 'OFFSET FULL', m2v: '62.8', m3k: 'NO <THINK>', m3v: 'Δ 0.1%' },
      { stage: 'V · 基准全面对比', m1k: 'REC@0.5', m1v: '90.3', m2k: 'REC@0.8', m2v: '74.4 (+5.1)', m3k: 'RES AVG', m3v: '72.7 SOTA' },
      { stage: 'V · 真实驾驶场景', m1k: 'LANE F1', m1v: '0.48→0.58', m2k: 'SIGN COLOR', m2v: '+12.24%', m3k: 'OBSTACLE', m3v: '89.64%' },
      { stage: 'V · 即插即用边界', m1k: 'SAM→SAM2', m1v: '+0.8%', m2k: 'RETRAIN', m2v: 'ZERO', m3k: 'BASE', m3v: 'QWEN2.5-VL' },
    ],
  },
  en: {
    badge: 'ARXIV:2512.10554 · GETOK',
    autoplay: 'PLAY',
    pause: 'PAUSE',
    soundOn: 'SCORE ON',
    soundOff: 'MUTED',
    quizBtn: 'QUIZ',
    quizTitle: 'Core Mechanism Self-Check (3 Qs)',
    quizClose: 'Back to Visuals',
    hint: 'SCROLL TO SCRUB · SPACE PLAY/PAUSE · 12 CHAPTERS',
    hud: [
      { stage: 'I · 1D BOTTLENECK', m1k: '3-BOX VALID', m1v: '48.3%', m2k: 'TOKENS', m2v: '36 TOK', m3k: 'DIGIT FLIP', m3v: '+600 PX' },
      { stage: 'II · 2D SPATIAL VOCAB', m1k: 'GRID TOKENS', m1v: '32 × 32', m2k: 'VS BIN/TXT', m2v: '93.0 TOP', m3k: 'ARCH MOD', m3v: 'ZERO' },
      { stage: 'II · RESIZE & ATTN', m1k: 'RESIZE', m1v: '87.4', m2k: 'PAD / CROP', m2v: '85.9 / 86.2', m3k: 'ATTENTION', m3v: 'SMOOTH 2D' },
      { stage: 'II · GREEDY MASK', m1k: 'TOK / MASK', m1v: '8.7 AVG', m2k: 'VS 64×64', m2v: '14.6 TOK', m3k: 'DECODER', m3v: 'FROZEN SAM' },
      { stage: 'III · VOCAB & POOLS', m1k: '64² COST', m1v: '+3,072', m2k: '4 POOLS', m2v: 'E/D/B/FAR', m3k: 'PROPOSE', m3v: '8 ANCHORS' },
      { stage: 'III · OFFSET REFINE', m1k: 'EFF. RES', m1v: '64 × 64', m2k: 'VOCAB SAVED', m2v: '3,072', m3k: 'ADDED', m3v: '+10 TOK' },
      { stage: 'IV · MULTI-TASK', m1k: 'GRES CIOU', m1v: '69.0', m2k: 'CAPTION', m2v: '110.5 CIDEr', m3k: 'POINT F1', m3v: '70.7' },
      { stage: 'IV · GEOMETRY GRPO', m1k: 'RES AVG', m1v: '72.7', m2k: 'VS SFT', m2v: '+4.5%', m3k: 'STAGE-2', m3v: 'G=8 / 200' },
      { stage: 'IV · ABLATIONS', m1k: 'GRID FULL', m1v: '60.1', m2k: 'OFFSET FULL', m2v: '62.8', m3k: 'NO <THINK>', m3v: 'Δ 0.1%' },
      { stage: 'V · BENCHMARKS', m1k: 'REC@0.5', m1v: '90.3', m2k: 'REC@0.8', m2v: '74.4 (+5.1)', m3k: 'RES AVG', m3v: '72.7 SOTA' },
      { stage: 'V · URBAN DRIVING', m1k: 'LANE F1', m1v: '0.48→0.58', m2k: 'SIGN COLOR', m2v: '+12.24%', m3k: 'OBSTACLE', m3v: '89.64%' },
      { stage: 'V · PLUG-AND-PLAY', m1k: 'SAM→SAM2', m1v: '+0.8%', m2k: 'RETRAIN', m2v: 'ZERO', m3k: 'BASE', m3v: 'QWEN2.5-VL' },
    ],
  },
};

export function getActIndex(t) {
  for (let i = GETOK_CHAPTERS.length - 1; i >= 0; i--) {
    if (t >= GETOK_CHAPTERS[i].t - 1e-4) return i;
  }
  return 0;
}

export function getBeat(t) {
  for (let i = BEATS.length - 1; i >= 0; i--) {
    if (t >= BEATS[i].t0 - 1e-4) return { beat: BEATS[i], index: i };
  }
  return { beat: BEATS[0], index: 0 };
}
