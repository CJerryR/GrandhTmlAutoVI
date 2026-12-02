# PaperPlay 学术视频卡带创作规范 (Cartridge Creation Skill)

你正在为 PaperPlay 统一播放器创作一篇新论文的交互式讲解卡带。播放器内核（`core/`）与通用工具包（`toolkits/`）已经就绪，你的任务是**只交付符合标准的卡带内容**，确保其同时支持：交互浏览、教学关卡、Playwright 逐帧导出 MP4（Code2Video）以及高精度 TVG（视频时序定位）数据集导出。

---

## 1. 文件交付边界与绝对红线
在 `cartridges/<paper-slug>/` 目录下，你**只能创建以下文件**：
- `timeline.json`：剧本总表（单一事实来源）。
- `scenes/*.js`：按逻辑模块拆分的独立视觉场景插件。
- `index.js`：卡带入口（导出 `{ timeline, scenes }`）。

**绝对禁令（违反将导致视频导出和标注崩溃）**：
1. **禁止重写播放器**：严禁自己写 `wheel` 滚轮监听、`requestAnimationFrame` 循环、进度条、字幕条、语言切换和全屏控制。
2. **禁止在场景内写死全局秒数**：严禁出现 `if (t > 56.0)` 这类全局时间判断，所有动画必须由播放器注入的局部进度 `localP ∈ [0, 1]` 驱动。
3. **禁止破坏纯确定性**：严禁使用 `Math.random()`（必须用 `mulberry32(seed)`）、严禁使用 `Date.now()` / `clock.elapsedTime`、严禁写依赖上一帧 `dt` 的物理积分或状态累加。任意从 `t = 0` 跳到 `t = 85.3` 再跳回 `t = 12.0`，画面必须 100% 像素级还原。
4. **禁止用 CSS 过渡驱动核心动画**：严禁在内容元素上依赖 `transition` / `@keyframes` 做淡入淡出或位移（逐帧截屏会产生残影），所有 DOM 视觉变化必须在 `update(localP)` 中按数值直接计算。

---

## 2. `timeline.json` 强制 Schema 与 TVG 标注铁律

每个 `beat` 必须包含以下字段：
```json
{
  "id": "beat_04",
  "t0": 12.5,
  "t1": 18.0,
  "sceneId": "attention_map",
  "pacing": "BUILD",
  "telemetry": "Attn(Q,K,V) = softmax(QK^T / √d)V",
  "caption": {
    "zh": "为了让模型聚焦关键区域，注意力权重会迅速向目标边缘收敛。",
    "en": "To focus on key regions, attention weights rapidly converge onto object edges."
  },
  "visualAction": "On the 3D feature grid, blue heat bars over background cells shrink to near zero while three cyan bars over the target contour rise sharply and emit glowing arcs to the query node.",
  "keyframes": [13.5, 16.2, 17.8],
  "gate": null
}
```

### ⚠️ 编写 visualAction 的两条铁律（解决文画脱节）
`caption` 是给观众听的科普旁白，而 `visualAction` 是直接导出给 **TVG 模型训练** 的视觉真值，二者必须解耦：
- **必须通过“静音测试”**：假设把声音和字幕全关掉，只看 `[t0, t1]` 这几秒的纯画面，必须能清晰看到 `visualAction` 描述的物体与动作。
- **必须具备时间排他性**：严禁写“展示算法优越性”“介绍模型结构”这种放在整段视频哪几秒都成立的空话。
  - ❌ 错误示例："解释为什么现有方法在低光照下会失效。"
  - ✅ 正确示例："左侧 RGB 街景画面亮度降至 10% 并覆盖灰色雾层，右侧红外热成像扫描面从左向右扫过，点亮画面中央两名行人的亮橙色轮廓框。"

### 关键帧与交互断点规范
- **keyframes**：每个 Beat 至少标注 1～3 个最具视觉代表性的精确秒数（如动画成型瞬间、冲击帧、公式高亮帧），供视频摘要与关键帧评测使用。
- **gate（可选）**：当设计交互教学环节（如拖拽拼图、调节阈值滑块）时填写：
  ```json
  "gate": {
    "type": "drag_and_snap",
    "prompt": { "zh": "将左侧特征块拖入右侧网格完成对齐", "en": "Drag the feature block into the grid" },
    "autoDemoDuration": 2.5
  }
  ```

## 3. Scene 插件标准接口（支持 Three.js / Canvas 2D / SVG / DOM）
根据论文内容自由选择最合适的渲染技术（3D 视觉优先复用 `toolkits/three/`，数学图表/算法流程优先用轻量 SVG/Canvas 2D）。每个场景必须导出以下标准协议：
```javascript
export default {
  id: 'scene_unique_id',

  // 挂载到播放器提供的全屏空容器 #stage
  mount(container, ctx) {
    // 初始化画布/DOM；若用 Three.js，使用 toolkits/three/createRenderer({ enableBloom: !ctx.isExportMode })
  },

  // 纯无状态确定性渲染：只读 localP ∈ [0, 1]
  update(localP, globalT, ctx) {
    if (ctx.mode === 'export' && ctx.hasActiveGate) {
      // 导出模式无用户操作：按 localP 播放完整的自动演示动画（如模拟光标将拼图合上）
    } else {
      // 交互模式渲染；若处于 gate 锁定状态，保持交互等待态
    }
    // 可选：更新 3D→2D 现场标注坐标
    // ctx.setAnchors([{ id: 'a1', x: screenX, y: screenY, label: 'Query Token' }]);
  },

  // 可选：进入交互断点时触发；用户完成操作后必须调用 unlock()
  onGateEnter(gate, unlock) {
    // 开启局部拖拽/点击监听，成功时调用 unlock()
  },

  // 切换场景时彻底释放 WebGL 显存、DOM 节点与事件监听
  unmount() {}
};
```

## 4. 交付前自检清单
在结束生成前，你必须逐项核对：
- [ ] `timeline.json` 中所有 beats 的 `[t0, t1]` 连续无重叠且严格覆盖 `[0, totalDuration]`。
- [ ] 所有 `scenes/*.js` 中零 `Math.random()`、零 `Date.now()`、零 `requestAnimationFrame`、零全局秒数硬编码。
- [ ] 每一个带 `gate` 的场景都同时实现了交互解锁（`unlock()`）和 `?export=1` 自动演示分支。
- [ ] 随机抽查 3 条 `visualAction`，确认关掉声音只看画面也能精准对应到对应 `[t0, t1]` 区间。
