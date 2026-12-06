import { useMemo, useState } from 'react';
import { AlertTriangle, Binary, Clock, Sigma } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

function ClockModSvg() {
  const ticks = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg viewBox="0 0 640 380" className="w-full" role="img" aria-label="用钟表拨针理解模运算与补码">
      <rect x="16" y="16" width="608" height="348" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
      <text x="40" y="48" fontSize="15" fontWeight="700" fill="#2C2825">模 12 的钟表：倒拨 3 小时 = 正拨 9 小时</text>

      <circle cx="230" cy="200" r="128" fill="#FAF8F5" stroke="#D8D0C5" strokeWidth="2" />
      <circle cx="230" cy="200" r="5" fill="#2C2825" />
      {ticks.map((t) => {
        const angle = (t / 12) * Math.PI * 2 - Math.PI / 2;
        const x1 = 230 + Math.cos(angle) * 112;
        const y1 = 200 + Math.sin(angle) * 112;
        const x2 = 230 + Math.cos(angle) * 124;
        const y2 = 200 + Math.sin(angle) * 124;
        const tx = 230 + Math.cos(angle) * 94;
        const ty = 200 + Math.sin(angle) * 94;
        return (
          <g key={t}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#B8AFA4" strokeWidth="2" />
            <text x={tx} y={ty + 5} textAnchor="middle" fontSize="15" fill="#57534E">
              {t === 0 ? 12 : t}
            </text>
          </g>
        );
      })}
      <line x1="230" y1="200" x2="230" y2="112" stroke="#6B8E78" strokeWidth="5" strokeLinecap="round" />
      <line x1="230" y1="200" x2="316" y2="232" stroke="#C4925A" strokeWidth="4" strokeLinecap="round" />
      <text x="230" y="84" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4F7F63">当前 10 点</text>
      <text x="334" y="248" fontSize="13" fontWeight="700" fill="#A65E35">回拨 3 格</text>

      <text x="408" y="96" fontSize="14" fontWeight="700" fill="#7A4A25">两种走法，落点相同：</text>
      <text x="408" y="124" fontSize="13" fill="#57534E">10 − 3 ≡ 7 (mod 12)</text>
      <text x="408" y="150" fontSize="13" fill="#57534E">10 + 9 ≡ 19 ≡ 7 (mod 12)</text>
      <text x="408" y="188" fontSize="14" fontWeight="700" fill="#2F5D45">换成 8 位二进制：</text>
      <text x="408" y="216" fontSize="13" fill="#57534E">模 = 2⁸ = 256</text>
      <text x="408" y="242" fontSize="13" fill="#57534E">−3 的补码 = 256 − 3 = 253</text>
      <text x="408" y="268" fontSize="13" fill="#57534E">253 = 1111 1101₂</text>
      <text x="408" y="300" fontSize="13" fill="#57534E">5 − 3 = 5 + 253 = 258</text>
      <text x="408" y="326" fontSize="13" fill="#57534E">丢弃第 9 位进位 → 2 ✓</text>
      <text x="408" y="352" fontSize="12" fill="#8A7D6B">减法被硬件变成了加法</text>
    </svg>
  );
}

function FloatLayoutSvg() {
  return (
    <svg viewBox="0 0 900 330" className="w-full" role="img" aria-label="IEEE 754 单精度浮点 32 位布局">
      <rect x="20" y="20" width="860" height="290" rx="18" fill="#FDFBF7" stroke="#E8E2D9" />
      <text x="44" y="52" fontSize="15" fontWeight="700" fill="#2C2825">IEEE 754 单精度（float32）：32 位 = 1 + 8 + 23</text>

      <rect x="44" y="78" width="56" height="64" rx="8" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="72" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A25">S</text>
      <text x="72" y="124" textAnchor="middle" fontSize="12" fill="#8A6A45">1 位</text>

      <rect x="108" y="78" width="176" height="64" rx="8" fill="#F4F7F3" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="196" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2F5D45">E 阶码</text>
      <text x="196" y="124" textAnchor="middle" fontSize="12" fill="#4F7F63">8 位 · 移码 · 偏置 127</text>

      <rect x="292" y="78" width="576" height="64" rx="8" fill="#F3EFE8" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="580" y="104" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4A443F">M 尾数 / 小数部分</text>
      <text x="580" y="124" textAnchor="middle" fontSize="12" fill="#57534E">23 位 · 隐含整数位 1（规格化数）</text>

      <text x="44" y="178" fontSize="14" fontWeight="700" fill="#7A4A25">例：−12.75 的编码</text>
      <rect x="44" y="194" width="26" height="38" rx="5" fill="#FAF1E6" stroke="#E3C6A4" />
      <text x="57" y="219" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A25">1</text>
      <rect x="76" y="194" width="146" height="38" rx="5" fill="#F4F7F3" stroke="#B8D0C1" />
      <text x="149" y="219" textAnchor="middle" fontSize="13" fontFamily="monospace" fill="#2F5D45">1000 0010</text>
      <rect x="228" y="194" width="470" height="38" rx="5" fill="#F3EFE8" stroke="#D8D0C5" />
      <text x="463" y="219" textAnchor="middle" fontSize="13" fontFamily="monospace" fill="#4A443F">1001 1000 0000 0000 0000 000</text>

      <text x="44" y="262" fontSize="13" fill="#57534E">S=1（负数）　E=130 → 真实阶 3　M=10011…　→ 1.10011₂ × 2³ = 1100.11₂ = −12.75</text>
      <text x="44" y="288" fontSize="13" fill="#8A6A45">按 4 位一组写成十六进制：1100 0001 0100 1100 0000 0000 0000 0000 = 0xC14C0000</text>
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
    { key: 'OF', value: OF, desc: '溢出：符号位进位与最高位进位不同' },
    { key: 'SF', value: SF, desc: '符号：结果最高位为 1 表示负数' },
    { key: 'ZF', value: ZF, desc: '零标志：结果 8 位全为 0' },
    { key: 'CF', value: CF, desc: '进位：无符号相加第 8 位向外的进位' },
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
          <div className="mt-1 text-sm text-[#8C837A]">补码：{toBin8(aBits)}</div>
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
          <div className="mt-1 text-sm text-[#8C837A]">补码：{toBin8(bBits)}</div>
        </label>
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">8 位加法竖式</span>
          <span className="text-sm text-[#8C837A]">最高位（最左）为符号位，红框标注</span>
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
                  : `${row.label === '[A]补' ? a : b}`}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-2 border-t border-[#E6DFD3] pt-3 text-sm text-[#57534E] sm:grid-cols-2">
          <div>十进制验算：{a} + {b} = {a + b}</div>
          <div>8 位截断后：有符号 {signedSum}，无符号 {sum8}</div>
          <div>进符号位 C₇ = {cInSign}，出符号位 C₈ = {cOut}</div>
          <div>OF = C₇ ⊕ C₈ = {OF ? '1（发生溢出）' : '0（未溢出）'}</div>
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
            <strong>溢出！</strong>真实结果 {a + b} 超出 8 位补码范围 −128 ~ 127，因此结果不可信。
            注意 OF 只看“有符号溢出”，CF 只看“无符号进位”，两者可以同时为 1，也可以完全不同。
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
          <span className="text-sm font-semibold text-[#57534E]">输入一个十进制数（实时转 float32）</span>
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
          请输入一个有限的十进制数（例如 -12.75）。NaN 与 Infinity 在浮点里是特殊编码，这里只演示规格化数的拆解。
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">32 位编码实时拆解</span>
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
              <div className="text-sm font-bold tracking-wider text-[#8A6A45] uppercase">公式</div>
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
          为什么 0.1 + 0.2 !== 0.3
        </div>
        <div className="mt-3 space-y-2 font-mono text-[15px] leading-relaxed text-[#5C3D22]">
          <div>0.1 存成 float32 → {bitsOf(f32a)}（实际 ≈ {f32a.toPrecision(10)}）</div>
          <div>0.2 存成 float32 → {bitsOf(f32b)}（实际 ≈ {f32b.toPrecision(10)}）</div>
          <div>两者相加 → {bitsOf(f32sum)}（实际 ≈ {f32sum.toPrecision(10)}）</div>
          <div>0.3 存成 float32 → {bitsOf(0.3)}（实际 ≈ {new Float32Array([0.3])[0].toPrecision(10)}）</div>
          <div className="pt-1 text-[#7A4A25]">
            JS 双精度下：0.1 + 0.2 = {(0.1 + 0.2).toPrecision(20)} ≠ 0.3
          </div>
        </div>
        <p className={`mt-3 ${BODY} text-[#7A4A25]`}>
          0.1、0.2 在二进制里都是<strong>无限循环小数</strong>，23 位或 52 位尾数只能截断保存。
          截断误差相加后，结果就落在 0.3 的旁边一点点。这不是 JS 的 bug，而是 IEEE 754 的表示极限。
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
          <span className="text-sm text-[#78716C]">阅读约 20 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          机器里的数字密码：补码算术、溢出与 IEEE 754 浮点数实验室
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          计算机里没有“负号”，也没有“小数点”，只有一串 0 和 1。人类用<strong>补码</strong>把减法变成加法，
          用 <strong>IEEE 754</strong> 把小数塞进 32 个格子。看懂这两套约定，你就看懂了机器眼里的数字。
        </p>
      </header>

      <section className="space-y-6">
        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>钟表拨针：为什么“减 3”可以变成“加 9”</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              先别急着背“原码反码补码”。看一个你每天都会遇到的场景：墙上挂钟显示 <strong>10 点</strong>，
              你想把它调回 <strong>7 点</strong>。你会怎么做？
            </p>
            <p>
              方法一：<strong>倒拨 3 格</strong>，10 − 3 = 7。<br />
              方法二：<strong>正拨 9 格</strong>，10 + 9 = 19，但钟面只有 12 格，19 点就是 7 点。
              数学上写成 <strong>19 ≡ 7 (mod 12)</strong>。
            </p>
            <p>
              钟表只有 12 个刻度，走满 12 就回到起点，这个“12”就叫<strong>模（modulus）</strong>。
              在模 12 的世界里，<strong>−3 和 +9 是同一个效果</strong>，因为 −3 + 12 = 9。
              计算机的 8 位寄存器也一样：只有 256 个格子，走满 256 就回到 0，所以模是 <strong>2⁸ = 256</strong>。
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 text-[15px] leading-relaxed text-[#7A4A25]">
              <strong>补码的本质：</strong>在模 2ⁿ 意义下，−x 的“正数替身”是 2ⁿ − x。
              于是 A − B 可以改写成 A + (2ⁿ − B)，加法器算完把最高位进位丢掉即可。
              <strong>硬件只需要一个加法器，就能同时做加减法。</strong>
            </div>
            <p>
              以 8 位为例，求 −3 的补码：2⁸ − 3 = 253 = <strong>1111 1101₂</strong>。
              验证 5 − 3：5 的补码 0000 0101，加上 1111 1101 得 1 0000 0010，
              丢掉第 9 位进位，剩下 0000 0010 = 2，完全正确。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[640px]">
              <ClockModSvg />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">编码</th>
                  <th className="py-2.5 pr-4 font-semibold">+5</th>
                  <th className="py-2.5 pr-4 font-semibold">−5</th>
                  <th className="py-2.5 pr-4 font-semibold">规则</th>
                  <th className="py-2.5 font-semibold">8 位范围</th>
                </tr>
              </thead>
              <tbody className="text-[#4A443F]">
                <tr className="border-b border-[#EFEAE1]">
                  <td className="py-3 pr-4 font-semibold">原码</td>
                  <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                  <td className="py-3 pr-4 font-mono text-sm">1000 0101</td>
                  <td className="py-3 pr-4">符号位 + 绝对值</td>
                  <td className="py-3">−127 ~ +127，有 ±0</td>
                </tr>
                <tr className="border-b border-[#EFEAE1]">
                  <td className="py-3 pr-4 font-semibold">反码</td>
                  <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                  <td className="py-3 pr-4 font-mono text-sm">1111 1010</td>
                  <td className="py-3 pr-4">负数符号位不变，其余取反</td>
                  <td className="py-3">−127 ~ +127，有 ±0</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold">补码</td>
                  <td className="py-3 pr-4 font-mono text-sm">0000 0101</td>
                  <td className="py-3 pr-4 font-mono text-sm">1111 1011</td>
                  <td className="py-3 pr-4">反码 + 1（正数不变）</td>
                  <td className="py-3">−128 ~ +127，唯一 0</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className={`mt-3 ${BODY}`}>
            补码比原码多表示一个负数 <strong>−128</strong>（1000 0000）。它没有对应的正数，
            所以对它取负会溢出——这是很多边界 bug 的来源。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>双符号位：一眼看出“正溢”还是“负溢”</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              溢出不是“进位”，而是<strong>结果超出了能表示的范围</strong>。
              例如 8 位补码最大 127，100 + 100 = 200 就装不下了。
              硬件判断溢出的经典方法有两个：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>单符号位法：</strong>符号位的进位 C₇ 与最高数值位的进位 C₈ 不同，即
                <span className="font-mono"> OF = C₇ ⊕ C₈</span>。
              </li>
              <li>
                <strong>双符号位法（变形补码）：</strong>把符号位扩成两位，正常结果的高两位只能是
                <strong>00</strong>（正）或 <strong>11</strong>（负）；出现 <strong>01</strong> 是正溢出，
                <strong>10</strong> 是负溢出。
              </li>
            </ul>
            <p>
              手算例子：用双符号位算 100 + 100。100 的 8 位补码是 0110 0100，
              扩成双符号位是 <strong>00 1100100</strong>。两个相加：
            </p>
            <pre className="overflow-x-auto rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
{`  00 1100100   (100)
+ 00 1100100   (100)
-------------
  01 1001000   → 高两位 01：正溢出`}
            </pre>
            <p>
              再看 −100 + (−100)：−100 的补码是 1001 1100，双符号位 <strong>11 0011100</strong>，
              相加得 <strong>10 0111000</strong>，高两位 10，表示负溢出。硬件只需看这两位，判断非常快。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>IEEE 754：把 −12.75 塞进 32 个格子</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              浮点数就是“二进制版的科学计数法”。十进制里 123.45 可以写成 1.2345 × 10²，
              二进制里 12.75 也可以写成 <strong>1.10011 × 2³</strong>。
              IEEE 754 单精度把这套信息拆成三段：<strong>1 位符号 + 8 位阶码 + 23 位尾数</strong>。
            </p>
            <p>
              <strong>第 1 步，定符号：</strong>−12.75 是负数，S = <strong>1</strong>。
            </p>
            <p>
              <strong>第 2 步，转二进制：</strong>12 = 1100₂，0.75 = 0.11₂，
              所以 12.75 = <strong>1100.11₂</strong>。
            </p>
            <p>
              <strong>第 3 步，规格化：</strong>小数点左移 3 位，得到 <strong>1.10011 × 2³</strong>。
              整数部分的 1 是“隐含的”，不存进 23 位尾数，只存小数点后的 <strong>10011</strong>。
            </p>
            <p>
              <strong>第 4 步，算阶码：</strong>阶码用移码，E = 真实阶 + 127 = 3 + 127 = <strong>130</strong>，
              二进制 <strong>1000 0010</strong>。
            </p>
            <p>
              <strong>第 5 步，拼起来：</strong>
              1 | 10000010 | 10011000000000000000000。
              按 4 位一组写成十六进制就是 <strong>0xC14C0000</strong>。
            </p>
            <p>
              反过来验证：S=1 取负，E=130 所以乘 2^(130−127)=2³，尾数补上隐含 1 得 1.10011₂，
              乘完正好回到 −1100.11₂ = −12.75。闭环成功。
            </p>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[700px]">
              <FloatLayoutSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Sigma className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室一：8 位补码加法器与 OF / SF / ZF / CF</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              拖动 A、B 两个滑块，观察 8 位加法竖式与四个标志位。重点试三组：
              <strong> 100 + 100</strong>（正溢）、<strong> −100 + (−100)</strong>（负溢）、
              <strong> −1 + 1</strong>（ZF=1）。
            </p>
          </div>
          <ComplementLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Binary className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室二：IEEE 754 实时拆解器</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              输入任意十进制数，实时查看它的 32 位编码、符号位、阶码与尾数，并还原真值。
              往下滚动还能看到 <strong>0.1 + 0.2</strong> 的现场“翻车”。
            </p>
          </div>
          <FloatLab />
        </div>
      </section>
    </article>
  );
}

export default NumberRepresentationNote;
