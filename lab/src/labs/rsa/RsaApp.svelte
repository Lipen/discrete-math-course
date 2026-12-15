<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import {
    clampBig,
    commonModulus,
    crtDecrypt,
    decrypt,
    encrypt,
    EXPONENTS,
    factorize,
    gcd,
    malleability,
    modPow,
    modPowTrace,
    parseInput,
    PRIMES,
    PRESETS,
    presetById,
    rsaKeys,
    signatureOf,
  } from "./model";

  const initial = presetById("book") ?? PRESETS[0];

  let p = $state(initial.p);
  let q = $state(initial.q);
  let e = $state(initial.e);
  let message = $state(initial.message);
  let presetId = $state("book");
  let r = $state(7n);
  let commonM = $state(42n);

  const n = $derived(p * q);
  const phi = $derived((p - 1n) * (q - 1n));
  const keys = $derived(rsaKeys(p, q, e));
  const d = $derived(keys.d ?? 0n);
  const cipher = $derived(keys.ok && keys.d !== null ? encrypt(message, keys.e, keys.n) : null);
  const decrypted = $derived(cipher !== null && keys.d !== null ? decrypt(cipher, keys.d, keys.n) : null);
  const signature = $derived(keys.ok && keys.d !== null ? signatureOf(message, keys.e, keys.d, keys.n) : null);
  const pow = $derived(cipher !== null && keys.d !== null ? modPowTrace(cipher, keys.d, n) : null);
  const crt = $derived(cipher !== null && keys.d !== null ? crtDecrypt(cipher, keys.d, p, q) : null);
  const mal = $derived(keys.ok && keys.d !== null ? malleability(n, e, d, message, r) : null);
  const common = $derived(commonModulus(n, 17n, 7n, commonM));
  const factor = $derived(factorize(n));
  const messageEuler = $derived(keys.ok && keys.d !== null ? modPow(message, e * keys.d, n) : null);
  const pResidue = $derived(cipher !== null && keys.d !== null ? modPow(cipher, keys.d % (p - 1n), p) : null);
  const qResidue = $derived(cipher !== null && keys.d !== null ? modPow(cipher, keys.d % (q - 1n), q) : null);

  const pOptions = $derived(PRIMES.filter((value) => value !== q));
  const qOptions = $derived(PRIMES.filter((value) => value !== p));

  function refreshBounds(nextN = n) {
    message = clampBig(message, nextN);
    commonM = clampBig(commonM, nextN);
    r = clampBig(r, nextN);
  }

  function setP(next) {
    p = next;
    if (p === q) q = PRIMES.find((value) => value !== p) ?? 5n;
    refreshBounds(p * q);
    presetId = "custom";
  }

  function setQ(next) {
    q = next;
    if (q === p) p = PRIMES.find((value) => value !== q) ?? 5n;
    refreshBounds(p * q);
    presetId = "custom";
  }

  function setE(next) {
    e = next;
    presetId = "custom";
  }

  function setMessageValue(value) {
    const parsed = parseInput(value);
    if (parsed === null) return;
    message = clampBig(parsed, n);
    presetId = "custom";
  }

  function setRValue(value) {
    const parsed = parseInput(value);
    if (parsed !== null) r = clampBig(parsed, n);
  }

  function setCommonMValue(value) {
    const parsed = parseInput(value);
    if (parsed !== null) commonM = clampBig(parsed, n);
  }

  function choosePreset(id) {
    presetId = id;
    const preset = presetById(id);
    if (!preset) return;
    p = preset.p;
    q = preset.q;
    e = preset.e;
    message = clampBig(preset.message, p * q);
    r = clampBig(7n, p * q);
    commonM = clampBig(42n, p * q);
  }

  function randomMessage() {
    const size = Number(n);
    message = BigInt(Math.floor(Math.random() * size));
    presetId = "custom";
  }
</script>

<div class="rsa-app">
  <Panel class="rsa-controls-panel">
    <div class="controls rsa-controls">
      <label class="rsa-field rsa-preset-control">
        <span class="control-label">Пресет</span>
        <select value={presetId} onchange={(event) => choosePreset(event.currentTarget.value)}>
          {#each PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
          <option value="custom">своя конфигурация</option>
        </select>
      </label>
      <label class="rsa-field rsa-p-select">
        <span class="control-label">Простое p</span>
        <select value={p.toString()} onchange={(event) => setP(BigInt(event.currentTarget.value))}>
          {#each pOptions as value}
            <option value={value.toString()}>{value}</option>
          {/each}
        </select>
      </label>
      <label class="rsa-field rsa-q-select">
        <span class="control-label">Простое q</span>
        <select value={q.toString()} onchange={(event) => setQ(BigInt(event.currentTarget.value))}>
          {#each qOptions as value}
            <option value={value.toString()}>{value}</option>
          {/each}
        </select>
      </label>
      <label class="rsa-field rsa-e-select">
        <span class="control-label">Открытый e</span>
        <select value={e.toString()} onchange={(event) => setE(BigInt(event.currentTarget.value))}>
          {#each EXPONENTS as value}
            <option value={value.toString()}>{value}</option>
          {/each}
        </select>
      </label>
      <label class="rsa-field rsa-message">
        <span class="control-label">Сообщение m</span>
        <input
          type="number"
          min="0"
          max={Number(n) - 1}
          value={message.toString()}
          oninput={(event) => setMessageValue(event.currentTarget.value)}
        />
      </label>
      <button type="button" onclick={randomMessage}>случайное m</button>
    </div>
    {#if !keys.ok}
      <div class="rsa-error" role="alert">{keys.error}</div>
    {/if}
  </Panel>

  <div class="rsa-key-grid">
    <div class="rsa-key-card">
      <span class="rsa-key-label">Открытый ключ</span>
      <b>(<span class="rsa-key-n">{keys.n}</span>, {e})</b>
      <span class="rsa-key-note">n = p·q = {p}·{q}; φ(n) = (p−1)(q−1) = {phi}</span>
    </div>
    <div class="rsa-key-card">
      <span class="rsa-key-label">Закрытый ключ</span>
      <b>({keys.n}, <span class="rsa-key-d">{keys.d ?? "—"}</span>)</b>
      <span class="rsa-key-note">e·d = 1 + k·φ, k = {keys.k ?? "—"}</span>
    </div>
    <div class="rsa-key-card rsa-param-card">
      <span class="rsa-key-label">Параметры</span>
      <div class="rsa-metrics">
        <span><i>n</i><b>{keys.n}</b></span>
        <span><i>φ</i><b>{keys.phi}</b></span>
        <span><i>gcd(e, φ)</i><b>{gcd(e, phi)}</b></span>
        <span><i>bits</i><b>{keys.n.toString(2).length}</b></span>
      </div>
    </div>
  </div>

  <div class="rsa-work">
    <Panel class="rsa-cipher-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Канал</div>
          <h2>Шифрование и расшифрование</h2>
        </div>
        <span class="rsa-formula"><Formula tex={"c = m^e \\bmod n, \\quad m = c^d \\bmod n"} /></span>
      </div>
      <div class="rsa-result-lines">
        <div class="rsa-result-line">
          <span class="rsa-result-label">m</span>
          <b class="rsa-message-value">{message}</b>
          <span class="rsa-result-tail">исходное</span>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">c = m<sup>e</sup> mod n</span>
          <b class="rsa-cipher-value">{cipher ?? "—"}</b>
          <span class="rsa-result-tail">{keys.ok ? "шифротекст" : "ключ невалиден"}</span>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">c<sup>d</sup> mod n</span>
          <b class="rsa-decrypt-value">{decrypted ?? "—"}</b>
          <span class="rsa-result-tail">
            {#if decrypted !== null && decrypted === message}
              совпало с m
            {:else if keys.ok}
              не совпало
            {:else}
              нет ключа
            {/if}
          </span>
        </div>
      </div>
      {#if keys.ok && keys.d !== null && cipher !== null}
        <div class="rsa-checks">
          <span>e·d = {e * keys.d} = 1 + {keys.k}·φ</span>
          <span>m<sup>ed</sup> mod n = <b>{messageEuler}</b></span>
          <span>CRT: {pResidue}, {qResidue} → <b>{crt}</b></span>
        </div>
        {#if pow}
          <details class="rsa-trace">
            <summary>Модульное возведение в степень: d = {keys.d} = {pow.bits}<sub>2</sub></summary>
            <div class="rsa-trace-table">
              <table class="data rsa-table">
                <thead>
                  <tr><th>бит</th><th>квадрат</th><th>умножение</th><th>результат</th></tr>
                </thead>
                <tbody>
                  {#each pow.steps as step}
                    <tr>
                      <td class="mono">{step.bit}</td>
                      <td class="mono">{step.square}</td>
                      <td class="mono">{step.multiply ?? "—"}</td>
                      <td class="mono">{step.value}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </details>
        {/if}
      {/if}
    </Panel>

    <Panel class="rsa-sign-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Подпись</div>
          <h2>Подпись и проверка</h2>
        </div>
      </div>
      {#if signature}
        <div class="rsa-result-lines">
          <div class="rsa-result-line">
            <span class="rsa-result-label">s = m<sup>d</sup> mod n</span>
            <b class="rsa-signature-value">{signature.signature}</b>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label">s<sup>e</sup> mod n</span>
            <b>{signature.verified}</b>
          </div>
        </div>
        <div class={`rsa-verdict ${signature.ok ? "is-ok" : "is-bad"}`}>
          {signature.ok ? "Подпись верна: s^e = m." : "Подпись не сходится."}
        </div>
      {:else}
        <p class="rsa-muted">Выберите допустимый e, чтобы построить подпись.</p>
      {/if}
      <p class="rsa-note">В учебном RSA подпись - это просто m<sup>d</sup> mod n; в реальности сообщение сначала хешируют и применяют PSS.</p>
    </Panel>
  </div>

  <div class="rsa-attacks">
    <Panel class="rsa-malleability-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граница применимости</div>
          <h2>Маллобильность</h2>
        </div>
      </div>
      <p class="rsa-note">Если умножить шифротекст на r<sup>e</sup> mod n, расшифровка вернёт m·r mod n - без знания ключа.</p>
      <label class="rsa-field rsa-r-input">
        <span class="control-label">Множитель r</span>
        <input type="number" min="1" max={Number(n) - 1} value={r.toString()} oninput={(event) => setRValue(event.currentTarget.value)} />
      </label>
      {#if mal}
        {#if mal.ok}
          <div class="rsa-attack-grid">
            <div><span>c</span><b>{mal.c}</b></div>
            <div><span>r<sup>e</sup> mod n</span><b>{mal.rEncrypted}</b></div>
            <div><span>c′ = c·r<sup>e</sup></span><b class="rsa-tampered-value">{mal.tamperedCipher}</b></div>
            <div><span>(c′)<sup>d</sup> mod n</span><b class="rsa-malleability-value">{mal.decrypted}</b></div>
            <div><span>m·r mod n</span><b>{mal.expected}</b></div>
          </div>
          <div class={`rsa-verdict ${mal.decrypted === mal.expected ? "is-warn" : "is-bad"}`}>
            {mal.decrypted === mal.expected ? "Атака сработала: декодер вернул m·r." : "Не сработало: проверьте r."}
          </div>
        {:else}
          <div class="rsa-error">{mal.error}</div>
        {/if}
      {/if}
    </Panel>

    <Panel class="rsa-common-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граница применимости</div>
          <h2>Общий модуль</h2>
        </div>
      </div>
      <p class="rsa-note">Один n, два взаимно простых показателя e₁ = 17, e₂ = 7. Если u·17 + v·7 = 1, то c₁<sup>u</sup>·c₂<sup>v</sup> = m.</p>
      <label class="rsa-field rsa-common-m-input">
        <span class="control-label">Сообщение m для атаки</span>
        <input type="number" min="0" max={Number(n) - 1} value={commonM.toString()} oninput={(event) => setCommonMValue(event.currentTarget.value)} />
      </label>
      {#if common.ok}
        <div class="rsa-attack-grid">
          <div><span>c₁ = m<sup>17</sup></span><b>{common.c1}</b></div>
          <div><span>c₂ = m<sup>7</sup></span><b>{common.c2}</b></div>
          <div><span>u, v</span><b>{common.u}, {common.v}</b></div>
          <div><span>c₁<sup>u</sup>·c₂<sup>v</sup></span><b class="rsa-common-recovered">{common.recovered}</b></div>
        </div>
        <div class="rsa-verdict is-warn">Восстановлено m = {common.recovered}; проверьте, что 17u + 7v = {17n * common.u + 7n * common.v}.</div>
      {:else}
        <div class="rsa-error">{common.error}</div>
      {/if}
    </Panel>
  </div>

  <div class="rsa-bottom">
    <Panel class="rsa-factor-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Взлом</div>
          <h2>Факторизация n</h2>
        </div>
      </div>
      <p class="rsa-note">Для маленького n перебор делителей находит p и q; после этого φ и d восстанавливаются. Для больших n это вычислительно недоступно.</p>
      <div class="rsa-result-lines">
        <div class="rsa-result-line">
          <span class="rsa-result-label">n</span>
          <b>{n}</b>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">разложение</span>
          <b class="rsa-factor-row">{factor.factors.join(" · ") || "—"}</b>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">пробных делений</span>
          <b>{factor.trialDivisions}</b>
        </div>
      </div>
    </Panel>

    <Panel class="rsa-euler-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Основание</div>
          <h2>Эйлер и CRT</h2>
        </div>
      </div>
      <p class="rsa-note">e·d ≡ 1 (mod φ(n)), поэтому m<sup>ed</sup> ≡ m (mod n) для обратимых m. По КТО можно считать отдельно по модулям p и q.</p>
      {#if keys.ok && keys.d !== null}
        <div class="rsa-checks">
          <span>e·d − 1 = {e * keys.d - 1n}</span>
          <span>φ(n) = {phi}</span>
          <span>m<sup>ed</sup> mod n = {messageEuler}</span>
          <span>c<sup>d</sup> mod p = {pResidue}</span>
          <span>c<sup>d</sup> mod q = {qResidue}</span>
          <span>CRT = {crt}</span>
        </div>
      {/if}
    </Panel>
  </div>
</div>
