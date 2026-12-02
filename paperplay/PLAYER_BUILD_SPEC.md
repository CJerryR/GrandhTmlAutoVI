# PaperPlay 统一交互式学术视频播放器 — 架构与重构规格书

## 1. 项目背景与核心目标（请务必先理解业务上下文）
我们正在构建一个面向 AI 学术论文讲解的 **Code2Video + 交互式教学** 基础设施。当前项目面临三个必须同时满足的目标：
1. **解决 Agent 重复造轮子**：目前每生成一篇论文网页，Agent 都要重写 Three.js 管线、相机样条、滚轮时间轴、字幕和后期着色器，导致生成慢、接口不统一。我们需要抽离出类似 `shuku` 的只读底层播放库（游戏机），以后新论文只需交付轻量“卡带”（`timeline.json` + 业务 `Scene` 插件）。
2. **支持高阶教学交互（老师核心需求）**：不仅能用滚轮加速/倒放，还必须在指定时间节点支持**交互断点（Interactive Gate）**——例如播到某个 3D 拼图环节时自动暂停并锁定时间轴，学生用鼠标将两块 3D 模型拖到一起吸附后，才解锁继续播放。
3. **支持 Code2Video 离线出片与 TVG 数据集自动合成（科研核心需求）**：
   - 必须支持无头浏览器（Playwright）通过 `window.__PLAYER__.seek(t)` 按固定帧率（如 60fps）逐帧无损导出 MP4。
   - 必须支持一键导出高精度 **TVG（Temporal Video Grounding，视频时序定位）** 标注 JSON，记录每个时间段的精确 `[t0, t1]`、关键帧时间戳和纯视觉动作描述（`visualAction`），与口语化旁白（`caption`）解耦。

---

## 2. 现有代码资产与已知问题盘点
工作目录 `/Users/cjrmacbook/Gemini/AutoHtml/` 下已有三个已跑通的原型项目，**不要凭空重写轮子，请直接从中抽离通用能力并修复以下已知问题**：
- **`rex-omni/`**：已有 `createRenderer.js`、`math.js`（Hermite 相机样条、Dolly Zoom、Whip-Pan、Impact Shake）、`screenEffects.js`、`hologramShaders.js`、`soundEngine.js`。
  - *已知坑*：交互态 `elapsed` 依赖系统墙钟；`#introOverlay` / `.tchip` / `#subtitleBar` 带 `0.2s–0.3s` CSS 过渡导致截帧残影；`Stage0*.js` 硬编码全局秒数。
- **`GETok/`**：已有 `CameraTrack`、3D→2D `projectedAnchors` 投影层、`BEATS` 结构化节奏标签（`FAST / BUILD / HOLD`）。
  - *已知坑*：`Act02To06Lattice.js` 存在跳帧状态残留 Bug（`else if (t < 25.2)` 导致从半空直接跳到后续时间时粒子卡死）；`UnrealBloomPass` 在无头软渲染下最吃性能。
- **`dualvision/`**：已有 `MICRO_BEATS` 驱动、双语字幕与公式遥测条、`CanvasTexture` 缓存机制。
  - *已知坑*：`createRenderer.js` 将 `clock.elapsedTime` 传给 `uTime` 破坏像素级确定性；鼠标拖尾 `trailLife` 依赖 `dt` 衰减。
- **命名割裂**：三者分别使用了 `SHOTS` / `BEATS` / `MICRO_BEATS` 和 `__APP_DEBUG__` / `__GETOK_DEBUG__`，必须全部收口为统一协议。

---

## 3. 目标目录架构（渲染无关内核 + 可插拔技术工具包）
播放器内核 `core/` **严禁强绑定 Three.js**，以便未来不同论文自由选用 Three.js、Canvas 2D、SVG 或纯 DOM。

```text
paperplay/
├── core/                        # 【只读基座】技术栈无关的播放器内核
│   ├── TimelinePlayer.js        # 时间轴状态机、滚轮阻尼、seek(t)、Gate 锁定与解锁
│   ├── HUDController.js         # 毛玻璃 HUD、左中右底栏、自动隐藏逻辑、Dev 质检面板
│   ├── AnnotationOverlay.js     # 统一的 3D→2D / 2D 现场标注 DOM 节点池
│   ├── ExportBridge.js          # window.__PLAYER__ 导出桥接、CSS 过渡禁用、TVG JSON 导出
│   └── styles/hud.css           # 统一样式（磨砂毛玻璃、12-16px 圆角、柔和阴影、无厚边框）
├── toolkits/                    # 【可选工具包】按需引入，不污染 core/
│   ├── three/                   # 从 rex-omni/GETok/dualvision 抽离的 Three.js 公共库
│   │   ├── createRenderer.js    # 含 preserveDrawingBuffer:true 与 enableBloom 开关
│   │   ├── CameraTrack.js       # Hermite 样条、Dolly Zoom、Whip-Pan、Impact Shake
│   │   ├── postEffects.js       # FILM_GRAIN_SHADER 等轻量后处理
│   │   └── math.js              # timeProgress / timeEnvelope / mulberry32(seed)
│   └── canvas2d/                # 轻量 2D 绘图与插值辅助
├── cartridges/                  # 【论文卡带】每篇论文一个独立目录
│   ├── demo-hybrid/             # 验收用极简 Demo（1 个 Three.js 拼图关卡 + 1 个 SVG/Canvas 场景）
│   └── rex-omni/                # 迁移后的首个真实论文样板
└── scripts/
    └── export_video.mjs         # Playwright 无头逐帧 seek(t) 截帧 + 导 TVG JSON 参考脚本
```

## 4. 三种运行模式（URL 参数驱动）
1. **教学交互模式（默认）**：
   - 支持鼠标滚轮前进/加速、倒滚后退（带平滑阻尼）。
   - 遇到 gate 断点时暂停时间轴，解除滚轮劫持并将指针事件交还给 `#stage` 内部场景；用户完成交互（或点「跳过/看演示」）后解锁继续。
2. **无头导出模式（`?export=1`）**：
   - 初始化时**不注册** `wheel` / `pointer` / `keydown`、**不启动** `requestAnimationFrame`、**不初始化** Web Audio、**不挂载** HUD 顶栏与底栏。
   - 强制注入全局样式 `* { transition: none !important; animation: none !important; }` 彻底杜绝截帧残影。
   - 所有着色器/动画的 `elapsed` 强制锁定为输入时间 `t`，忽略鼠标拖尾。
   - 遇到 gate 时不暂停，改为传递 `mode: 'export'` 让场景按 `localP` 播放自动演示补间。
   - `await window.__PLAYER__.seek(t)` 必须同步完成场景更新、WebGL 渲染与 DOM 投影，并等待 `document.fonts.ready` 与下一微任务后 resolve。
3. **科研质检模式（`?dev=1` 或按 `D` 键）**：
   - 右侧浮出半透明调试抽屉，实时显示 `t`、`beatId`、`localP`、`sceneId`、当前 `keyframes` 状态以及 **`visualAction` 纯视觉描述**，并提供「一键下载 TVG 标注 JSON」按钮，方便人工做静音自洽核对。

## 5. 前端 UI 与自动隐藏规范
- **4 层 z-index**：
  1. `#stage` (z: 1)：全屏 100vw × 100vh，默认深邃暗底，允许浅色场景覆盖。
  2. `#overlay-annotations` (z: 10)：现场标注池。
  3. `#overlay-info` (z: 20)：居中字幕条（半透明柔焦底） + 交互断点引导胶囊（含明确操作提示与「跳过 / 看演示」按钮）。
  4. `#hud` (z: 30)：磨砂毛玻璃悬浮胶囊（`backdrop-filter: blur(16px)`，`border-radius: 14px`，柔和阴影）。
- **顶部悬浮条**：左（论文标题与当前章节）｜中（可选数学公式/遥测插槽）｜右（中/EN 切换、CC 开关、章节目录抽屉）。
- **底部控制坞（左 / 中 / 右三段式）**：
  - **左区**：播放/暂停、上一拍/下一拍、等宽时间码 `01:12.4 / 03:00.0`。
  - **中区（`flex: 1`）**：按 `beats` 切分的分段式进度条，带微小段间缝隙；圆点标记 `keyframes`，青色菱形标记 `gate`；Hover 显示该 Beat 标题与时间预览。
  - **右区**：倍速（0.75x / 1.0x / 1.5x / 2.0x）、音量/静音、全屏。
- **全 UI 自动隐藏规则（仅交互模式）**：
  - 正常播放且鼠标静止 **2.5 秒** 后，顶栏与底栏平滑淡出（`opacity: 0; pointer-events: none;`），字幕条微幅下移贴近底边；鼠标移动、点击或滚动滚轮立即唤醒。
  - **4 条防误隐藏例外**：① 鼠标悬停在 HUD 上时不隐藏；② 手动暂停时不隐藏；③ 处于交互断点（gate）锁定期间，顶栏与底栏可收起让出全屏，但**必须常驻「交互引导 + 跳过」胶囊**；④ `?export=1` 模式下无 HUD，不触发此逻辑。

## 6. 核心接口契约与开发里程碑
请严格按以下接口实现，并分步交付验证：
1. **Step 1**：搭建 `core/` 内核与 `toolkits/three/`（从现有 3 个项目抽离并修复墙钟、跳帧残留、Bloom 开关问题）。
2. **Step 2**：实现 `cartridges/demo-hybrid/` 作为双技术栈验收样本：
   - Beat 1–2：使用 `toolkits/three/` 实现一个带 **3D 拼图拖拽吸附** 的 gate 场景（同时实现交互拖拽与 `?export=1` 自动演示）。
   - Beat 3：使用纯 **SVG / Canvas 2D** 实现一个数学曲线推导场景，验证内核与渲染技术完全解耦。
3. **Step 3**：编写 `scripts/export_video.mjs` 验证 Playwright 调用 `?export=1` + `window.__PLAYER__.seek(t)` 稳定截帧，并验证 `window.__PLAYER__.exportMetadata()` 导出合法 TVG JSON。
4. **Step 4**：将 `rex-omni` 按新卡带标准迁移至 `cartridges/rex-omni/` 完成真实项目验证。
