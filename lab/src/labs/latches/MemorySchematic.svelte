<script>
  let { mode, sample } = $props();

  function textOf(value) {
    if (value === "X") return "X";
    return value === 1 || value === true ? "1" : "0";
  }

  function wire(value) {
    if (value === "X") return "seq-wire is-x";
    return value === 1 || value === true ? "seq-wire is-on" : "seq-wire is-off";
  }

  function dot(value) {
    if (value === "X") return "seq-junction is-x";
    return value === 1 || value === true ? "seq-junction is-on" : "seq-junction is-off";
  }
</script>

{#if mode === "sr"}
  <svg class="seq-schematic" viewBox="0 0 660 280" role="img" aria-label="Схема SR-защёлки из двух перекрёстных NOR">
    <path class={wire(sample.inputs.s)} d="M78 64 H250" />
    <path class={wire(sample.inputs.r)} d="M78 186 H250" />
    <path class={wire(sample.qbar)} d="M336 74 H390 V206 H250" />
    <path class={wire(sample.qbar)} d="M390 74 H560" />
    <path class={wire(sample.q)} d="M336 196 H360 V84 H250" />
    <path class={wire(sample.q)} d="M336 196 V246 H560" />
    <circle class={dot(sample.qbar)} cx="336" cy="74" r="3.5" />
    <circle class={dot(sample.qbar)} cx="390" cy="74" r="3.5" />
    <circle class={dot(sample.q)} cx="336" cy="196" r="3.5" />
    <circle class={dot(sample.q)} cx="360" cy="196" r="3.5" />

    <rect class="seq-gate" x="250" y="50" width="86" height="48" rx="8" />
    <text class="seq-gate-name" x="293" y="80">NOR</text>
    <rect class="seq-gate" x="250" y="172" width="86" height="48" rx="8" />
    <text class="seq-gate-name" x="293" y="202">NOR</text>

    <text class="seq-term" x="12" y="68">S = {textOf(sample.inputs.s)}</text>
    <text class="seq-term" x="12" y="190">R = {textOf(sample.inputs.r)}</text>
    <text class="seq-term" x="570" y="78">Q̄ = {textOf(sample.qbar)}</text>
    <text class="seq-term" x="570" y="250">Q = {textOf(sample.q)}</text>
    <text class="seq-small" x="250" y="38">S поднимает Q</text>
    <text class="seq-small" x="420" y="158">обратная связь</text>
  </svg>
{:else if mode === "dlatch"}
  <svg class="seq-schematic" viewBox="0 0 760 286" role="img" aria-label="Схема D-защёлки: два AND, NOT и SR-защёлка">
    <path class={wire(sample.inputs.d)} d="M78 74 H260" />
    <path class={wire(sample.inputs.d)} d="M120 74 V138 H160" />
    <path class={wire(!sample.inputs.d)} d="M220 138 H240 V184 H260" />
    <path class={wire(sample.inputs.c)} d="M78 220 H200" />
    <path class={wire(sample.inputs.c)} d="M200 220 V90 H260" />
    <path class={wire(sample.inputs.c)} d="M200 200 H260" />
    <path class={wire(sample.sGate)} d="M340 84 H400" />
    <path class={wire(sample.rGate)} d="M340 190 H370 V142 H400" />
    <path class={wire(sample.q)} d="M570 84 H650" />
    <path class={wire(sample.qbar)} d="M570 142 H650" />

    <circle class={dot(sample.inputs.d)} cx="120" cy="74" r="3.5" />
    <circle class={dot(sample.inputs.c)} cx="200" cy="200" r="3.5" />

    <rect class="seq-gate is-small" x="160" y="120" width="60" height="36" rx="8" />
    <text class="seq-gate-name" x="190" y="143">NOT</text>
    <rect class="seq-gate" x="260" y="62" width="80" height="44" rx="8" />
    <text class="seq-gate-name" x="300" y="89">AND</text>
    <rect class="seq-gate" x="260" y="168" width="80" height="44" rx="8" />
    <text class="seq-gate-name" x="300" y="195">AND</text>
    <rect class="seq-box" x="400" y="52" width="170" height="116" rx="10" />
    <text class="seq-box-title" x="485" y="101">SR-защёлка</text>
    <text class="seq-box-sub" x="485" y="122">два NOR</text>

    <text class="seq-term" x="12" y="78">D = {textOf(sample.inputs.d)}</text>
    <text class="seq-term" x="12" y="224">C = {textOf(sample.inputs.c)}</text>
    <text class="seq-small" x="345" y="72">S′ = {textOf(sample.sGate)}</text>
    <text class="seq-small" x="345" y="212">R′ = {textOf(sample.rGate)}</text>
    <text class="seq-term" x="658" y="88">Q = {textOf(sample.q)}</text>
    <text class="seq-term" x="658" y="146">Q̄ = {textOf(sample.qbar)}</text>
  </svg>
{:else}
  <svg class="seq-schematic" viewBox="0 0 760 290" role="img" aria-label="Схема master-slave D-триггера из двух D-защёлок">
    <path class={wire(sample.inputs.d)} d="M78 80 H240" />
    <path class={wire(sample.inputs.c)} d="M78 220 H100" />
    <path class={wire(sample.inputs.c)} d="M100 220 V167 H140" />
    <path class={wire(!sample.inputs.c)} d="M200 167 H215 V120 H240" />
    <path class={wire(sample.inputs.c)} d="M100 220 V245 H450 V120 H480" />
    <path class={wire(sample.master)} d="M400 100 H480" />
    <path class={wire(sample.q)} d="M640 100 H680" />

    <circle class={dot(sample.inputs.c)} cx="100" cy="220" r="3.5" />

    <rect class="seq-gate is-small" x="140" y="150" width="60" height="34" rx="8" />
    <text class="seq-gate-name" x="170" y="172">NOT</text>
    <rect class="seq-box" x="240" y="60" width="160" height="80" rx="10" />
    <text class="seq-box-title" x="320" y="91">Master</text>
    <text class="seq-box-sub" x="320" y="111">D-защёлка</text>
    <rect class="seq-box" x="480" y="60" width="160" height="80" rx="10" />
    <text class="seq-box-title" x="560" y="91">Slave</text>
    <text class="seq-box-sub" x="560" y="111">D-защёлка</text>

    <text class="seq-term" x="12" y="84">D = {textOf(sample.inputs.d)}</text>
    <text class="seq-term" x="12" y="224">C = {textOf(sample.inputs.c)}</text>
    <text class="seq-small" x="420" y="89">M = {textOf(sample.master)}</text>
    <text class="seq-small" x="198" y="140">C̄ = {textOf(!sample.inputs.c)}</text>
    <text class="seq-term" x="688" y="104">Q = {textOf(sample.q)}</text>
  </svg>
{/if}
