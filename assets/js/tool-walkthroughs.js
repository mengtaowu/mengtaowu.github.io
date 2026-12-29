/* ==========================================================================
   In-Situ Mechanism & Modeling Audio Guide Controller (Tools 01–09)
   Aligned 1:1 with SEISMIC_TOOLS panes in assets/js/seismic-tools.js.
   - Dual-language (ZH / EN) governing physics, analytical formulas & modeling guidelines
   - Direct HTML5 <audio> playback of Dr. Mengtao Wu's 18 STFT-mastered studio M4As
     (assets/audio/walkthroughs/tool-01-{zh,en}.m4a .. tool-09-{zh,en}.m4a)
   - Zero system TTS fallback
   ========================================================================== */
(function () {
  "use strict";

  const SPEEDS = [1.0, 1.25, 1.5];

  const WALKTHROUGHS = {
    gm: {
      num: "01",
      paneId: "stoolPaneGm",
      audioBase: "assets/audio/walkthroughs/tool-01",
      durSec: { zh: 28, en: 28 },
      mechanism: {
        zh: "单自由度（SDOF）振子在分段线性地面加速度激励下的精确状态空间积分（Nigam–Jennings, 1969），同步关联频域傅里叶幅值谱与 Husid 累积能量（Arias 强度与显著持时）。",
        en: "Exact piecewise-linear state-space integration (Nigam & Jennings, 1969) of SDOF oscillators under ground acceleration, coupled with Fourier amplitude spectra and Husid energy accumulation (Arias intensity and significant duration)."
      },
      equationHtml: "<i>ü</i> + 2<i>ζω<sub>n</sub>u̇</i> + <i>ω<sub>n</sub></i><sup>2</sup><i>u</i> = −<i>ü<sub>g</sub></i>(<i>t</i>), &ensp; <i>I<sub>A</sub></i> = (<i>π</i> / 2<i>g</i>) ∫ <i>ü<sub>g</sub></i><sup>2</sup>(<i>t</i>) d<i>t</i>",
      eqNote: {
        zh: "最小二乘调幅系数 SF = ∑ Sₐ(Tᵢ)S_target(Tᵢ) / ∑ Sₐ²(Tᵢ)，确保目标周期段谱形整体贴合。",
        en: "Least-squares scaling SF = ∑ Sₐ(Tᵢ)S_target(Tᵢ) / ∑ Sₐ²(Tᵢ) matches spectral energy across the target period band."
      },
      pitfalls: {
        zh: [
          "单位混用：导入实测记录前务必核对 g、Gal (cm/s²) 与 m/s²，若将 Gal 误作 g，Arias 强度会被放大近百万倍。",
          "高频积分失真：当自振周期 T < 5Δt 时常规 Newmark-β 会产生周期拉长，本工具采用短周期加密的 Nigam–Jennings 解析递推以严格锁定零周期加速度（ZPA = PGA）。",
          "单点调幅偏差：仅在基本周期 T₁ 单点强行缩放会扭曲高阶振型与软化周期段输入，线性调幅系数 SF 一般宜控制在 0.5–2.0 区间。"
        ],
        en: [
          "Unit mismatch: verify g vs. Gal (cm/s²) vs. m/s² on upload; misreading Gal as g inflates Arias intensity by nearly six orders of magnitude.",
          "Short-period discretization error: standard Newmark-β elongates periods when T < 5Δt; sub-stepped Nigam–Jennings preserves exact ZPA = PGA.",
          "Single-period scaling bias: scaling solely at T₁ distorts higher-mode and softened-period demands; keep linear SF within ~0.5–2.0 to preserve realistic spectral shape."
        ]
      },
      script: {
        zh: "第一个工具采用分段线性精确积分的 Nigam–Jennings 算法求解反应谱，避免高频段差分格式的周期拉长，确保零周期谱值严格收敛于峰值加速度 PGA。使用时务必先核对导入记录的单位是 g 还是 Gal，并在结构基本周期附近按周期段匹配谱形后，再导出 OpenSees 或 ABAQUS 输入文件。",
        en: "Tool 01 computes response spectra via exact piecewise-linear Nigam–Jennings integration, avoiding short-period elongation and locking zero-period spectral acceleration strictly to PGA. Always verify whether uploaded records are in g or Gal before reading Arias intensity, and match spectral shape across a period band around the fundamental period before exporting to OpenSees or ABAQUS."
      }
    },

    conv: {
      num: "02",
      paneId: "stoolPaneConv",
      audioBase: "assets/audio/walkthroughs/tool-02",
      durSec: { zh: 23, en: 30 },
      mechanism: {
        zh: "多项式基线去趋势与四阶双向零相位（正反向 filtfilt）Butterworth 带通滤波消除长周期漂移，并将水平双分量正交投影至断层法向/平行向（FN/FP）或径向/切向（R/T）。",
        en: "Polynomial baseline detrending combined with 4th-order forward-backward zero-phase Butterworth bandpass filtering eliminates drift, followed by orthogonal 2C rotation to Fault-Normal / Fault-Parallel (FN/FP) or Radial / Transverse (R/T) axes."
      },
      equationHtml: "[<i>a</i><sub>FN</sub>, <i>a</i><sub>FP</sub>]<sup>T</sup> = <b>R</b>(<i>φ</i>) [<i>a</i><sub>E</sub>, <i>a</i><sub>N</sub>]<sup>T</sup>, &ensp; |<i>H</i><sub>0</sub>(i<i>ω</i>)| = |<i>H</i>(i<i>ω</i>)|<sup>2</sup>, &ensp; Δ<i>φ</i>(<i>ω</i>) ≡ 0",
      eqNote: {
        zh: "双向滤波令相位延迟严格抵消为零，避免近断层速度大脉冲发生波形畸变。",
        en: "Forward-backward filtering cancels phase lag identically to zero, preserving near-fault velocity pulse waveforms."
      },
      pitfalls: {
        zh: [
          "二次积分漂移：原始加速度中微小的仪器倾斜或零线偏移经两次积分会变成 t² 发散位移，必须先去趋势再配 0.05–0.10 Hz 高通拐角。",
          "因果滤波相移：单向滤波会削平并推迟近断层方向性速度脉冲峰值，抗震输入预处理应采用双向零相位滤波并保留事件前静音段。",
          "忽略方位旋转：近断层破裂方向性 SH 脉冲主要集中在断层法向（FN），直接拿正东、正北分量入算往往严重低估极值响应。"
        ],
        en: [
          "Double-integration drift: tiny tilt or baseline offsets grow quadratically (∝ t²) in displacement; always detrend before applying a 0.05–0.10 Hz high-pass corner.",
          "Causal phase distortion: single-pass filters skew near-fault velocity pulses; use zero-phase forward-backward filtering with pre-event padding.",
          "Axis orientation blind spot: rupture-directivity SH pulses concentrate along Fault-Normal (FN); feeding unrotated E/N components can severely underestimate peak demand."
        ]
      },
      script: {
        zh: "第二个工具解决强震记录的格式互转、基线纠偏滤波与水平双分量旋转。预处理时应先做多项式去趋势，再施加 0.05 至 0.1 Hz 高通拐角的双向零相位带通滤波；近断层记录务必按走向旋转至断层法向与平行向，才能捕获最强方向性速度脉冲。",
        en: "Tiny baseline offsets in raw acceleration integrate into quadratic displacement drift. Always detrend first, then apply forward-backward zero-phase bandpass filtering with a 0.05 to 0.1 Hz high-pass corner to avoid phase distortion. For near-fault motions, rotate East and North channels onto Fault-Normal and Fault-Parallel axes so rupture-directivity velocity pulses are captured faithfully."
      }
    },

    ricker: {
      num: "03",
      paneId: "stoolPaneRicker",
      audioBase: "assets/audio/walkthroughs/tool-03",
      durSec: { zh: 25, en: 26 },
      mechanism: {
        zh: "高斯函数二阶导数构成的零直流（Zero-DC）解析宽频 Ricker 子波，结合一维平面波黏弹性人工边界自由场关系，直接换算等效边界输入牵引力时程。",
        en: "Zero-DC analytical Ricker wavelet (second derivative of a Gaussian) paired with 1D plane-wave viscous-spring boundary mechanics to synthesize consistent displacement, velocity, acceleration, and boundary traction histories."
      },
      equationHtml: "<i>w</i>(<i>t</i>) = <i>A</i>(1 − 2<i>π</i><sup>2</sup><i>f<sub>p</sub></i><sup>2</sup><i>τ</i><sup>2</sup>) e<sup>−<i>π</i><sup>2</sup><i>f<sub>p</sub></i><sup>2</sup><i>τ</i><sup>2</sup></sup>, &ensp; <i>σ</i><sub>eq</sub>(<i>t</i>) = −2<i>ρc</i> <i>v</i><sub>inc</sub>(<i>t</i>)",
      eqNote: {
        zh: "其中 τ = t − tₛ，有效高频上限约为 f_max ≈ 2.5–3.0 fₚ（非主频 fₚ 本身）。",
        en: "Here τ = t − tₛ; effective upper frequency reaches f_max ≈ 2.5–3.0 fₚ rather than the peak frequency fₚ alone."
      },
      pitfalls: {
        zh: [
          "峰值延迟截断：延迟时刻 tₛ 必须大于 1.2 / fₚ（建议 ≥ 1.5 / fₚ），否则 t = 0 处截断左旁瓣会引入阶跃冲击和虚假直流漂移。",
          "基准物理量错位：将位移 u(t) 设为 Ricker 子波可严格保证波过境后速度与位移双归零；若按主频 fₚ 而非 2.5 fₚ 划分网格会造成高频色散。",
          "漏乘系数 2：黏性/黏弹性人工边界底部输入平面波等效牵引力必须是 −2ρc·v_inc（加上弹簧项 K_b·u_inc），漏掉 2 倍会导致入射波幅直接减半！"
        ],
        en: [
          "Onset truncation: peak delay tₛ must exceed 1.2 / fₚ (preferably ≥ 1.5 / fₚ), otherwise cutting the leading lobe at t = 0 injects a step shock and DC offset.",
          "Bandwidth underestimation: a Ricker wavelet with peak frequency fₚ carries energy up to ~2.5–3.0 fₚ; sizing your mesh only for fₚ causes severe numerical dispersion.",
          "Missing factor of 2: equivalent plane-wave traction on an absorbing boundary is −2ρc·v_inc (+ K_b·u_inc); omitting the 2 halves the incident wave amplitude inside the domain."
        ]
      },
      script: {
        zh: "第三个工具用于 Ricker 子波脉冲与人工边界输入校核，需避开三个误区：峰值延迟至少取主频倒数的 1.5 倍以防零时刻截断冲击；有限元网格须按 2.5 至 3 倍主频控制色散；黏弹性边界底部输入平面波等效牵引力为负二倍阻抗乘入射速度，漏乘 2 会使入射幅值减半。",
        en: "Avoid three classic pitfalls when benchmarking with Ricker wavelets: set peak delay above 1.5 divided by peak frequency to prevent onset truncation; size your mesh for 2.5 to 3 times peak frequency to control numerical dispersion; and include the factor of minus two in viscous-spring boundary traction, otherwise your incident wave amplitude drops in half."
      }
    },

    code: {
      num: "04",
      paneId: "stoolPaneCode",
      audioBase: "assets/audio/walkthroughs/tool-04",
      durSec: { zh: 27, en: 31 },
      mechanism: {
        zh: "中国《建筑抗震设计规范》GB 50011 四段式地震影响系数曲线 α(T) 与美国 ASCE 7-22 双参数（S_DS, S_D1）设计谱同屏对比，精确计入任意阻尼比修正系数（γ, η₁, η₂）。",
        en: "Side-by-side formulation of the Chinese GB 50011 four-branch seismic influence curve α(T) and the US ASCE 7-22 two-parameter (S_DS, S_D1) spectrum, incorporating arbitrary damping modifiers (γ, η₁, η₂)."
      },
      equationHtml: "<i>α</i>(<i>T</i>) = (<i>T<sub>g</sub></i> / <i>T</i>)<sup><i>γ</i></sup> <i>η</i><sub>2</sub> <i>α</i><sub>max</sub> &ensp;(<i>T<sub>g</sub></i> &lt; <i>T</i> ≤ 5<i>T<sub>g</sub></i>), &ensp; <i>η</i><sub>2</sub> = 1 + (0.05 − <i>ζ</i>) / (0.08 + 1.6<i>ζ</i>)",
      eqNote: {
        zh: "罕遇地震（大震）验算依规自动执行特征周期 T₉ + 0.05 s 软化偏移。",
        en: "Under GB 50011 Rare Earthquake (MCE-level), characteristic period T₉ automatically shifts by +0.05 s."
      },
      pitfalls: {
        zh: [
          "罕遇地震漏加 0.05 s：GB 50011 第 5.1.4 条规定罕遇地震特征周期 T₉ 应增加 0.05 s 以计入强震土体刚度退化，手动算谱极易遗漏。",
          "中美水准错位对比：ASCE 7 设计谱定义为 2/3 MCE_R（2475 年风险靶向），不可与我国 50 年超越概率 63.2% 的多遇地震（小震）直接画等号。",
          "低阻尼结构平台放大：钢塔架或特种设备（ζ = 1%–2%）不仅平台值 η₂ 显著抬升，下降段衰减指数 γ 也会变缓，长周期谱值放大尤为突出。"
        ],
        en: [
          "Omitted Rare-level T₉ shift: GB 50011 Clause 5.1.4 mandates adding +0.05 s to T₉ under Rare earthquakes to reflect soil nonlinearity.",
          "Hazard-level mismatch: ASCE 7 Design Spectrum equals 2/3 of risk-targeted MCE_R (~2475-yr), so never equate it directly to GB 50011 Frequent (50-yr 63.2%) level.",
          "Low-damping amplification: for lightly damped steel towers (ζ = 1%–2%), GB 50011 boosts both plateau factor η₂ and decay exponent γ, strongly elevating long-period ordinates."
        ]
      },
      script: {
        zh: "第四个工具同屏对比我国 GB 50011 与美国 ASCE 7-22 抗震设计谱。注意三点：国标罕遇地震验算时特征周期 Tg 须自动增加 0.05 秒以计入土体非线性软化；中美设防水准对比须对齐重现期基准；风电钢塔等轻阻尼结构会同时抬高平台段与长周期谱值。",
        en: "Tool 04 benchmarks Chinese GB 50011 design spectra against ASCE 7-22. Keep three rules in mind: Rare Earthquake checks require adding 0.05 seconds to the characteristic period Tg for soil softening; international comparisons must align return periods rather than equating GB Frequent with ASCE Design; and lightly damped wind towers amplify both plateau and long-period ordinates."
      }
    },

    site: {
      num: "05",
      paneId: "stoolPaneSite",
      audioBase: "assets/audio/walkthroughs/tool-05",
      durSec: { zh: 26, en: 31 },
      mechanism: {
        zh: "基于波走时调和平均计算 Vs30 与国标等效剪切波速 v_se，并采用一维黏弹性 SH 波复数 Haskell–Thomson 传递矩阵求解弹性半空间基岩上的分层场地频域放大谱。",
        en: "Travel-time harmonic averaging for Vs30 and GB 50011 classification (dz, vse), paired with the exact 1D viscoelastic SH-wave complex Haskell–Thomson transfer matrix over an elastic bedrock half-space."
      },
      equationHtml: "<i>V</i><sub>s30</sub> = 30 / ∑(<i>h<sub>i</sub></i> / <i>V<sub>si</sub></i>), &ensp; <i>G<sub>j</sub></i><sup>*</sup> = <i>ρ<sub>j</sub>V<sub>sj</sub></i><sup>2</sup>(1 + 2i<i>ξ<sub>j</sub></i>), &ensp; <i>f</i><sub>1</sub> ≈ <i>V̄<sub>s</sub></i> / (4<i>H</i>)",
      eqNote: {
        zh: "露头基岩传递函数 H_outcrop(f) 同时受控于土体材料阻尼 ξ 与土–岩波阻抗比 α = ρ₁Vs₁ / ρ_rVs_r。",
        en: "Outcrop amplification H_outcrop(f) is governed jointly by soil material damping ξ and soil-to-rock impedance ratio α = ρ₁Vs₁ / ρ_rVs_r."
      },
      pitfalls: {
        zh: [
          "刚性基岩陷阱：若将底部基岩误设为完全刚性（Vs → ∞），向下辐射回半空间的能量被锁死，一阶共振峰值会被虚高夸大 2 至 4 倍！",
          "混同 Vs30 与国标 v_se：国际通用 Vs30 固定取地表下 30 m 走时平均，而国标 GB 50011 的计算深度取覆盖层厚度 d_ov 与 20 m 的较小值。",
          "算术平均误区：等效剪切波速必须按剪切波走时求和（调和加权 hᵢ/Vsᵢ），绝不能对各层波速做厚度算术加权平均。"
        ],
        en: [
          "Rigid-bedrock trap: Idealizing underlying bedrock as infinitely rigid (Vs → ∞) eliminates downward radiation damping and over-predicts fundamental peak amplification by 2×–4×.",
          "Vs30 vs. GB v_se confusion: international Vs30 always averages over 30 m, whereas GB 50011 v_se integrates only over min(d_ov, 20 m) based on Clauses 4.1.4–4.1.6.",
          "Arithmetic-mean error: layered wave speeds must always be averaged by travel time ∑(hᵢ / Vsᵢ), never by thickness-weighted arithmetic mean."
        ]
      },
      script: {
        zh: "第五个工具联合走时调和平均与一维黏弹性 Haskell–Thomson 传递矩阵求解场地放大谱。切记区分固定 30 米深度的国际 Vs30 与取覆盖层和 20 米较小值的国标等效波速；底部应采用弹性半空间基岩计入辐射阻尼，误设刚性基底会将共振峰值高估两到四倍。",
        en: "Tool 05 pairs code site classification with an exact one-dimensional viscoelastic Haskell–Thomson transfer matrix. Never confuse 30-meter Vs30 with GB 50011 equivalent velocity averaged over at most 20 meters, and never replace an elastic bedrock half-space with a rigid base, because removing downward radiation damping exaggerates fundamental resonance peaks by two to four times."
      }
    },

    wind: {
      num: "06",
      paneId: "stoolPaneWind",
      audioBase: "assets/audio/walkthroughs/tool-06",
      durSec: { zh: 24, en: 26 },
      mechanism: {
        zh: "变截面圆筒塔架、机舱–叶轮总成（RNA）集中质量/转动惯量与地基平动–摇摆阻抗（K_h, K_θ）耦合特征值求解，联合 Campbell 转速扇区校核 DNV-ST-0126 避振窗口。",
        en: "Coupled eigenvalue solver for tapered tubular tower, lumped rotor–nacelle assembly (RNA) inertia, and foundation lateral–rocking impedance (K_h, K_θ), checked against the DNV-ST-0126 Soft–Stiff corridor on the Campbell diagram."
      },
      equationHtml: "1 / <i>f</i><sub>SSI</sub><sup>2</sup> ≈ 1 / <i>f</i><sub>fixed</sub><sup>2</sup> + 1 / <i>f<sub>h</sub></i><sup>2</sup> + 1 / <i>f<sub>θ</sub></i><sup>2</sup>, &ensp; 1.10 <i>f</i><sub>1P,max</sub> ≤ <i>f</i><sub>1,SSI</sub> ≤ 0.90 <i>f</i><sub>3P,min</sub>",
      eqNote: {
        zh: "包含 5 MW 至 IEA 15 MW 海上单桩及山地扩展重力基础机型，展示前三阶耦合振型与频率折减率。",
        en: "Covers NREL 5-MW to IEA 15-MW offshore monopiles and onshore mountain spread footings with 3-mode shapes and SSI frequency shift."
      },
      pitfalls: {
        zh: [
          "固端假定落入 1P 共振：在深厚软黏土海床（Vs < 180 m/s）中忽略单桩泥面摇摆柔度，一阶自振频率会下移 10%–25%，极易从安全窗口跌入 1P 转频区！",
          "基础型式与场地错配：海上大容量风机受水深与冲刷控制多采用柔性单桩，而山地风电受岩土开挖约束采用扩展重力基础，二者摇摆–平动耦合刚度矩阵截然不同。",
          "只看额定转速单点：变速风机从切入到额定转速存在宽扇区扫频，还须同时留意二阶弯曲模态在高频段与 3P/6P 叶片通过频率的交叉。"
        ],
        en: [
          "Fixed-base illusion: ignoring mudline rocking flexibility in soft marine clay (Vs < 180 m/s) drops f₁ by 10%–25%, pushing a seemingly safe tower down into the 1P rotor band.",
          "Foundation-site mismatch: offshore 10–15 MW monopiles and onshore mountain spread footings exhibit fundamentally different lateral-rocking stiffness coupling.",
          "Single-RPM check: variable-speed turbines sweep across a full cut-in-to-rated RPM fan; check both the 1P–3P Soft–Stiff corridor for Mode 1 and 3P intersections for Mode 2."
        ]
      },
      script: {
        zh: "第六个工具评估土与结构相互作用对风机固有频率及避振窗口的影响。大型风机一阶频率位于一倍频转频与三倍频叶片通过频率之间的极窄走廊内；在海洋软土中若忽略单桩摇摆柔度，一阶频率会折减百分之十到二十而跌入一倍频共振带，须在全转速扇区校核耦合模态。",
        en: "Modern wind turbines operate inside a narrow Soft–Stiff frequency window between 1P rotor speed and 3P blade-passing excitation. Assuming a rigid fixed base is risky: in soft marine sediments, monopile rocking flexibility lowers fundamental frequency by 10 to 20 percent toward 1P resonance, requiring full-RPM Campbell verification."
      }
    },

    source: {
      num: "07",
      paneId: "stoolPaneSource",
      audioBase: "assets/audio/walkthroughs/tool-07",
      durSec: { zh: 27, en: 28 },
      mechanism: {
        zh: "联立 IASPEI 标准地震矩–矩震级定义、Wells–Coppersmith 有限断层几何标度律、Brune (1970) 圆盘裂纹 ω⁻² 震源谱与 Aki–Richards 双力偶下半球等面积投影震源球。",
        en: "Links IASPEI moment-magnitude scaling, Wells–Coppersmith fault-rupture geometry, the Brune (1970) circular-crack ω⁻² source spectrum, and Aki–Richards lower-hemisphere stereographic focal-mechanism beachballs."
      },
      equationHtml: "<i>M<sub>w</sub></i> = (2/3)(log<sub>10</sub><i>M</i><sub>0</sub> − 9.1), &ensp; <i>f<sub>c</sub></i> = 0.4906 <i>β</i> (Δ<i>σ</i> / <i>M</i><sub>0</sub>)<sup>1/3</sup>, &ensp; <i>A</i>(<i>f</i>) ∝ (2<i>πf</i>)<sup>2</sup><i>M</i><sub>0</sub> / [1 + (<i>f</i> / <i>f<sub>c</sub></i>)<sup>2</sup>]",
      eqNote: {
        zh: "地震矩 M₀ 采用国际单位制 N·m（常数项 9.1）；应力降 Δσ 控制拐角频率 f_c 与高频加速度平台。",
        en: "Seismic moment M₀ is in SI units N·m (offset 9.1); stress drop Δσ controls corner frequency f_c and high-frequency acceleration level."
      },
      pitfalls: {
        zh: [
          "单位制常数错差 10⁷：国际单位 N·m 对应常数 9.1，旧制 dyne·cm 对应 16.1，写反会导致地震矩与同震滑移量整体错开七个数量级。",
          "误解应力降 Δσ 的频段效应：Δσ 不改变低频地震矩 M₀，但高频加速度谱平台正比于 Δσ^(2/3)，应力降翻倍会显著推高短周期 PGA。",
          "近断层滥用点源谱：当震中距小于断层破裂长度 L_rup（如 Mw ≥ 7 大震近场）时，Brune 等效点源失效，必须改用有限断层子源叠加。"
        ],
        en: [
          "SI vs. CGS 10⁷ factor: N·m uses offset 9.1 whereas dyne·cm uses 16.1; mixing them shifts M₀ by seven orders of magnitude.",
          "Misreading stress drop Δσ: Δσ leaves low-frequency M₀ unchanged, whereas high-frequency spectral acceleration scales as Δσ^(2/3).",
          "Point-source misuse near faults: at distances shorter than rupture length L_rup (e.g., near-field Mw ≥ 7), Brune point sources break down and finite-fault subfault modeling is required."
        ]
      },
      script: {
        zh: "第七个工具串联矩震级、断层破裂尺度、Brune 高频震源谱与双力偶震源球。注意国际单位制地震矩常数项为 9.1；在固定地震矩条件下，增大应力降不会改变长周期位移，但会按三分之二次方显著推高高频加速度；当近场距离小于断层破裂长度时，须改用有限断层模型。",
        en: "Tool 07 links moment magnitude, fault-rupture scaling, the Brune omega-square spectrum, and moment-tensor beachballs. At fixed seismic moment in Newton-meters, raising stress drop leaves long-period displacement unchanged while boosting high-frequency acceleration to the two-thirds power. Whenever station distance falls below rupture length, replace point sources with finite-fault models."
      }
    },

    coord: {
      num: "08",
      paneId: "stoolPaneCoord",
      audioBase: "assets/audio/walkthroughs/tool-08",
      durSec: { zh: 29, en: 31 },
      mechanism: {
        zh: "打通大尺度地壳波场（FK / SPECFEM3D）与局部场地结构精细有限元（ABAQUS / OpenSees）跨尺度耦合中的大地坐标投影、网格方位旋转、竖向极性反转与矩张量基变换。",
        en: "Unifies WGS-84 geodetic projection, rotated local FEM box azimuths, FK vertical polarity conventions, and 6-component moment-tensor basis transformations across FK, SPECFEM3D, and local FEM solvers."
      },
      equationHtml: "<i>M<sub>rr</sub></i> = <i>M<sub>dd</sub></i>, &ensp;<i>M<sub>θθ</sub></i> = <i>M<sub>nn</sub></i>, &ensp;<i>M<sub>φφ</sub></i> = <i>M<sub>ee</sub></i>, &ensp;<i>M<sub>rθ</sub></i> = <i>M<sub>nd</sub></i>, &ensp;<i>M<sub>rφ</sub></i> = −<i>M<sub>ed</sub></i>, &ensp;<i>M<sub>θφ</sub></i> = −<i>M<sub>ne</sub></i>",
      eqNote: {
        zh: "Aki–Richards (North, East, Down) 与 Harvard/SPECFEM3D CMTSOLUTION (Up, South, East) 分量符号精确映射。",
        en: "Exact sign mapping between Aki–Richards (North, East, Down) and Harvard/SPECFEM3D CMTSOLUTION (Up, South, East)."
      },
      pitfalls: {
        zh: [
          "CMTSOLUTION 交叉项漏负号：从 Aki–Richards (N,E,D) 转入 SPECFEM3D 的 (r,θ,φ) 时，M_rφ = −M_ed 与 M_θφ = −M_ne 必须变号，漏掉负号会直接颠倒辐射花样象限！",
          "FK 竖向极性相反：朱露培教授 fk 程序输出的 .z 分量默认向上为正（+Up），而 Aki–Richards 解析格林函数向下为正（+Down），耦合人工边界时符号弄反会导致瑞利面波椭圆极化反向。",
          "局部网格只转坐标不转张量：有限元盒子沿断层走向旋转 +X' 轴后，不仅边界位移/速度矢量要旋转，自由场应力张量也必须执行 R·σ·Rᵀ 合同变换。"
        ],
        en: [
          "CMTSOLUTION off-diagonal sign flip: converting Aki–Richards (N,E,D) to SPECFEM3D (r,θ,φ) requires minus signs on M_rφ = −M_ed and M_θφ = −M_ne; omitting them flips radiation quadrants.",
          "FK vertical polarity convention: Lupei Zhu's fk outputs .z positive UP, whereas Aki–Richards analytical Green's functions define +Z DOWN; mixing them reverses Rayleigh-wave retrograde motion.",
          "Incomplete tensor rotation: when aligning a local FEM mesh (+X') with fault strike, rotate both velocity/displacement vectors (R·u) and full free-field stress tensors (R·σ·Rᵀ)."
        ]
      },
      script: {
        zh: "第八个工具消除跨尺度波场耦合中的坐标、极性与矩张量符号误差：从北东下坐标系转入三维谱元程序的震源解文件时，径向东分量与南东交叉分量必须变负号；FK 程序竖向分量默认向上为正，与解析格林函数相反；局部有限元网格旋转后，边界速度与应力张量须同步做正交旋转。",
        en: "Tool 08 prevents coordinate, polarity, and tensor-sign errors across multiscale solvers. Mapping Aki–Richards North-East-Down tensors to SPECFEM3D CMTSOLUTION requires minus signs on M_rφ and M_θφ; FK outputs vertical motion positive upward unlike positive-down analytical formulas; and rotated local FEM boxes require orthogonal rotation of both velocity and stress tensors."
      }
    },

    wave: {
      num: "09",
      paneId: "stoolPaneWave",
      audioBase: "assets/audio/walkthroughs/tool-09",
      durSec: { zh: 30, en: 27 },
      mechanism: {
        zh: "各向同性弹性动力学波速–模量互算、品质因子 Q 与双频 Rayleigh 阻尼（α_M, β_K）拟合、最短波长空间色散准则以及二维/三维黏弹性人工边界弹簧–阻尼器参数整定。",
        en: "Isotropic elastodynamic wave-modulus conversion, constant-Q to dual-frequency Rayleigh damping (α_M, β_K) fitting, minimum-wavelength mesh dispersion sizing, and 2D/3D viscoelastic artificial-boundary spring–dashpot calibration."
      },
      equationHtml: "<i>ξ</i>(<i>f</i>) = <i>α<sub>M</sub></i> / (4<i>πf</i>) + <i>πβ<sub>K</sub>f</i>, &ensp; Δ<i>x</i><sub>max</sub> ≤ <i>V</i><sub>s,min</sub> / (8–10 <i>f</i><sub>max</sub>), &ensp; <i>K<sub>bN</sub></i> = <i>α<sub>N</sub>G</i> / <i>R<sub>b</sub></i>, &ensp; <i>C<sub>bT</sub></i> = <i>ρV<sub>s</sub></i>",
      eqNote: {
        zh: "三维边界修正系数取 α_N ≈ 1.33, α_T ≈ 0.67；二维平面应变取 α_N ≈ 1.00, α_T ≈ 0.50。",
        en: "Recommended spring modifiers: 3D (α_N ≈ 1.33, α_T ≈ 0.67) vs. 2D plane-strain (α_N ≈ 1.00, α_T ≈ 0.50)."
      },
      pitfalls: {
        zh: [
          "饱和软土网格色散与泊松比奇异：饱和软黏土 Vp ≈ 1500 m/s 而 Vs 仅 150 m/s（ν → 0.495），网格尺寸必须严格由最短剪切波长 Vs_min / f_max 控制，绝不可按 Vp 划分！",
          "Rayleigh 阻尼双锚点过窄：若 [f₁, f₂] 选得太近，高频刚度比例项 πβ_K f 会急剧过阻尼抹平高频波峰，同时严重压缩显式积分临界时间步长。",
          "二维/三维人工边界参数混套：三维与二维柱面散射曲率不同，弹簧系数（1.33/0.67 与 1.0/0.5）不能混抄，且边界半径 R_b 应取散射源到人工边界的特征距离。"
        ],
        en: [
          "Saturated soft-soil mesh trap: in undrained clay (Vp ≈ 1500 m/s, Vs ≈ 150 m/s, ν → 0.495), element size must be governed strictly by minimum shear wavelength Vs_min / f_max, never Vp.",
          "Narrow Rayleigh anchor band: placing [f₁, f₂] too close causes stiffness-proportional damping (πβ_K f) to overdamp high frequencies and crush explicit CFL time steps.",
          "2D vs. 3D boundary spring mix-up: spherical (3D: 1.33 / 0.67) and cylindrical (2D: 1.00 / 0.50) geometric recovery springs differ, and R_b denotes scatterer-to-boundary radius."
        ]
      },
      script: {
        zh: "第九个工具校核波速模量换算、瑞利阻尼拟合、网格步长与黏弹性人工边界系数。饱和软土纵波波速虽高但剪切波速极低，网格尺寸必须按最短剪切波长的八分之一至十分之一控制色散；瑞利阻尼双锚定频率须包络场地与结构主频带；二维与三维人工边界弹簧系数须乘以节点从属面积。",
        en: "Tool 09 calibrates wave moduli, Rayleigh damping, dispersion-safe mesh size, and viscoelastic boundary springs. In saturated soft clay, element size must be governed strictly by minimum shear-wave wavelength rather than P-wave speed; Rayleigh anchor frequencies must bracket both site and structure modes; and 2D versus 3D boundary springs must scale by nodal tributary area."
      }
    }
  };

  const UI_TEXT = {
    zh: {
      playBtn: "原理解析语音导览",
      playingBtn: "暂停导览",
      notesShow: "物理机制与建模要点 ▾",
      notesHide: "收起要点 ▴",
      colMech: "物理机制",
      colEq: "核心控制关系",
      colPitfall: "建模准则与注意事项",
      scriptHead: "语音导览文稿"
    },
    en: {
      playBtn: "Method & Modeling Audio",
      playingBtn: "Pause Audio",
      notesShow: "Mechanism & Modeling Notes ▾",
      notesHide: "Hide Notes ▴",
      colMech: "Physical Mechanism",
      colEq: "Governing Relation",
      colPitfall: "Modeling Guidelines & Notes",
      scriptHead: "Audio Guide Transcript"
    }
  };

  function detectSiteLang() {
    const zhPill = document.querySelector("#langToggle span:last-child");
    const enPill = document.querySelector("#langToggle span:first-child");
    if (zhPill && zhPill.classList.contains("active")) return "zh";
    if (enPill && enPill.classList.contains("active")) return "en";
    try {
      const saved = sessionStorage.getItem("site_lang");
      if (saved === "zh" || saved === "en") return saved;
      const q = new URLSearchParams(window.location.search).get("lang");
      if (q === "zh" || q === "en") return q;
    } catch (e) {}
    const htmlLang = (document.documentElement.lang || "").toLowerCase();
    return htmlLang.startsWith("zh") ? "zh" : "en";
  }

  function fmtSec(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  let activeController = null;
  const openDrawerSet = new Set();

  function stopActivePlayback() {
    if (activeController) {
      activeController.stop();
      activeController = null;
    }
  }

  function buildGuideForTool(key, cfg, paneEl, siteLang) {
    if (!paneEl) return;
    const existing = paneEl.querySelector(".stools-guide");
    if (existing) existing.remove();

    let voiceLang = "en";
    let speedIdx = 0;
    let isPlaying = false;
    let audioEl = null;

    const wrap = document.createElement("div");
    wrap.className = "stools-guide";
    wrap.setAttribute("data-walkthrough-key", key);

    function currentAudioUrl() {
      return `${cfg.audioBase}-${voiceLang}.m4a?v=20261229e`;
    }

    function ensureAudio() {
      const url = currentAudioUrl();
      if (!audioEl || audioEl.dataset.srcUrl !== url) {
        if (audioEl) {
          try { audioEl.pause(); } catch (e) {}
        }
        audioEl = new Audio(url);
        audioEl.preload = "metadata";
        audioEl.dataset.srcUrl = url;
        audioEl.addEventListener("loadedmetadata", () => {
          if (audioEl && audioEl.duration > 0) {
            updatePlayUi(isPlaying, audioEl.currentTime, audioEl.duration);
          }
        });
        audioEl.addEventListener("timeupdate", () => {
          if (audioEl) {
            updatePlayUi(!audioEl.paused, audioEl.currentTime, audioEl.duration || cfg.durSec[voiceLang]);
          }
        });
        audioEl.addEventListener("ended", () => {
          isPlaying = false;
          if (activeController === controller) activeController = null;
          updatePlayUi(false, 0, audioEl ? audioEl.duration : cfg.durSec[voiceLang]);
        });
      }
      audioEl.playbackRate = SPEEDS[speedIdx];
      return audioEl;
    }

    function updatePlayUi(playing, curSec, totalSec) {
      const L = UI_TEXT[siteLang] || UI_TEXT.en;
      const playBtn = wrap.querySelector('[data-role="play"]');
      const iconEl = wrap.querySelector('[data-role="icon"]');
      const lblEl = wrap.querySelector('[data-role="play-label"]');
      const rangeEl = wrap.querySelector('[data-role="range"]');
      const timeEl = wrap.querySelector('[data-role="time"]');
      if (!playBtn) return;
      playBtn.classList.toggle("is-playing", playing);
      iconEl.textContent = playing ? "❚❚" : "▶";
      lblEl.textContent = playing ? L.playingBtn : L.playBtn;
      const dur = Math.max(1, totalSec || cfg.durSec[voiceLang] || 27);
      const cur = Math.min(dur, Math.max(0, curSec || 0));
      rangeEl.value = String(Math.round((cur / dur) * 1000));
      timeEl.textContent = `${fmtSec(cur)} / ${fmtSec(dur)}`;
    }

    const controller = {
      stop() {
        isPlaying = false;
        if (audioEl) {
          try {
            audioEl.pause();
            audioEl.currentTime = 0;
          } catch (e) {}
        }
        updatePlayUi(false, 0, audioEl && audioEl.duration ? audioEl.duration : cfg.durSec[voiceLang]);
      }
    };

    function renderContent() {
      const L = UI_TEXT[siteLang] || UI_TEXT.en;
      const isOpen = openDrawerSet.has(key);
      const estDur = cfg.durSec[voiceLang] || 27;
      const pitfallsHtml = (cfg.pitfalls[siteLang] || cfg.pitfalls.en)
        .map((item) => `<li>${item}</li>`)
        .join("");

      wrap.innerHTML = `
        <div class="stools-guide-bar">
          <div class="stools-guide-player">
            <button type="button" class="stools-guide-play" data-role="play">
              <span class="stools-guide-icon" data-role="icon">▶</span>
              <span data-role="play-label">${L.playBtn}</span>
            </button>
            <div class="stools-guide-progress-wrap">
              <input type="range" class="stools-guide-range" data-role="range" min="0" max="1000" value="0" aria-label="Audio timeline" />
              <span class="stools-guide-time" data-role="time">00:00 / ${fmtSec(estDur)}</span>
            </div>
            <button type="button" class="stools-guide-pill" data-role="speed" title="Playback speed">${SPEEDS[speedIdx] === 1.25 ? "1.25" : SPEEDS[speedIdx].toFixed(1)}×</button>
            <div class="stools-guide-lang" role="group" aria-label="Audio language">
              <button type="button" data-voice-lang="en" class="${voiceLang === "en" ? "is-active" : ""}">EN</button>
              <button type="button" data-voice-lang="zh" class="${voiceLang === "zh" ? "is-active" : ""}">中文</button>
            </div>
          </div>
          <div class="stools-guide-actions">
            <button type="button" class="stools-guide-linkbtn" data-role="toggle" aria-expanded="${isOpen ? "true" : "false"}">${isOpen ? L.notesHide : L.notesShow}</button>
          </div>
        </div>
        <div class="stools-guide-drawer" data-role="drawer" ${isOpen ? "" : "hidden"}>
          <div class="stools-guide-grid">
            <div class="stools-guide-col">
              <h4>01 · ${L.colMech}</h4>
              <p>${cfg.mechanism[siteLang] || cfg.mechanism.en}</p>
            </div>
            <div class="stools-guide-col">
              <h4>02 · ${L.colEq}</h4>
              <p class="stools-guide-eq">${cfg.equationHtml}</p>
              <p class="stools-guide-eq-note">${cfg.eqNote[siteLang] || cfg.eqNote.en}</p>
            </div>
            <div class="stools-guide-col">
              <h4>03 · ${L.colPitfall}</h4>
              <ol class="stools-guide-pitfalls">${pitfallsHtml}</ol>
            </div>
          </div>
          <div class="stools-guide-script">
            <div class="stools-guide-script-head">
              <span>${L.scriptHead} (${voiceLang === "zh" ? "中文" : "English"} · Tool ${cfg.num})</span>
              <span class="stools-guide-script-meta">${fmtSec(estDur)}</span>
            </div>
            <p data-role="script-body">${cfg.script[voiceLang] || cfg.script.en}</p>
          </div>
        </div>
      `;

      wireControls();
    }

    async function togglePlay() {
      const a = ensureAudio();
      if (isPlaying && !a.paused) {
        isPlaying = false;
        a.pause();
        if (activeController === controller) activeController = null;
        updatePlayUi(false, a.currentTime, a.duration || cfg.durSec[voiceLang]);
        return;
      }

      stopActivePlayback();
      a.playbackRate = SPEEDS[speedIdx];
      isPlaying = true;
      activeController = controller;
      try {
        await a.play();
        updatePlayUi(true, a.currentTime, a.duration || cfg.durSec[voiceLang]);
      } catch (e) {
        isPlaying = false;
        if (activeController === controller) activeController = null;
        updatePlayUi(false, a.currentTime || 0, a.duration || cfg.durSec[voiceLang]);
      }
    }

    function wireControls() {
      const playBtn = wrap.querySelector('[data-role="play"]');
      const rangeEl = wrap.querySelector('[data-role="range"]');
      const speedBtn = wrap.querySelector('[data-role="speed"]');
      const toggleBtn = wrap.querySelector('[data-role="toggle"]');
      const drawerEl = wrap.querySelector('[data-role="drawer"]');

      playBtn.addEventListener("click", togglePlay);

      speedBtn.addEventListener("click", () => {
        speedIdx = (speedIdx + 1) % SPEEDS.length;
        const sp = SPEEDS[speedIdx];
        speedBtn.textContent = `${sp === 1.25 ? "1.25" : sp.toFixed(1)}×`;
        if (audioEl) audioEl.playbackRate = sp;
      });

      rangeEl.addEventListener("input", () => {
        const a = ensureAudio();
        const dur = a.duration || cfg.durSec[voiceLang] || 27;
        const targetTime = (Number(rangeEl.value) / 1000) * dur;
        if (a.readyState >= 1) {
          a.currentTime = targetTime;
        }
        updatePlayUi(isPlaying, targetTime, dur);
      });

      wrap.querySelectorAll("[data-voice-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = btn.getAttribute("data-voice-lang");
          if (next === voiceLang) return;
          controller.stop();
          audioEl = null;
          voiceLang = next;
          renderContent();
        });
      });

      toggleBtn.addEventListener("click", () => {
        const L = UI_TEXT[siteLang] || UI_TEXT.en;
        const willOpen = drawerEl.hasAttribute("hidden");
        if (willOpen) {
          drawerEl.removeAttribute("hidden");
          openDrawerSet.add(key);
        } else {
          drawerEl.setAttribute("hidden", "");
          openDrawerSet.delete(key);
        }
        toggleBtn.setAttribute("aria-expanded", String(willOpen));
        toggleBtn.textContent = willOpen ? L.notesHide : L.notesShow;
      });
    }

    renderContent();
    paneEl.insertBefore(wrap, paneEl.firstChild);
  }

  function mountAllWalkthroughs() {
    const shell = document.querySelector("#seismicToolsMount .stools-shell");
    if (!shell || shell.dataset.walkthroughMounted === "1") return;
    stopActivePlayback();
    shell.dataset.walkthroughMounted = "1";

    const siteLang = detectSiteLang();
    Object.keys(WALKTHROUGHS).forEach((key) => {
      const cfg = WALKTHROUGHS[key];
      const paneEl = document.getElementById(cfg.paneId);
      buildGuideForTool(key, cfg, paneEl, siteLang);
    });

    shell.querySelectorAll("[data-stool-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        stopActivePlayback();
      });
    });
  }

  function init() {
    mountAllWalkthroughs();

    const root = document.getElementById("pageRoot") || document.body;
    const obs = new MutationObserver(() => {
      mountAllWalkthroughs();
    });
    obs.observe(root, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
