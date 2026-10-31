export type PartId =
  | 'spinner'
  | 'fan'
  | 'nacelle'
  | 'ogv'
  | 'bypass'
  | 'lpc'
  | 'hpc'
  | 'combustor'
  | 'hpt'
  | 'lpt'
  | 'hpShaft'
  | 'lpShaft'
  | 'cone'
  | 'nozzle'
  | 'airflow';

/** 图例分组：低压转子 / 高压转子 / 静子件 / 燃烧与高温 / 气流 */
export type SystemKey = 'n1' | 'n2' | 'static' | 'hot' | 'flow';

export type Vec3 = [number, number, number];

export interface PartInfo {
  id: PartId;
  name: string;
  en: string;
  system: SystemKey;
  /** 位于机匣内部：外观模式下选中会自动切换为透明机匣 */
  internal: boolean;
  /** “主要”标注模式下显示 */
  main: boolean;
  summary: string;
  func: string;
  principle: string;
  facts: [string, string][];
  /** 标注引线落点（模型坐标） */
  anchor: Vec3;
  /** 标注标签位置（模型坐标） */
  label: Vec3;
  /** 相机聚焦：[轴向中心 x, 包围球半径] */
  focus: [number, number];
}

export const SYSTEMS: Record<SystemKey, { name: string; color: string }> = {
  n1: { name: '低压转子 N1（风扇 / 增压级 / 低压涡轮）', color: '#e0ad4f' },
  n2: { name: '高压转子 N2（高压压气机 / 高压涡轮）', color: '#5c9cf0' },
  static: { name: '静子件（机匣 / 导流叶片 / 支板）', color: '#93a3b8' },
  hot: { name: '燃烧室与高温燃气', color: '#f08a45' },
  flow: { name: '气流方向', color: '#3fe0ff' },
};

export const PARTS: PartInfo[] = [
  {
    id: 'spinner',
    name: '整流锥（进气锥）',
    en: 'Spinner',
    system: 'n1',
    internal: false,
    main: true,
    summary: '风扇正前方的旋成体罩，随低压转子一起旋转。',
    func: '覆盖风扇轮毂与紧固件，把来流平顺地引向风扇叶根，减少叶根附近的流动分离和损失。',
    principle:
      '锥面使来流沿表面加速并均匀地进入风扇根部；它随 N1 转子同速旋转，外形还要兼顾抗外物冲击，并避免冰层在表面大量积聚。',
    facts: [
      ['所属转子', '低压转子 N1'],
      ['运动状态', '与风扇同轴同速旋转'],
    ],
    anchor: [-3.45, 0.36, 0],
    label: [-4.75, 2.45, 0],
    focus: [-3.45, 0.75],
  },
  {
    id: 'fan',
    name: '风扇',
    en: 'Fan',
    system: 'n1',
    internal: false,
    main: true,
    summary: '发动机最前端的大直径叶轮，吸入并加速几乎全部进气。',
    func: '对进入发动机的全部空气做功、小幅增压。外圈空气进入外涵道直接产生推力，内圈空气进入核心机继续压缩。大涵道比发动机中，风扇与外涵气流贡献了大部分推力。',
    principle:
      '宽弦、后掠、扭转的叶片像高速旋转的机翼，对气流做功提高总压。叶根与叶尖线速度差别很大，所以叶片从根到尖逐渐扭转以匹配进气角；叶尖相对速度可达超声速，后掠设计用来削弱激波损失与噪声。',
    facts: [
      ['所属转子', '低压转子 N1，由低压涡轮驱动'],
      ['本模型叶片数', '24 片（真实机型约 16–36 片）'],
      ['风扇压比', '约 1.4–1.8（典型民用值）'],
    ],
    anchor: [-3.0, 1.25, 0],
    label: [-3.75, 3.05, 0],
    focus: [-3.0, 2.0],
  },
  {
    id: 'nacelle',
    name: '短舱（风扇机匣）',
    en: 'Nacelle & Fan Case',
    system: 'static',
    internal: false,
    main: true,
    summary: '包裹风扇和外涵道的流线型外壳，前端为进气道唇口。',
    func: '构成进气道和外涵道外壁，提供低阻力外形；风扇机匣段加厚，叶片一旦断裂能把碎片包容在机匣内。',
    principle:
      '进气道唇口把各种飞行速度下的来流平稳减速到风扇需要的速度；内壁铺设声学衬垫吸收风扇噪声。民用发动机的反推装置通常也集成在短舱后段（本模型未建反推）。',
    facts: [
      ['类型', '静子件'],
      ['风扇机匣', '需满足叶片断裂包容要求'],
      ['降噪', '内壁声衬'],
    ],
    anchor: [-2.9, -2.07, 0],
    label: [-3.75, -2.6, 0],
    focus: [-1.6, 3.0],
  },
  {
    id: 'ogv',
    name: '风扇出口导流叶片',
    en: 'Outlet Guide Vanes (OGV)',
    system: 'static',
    internal: true,
    main: false,
    summary: '位于风扇后方外涵道内的一圈静止叶片。',
    func: '消除风扇出口气流的旋转分量，把切向速度转回轴向，让外涵气流更有效地产生推力；部分设计兼作承力支板。',
    principle:
      '风扇对气流做功的同时也让气流随之旋转。导流叶片的弯度与风扇出口气流角相匹配，把这部分旋转动能转换为静压，使气流离开时接近轴向。',
    facts: [
      ['类型', '静子件'],
      ['本模型叶片数', '40 片'],
    ],
    anchor: [-2.28, -1.45, 0],
    label: [-2.55, -3.15, 0],
    focus: [-2.28, 1.9],
  },
  {
    id: 'bypass',
    name: '外涵道',
    en: 'Bypass Duct',
    system: 'static',
    internal: false,
    main: true,
    summary: '风扇外圈空气绕过核心机流动的环形通道，内壁为核心机整流罩。',
    func: '引导风扇外圈空气不经燃烧直接从外涵出口排出。大涵道比发动机的大部分推力来自这股“冷气流”。',
    principle:
      '涵道比 = 外涵空气质量流量 ÷ 内涵空气质量流量。推力约等于质量流量 × 速度增量，用“大流量、小速度增量”产生同样推力时，排气动能损失更小，所以推进效率更高、油耗和噪声更低。',
    facts: [
      ['涵道比', '现代民用大涵道比约 5–12'],
      ['推力占比', '大涵道比发动机中外涵占大部分'],
      ['本模型表示', '核心机整流罩外壁 = 外涵道内壁'],
    ],
    anchor: [-0.6, -1.1, 0],
    label: [-1.35, -2.6, 0],
    focus: [-0.8, 2.6],
  },
  {
    id: 'lpc',
    name: '低压压气机（增压级）',
    en: 'Low-Pressure Compressor / Booster',
    system: 'n1',
    internal: true,
    main: true,
    summary: '紧跟风扇之后的几级小压气机，对进入内涵的空气初步增压。',
    func: '提高进入高压压气机的空气压力，分担总增压比，同时为核心机提供更稳定的进口条件。',
    principle:
      '增压级与风扇同轴、同转速（N1）。由于转速较低、半径较小，每级增压有限，一般 3–4 级。其后的“鹅颈”过渡段把气流向内引到半径更小的高压压气机进口，过渡段内有承力支板。',
    facts: [
      ['所属转子', '转子叶片属 N1；静子叶片与支板静止'],
      ['本模型级数', '3 级（常见 3–4 级）'],
    ],
    anchor: [-2.27, 0.8, 0],
    label: [-2.55, 2.45, 0],
    focus: [-2.2, 1.25],
  },
  {
    id: 'hpc',
    name: '高压压气机',
    en: 'High-Pressure Compressor',
    system: 'n2',
    internal: true,
    main: true,
    summary: '多级轴流压气机，把空气压缩到很高的压力。',
    func: '将内涵空气压缩到燃烧所需的高压。压力越高，热循环效率越高。',
    principle:
      '每一级由一排转子叶片和一排静子叶片组成：转子对气流做功、提高速度与压力，静子把速度转换成压力并调整气流方向。流道沿流向逐渐收缩以维持轴向速度。前几级静子通常可调（VSV），用来防止喘振。',
    facts: [
      ['所属转子', '转子叶片属 N2；静子叶片静止'],
      ['本模型级数', '9 级（常见 9–10 级）'],
      ['总增压比', '现代民用约 30–50+（含风扇与增压级）'],
    ],
    anchor: [-0.9, 0.58, 0],
    label: [-1.35, 3.05, 0],
    focus: [-0.8, 1.3],
  },
  {
    id: 'combustor',
    name: '燃烧室',
    en: 'Annular Combustor',
    system: 'hot',
    internal: true,
    main: true,
    summary: '环形火焰筒，燃油与高压空气在此燃烧。',
    func: '把燃油的化学能转换成燃气热能，使燃气温度大幅升高，为涡轮提供做功能力。',
    principle:
      '燃油喷嘴与旋流器在头部形成回流区，使火焰稳定。只有一部分空气进入主燃区参与燃烧，其余空气经火焰筒壁上的掺混孔和冷却孔进入，冷却壁面并把出口温度降到涡轮可承受的范围。燃烧近似等压加热过程。',
    facts: [
      ['结构', '环形燃烧室'],
      ['本模型燃油喷嘴', '20 个'],
      ['出口温度', '约 1600–1900 K（现代民用量级）'],
    ],
    anchor: [0.45, -0.7, 0],
    label: [0.0, -3.15, 0],
    focus: [0.48, 1.0],
  },
  {
    id: 'hpt',
    name: '高压涡轮',
    en: 'High-Pressure Turbine',
    system: 'n2',
    internal: true,
    main: true,
    summary: '紧接燃烧室出口，承受最高温度的涡轮。',
    func: '从高温高压燃气中提取能量，经高压轴驱动高压压气机。',
    principle:
      '导向器（静子）把燃气加速并偏转，转子叶片在燃气作用下旋转输出功率。叶片用单晶高温合金制造，内部有冷却通道、表面有气膜冷却孔和热障涂层，因此能在高于材料熔点的燃气中工作。',
    facts: [
      ['所属转子', '转子叶片属 N2；导向器静止'],
      ['本模型级数', '2 级（常见 1–2 级）'],
    ],
    anchor: [1.02, 0.6, 0],
    label: [1.15, 3.05, 0],
    focus: [1.1, 0.85],
  },
  {
    id: 'lpt',
    name: '低压涡轮',
    en: 'Low-Pressure Turbine',
    system: 'n1',
    internal: true,
    main: true,
    summary: '高压涡轮之后的多级涡轮，叶片逐级变长。',
    func: '继续从燃气中提取能量，经低压轴驱动风扇和增压级。',
    principle:
      '燃气经过高压涡轮后压力、温度下降，体积流量变大，所以流道半径和叶片高度逐级增大。N1 转速较低，需要较多级数（常见 4–7 级）才能提取足够的功率；齿轮传动涡扇用减速器让涡轮高速、风扇低速，从而减少级数。',
    facts: [
      ['所属转子', '转子叶片属 N1；导向叶片静止'],
      ['本模型级数', '5 级'],
    ],
    anchor: [1.85, 0.7, 0],
    label: [2.35, 2.45, 0],
    focus: [1.8, 1.1],
  },
  {
    id: 'hpShaft',
    name: '高压转子轴（N2）',
    en: 'HP Shaft (N2 Spool)',
    system: 'n2',
    internal: true,
    main: false,
    summary: '连接高压涡轮与高压压气机的空心轴。',
    func: '把高压涡轮的功率传给高压压气机，两者构成高压转子 N2。',
    principle:
      '空心轴套在低压轴外侧，两轴同心但转速各自独立（双转子结构），由滚珠/滚棒轴承支承。附件齿轮箱通常从高压转子取功率，起动时起动机也是先带动 N2 转起来。',
    facts: [
      ['典型转速', 'N2 约 1.4–1.5 万 rpm（CFM56-7B 100% = 14460 rpm）'],
      ['结构', '空心轴，套在 N1 轴外'],
    ],
    anchor: [0.5, 0.205, 0],
    label: [-0.1, 2.45, 0],
    focus: [-0.15, 1.6],
  },
  {
    id: 'lpShaft',
    name: '低压转子轴（N1）',
    en: 'LP Shaft (N1 Spool)',
    system: 'n1',
    internal: true,
    main: false,
    summary: '贯穿发动机中心、连接低压涡轮与风扇的细长轴。',
    func: '把低压涡轮的功率传给风扇和增压级，三者构成低压转子 N1。',
    principle:
      '低压轴从高压轴内部穿过，承受很大的扭矩。风扇直径大、叶尖线速度受限，所以 N1 转速明显低于 N2。',
    facts: [
      ['典型转速', 'N1 约 5000 rpm 量级（CFM56-7B 100% = 5175 rpm）'],
      ['结构', '位于中心，穿过 N2 空心轴'],
    ],
    anchor: [2.0, 0.12, 0],
    label: [3.5, 3.05, 0],
    focus: [-0.3, 3.0],
  },
  {
    id: 'cone',
    name: '排气锥（尾锥）',
    en: 'Exhaust Cone / Plug',
    system: 'static',
    internal: false,
    main: false,
    summary: '内涵出口中央的锥形体，由涡轮后机匣支板支承。',
    func: '构成内涵排气通道的内壁，让燃气平顺地收拢排出，减少涡流与损失。',
    principle:
      '低压涡轮出口中心若是一个突然截断的平面，会产生大面积回流区。锥体使截面积平缓变化；后机匣支板同时消除涡轮出口残余旋流并承受后轴承载荷。',
    facts: [
      ['类型', '静子件'],
      ['本模型支板', '10 根'],
    ],
    anchor: [3.1, -0.3, 0],
    label: [4.0, -2.2, 0],
    focus: [2.95, 0.95],
  },
  {
    id: 'nozzle',
    name: '尾喷管（核心喷口）',
    en: 'Core Exhaust Nozzle',
    system: 'static',
    internal: false,
    main: true,
    summary: '内涵燃气的出口，呈收敛形。',
    func: '把内涵燃气剩余的压力能转换为动能，高速排出形成内涵推力。',
    principle:
      '收敛形喷管使燃气加速。大涵道比发动机的大部分能量已被涡轮提取用来驱动风扇，所以内涵推力只占总推力的较小部分。',
    facts: [
      ['类型', '静子件'],
      ['形式', '收敛形喷管'],
    ],
    anchor: [2.7, -0.83, 0],
    label: [2.1, -2.75, 0],
    focus: [2.65, 1.0],
  },
  {
    id: 'airflow',
    name: '气流方向',
    en: 'Airflow Path',
    system: 'flow',
    internal: true,
    main: false,
    summary: '外涵（青色）与内涵（由冷到热渐变）两股气流的路径。',
    func: '展示空气流经发动机的路线：进气 → 风扇 → 分流为外涵与内涵 → 分别排出。',
    principle:
      '内涵气流依次经过压缩（增压级、高压压气机）、等压加热（燃烧室）、膨胀做功（高、低压涡轮）和排气，就是布雷顿循环。流线颜色由青到橙红，示意温度升高；流速随 N1 转速变化。',
    facts: [
      ['外涵', '青色流线，绕过核心机'],
      ['内涵', '颜色示意温度变化'],
      ['热力循环', '布雷顿循环'],
    ],
    anchor: [-5.0, 1.3, 0],
    label: [-6.1, 1.85, 0],
    focus: [-0.4, 4.8],
  },
];

export const PART_MAP = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartInfo>;
export const PART_ORDER: PartId[] = PARTS.map((p) => p.id);
