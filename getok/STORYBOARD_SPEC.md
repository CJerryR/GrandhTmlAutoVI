# GETok 电影级导演本（v8.0 · 视觉计算叙事 × 160s 12 幕 36 拍 × 三层交互配乐）

- **目标论文**：*Grounding Everything in Tokens for Multimodal Large Language Models (GETok)* — [arXiv:2512.10554](https://arxiv.org/abs/2512.10554) / [HTML 全文](https://arxiv.org/html/2512.10554v1)
- **作者机构**：上海交通大学 & 华为诺亚方舟实验室（基础模型 `Qwen2.5-VL-7B`，`840×840` 输入）
- **总片长**：**`160.0s`（2 分 40 秒）** · **5 幕核心矛盾主线 / 12 章节 / 36 拍锁步分镜**
- **v8.0 核心范式**：
  1. **MotionHarness 视觉计算层（`src/dom/DiegeticStage.js`）**：开场直接键入 `To MLLM:` 真实多模态指令 → 原地裂变为 36 个 DOM token 框并实时演算 `0.98^k` 衰减与 `"1"→"7"` 字符翻转 → 展开 `EMBEDDING LOOKUP` 16 维浮点热力向量矩阵 → 粉碎飞入 3D 空间晶格；底部字幕默认关闭（顶栏提供 `字幕关 / CC OFF` 随时开启），由画面中央动效 + 顶部量化遥测条撑起原理。
  2. **3D→2D 现场空间标注（`projectedAnchors`）**：将关键机制直接钉在对应 3D 物体上（三范式对比、词表拼接、1D/2D 注意力、冻结 SAM 透镜、形态学 E/D 带、`<OFF>/<DELETE>` 精修与剔除、GRPO 双地形），视线无需离开画面主体。
  3. **电影感运镜与强节奏（`src/math.js` + `src/timeline.js`）**：集成 Whip-Pan 甩镜（联动色差脉冲）、Dutch Tilt 倾斜构图、Hitchcock Dolly Zoom 变焦、Emphasis Hold 重点停顿（`HOLD` 拍稳住 1.5–2.5s）与 5 处确定性 Impact Shake 局部轴微震。
  4. **三层程序化 Web Audio（`src/audio/soundEngine.js`）**：16 组和弦关键帧 6 声部滑音 Pad + Sub + 立体声空气底噪 + 速度/进度响应的 5 声部五声音阶生成式旋律 + 复合拟音，统一经 2.8s 卷积混响、三抽头延迟、压缩器与 `tanh` 饱和母带输出。
  5. **PaperSkill 专业叙事与 3 题收尾自测**：同行组会级技术汉语，保留标准术语（`grid token`、`offset token`、`<DELETE>`、`IoU/cIoU/gIoU`、`SFT`、`GRPO`、`SAM/SAM2`、`cross-entropy`），零土译、零电报体，附带顶栏/终章 `自测 / QUIZ` 3 题交互校验。

---

## 全片 5 幕 12 章节 36 拍锁步表（160.0s / 2:40）

| 幕次 | 章节（时间码） | 核心视觉计算 & 3D→2D 现场标注 | 运镜 / 节奏 / 震动 | 论文精确出处与关键指标 |
| :---: | :--- | :--- | :--- | :--- |
| **Act I** | **01 · 1D 坐标的拓扑失效** (`00:00–00:13.5`) | `To MLLM:` 真实指令键入 → 36-token DOM 框实时 `0.98^k` 掉血至 `48.3%` → `"1"→"7"` 字符翻转甩飞红框 `+600px` → 16 维 Embedding 向量矩阵展开 | Push → Whip-Pan + Dutch Tilt (`roll 0.135`) + `HOLD`；`7.75s` Impact Shake | Sec. 1 & A.2：`0.98^36 ≈ 48.3%`；`"124"→"724"` 跳变 `+600px` |
| **Act II** | **02 · 原生 2D 空间词表** (`00:13.5–00:25.0`) | 三范式同屏（`1D 文本` / `1D Bin` / `2D Grid` 现场标注）→ Transformer 零改动对接 `+1,024 <GRID>` 与 `+10 <OFF>/<DEL>` → 1,024 粒子飞铺 32×32 棋盘 | 双 Whip-Pan 切入词表导轨 → 平滑拉升俯视棋盘 | Sec. 3.1 & Table 9：Text `92.9` / Bin `92.3` / **Grid `93.0`** |
| **Act II** | **03 · Resize 与 2D 拓扑激活** (`00:25.0–00:38.0`) | 3D 镂空自行车在 840×840 光学板上依次演示 Padding / Crop / Resize → 双镜激光扫出 `1D 碎片化注意力` vs `2D 局部聚焦` → 矩形框套车亮起空洞红警报 | 顶视 Whip-Pan → 俯冲聚焦 → `HOLD` 空洞失败框 | Table 10（RefCOCOg）：Pad `85.9` / Crop `86.2` / **Resize `87.4`**；Fig. 9 |
| **Act II** | **04 · 贪心掩码稀疏压缩** (`00:38.0–00:51.0`) | `冻结 SAM 光学透镜`折射 8 层全息掩码片与 IoU 柱 → 空中磁吸降序排 IoU → 贪心落片并汽化 2 个冗余片（`IoU 贪心筛选 · 均 8.7 tok`） | Whip-Pan 环绕 270° 审视掩码层压落片 | Sec. 3.2.1 Eq. (1) & Table 3：`32×32` 均 **`8.7`** tok vs `64×64` `14.6` tok |
| **Act III** | **05 · 词表瓶颈与形态学分区** (`00:51.0–01:05.5`) | 微距逼近细窄轮胎量化误差 → `64×64 = 4,096 词表膨胀`红塔过载坍缩 → 形态学核绕轮胎实时扫出 `E · 内部核` / `D · 边缘环` / B 窄带 → 8 枚红宝石粗锚砸落 | 微距 Whip-Pan → **Dolly Zoom** 压迫感变焦 (`55.2–59.2s`) + `58.4s` 坍缩震动 → `HOLD` | Sec. 1 & 3.2.2 Eq. (2)–(5)：`64²−32² = +3,072` 词表槽位 |
| **Act III** | **06 · Offset 与 Delete 精修** (`01:05.5–01:25.0`, 高潮) | 10 枚精修符文亮起 → Inside 4 锚 `<OFF_0,0> 锁定` → Ring 锚 3×3 探测格 + `<OFF_-1,+1> 亚网格精修`冰蓝激光拉回 → 2 枚噪点 `<DELETE> ∅ 剔除误报` 300 粒子湮灭 → 绿光锁边 + `4,096 vs 1,034 (-3,072)` 体积柱 | 极近微距 `HOLD` → **Dolly Zoom** 爆破拉远 + `75.2s / 76.6s` 双重 Impact Shake → 终局 `HOLD` | Sec. 3.1, Alg. 1, Table 3：REC `70.9→72.6` / RES `67.2→68.2` / 均 `9.2` tok |
| **Act IV** | **07 · 多目标与双向泛化** (`01:25.0–01:36.0`) | gRES 3 辆不同色自行车同屏独立编码 → Captioning 区域 grid token 逆流注入 LLM 生成描述 → 密集指点单 token 秒标 18 目标 | 三连快切 Whip-Pan → `HOLD` | Table 6/7/8：gRES **`69.0`** cIoU / Caption **`110.5`** CIDEr / Point **`70.7`** F1 |
| **Act IV** | **08 · 低熵 2D 地形上的 GRPO** (`01:36.0–01:53.0`) | 左 `1D 文本 · 奖励悬崖断层`（4 球乱撞跌落）vs 右 `2D GETok · 平滑奖励盆地` → Stage-1 `G=8` 轨迹沿饱和曲线螺旋登顶 → Stage-2 200 步 `+1/-1` 浮标雨 | 左崖倾斜俯冲 → 水平高速 Whip-Pan 切右峰 → 登顶 `HOLD` | Sec. 3.3, Eq. (10)–(13), Table 1：`G=8`, `KL=1e-2`, Stage-2 `200` 步, RES **`72.7 (+4.5%)`** |
| **Act IV** | **09 · 两阶段奖励消融** (`01:53.0–02:01.0`) | Grid 奖励消融点云形态演进（发散 `57.2` → 扎堆 `58.6` → 均衡 `60.1`）→ Offset 三项奖励阶梯柱（`60.5 → 61.2 → 62.8`） | Whip-Pan 切入数据舞台平滑横移 | Table 11（ReasonSeg）& Sec. A.3（去 `<think>` 仅差 `0.1%` gIoU） |
| **Act V** | **10 · 无掩码解码器登顶基准** (`02:01.0–02:11.0`) | 3D SOTA 战绩柱仰拍升起（LISA `64.2` / Qwen2.5-VL `65.7` / VisionReasoner `70.7` / **GETok-R1 `72.7`**）→ 严苛 `Acc@0.8` 跃升柱（`69.3 → 72.6 → 74.4`） | 低角度仰拍 Whip-Pan + `HOLD` | Table 1 & Table 2：REC@0.5 **`90.3`** / REC@0.8 **`74.4 (+5.1%)`** |
| **Act V** | **11 · 真实城市场景多几何落地** (`02:11.0–02:23.0`) | 真实弯道高速第一视角：雷达波扫平折线基线锁定 S 弯车道线 + 3D 障碍框 + 交通标志色锥 + 底部六任务共生条（含 3D→2D 实景标注） | 第一视角 Banking Roll 压弯推进 | Sec. 4.4, Table 4 & 5（`1,988/980` 样本）：Lane F1 `0.48→0.58`（Recall `+18%`）/ 障碍 `89.64%` / 路牌色 `83.67%` |
| **Act V** | **12 · 即插即用解码器与复盘** (`02:23.0–02:40.0`) | 3D 光学导轨 `SAM` 滑出、`SAM2` 咔哒锁入（`+0.8%` 零重训）→ 1,024 粒子双螺旋汇聚 GETok 标识定格 + 顶栏亮起 `自测 / QUIZ` 入口 | Whip-Pan 导轨锁入 + `149.2s` 咔哒微震 → 终章 `HOLD` | Sec. A.2：`SAM→SAM2` 零重训 `+0.8% cIoU`；3 题核心机制自测 |

---

## 工程目录结构与调试接口

- **源码清单**：
  - `index.html` / `vite.config.mjs` / `package.json`
  - `src/main.js`（主循环、双语切换、默认无字幕控制、3 题自测、确定性调试接口）
  - `src/style.css`（暗黑工业风 UI、DiegeticStage 向量卡片、3D 投影标签与自测弹窗样式）
  - `src/timeline.js`（160s 时间轴、12 章节、36 拍双语旁白、42 相机关键帧、5 处震动、3 题自测）
  - `src/math.js`（`CameraTrack` 电影运镜插值器与数学工具）
  - `src/createRenderer.js`（Three.js + EffectComposer Bloom/FilmGrain/CA 后处理与多场景 3D→2D 投影汇总）
  - `src/dom/DiegeticStage.js`（开场真实 Prompt → 36-token 衰减翻转 → 16 维 Embedding 矩阵 DOM 计算层）
  - `src/audio/soundEngine.js`（MotionHarness 级三层程序化 Web Audio 引擎）
  - `src/geometry/bicycleModel.js`（3D 镂空发光自行车模型）
  - `src/shaders/`：`screenEffects.js`、`latticeShaders.js`、`offsetShaders.js`、`landscapeShaders.js`
  - `src/scenes/`：`Act01Collapse.js`、`Act02To06Lattice.js`、`Act07MultiTask.js`、`Act08To10GrpoAndBench.js`、`Act07Driving.js`、`Act08Finale.js`
- **确定性逐帧导出与调试钩子**：
  - `window.__GETOK_DEBUG__.setT(seconds)`：精确跳转并渲染任意秒数帧（已开启 `preserveDrawingBuffer: true`）
  - `window.__GETOK_DEBUG__.setLocale('zh-CN' | 'en')`：切换中英文界面与现场标注
  - `window.__GETOK_DEBUG__.getState()`：读取当前时间码、章节索引、语言与字幕开关状态
