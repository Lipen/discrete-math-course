<script>
  import { codeword, corrected, errorCount, received, syndrome } from "./code";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";

  let data = $state([1, 0, 1, 1]);
  let errorMask = $state(0);

  const positions = [1, 2, 3, 4, 5, 6, 7];
  const presets = [
    { id: "1011", label: "1011" },
    { id: "0000", label: "0000" },
  ];

  function roleOf(pos) {
    if (pos === 1 || pos === 2 || pos === 4) return { cls: "parity", label: "p" + pos };
    if (pos === 3) return { cls: "data", label: "d1" };
    if (pos === 5) return { cls: "data", label: "d2" };
    if (pos === 6) return { cls: "data", label: "d3" };
    return { cls: "data", label: "d4" };
  }

  const code = $derived(codeword(data));
  const row = $derived(received(code, errorMask));
  const syn = $derived(syndrome(row));
  const fixed = $derived(corrected(row, syn.value));
  const actualErrors = $derived(errorCount(errorMask));
  const check = $derived.by(() => {
    if (actualErrors === 0 && syn.value === 0) return { kind: "ok", text: "Ошибки нет: синдром 0." };
    if (actualErrors === 1) {
      return {
        kind: "ok",
        text: `Одна ошибка. Синдром указывает на позицию ${syn.value}. Декодер переворачивает этот бит.`,
      };
    }
    if (actualErrors >= 2) {
      const action =
        syn.value === 0
          ? "Синдром 0: декодер ошибку не видит и ничего не исправляет."
          : `Декодер переворачивает позицию ${syn.value}, это может быть неверно.`;
      return { kind: "warn", text: `Перевёрнутых битов: ${actualErrors}. ${action}` };
    }
    return { kind: "warn", text: `Синдром ${syn.value}, ошибок не внесено. Проверьте слово.` };
  });
  const formulas = $derived.by(() => {
    const [d1, d2, d3, d4] = data;
    return `\\begin{aligned} p_1 &= d_1 \\oplus d_2 \\oplus d_4 = ${d1 ^ d2 ^ d4} \\\\ p_2 &= d_1 \\oplus d_3 \\oplus d_4 = ${d1 ^ d3 ^ d4} \\\\ p_4 &= d_2 \\oplus d_3 \\oplus d_4 = ${d2 ^ d3 ^ d4} \\end{aligned}`;
  });

  function toggleBit(position) {
    errorMask ^= 1 << (position - 1);
  }
  function toggleData(index) {
    data[index] ^= 1;
    errorMask = 0;
  }
  function randomError() {
    errorMask ^= 1 << Math.floor(Math.random() * 7);
  }
  function setPreset(id) {
    data = id.split("").map(Number);
    errorMask = 0;
  }
</script>

<Panel class="hamming-panel">
  <div class="controls">
    <div class="control-group">
      <span class="control-label">Данные</span>
      <div class="bit-row">
        {#each data as bit, index}
          <button
            type="button"
            class="bit"
            class:on={bit === 1}
            aria-label={`d${index + 1} = ${bit}, переключить`}
            aria-pressed={bit === 1}
            title={`d${index + 1}`}
            onclick={() => toggleData(index)}
          >{bit}</button>
          <span class="small muted">d{index + 1}</span>
        {/each}
      </div>
    </div>
    <div class="control-group">
      <span class="control-label">Пресет</span>
      <Segmented options={presets} value={data.join("")} onChange={setPreset} label="Данные" />
    </div>
    <div class="btn-row">
      <button type="button" onclick={randomError}>Случайная ошибка</button>
      <button type="button" onclick={() => { errorMask = 0; }}>Сбросить ошибки</button>
    </div>
  </div>

  <div class="split-wide-left">
    <div>
      <h3>Кодовое слово</h3>
      <div class="anf"><Formula tex={formulas} display /></div>
      <div class="word-table">
        <div class="word-row head">
          <span class="word-label"></span>
          <div class="word-cells">
            {#each positions as pos}
              {@const role = roleOf(pos)}
              <div class={`pos head ${role.cls}`}>
                <span class="pnum">{pos}</span>
                <span class="prole">{role.label}</span>
              </div>
            {/each}
          </div>
        </div>
        <div class="word-row">
          <span class="word-label"><Formula tex="c" /><small>передано</small></span>
          <div class="word-cells">
            {#each code as bit, index}
              {@const role = roleOf(index + 1)}
              <div class={`pos ${role.cls}`} title="Передано"><div class="pbit">{bit}</div></div>
            {/each}
          </div>
        </div>
        <div class="word-row received">
          <span class="word-label"><Formula tex="r" /><small>принято · нажмите</small></span>
          <div class="word-cells">
            {#each row as bit, index}
              {@const pos = index + 1}
              {@const role = roleOf(pos)}
              {@const hasError = Boolean(errorMask & (1 << index))}
              <div
                class={`pos ${role.cls}${hasError ? " error" : ""}`}
                role="button"
                tabindex="0"
                aria-pressed={hasError}
                aria-label={`Позиция ${pos}, ${role.label}, принятый бит ${bit}${hasError ? ", ошибка" : ", без ошибки"}, переключить`}
                title="Принято, нажатие переворачивает"
                onclick={() => toggleBit(pos)}
                onkeydown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggleBit(pos);
                  }
                }}
              ><div class="pbit">{bit}</div></div>
            {/each}
          </div>
        </div>
        <div class="word-row">
          <span class="word-label"><Formula tex={"\\hat c"} /><small>после декодера</small></span>
          <div class="word-cells">
            {#each fixed as bit, index}
              {@const pos = index + 1}
              {@const role = roleOf(pos)}
              <div class={`pos ${role.cls}${actualErrors === 1 && syn.value === pos ? " corrected" : ""}`} title="После декодера">
                <div class="pbit">{bit}</div>
              </div>
            {/each}
          </div>
        </div>
      </div>
    </div>
    <div>
      <h3>Синдром</h3>
      <div class="syndrome-bits">
        {#each [`s_1 = ${syn.s1}`, `s_2 = ${syn.s2}`, `s_4 = ${syn.s4}`, `s = (s_4 s_2 s_1)_2 = (${syn.s4}${syn.s2}${syn.s1})_2 = ${syn.value}`] as tex}
          <span class="sbit"><Formula {tex} /></span>
        {/each}
      </div>
      <div class={`status ${check.kind}`} role="status">{check.text}</div>
      <div class="anf" style="margin-top:10px">
        Информационные биты: {data.join("")} → после декодера {[fixed[2], fixed[4], fixed[5], fixed[6]].join("")}
      </div>
    </div>
  </div>
</Panel>

<Panel class="hamming-panel">
  <h2>Проверочная матрица</h2>
  <div class="split-wide-left">
    <div>
      <div class="tt-wrap">
        <table class="data hmatrix">
          <thead>
            <tr>
              <th class="left">H</th>
              {#each positions as pos}<th>{pos}</th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each [["s_4", 4], ["s_2", 2], ["s_1", 1]] as [name, mask]}
              <tr>
                <td class="left"><Formula tex={name} /></td>
                {#each positions as pos}
                  <td class={`mono${syn.value === pos ? " sel" : ""}`}>{pos & mask ? 1 : 0}</td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
    <div>
      <p class="hint">
        Столбец j задаёт двоичную запись номера j.
        Синдром одной ошибки совпадает со столбцом её позиции, поэтому декодер определяет, какой бит переворачивать.
      </p>
    </div>
  </div>
</Panel>
