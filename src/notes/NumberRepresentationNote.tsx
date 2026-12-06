import { useMemo, useState } from 'react';
import { AlertTriangle, Binary, Calculator, Lightbulb, Sigma } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

function ModuloRingSvg() {
  const N = 64;
  const cx = 250;
  const cy = 200;
  const R = 130;
  return (
    <svg viewBox="0 0 900 400" className="w-full" role="img" aria-label="模 2 的 n 次方计数器环与补码同余关系">
      <rect x="16" y="16" width="868" height="368" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
      <text x="40" y="50" fontSize="15" fontWeight="700" fill="#2C2825">模 2ⁿ 计数器环：减法在有限位宽下等价于加上补数</text>

      <circle cx={cx} cy={cy} r={R} fill="#FAF8F5" stroke="#D8D0C5" strokeWidth="2" />
      {Array.from({ length: N }, (_, i) => {
        const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
        const x1 = cx + Math.cos(angle) * (R - 6);
        const y1 = cy + Math.sin(angle) * (R - 6);
        const x2 = cx + Math.cos(angle) * (R + 5);
        const y2 = cy + Math.sin(angle) * (R + 5);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#C9BFB1" strokeWidth="1.4" />;
      })}
      <text x={cx} y={cy - R - 12} textAnchor="middle" fontSize="13" fill="#6B6258">0</text>
      <text x={cx + R + 18} y={cy + 5} fontSize="13" fill="#6B6258">2ⁿ⁻¹</text>
      <text x={cx - R - 34} y={cy + 5} fontSize="13" fill="#6B6258">−2ⁿ⁻¹</text>

      <path d={`M ${cx + 70} ${cy - 110} A ${R} ${R} 0 0 1 ${cx + 120} ${cy + 20}`} fill="none" stroke="#C4925A" strokeWidth="3" />
      <text x={cx + 128} y={cy - 82} fontSize="13" fontWeight="700" fill="#A65E35">正走 253 格</text>
      <path d={`M ${cx + 70} ${cy - 110} A ${R} ${R} 0 0 0 ${cx - 60} ${cy - 120}`} fill="none" stroke="#6B8E78" strokeWidth="3" />
      <text x={cx - 150} y={cy - 130} fontSize="13" fontWeight="700" fill="#2F5D45">回退 3 格</text>

      <text x="44" y="104" fontSize="14" fontWeight="700" fill="#7A4A25">同余关系</text>
      <text x="44" y="132" fontSize="13" fill="#57534E">−3 ≡ 2⁸ − 3 = 253 (mod 2⁸)</text>
      <text x="44" y="158" fontSize="13" fill="#57534E">A − B ≡ A + (2ⁿ − B) (mod 2ⁿ)</text>
      <text x="44" y="184" fontSize="13" fill="#57534E">最高位进位自然丢弃 ⇒ 无需减法器</text>

      <text x="44" y="230" fontSize="14" fontWeight="700" fill="#2F5D45">8 位补码验证</text>
      <text x="44" y="258" fontSize="13" fill="#57534E">5 − 3 = 5 + 253 = 258</text>
      <text x="44" y="284" fontSize="13" fill="#57534E">258 mod 256 = 2 ✓</text>
      <text x="44" y="310" fontSize="13" fill="#57534E">253 = 1111 1101₂</text>

      <text x="44" y="352" fontSize="12" fill="#8A7D6B">模 2ⁿ 是补码运算的数学基础：有限位宽运算天然按模回绕。</text>
    </svg>
  );
}

function FloatLayoutSvg() {
  return (
    <svg viewBox="0 0 900 330" className="w-full" role="img" aria-label="IEEE 754 单精度浮点 32 位字段布局">
      <rect x="20" y="20" width="860" height="290" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
      <text x="44" y="52" fontSize="15" fontWeight="700" fill="#2C2825">IEEE 754 单精度（binary32）：32 bit = 1 + 8 + 23</text>

      <rect x="44" y="78" width="56" height="64" rx="8" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="72" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A25">S</text>
      <text x="72" y="124" textAnchor="middle" fontSize="12" fill="#8A6A45">1 位</text>

      <rect x="108" y="78" width="176" height="64" rx="8" fill="#F4F7F3" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="196" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2F5D45">E 阶码</text>
      <text x="196" y="124" textAnchor="middle" fontSize="12" fill="#4F7F63">8 位 · 移码 · 偏置 127</text>

      <rect x="292" y="78" width="576" height="64" rx="8" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="580" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4A443F">M 尾数字段</text>
      <text x="580" y="124" textAnchor="middle" fontSize="12" fill="#57534E">23 位 · 规格化数隐含最高位 1</text>

      <text x="44" y="178" fontSize="14" fontWeight="700" fill="#7A4A25">例：−12.75 的编码</text>
      <rect x="44" y="194" width="26" height="38" rx="5" fill="#FAF1E6" stroke="#E3C6A4" />
      <text x="57" y="219" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A25">1</text>
      <rect x="76" y="194" width="146" height="38" rx="5" fill="#F4F7F3" stroke="#B8D0C1" />
      <text x="149" y="219" textAnchor="middle" fontSize="13" fontFamily="monospace" fill="#2F5D45">1000 0010</text>
      <rect x="228" y="194" width="470" height="38" rx="5" fill="#F3EFE8" stroke="#D8D0C5" />
      <text x="463" y="219" textAnchor="middle" fontSize="13" fontFamily="monospace" fill="#4A443F">1001 1000 0000 0000 0000 000</text>

      <text x="44" y="262" fontSize="13" fill="#57534E">S=1（负）　E=130 ⇒ 真实阶 3　M=10011…　⇒ 1.10011₂ × 2³ = −1100.11₂ = −12.75</text>
      <text x="44" y="288" fontSize="13" fill="#8A6A45">按 4 位分组：1100 0001 0100 1100 0000 0000 0000 0000 = 0xC14C0000</text>
    </svg>
  );
}

const toBin8 = (n: number) => (n & 0xff).toString(2).padStart(8, '0');

function signed8(n: number) {
  const v = n & 0xff;
  return v >= 128 ? v - 256 : v;
}

function ComplementLab() {
  const [a, setA] = useState(-12);
  const [b, setB] = useState(25);

  const aBits = a & 0xff;
  const bBits = b & 0xff;
  const raw = aBits + bBits;
  const sum8 = raw & 0xff;
  const signedSum = signed8(sum8);

  const cInSign = ((aBits & 0x7f) + (bBits & 0x7f)) >> 7;
  const cOut = raw >> 8;
  const OF = cInSign !== cOut;
  const SF = (sum8 >> 7) & 1;
  const ZF = sum8 === 0;
  const CF = cOut;

  const flagItems = [
    { key: 'OF', value: OF, desc: '溢出：C₇ ⊕ C₈ = 1，有符号结果越界' },
    { key: 'SF', value: SF, desc: '符号：结果最高位，1 表示负数' },
    { key: 'ZF', value: ZF, desc: '零标志：8 位结果全为 0' },
    { key: 'CF', value: CF, desc: '进位：无符号运算从第 8 位向外的进位' },
  ];

  const rows = [
    { label: '[A]补', bits: toBin8(aBits), color: '#2F5D45' },
    { label: '[B]补', bits: toBin8(bBits), color: '#2F5D45' },
    { label: '结果', bits: toBin8(sum8), color: OF ? '#9A3412' : '#7A4A25' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="rounded-2xl border border-[#E8E1D6] bg-white p-4">
          <div className="flex items-center justify-between text-sm font-semibold text-[#57534E]">
            <span>操作数 A（−128 ~ 127）</span>
            <span className="font-mono text-lg font-bold text-[#2F5D45]">{a}</span>
          </div>
          <input
            type="range"
            min={-128}
            max={127}
            value={a}
            onChange={(e) => setA(Number(e.target.value))}
            className="mt-3 w-full accent-[#6B8E78]"
          />
          <div className="mt-1 text-sm text-[#8C837A]">[A]补 = {toBin8(aBits)}</div>
        </label>
        <label className="rounded-2xl border border-[#E8E1D6] bg-white p-4">
          <div className="flex items-center justify-between text-sm font-semibold text-[#57534E]">
            <span>操作数 B（−128 ~ 127）</span>
            <span className="font-mono text-lg font-bold text-[#8A6A45]">{b}</span>
          </div>
          <input
            type="range"
            min={-128}
            max={127}
            value={b}
            onChange={(e) => setB(Number(e.target.value))}
            className="mt-3 w-full accent-[#C4925A]"
          />
          <div className="mt-1 text-sm text-[#8C837A]">[B]补 = {toBin8(bBits)}</div>
        </label>
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">8 位补码加法竖式</span>
          <span className="text-sm text-[#8C837A]">最高位为符号位，橙色框标注</span>
        </div>
        <div className="space-y-2 overflow-x-auto">
          {rows.map((row) => (
            <div key={row.label} className="flex min-w-[520px] items-center gap-3">
              <span className="w-16 shrink-0 text-right font-mono text-sm font-semibold text-[#57534E]">{row.label}</span>
              <div className="flex gap-1">
                {row.bits.split('').map((bit, i) => (
                  <span
                    key={i}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md border font-mono text-sm font-bold ${
                      i === 0
                        ? 'border-[#C4925A] bg-[#FFF8EE] text-[#8A5A2B]'
                        : 'border-[#E6DFD3] bg-white text-[#2C2825]'
                    } ${row.label === '结果' ? 'ring-1 ring-[#D8D0C5]' : ''}`}
                  >
                    {bit}
                  </span>
                ))}
              </div>
              <span className="text-sm font-medium" style={{ color: row.color }}>
                {row.label === '结果'
                  ? `有符号 ${signedSum} ／ 无符号 ${sum8}`
                  : row.label === '[A]补'
                    ? a
                    : b}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-2 border-t border-[#E6DFD3] pt-3 text-sm text-[#57534E] sm:grid-cols-2">
          <div>十进制验算：{a} + {b} = {a + b}</div>
          <div>8 位截断：有符号 {signedSum}，无符号 {sum8}</div>
          <div>进符号位 C₇ = {cInSign}，出符号位 C₈ = {cOut}</div>
          <div>OF = C₇ ⊕ C₈ = {OF ? '1（溢出）' : '0（未溢出）'}</div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {flagItems.map((f) => (
          <div
            key={f.key}
            className={`rounded-xl border p-3.5 ${
              f.value ? 'border-[#E3C6A4] bg-[#FFF8EE]' : 'border-[#DCE6DE] bg-[#F4F7F3]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-[#57534E]">{f.key}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-sm font-bold ${
                  f.value ? 'bg-[#C4925A] text-white' : 'bg-[#6B8E78] text-white'
                }`}
              >
                {f.value ? 1 : 0}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{f.desc}</p>
          </div>
        ))}
      </div>

      {OF && (
        <div className="flex items-start gap-3 rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
          <p className="text-[15px] leading-relaxed text-[#7A4A25]">
            <strong>有符号溢出。</strong>真实和 {a + b} 超出 8 位补码范围 −128 ~ 127，结果不可信。
            OF 只反映有符号溢出，CF 只反映无符号进位，两者相互独立。
          </p>
        </div>
      )}
    </div>
  );
}

const PRESETS = ['-12.75', '0.1', '0.2', '0.3', '1', '-0'];

function FloatLab() {
  const [text, setText] = useState('-12.75');
  const value = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(value);

  const decoded = useMemo(() => {
    if (!valid) return null;
    const f = new Float32Array(1);
    f[0] = value;
    const bits = new Uint32Array(f.buffer)[0];
    const sign = bits >>> 31;
    const exp = (bits >>> 23) & 0xff;
    const frac = bits & 0x7fffff;
    const bin = bits.toString(2).padStart(32, '0');
    const expBin = ((bits >>> 23) & 0xff).toString(2).padStart(8, '0');
    let kind = '规格化数';
    let realExp = exp - 127;
    let mantissa = `1.${frac.toString(2).padStart(23, '0')}`;
    if (exp === 0) {
      kind = frac === 0 ? '零' : '非规格化数';
      realExp = -126;
      mantissa = `0.${frac.toString(2).padStart(23, '0')}`;
    } else if (exp === 255) {
      kind = frac === 0 ? '无穷大' : 'NaN';
      realExp = 128;
      mantissa = frac === 0 ? '—' : 'NaN';
    }
    const hex = `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`;
    const exact = exp === 0 || exp === 255 ? NaN : (sign ? -1 : 1) * (1 + frac / 2 ** 23) * 2 ** (exp - 127);
    return { bits, sign, exp, frac, bin, expBin, kind, realExp, mantissa, hex, exact };
  }, [value, valid]);

  const f32a = new Float32Array([0.1])[0];
  const f32b = new Float32Array([0.2])[0];
  const f32sum = new Float32Array([f32a + f32b])[0];
  const bitsOf = (n: number) => {
    const f = new Float32Array(1);
    f[0] = n;
    return `0x${new Uint32Array(f.buffer)[0].toString(16).toUpperCase().padStart(8, '0')}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1">
          <span className="text-sm font-semibold text-[#57534E]">输入十进制数（实时编码为 binary32）</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#D8D0C5] bg-white px-4 py-2.5 font-mono text-lg text-[#2C2825] outline-none transition focus:border-[#6B8E78] focus:ring-4 focus:ring-[#6B8E78]/10"
            placeholder="-12.75"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setText(p)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                text === p
                  ? 'border-[#6B8E78] bg-[#EFF5F1] text-[#2F5D45]'
                  : 'border-[#E6DFD3] bg-white text-[#57534E] hover:bg-[#F7F3EC]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {!valid || !decoded ? (
        <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] p-4 text-[15px] text-[#7A4A25]">
          请输入有限十进制数（例如 -12.75）。NaN 与 Infinity 属于特殊编码，不在规格化数拆解范围内。
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">32 位字段实时拆解</span>
              <span className="rounded-full bg-white px-3 py-1 font-mono text-sm font-semibold text-[#8A6A45]">
                {decoded.hex}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="rounded-lg border border-[#E3C6A4] bg-[#FFF8EE] px-3 py-2">
                <div className="text-sm text-[#8A6A45]">S 符号</div>
                <div className="font-mono text-lg font-bold text-[#7A4A25]">{decoded.sign}</div>
              </div>
              <div className="rounded-lg border border-[#B8D0C1] bg-[#F1F6F2] px-3 py-2">
                <div className="text-sm text-[#4F7F63]">E 阶码</div>
                <div className="font-mono text-lg font-bold text-[#2F5D45]">{decoded.exp}</div>
                <div className="font-mono text-sm text-[#4F7F63]">{decoded.expBin}</div>
              </div>
              <div className="min-w-[220px] flex-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2">
                <div className="text-sm text-[#78716C]">M 尾数（23 位）</div>
                <div className="break-all font-mono text-sm font-semibold text-[#2C2825]">
                  {decoded.frac.toString(2).padStart(23, '0')}
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1">
              {decoded.bin.split('').map((bit, i) => (
                <span
                  key={i}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md border font-mono text-sm font-bold ${
                    i === 0
                      ? 'border-[#C4925A] bg-[#FFF8EE] text-[#8A5A2B]'
                      : i <= 8
                        ? 'border-[#B8D0C1] bg-[#F1F6F2] text-[#2F5D45]'
                        : 'border-[#E6DFD3] bg-white text-[#2C2825]'
                  }`}
                >
                  {bit}
                </span>
              ))}
            </div>
            <p className="mt-2 text-sm text-[#8C837A]">橙 = 符号位，绿 = 8 位阶码，其余 = 23 位尾数</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#E8E1D6] bg-white p-4">
              <div className="text-sm font-bold tracking-wider text-[#5F6F65] uppercase">类型与真值</div>
              <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
                编码类型：<strong>{decoded.kind}</strong>
                <br />
                真实阶（E − 127）：<strong>{decoded.exp === 0 || decoded.exp === 255 ? '特殊' : decoded.realExp}</strong>
                <br />
                尾数形式：<span className="font-mono text-sm">{decoded.mantissa}</span>
                <br />
                还原值：<strong>{Number.isNaN(decoded.exact) ? decoded.kind : decoded.exact}</strong>
              </p>
            </div>
            <div className="rounded-2xl border border-[#E8E1D6] bg-white p-4">
              <div className="text-sm font-bold tracking-wider text-[#8A6A45] uppercase">解码公式</div>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#FAF8F5] p-3 font-mono text-sm leading-relaxed text-[#4A443F]">
                {`V = (−1)^S × 1.M × 2^(E−127)\nS = ${decoded.sign}\nE−127 = ${decoded.exp === 0 || decoded.exp === 255 ? '特殊' : decoded.realExp}\nM = 0.${decoded.frac.toString(2).padStart(23, '0')}`}
              </pre>
            </div>
          </div>
        </>
      )}

      <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
        <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
          <Sigma className="h-4 w-4" />
          精度损失：0.1 + 0.2 ≠ 0.3 的位级解释
        </div>
        <div className="mt-3 space-y-2 font-mono text-[15px] leading-relaxed text-[#5C3D22]">
          <div>0.1 → {bitsOf(f32a)}（实际 ≈ {f32a.toPrecision(10)}）</div>
          <div>0.2 → {bitsOf(f32b)}（实际 ≈ {f32b.toPrecision(10)}）</div>
          <div>和 → {bitsOf(f32sum)}（实际 ≈ {f32sum.toPrecision(10)}）</div>
          <div>0.3 → {bitsOf(0.3)}（实际 ≈ {new Float32Array([0.3])[0].toPrecision(10)}）</div>
          <div className="pt-1 text-[#7A4A25]">JS 双精度：0.1 + 0.2 = {(0.1 + 0.2).toPrecision(20)}</div>
        </div>
        <p className={`mt-3 ${BODY} text-[#7A4A25]`}>
          0.1 与 0.2 的二进制展开均为无限循环小数，23 位（float32）或 52 位（float64）尾数只能截断保存。
          两个截断值相加后，结果与 0.3 的最近可表示值相差 1 个 ulp 量级。这不是语言缺陷，而是 IEEE 754 的
          <strong>表示精度上限</strong>。
        </p>
      </div>
    </div>
  );
}

export function NumberRepresentationNote() {
  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            CO.02 · 数据的表示与运算
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 26 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          定点数编码、补码运算与 IEEE 754：位级表示、溢出判定与精度分析
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇给出原码 / 反码 / 补码 / 移码的严谨定义与表示范围，推导单符号位与双符号位溢出判定，
          完整还原 −12.75 的 binary32 编码，并附 8 位补码加法器与浮点解码实验室。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            n 位寄存器只有 2ⁿ 个状态，像一个<strong>模 2ⁿ 的计数器环</strong>：正向走满一圈回到原点，
            反向走 3 格与正向走 2ⁿ−3 格落在同一位置。补码正是利用这种<strong>同余关系</strong>，
            把减法改写为加法，使 ALU 只需一套加法电路。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>真值</strong>是带符号的数学数值；<strong>机器数</strong>是它在寄存器中的二进制编码。
              设字长为 n，最高位为符号位，四种定点整数编码定义如下：
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">编码</th>
                    <th className="py-2.5 pr-4 font-semibold">定义（x 为真值绝对值）</th>
                    <th className="py-2.5 pr-4 font-semibold">+5（n=8）</th>
                    <th className="py-2.5 pr-4 font-semibold">−5（n=8）</th>
                    <th className="py-2.5 font-semibold">表示范围</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">原码</td>
                    <td className="py-3 pr-4">符号位 + 绝对值</td>
                    <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                    <td className="py-3 pr-4 font-mono text-sm">1000 0101</td>
                    <td className="py-3">−(2ⁿ⁻¹−1) ~ +(2ⁿ⁻¹−1)，有 ±0</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">反码</td>
                    <td className="py-3 pr-4">负数：符号位不变，数值位按位取反</td>
                    <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                    <td className="py-3 pr-4 font-mono text-sm">1111 1010</td>
                    <td className="py-3">同原码，有 ±0</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">补码</td>
                    <td className="py-3 pr-4">负数：反码 + 1；等价于 2ⁿ − x</td>
                    <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                    <td className="py-3 pr-4 font-mono text-sm">1111 1011</td>
                    <td className="py-3">−2ⁿ⁻¹ ~ +(2ⁿ⁻¹−1)，唯一 0</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">移码</td>
                    <td className="py-3 pr-4">补码符号位取反，即 E = e + 2ⁿ⁻¹</td>
                    <td className="py-3 pr-4 font-mono text-sm">1000 0101</td>
                    <td className="py-3 pr-4 font-mono text-sm">0111 1011</td>
                    <td className="py-3">−2ⁿ⁻¹ ~ +(2ⁿ⁻¹−1)，用于阶码</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>补码的数学定义：</strong>对 n 位字长，[x]<sub>补</sub> = x + 2ⁿ（x &lt; 0 时），
              因此 [−x]<sub>补</sub> 可由“各位取反、末位加 1”得到。补码把符号位纳入运算，
              <strong>加法器无需区分正负</strong>，这是计算机统一加减法的根基。
            </p>
            <p>
              <strong>补码加减法规则：</strong>[A ± B]<sub>补</sub> = [A]<sub>补</sub> + [±B]<sub>补</sub>，
              符号位与数值位一起参加运算，最高位产生的进位<strong>直接丢弃</strong>。
              减法 [A − B]<sub>补</sub> = [A]<sub>补</sub> + [−B]<sub>补</sub>，其中 [−B]<sub>补</sub> 由 [B]<sub>补</sub> 连同符号位全部取反再加 1 得到。
            </p>
            <p>
              <strong>溢出判定：</strong>溢出是指结果超出可表示范围，与进位不是同一概念。硬件有两套等价判据：
            </p>
            <ol className="ml-1 list-decimal space-y-2 pl-5">
              <li>
                <strong>单符号位法：</strong>OF = C₇ ⊕ C₈。C₇ 为进入符号位的进位，C₈ 为符号位向外的进位；
                两者不同即溢出。正溢出时结果符号位变为 0（应为 1），负溢出时变为 1。
              </li>
              <li>
                <strong>双符号位法（变形补码）：</strong>符号位扩为两位，正常结果高两位为 00（正）或 11（负）；
                01 表示正溢出，10 表示负溢出。硬件只需译码高两位，判断更快。
              </li>
            </ol>
            <p>
              <strong>IEEE 754 单精度结构：</strong>1 位符号 S、8 位阶码 E、23 位尾数字段 M。
              阶码采用<strong>移码</strong>，偏置为 2⁸⁻¹ − 1 = 127；规格化数隐含最高位 1，因此有效尾数为 1.M。
              按 E 的取值分为三类：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li><strong>规格化数</strong>（1 ≤ E ≤ 254）：V = (−1)<sup>S</sup> × 1.M × 2<sup>E−127</sup>。</li>
              <li><strong>非规格化数</strong>（E = 0，M ≠ 0）：V = (−1)<sup>S</sup> × 0.M × 2<sup>−126</sup>，用于表示接近 0 的数。</li>
              <li><strong>特殊值</strong>（E = 255）：M = 0 为 ±∞，M ≠ 0 为 NaN。</li>
            </ul>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[700px]">
              <ModuloRingSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对象</th>
                    <th className="py-2.5 pr-4 font-semibold">公式</th>
                    <th className="py-2.5 font-semibold">说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">定点整数范围</td>
                    <td className="py-3 pr-4 font-mono text-sm">−2ⁿ⁻¹ ~ 2ⁿ⁻¹ − 1</td>
                    <td className="py-3">n 位补码；共 2ⁿ 个编码，负数比正数多一个</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">补码真值还原</td>
                    <td className="py-3 pr-4 font-mono text-sm">x = −bₙ₋₁·2ⁿ⁻¹ + Σbᵢ·2ⁱ</td>
                    <td className="py-3">符号位权重为 −2ⁿ⁻¹，其余位为正权</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">补码减法</td>
                    <td className="py-3 pr-4 font-mono text-sm">[A−B]补 = [A]补 + [−B]补</td>
                    <td className="py-3">[−B]补 为 [B]补 全部位取反加 1</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">定点小数范围</td>
                    <td className="py-3 pr-4 font-mono text-sm">−1 ~ 1 − 2⁻⁽ⁿ⁻¹⁾</td>
                    <td className="py-3">n 位补码小数，小数点位于符号位之后</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">IEEE 754 真值</td>
                    <td className="py-3 pr-4 font-mono text-sm">V = (−1)^S × 1.M × 2^(E−127)</td>
                    <td className="py-3">规格化数；E 为 8 位移码</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">阶码偏置</td>
                    <td className="py-3 pr-4 font-mono text-sm">bias = 2ᵏ⁻¹ − 1</td>
                    <td className="py-3">k=8 时 bias=127；k=11（双精度）时 bias=1023</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">机器精度</td>
                    <td className="py-3 pr-4 font-mono text-sm">ε = 2⁻²³ ≈ 1.19×10⁻⁷</td>
                    <td className="py-3">23 位尾数可分辨的最小相对间隔</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导示例：</strong>负数的补码为什么等于“取反加 1”？
              设 x &gt; 0，其反码为 (2ⁿ − 1) − x，再加 1 得 2ⁿ − x，正是 [−x]<sub>补</sub> 的定义。
              这一步也解释了为什么补码 1000…0 对应 −2ⁿ⁻¹ 而无正数对应：它的“正数替身” 2ⁿ⁻¹ 已超出正数范围。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 3 · 易混概念深度对比</h2>
          </div>
          <div className={`space-y-5 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对比项</th>
                    <th className="py-2.5 pr-4 font-semibold">原码</th>
                    <th className="py-2.5 pr-4 font-semibold">反码</th>
                    <th className="py-2.5 font-semibold">补码</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">0 的表示</td>
                    <td className="py-3 pr-4">+0 / −0 两种</td>
                    <td className="py-3 pr-4">+0 / −0 两种</td>
                    <td className="py-3">唯一 000…0</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">负数个数</td>
                    <td className="py-3 pr-4">2ⁿ⁻¹ − 1</td>
                    <td className="py-3 pr-4">2ⁿ⁻¹ − 1</td>
                    <td className="py-3">2ⁿ⁻¹（多一个 −2ⁿ⁻¹）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">加减法</td>
                    <td className="py-3 pr-4">需按符号位分别处理</td>
                    <td className="py-3 pr-4">需循环进位</td>
                    <td className="py-3">符号位参与运算，进位丢弃</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">用途</td>
                    <td className="py-3 pr-4">浮点尾数符号、直观表示</td>
                    <td className="py-3 pr-4">求补码的中间步骤</td>
                    <td className="py-3">整数存储与运算的标准编码</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对比项</th>
                    <th className="py-2.5 pr-4 font-semibold">定点表示</th>
                    <th className="py-2.5 font-semibold">浮点表示</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">小数点位置</td>
                    <td className="py-3 pr-4">固定，隐含约定</td>
                    <td className="py-3">由阶码动态决定</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">表示范围</td>
                    <td className="py-3 pr-4">窄，但同字长下精度均匀</td>
                    <td className="py-3">极宽，但大数时精度下降</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">运算复杂度</td>
                    <td className="py-3 pr-4">低，一次加法即可</td>
                    <td className="py-3">高，需对阶、尾数运算、规格化、舍入</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">典型用途</td>
                    <td className="py-3 pr-4">整数、地址、计数器</td>
                    <td className="py-3">科学计算、图形、机器学习</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对比项</th>
                    <th className="py-2.5 pr-4 font-semibold">单精度 binary32</th>
                    <th className="py-2.5 font-semibold">双精度 binary64</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">字段位宽</td>
                    <td className="py-3 pr-4">1 + 8 + 23</td>
                    <td className="py-3">1 + 11 + 52</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">偏置</td>
                    <td className="py-3 pr-4">127</td>
                    <td className="py-3">1023</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">有效十进制位</td>
                    <td className="py-3 pr-4">约 7 位</td>
                    <td className="py-3">约 16 位</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">表示范围（数量级）</td>
                    <td className="py-3 pr-4">±10⁻³⁸ ~ 10³⁸</td>
                    <td className="py-3">±10⁻³⁰⁸ ~ 10³⁰⁸</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className={`space-y-6 ${BODY}`}>
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：−12.75 的 binary32 编码</h3>
              <p className="mt-2">按“符号 → 二进制 → 规格化 → 阶码 → 尾数”五步完成，并写出十六进制结果。</p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                ① S = 1（负数）
                <br />
                ② 12.75 = 1100.11₂（12=1100，0.75=0.11）
                <br />
                ③ 规格化：1100.11₂ = 1.10011₂ × 2³，真实阶 e = 3
                <br />
                ④ E = e + 127 = 130 = 1000 0010₂
                <br />
                ⑤ M = 10011 后补 0 至 23 位
                <br />
                拼接：1 | 10000010 | 10011000000000000000000
                <br />
                十六进制：1100 0001 0100 1100 0000 0000 0000 0000 = 0xC14C0000
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：规格化后小数点左移的位数就是真实阶 e，不要忘记加偏置 127；
                尾数只存小数部分，隐含的 1 不写入 23 位字段。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：0xC14C0000 反解真值</h3>
              <p className="mt-2">给定 32 位机器数，按字段拆分并还原十进制值。</p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                0xC14C0000 = 1100 0001 0100 1100 0000 0000 0000 0000
                <br />
                S = 1；E = 1000 0010₂ = 130；M = 1001 1000 0000 0000 0000 000
                <br />
                真实阶 e = 130 − 127 = 3
                <br />
                V = (−1)¹ × 1.10011₂ × 2³ = −1100.11₂ = −12.75
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：M 字段是 23 位，十六进制转二进制时必须补齐前导 0；
                阶码 0 与 255 是特殊值，不能套用 1.M 公式。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：补码加法与溢出判定</h3>
              <p className="mt-2">8 位补码计算 100 + 100，用单符号位与双符号位两种方法判定结果。</p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                100 = 0110 0100（补码）
                <br />
                单符号位：0110 0100 + 0110 0100 = 1100 1000
                <br />
                C₇ = 1（进入符号位），C₈ = 0（符号位无进位）
                <br />
                OF = 1 ⊕ 0 = 1 ⇒ 正溢出，结果无效
                <br />
                双符号位：00 1100100 + 00 1100100 = 01 1001000
                <br />
                高两位 01 ⇒ 正溢出，结论一致
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：CF=1 只说明无符号加法有进位，不代表有符号溢出；−1 + (−1) 时 C₈=1、C₇=1，OF=0 但结果是合法的 −2。
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[760px]">
              <FloatLayoutSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室一：8 位补码加法器与标志位</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              拖动 A、B 两个操作数，观察补码竖式与 OF / SF / ZF / CF。建议验证三组边界：
              <strong>100 + 100</strong>（正溢）、<strong>−100 + (−100)</strong>（负溢）、
              <strong>−1 + 1</strong>（ZF=1、CF=1 但无溢出）。
            </p>
          </div>
          <ComplementLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室二：IEEE 754 字段级解码器</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              输入任意有限十进制数，实时查看符号位、阶码、尾数及还原真值；底部给出 0.1 + 0.2 的位级误差来源。
            </p>
          </div>
          <FloatLab />
        </div>
      </section>
    </article>
  );
}

export default NumberRepresentationNote;
