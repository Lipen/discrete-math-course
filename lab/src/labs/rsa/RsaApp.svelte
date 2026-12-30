<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import {
    bitLength,
    broadcastAttack,
    BROADCAST_EXPONENT,
    BROADCAST_MODULI,
    clampBig,
    commonModulus,
    crtDecrypt,
    crtResidue,
    decrypt,
    DH_PRESETS,
    dhExchange,
    dhMitm,
    dhNaiveLog,
    dhPohligHellman,
    dhPresetById,
    encrypt,
    EXPONENTS,
    FACTOR_TRIAL_LIMIT,
    factorize,
    gcd,
    GENERATOR_BITS,
    generateKeyPair,
    malleability,
    modPow,
    modPowTrace,
    parseInput,
    PRIMES,
    PRESETS,
    presetById,
    randomBelow,
    rsaKeys,
    signatureOf,
    validateDhParams,
  } from "./model";

  const initial = presetById("book") ?? PRESETS[0];
  const initialDh = dhPresetById("book") ?? DH_PRESETS[0];

  let activeTab = $state(initialTab(["rsa", "attacks", "dh"], "rsa"));
  const labTabs = [
    { id: "rsa", label: "Ключи и шифр" },
    { id: "attacks", label: "Атаки" },
    { id: "dh", label: "Диффи — Хеллман" },
  ];

  let channelMode = $state("encrypt");
  const channelModes = [
    { id: "encrypt", label: "Шифрование" },
    { id: "sign", label: "Подпись" },
  ];

  let attackId = $state("malleability");
  const attackCards = [
    {
      id: "malleability",
      title: "Маллобильность",
      subtitle: "Изменить шифротекст, не зная ключа",
    },
    {
      id: "common",
      title: "Общий модуль",
      subtitle: "Два показателя при одном n",
    },
    {
      id: "broadcast",
      title: "Малая экспонента",
      subtitle: "Одно сообщение и три модуля",
    },
    {
      id: "factor",
      title: "Факторизация",
      subtitle: "Разложить n и восстановить d",
    },
  ];

  let dhMode = $state("dlog");
  const dhModes = [
    { id: "dlog", label: "Дискретный логарифм" },
    { id: "mitm", label: "Человек посередине" },
  ];

  let p = $state(initial.p);
  let q = $state(initial.q);
  let e = $state(initial.e);
  let message = $state(initial.message);
  let presetId = $state("book");
  let r = $state(7n);
  let commonM = $state(42n);
  let broadcastMText = $state("42");
  let powStep = $state(0);

  let pText = $state(initial.p.toString());
  let qText = $state(initial.q.toString());
  let eText = $state(initial.e.toString());
  let messageText = $state(initial.message.toString());
  let rText = $state("7");
  let commonMText = $state("42");

  let primeBits = $state(32);
  let genBits = $state(0);
  let genAttempts = $state(0);
  let genError = $state("");

  let dhPresetId = $state("book");
  let dhPText = $state(initialDh.p.toString());
  let dhGText = $state(initialDh.g.toString());
  let dhAText = $state(initialDh.a.toString());
  let dhBText = $state(initialDh.b.toString());
  let dhXText = $state(initialDh.x.toString());
  let dhYText = $state(initialDh.y.toString());
  let dhHText = $state(modPow(initialDh.g, initialDh.a, initialDh.p).toString());

  const setupHelp = {
    title: "Ключи RSA",
    summary: "Выберите два простых p и q, открытый показатель e и сообщение m; из них собираются n, φ(n) и закрытый ключ d.",
    details: [
      "Ключ корректен, когда p и q простые, p ≠ q и gcd(e, φ(n)) = 1.",
      "Генератор подбирает случайные простые заданного размера; маленькие пресеты нужны, чтобы каждое число было видно целиком.",
      "Сообщение m должно лежать в диапазоне 0 ≤ m < n: RSA работает по модулю n.",
    ],
  };
  const channelHelp = {
    title: "Шифрование и подпись",
    summary: "Один и тот же канал RSA в двух режимах: шифрование открытым ключом и подпись закрытым ключом.",
    details: [
      "Шифрование: c = m^e mod n, расшифровка c^d mod n.",
      "Подпись: s = m^d mod n, проверка s^e mod n.",
      "В реальных схемах сообщение сначала хешируют и добавляют случайный паддинг OAEP или PSS, иначе RSA податлив.",
      "Степень в степень считается быстрым двоичным алгоритмом: квадрат и умножение по битам показателя.",
    ],
  };
  const proofHelp = {
    title: "Почему c^d = m",
    summary: "Ключи подобраны так, что ed ≡ 1 mod φ(n); теорема Эйлера и китайская теорема об остатках объясняют расшифровку.",
    details: [
      "ed = 1 + kφ(n), поэтому m^{ed} = m·(m^{φ(n)})^k ≡ m по модулю n для обратимых m.",
      "Для необратимых m рассуждение идёт отдельно по модулям p и q и склеивается китайской теоремой об остатках.",
      "Безопасность держится на том, что по n трудно найти p и q, а значит, трудно найти d.",
    ],
  };
  const attacksHelp = {
    title: "Атаки на учебный RSA",
    summary: "Каждая атака показывает конкретную границу применимости: отсутствие паддинга, общий модуль, слишком малую e или слишком маленькое n.",
    details: [
      "Маллобильность: умножение шифротекста на r^e умножает расшифровку на r.",
      "Общий модуль: если два взаимно простых показателя e1, e2 используют одно n, линейная комбинация c1^u c2^v даёт m.",
      "Малая экспонента: при e = 3 одно сообщение, отправленное под тремя взаимно простыми модулями, восстанавливается по КТО и кубическому корню.",
      "Факторизация: зная p и q, φ(n) и d восстанавливаются за секунды; для больших n пробный перебор ограничен.",
    ],
  };
  const dhHelp = {
    title: "Обмен ключами Диффи — Хеллмана",
    summary: "Алиса и Боб публикуют A = g^a и B = g^b, а общий секрет получают как B^a = A^b = g^{ab} mod p.",
    details: [
      "Порядок g должен делить p − 1; проверка образующего идёт по простым делителям p − 1.",
      "Дискретный логарифм — обратная задача: по g^x mod p найти x. Полига — Хеллман ускоряет её, когда p − 1 гладкое.",
      "Человек посередине не решает логарифм: он подменяет A и B своими и получает два разных секрета.",
    ],
  };

  const n = $derived(p * q);
  const phi = $derived((p - 1n) * (q - 1n));
  const keys = $derived(rsaKeys(p, q, e));
  const d = $derived(keys.d ?? 0n);
  const messageValue = $derived.by(() => {
    const parsed = parseInput(messageText);
    return clampBig(parsed === null ? message : parsed, n);
  });
  const rValue = $derived.by(() => {
    const parsed = parseInput(rText);
    return clampBig(parsed === null ? r : parsed, n);
  });
  const commonMValue = $derived.by(() => {
    const parsed = parseInput(commonMText);
    return clampBig(parsed === null ? commonM : parsed, n);
  });
  const cipher = $derived(keys.ok && keys.d !== null ? encrypt(messageValue, keys.e, keys.n) : null);
  const decrypted = $derived(cipher !== null && keys.d !== null ? decrypt(cipher, keys.d, keys.n) : null);
  const signature = $derived(keys.ok && keys.d !== null ? signatureOf(messageValue, keys.e, keys.d, keys.n) : null);
  const channelForward = $derived.by(() => {
    if (!keys.ok || keys.d === null) return null;
    return channelMode === "encrypt" ? cipher : (signature?.signature ?? null);
  });
  const channelBack = $derived.by(() => {
    if (!keys.ok || keys.d === null) return null;
    return channelMode === "encrypt" ? decrypted : (signature?.verified ?? null);
  });
  const pow = $derived.by(() => {
    if (channelForward === null || keys.d === null) return null;
    const exponent = channelMode === "encrypt" ? keys.d : keys.e;
    return modPowTrace(channelForward, exponent, n);
  });
  const powSteps = $derived(pow ? pow.steps : []);
  const safePowStep = $derived(powSteps.length > 0 ? Math.min(Math.max(powStep, 0), powSteps.length - 1) : 0);
  const currentPowStep = $derived(powSteps.length > 0 ? powSteps[safePowStep] : null);
  const crt = $derived(cipher !== null && keys.d !== null ? crtDecrypt(cipher, keys.d, p, q) : null);
  const rFieldError = $derived(parseInput(rText) === null ? "Поле r: нужно целое неотрицательное число." : "");
  const commonFieldError = $derived(
    parseInput(commonMText) === null ? "Поле m: нужно целое неотрицательное число." : "",
  );
  const mal = $derived(keys.ok && keys.d !== null && !rFieldError ? malleability(n, e, d, messageValue, rValue) : null);
  const common = $derived(commonModulus(n, 17n, 7n, commonMValue));
  const factor = $derived(factorize(n));
  const messageEuler = $derived(keys.ok && keys.d !== null ? modPow(messageValue, e * keys.d, n) : null);
  const pResidue = $derived(cipher !== null && keys.d !== null ? crtResidue(cipher, keys.d, p) : null);
  const qResidue = $derived(cipher !== null && keys.d !== null ? crtResidue(cipher, keys.d, q) : null);
  const factorRecovered = $derived.by(() => {
    if (!factor.complete || factor.factors.length !== 2) return null;
    const [first, second] = factor.factors;
    if (first === second || first * second !== n) return null;
    const recovered = rsaKeys(first, second, e);
    return recovered.ok ? recovered.d : null;
  });
  const broadcastMValue = $derived.by(() => {
    const parsed = parseInput(broadcastMText);
    return parsed === null ? 0n : parsed;
  });
  const broadcastFieldError = $derived(
    parseInput(broadcastMText) === null ? "Поле m: нужно целое неотрицательное число." : "",
  );
  const broadcast = $derived(broadcastFieldError ? null : broadcastAttack(broadcastMValue));

  const inputError = $derived.by(() => {
    const pValue = parseInput(pText);
    if (pValue === null) return "Поле p: нужно целое неотрицательное число.";
    if (pValue < 2n) return "Поле p: простое p должно быть больше 1.";
    const qValue = parseInput(qText);
    if (qValue === null) return "Поле q: нужно целое неотрицательное число.";
    if (qValue < 2n) return "Поле q: простое q должно быть больше 1.";
    if (parseInput(eText) === null) return "Поле e: нужно целое неотрицательное число.";
    if (parseInput(messageText) === null) return "Поле m: нужно целое неотрицательное число.";
    return "";
  });

  const dhP = $derived(parseInput(dhPText));
  const dhG = $derived(parseInput(dhGText));
  const dhA = $derived(parseInput(dhAText));
  const dhB = $derived(parseInput(dhBText));
  const dhX = $derived(parseInput(dhXText));
  const dhY = $derived(parseInput(dhYText));
  const dhH = $derived(parseInput(dhHText));
  const dhParamField = $derived(dhP === null ? "p" : dhG === null ? "g" : "");
  const dhExchangeField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhA === null) return "a";
    if (dhB === null) return "b";
    return "";
  });
  const dhDlogField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhH === null) return "h";
    return "";
  });
  const dhMitmField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhA === null) return "a";
    if (dhB === null) return "b";
    if (dhX === null) return "x";
    if (dhY === null) return "y";
    return "";
  });
  const dhValidation = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    if (pp === null || gg === null) return null;
    return validateDhParams(pp, gg);
  });
  const dhExchangeResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const aa = dhA;
    const bb = dhB;
    if (pp === null || gg === null || aa === null || bb === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhExchange(pp, gg, aa, bb);
  });
  const dhNaiveResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const hh = dhH;
    if (pp === null || gg === null || hh === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhNaiveLog(pp, gg, hh);
  });
  const dhPohligResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const hh = dhH;
    if (pp === null || gg === null || hh === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhPohligHellman(pp, gg, hh);
  });
  const dhMitmResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const aa = dhA;
    const bb = dhB;
    const xx = dhX;
    const yy = dhY;
    if (pp === null || gg === null || aa === null || bb === null || xx === null || yy === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhMitm(pp, gg, aa, bb, xx, yy);
  });
  const dlogFound = $derived.by(() => {
    const x = dhPohligResult?.ok ? dhPohligResult.x : dhNaiveResult?.ok ? dhNaiveResult.x : null;
    if (x === null) return "";
    if (dhExchangeResult?.ok) {
      if (x === dhExchangeResult.a) return `x = ${x} — закрытый показатель Алисы a.`;
      if (x === dhExchangeResult.b) return `x = ${x} — закрытый показатель Боба b.`;
    }
    return `x = ${x}: h = g^x mod p.`;
  });
  const dlogMaxSteps = $derived(
    Math.max(
      1,
      Number(dhNaiveResult?.ok ? dhNaiveResult.steps : 0),
      Number(dhPohligResult?.ok ? dhPohligResult.steps : 0),
    ),
  );

  function clampBounds(nextN = n) {
    if (nextN <= 1n) return;
    const nextMessage = clampBig(parseInput(messageText) ?? message, nextN);
    message = nextMessage;
    messageText = nextMessage.toString();
    const nextCommonM = clampBig(parseInput(commonMText) ?? commonM, nextN);
    commonM = nextCommonM;
    commonMText = nextCommonM.toString();
    const nextR = clampBig(parseInput(rText) ?? r, nextN);
    r = nextR;
    rText = nextR.toString();
  }

  function commitBounds() {
    if (p <= 1n || q <= 1n) return;
    const nextN = p * q;
    if (nextN <= 1n) return;
    clampBounds(nextN);
  }

  function setPValue(value) {
    pText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    p = parsed;
    presetId = "custom";
    genBits = 0;
    genAttempts = 0;
    genError = "";
  }

  function commitPText() {
    const parsed = parseInput(pText);
    if (parsed === null) return;
    p = parsed;
    pText = parsed.toString();
    commitBounds();
  }

  function setQValue(value) {
    qText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    q = parsed;
    presetId = "custom";
    genBits = 0;
    genAttempts = 0;
    genError = "";
  }

  function commitQText() {
    const parsed = parseInput(qText);
    if (parsed === null) return;
    q = parsed;
    qText = parsed.toString();
    commitBounds();
  }

  function setEValue(value) {
    eText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    e = parsed;
    presetId = "custom";
    genError = "";
    powStep = 0;
  }

  function setMessageValue(value) {
    messageText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    message = parsed;
    presetId = "custom";
    powStep = 0;
  }

  function commitMessage() {
    const parsed = parseInput(messageText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    message = clamped;
    messageText = clamped.toString();
  }

  function setRValue(value) {
    rText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    r = parsed;
  }

  function commitR() {
    const parsed = parseInput(rText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    r = clamped;
    rText = clamped.toString();
  }

  function setCommonMValue(value) {
    commonMText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    commonM = parsed;
  }

  function commitCommonM() {
    const parsed = parseInput(commonMText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    commonM = clamped;
    commonMText = clamped.toString();
  }

  function choosePreset(id) {
    presetId = id;
    const preset = presetById(id);
    if (!preset) return;
    p = preset.p;
    q = preset.q;
    e = preset.e;
    pText = p.toString();
    qText = q.toString();
    eText = e.toString();
    const presetN = p * q;
    message = clampBig(preset.message, presetN);
    messageText = message.toString();
    r = clampBig(7n, presetN);
    rText = r.toString();
    commonM = clampBig(42n, presetN);
    commonMText = commonM.toString();
    genBits = 0;
    genAttempts = 0;
    genError = "";
    powStep = 0;
  }

  function randomMessage() {
    message = randomBelow(n);
    messageText = message.toString();
    presetId = "custom";
    powStep = 0;
  }

  function generateKey() {
    genError = "";
    const result = generateKeyPair(primeBits, e);
    if (!result.ok || result.d === null) {
      genError = result.error ?? "Не удалось сгенерировать ключ.";
      return;
    }
    p = result.p;
    q = result.q;
    pText = p.toString();
    qText = q.toString();
    eText = e.toString();
    const nextN = result.n;
    message = nextN > 4n ? randomBelow(nextN - 2n) + 2n : randomBelow(nextN);
    messageText = message.toString();
    clampBounds(nextN);
    presetId = "custom";
    genBits = result.bits;
    genAttempts = result.attempts;
    powStep = 0;
  }

  function primalityLabel(result) {
    if (result.prime) {
      if (result.rounds === 0) return "простое";
      return result.deterministic
        ? `простое (Миллер — Рабин: ${result.rounds} баз)`
        : `вероятно простое (${result.rounds} баз, > 64 бит)`;
    }
    if (result.witnessKind === "divisor" && result.witness !== null) {
      return `составное: делитель ${result.witness}`;
    }
    if (result.witnessKind === "miller-rabin" && result.witness !== null) {
      return `составное: свидетель Миллера — Рабина ${result.witness}`;
    }
    return "не простое";
  }

  function factorLabel(factors) {
    return factors
      .map((factor) => (factor.exponent === 1 ? `${factor.prime}` : `${factor.prime}^${factor.exponent}`))
      .join(" · ");
  }

  function applyChallengeScenario() {
    activeTab = "rsa";
    choosePreset("book");
    channelMode = "encrypt";
    powStep = 0;
    if (typeof document !== "undefined") {
      document.getElementById("panel-rsa-rsa")?.scrollIntoView({ block: "start" });
    }
  }

  function setChannelMode(next) {
    channelMode = next;
    powStep = 0;
  }

  function stepPow(delta) {
    if (powSteps.length === 0) return;
    powStep = Math.max(0, Math.min(powSteps.length - 1, safePowStep + delta));
  }

  function jumpPow(index) {
    powStep = index;
  }

  function setDhP(value) {
    dhPText = value;
    dhPresetId = "custom";
  }

  function setDhG(value) {
    dhGText = value;
    dhPresetId = "custom";
  }

  function setDhA(value) {
    dhAText = value;
    dhPresetId = "custom";
  }

  function setDhB(value) {
    dhBText = value;
    dhPresetId = "custom";
  }

  function setDhX(value) {
    dhXText = value;
    dhPresetId = "custom";
  }

  function setDhY(value) {
    dhYText = value;
    dhPresetId = "custom";
  }

  function chooseDhPreset(id) {
    dhPresetId = id;
    const preset = dhPresetById(id);
    if (!preset) return;
    dhPText = preset.p.toString();
    dhGText = preset.g.toString();
    dhAText = preset.a.toString();
    dhBText = preset.b.toString();
    dhXText = preset.x.toString();
    dhYText = preset.y.toString();
    dhHText = modPow(preset.g, preset.a, preset.p).toString();
  }

  function setDlogFrom(side) {
    if (!dhExchangeResult?.ok) return;
    dhHText = (side === "A" ? dhExchangeResult.publicA : dhExchangeResult.publicB).toString();
  }
</script>

<div class="rsa-app">
  <Tabs
    options={labTabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории RSA"
    group="rsa"
  />

  {#if activeTab === "rsa"}
    <div class="rsa-tab-panel" role="tabpanel" id="panel-rsa-rsa" aria-labelledby="tab-rsa-rsa">
      <Panel class="rsa-setup-panel" help={setupHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Ключи</div>
            <h2>Соберите пару ключей</h2>
          </div>
          <span class="rsa-formula"><Formula tex={"n = p q,\\quad \\varphi(n) = (p - 1)(q - 1)"} /></span>
        </div>
        <div class="controls rsa-controls">
          <PresetPicker
            mode="select"
            label="Пресет"
            className="rsa-field rsa-preset-control"
            value={presetId}
            groups={[{
              items: [
                ...PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
                { id: "custom", label: "своя конфигурация" },
              ],
            }]}
            onChoose={choosePreset}
          />
          <label class="rsa-field rsa-p-select">
            <span class="control-label">Простое p</span>
            <input
              class="rsa-p-input"
              type="text"
              inputmode="numeric"
              list="rsa-prime-options"
              value={pText}
              oninput={(event) => setPValue(event.currentTarget.value)}
              onblur={commitPText}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-q-select">
            <span class="control-label">Простое q</span>
            <input
              class="rsa-q-input"
              type="text"
              inputmode="numeric"
              list="rsa-prime-options"
              value={qText}
              oninput={(event) => setQValue(event.currentTarget.value)}
              onblur={commitQText}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-e-select">
            <span class="control-label">Открытый e</span>
            <input
              class="rsa-e-input"
              type="text"
              inputmode="numeric"
              list="rsa-exponent-options"
              value={eText}
              oninput={(event) => setEValue(event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-message">
            <span class="control-label">Сообщение m</span>
            <input
              type="text"
              inputmode="numeric"
              value={messageText}
              oninput={(event) => setMessageValue(event.currentTarget.value)}
              onblur={commitMessage}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <button type="button" onclick={randomMessage}>случайное m</button>
        </div>
        <div class="rsa-generator">
          <label class="rsa-field rsa-bits-select">
            <span class="control-label">Размер простых p, q</span>
            <select value={primeBits.toString()} onchange={(event) => (primeBits = Number(event.currentTarget.value))}>
              {#each GENERATOR_BITS as bits}
                <option value={bits.toString()}>{bits} бит</option>
              {/each}
            </select>
          </label>
          <button type="button" class="rsa-generate-button" onclick={generateKey}>Сгенерировать p и q</button>
          <span class={`rsa-gen-status${genError ? " is-error" : ""}`} role={genError ? "alert" : undefined}>
            {#if genError}
              {genError}
            {:else if genBits > 0}
              p, q по {genBits} бит, n = {bitLength(n)} бит, попыток: {genAttempts}.
            {:else}
              Случайные простые по {primeBits} бит; n ≈ {primeBits * 2} бит. p, q, e и m можно вводить вручную как BigInt.
            {/if}
          </span>
        </div>
        <datalist id="rsa-prime-options">
          {#each PRIMES as value}
            <option value={value.toString()}></option>
          {/each}
        </datalist>
        <datalist id="rsa-exponent-options">
          {#each EXPONENTS as value}
            <option value={value.toString()}></option>
          {/each}
        </datalist>
        {#if inputError}
          <div class="rsa-error" role="alert">{inputError}</div>
        {:else if !keys.ok}
          <div class="rsa-error" role="alert">{keys.error}</div>
        {/if}

        <div class="rsa-key-grid">
          <div class="rsa-key-card">
            <span class="rsa-key-label">Открытый ключ</span>
            <b>(<span class="rsa-key-n">{keys.n}</span>, {e})</b>
            <span class="rsa-key-note"><MathText text={`$n = p \\cdot q = ${p} \\cdot ${q}$; $\\varphi(n) = (p - 1)(q - 1) = ${phi}$`} /></span>
            <span class="rsa-prime-note rsa-p-status">p: {bitLength(p)} бит · {primalityLabel(keys.pPrime)}</span>
            <span class="rsa-prime-note rsa-q-status">q: {bitLength(q)} бит · {primalityLabel(keys.qPrime)}</span>
          </div>
          <div class="rsa-key-card">
            <span class="rsa-key-label">Закрытый ключ</span>
            <b>({keys.n}, <span class="rsa-key-d">{keys.d ?? "—"}</span>)</b>
            <span class="rsa-key-note">
              <MathText text="$e \cdot d = 1 + k \cdot \varphi(n)$" />{keys.k !== null
                ? `; k = ${keys.k}`
                : "; k = —"}
            </span>
            <span class="rsa-key-note"><Formula tex={"d = e^{-1} \\bmod \\varphi(n)"} /></span>
          </div>
          <div class="rsa-key-card rsa-param-card">
            <span class="rsa-key-label">Параметры</span>
            <div class="rsa-metrics">
              <span><i>n</i><b>{n}</b></span>
              <span><i>φ</i><b>{phi}</b></span>
              <span><i>gcd(e, φ)</i><b>{gcd(e, phi)}</b></span>
              <span><i>bits</i><b>{bitLength(keys.n)}</b></span>
              <span><i>p/q bits</i><b>{bitLength(p)}/{bitLength(q)}</b></span>
            </div>
          </div>
        </div>
      </Panel>

      <Panel class="rsa-channel-panel" help={channelHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Канал</div>
            <h2>{channelMode === "encrypt" ? "Шифрование и расшифрование" : "Подпись и проверка"}</h2>
          </div>
          <Segmented options={channelModes} value={channelMode} onChange={setChannelMode} label="Режим канала RSA" />
        </div>

        <div class="rsa-flow" aria-label={channelMode === "encrypt" ? "Схема шифрования RSA" : "Схема подписи RSA"}>
          <div class="rsa-flow-row rsa-flow-keys">
            <div class="rsa-flow-node">
              <span>Простые</span>
              <b><Formula tex="p, q" /></b>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-node">
              <span>Модуль</span>
              <b><Formula tex="n = pq,\ \varphi(n)" /></b>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-key-pair">
              <div class="rsa-flow-key is-public">
                <span>Открытый</span>
                <b><Formula tex="e" /></b>
              </div>
              <div class="rsa-flow-key is-private">
                <span>Закрытый</span>
                <b><Formula tex="d" /></b>
              </div>
            </div>
          </div>
          <div class="rsa-flow-row rsa-flow-channel">
            <div class="rsa-flow-node">
              <span>Сообщение</span>
              <b><Formula tex="m" /></b>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-node is-operation">
              <span>{channelMode === "encrypt" ? "Открытый ключ" : "Закрытый ключ"}</span>
              <b><Formula tex={channelMode === "encrypt" ? "c = m^e \\bmod n" : "s = m^d \\bmod n"} /></b>
            </div>
            <span class="rsa-flow-channel-gap" aria-hidden="true">канал</span>
            <div class="rsa-flow-node is-operation">
              <span>{channelMode === "encrypt" ? "Закрытый ключ" : "Открытый ключ"}</span>
              <b><Formula tex={channelMode === "encrypt" ? "m = c^d \\bmod n" : "m = s^e \\bmod n"} /></b>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-node is-result">
              <span>Результат</span>
              <b><Formula tex="m" /></b>
            </div>
          </div>
        </div>

        <div class="rsa-result-lines">
          <div class="rsa-result-line">
            <span class="rsa-result-label">m</span>
            <b class="rsa-message-value">{messageValue}</b>
            <span class="rsa-result-tail">исходное</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label">
              <Formula tex={channelMode === "encrypt" ? "c = m^e \\bmod n" : "s = m^d \\bmod n"} />
            </span>
            <b class="rsa-cipher-value">{channelForward ?? "—"}</b>
            <span class="rsa-result-tail">{channelMode === "encrypt" ? "шифротекст" : "подпись"}</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label">
              <Formula tex={channelMode === "encrypt" ? "c^d \\bmod n" : "s^e \\bmod n"} />
            </span>
            <b class="rsa-decrypt-value">{channelBack ?? "—"}</b>
            <span class="rsa-result-tail">
              {#if channelBack !== null && channelBack === messageValue}
                совпало с m
              {:else if keys.ok}
                не совпало
              {:else}
                нет ключа
              {/if}
            </span>
          </div>
        </div>
        <div class={`rsa-verdict ${channelBack !== null && channelBack === messageValue ? "is-ok" : "is-bad"}`}>
          {#if channelMode === "encrypt"}
            {#if channelBack === messageValue}
              Шифрование и расшифрование сходятся: открытый ключ прячет сообщение, закрытый возвращает его.
            {:else}
              Проверьте ключи: расшифровка не вернула исходное сообщение.
            {/if}
          {:else}
            {#if channelBack === messageValue}
              Подпись верна: закрытый ключ создал s, открытый подтвердил s^e = m.
            {:else}
              Подпись не сходится: проверьте ключи.
            {/if}
          {/if}
        </div>

        {#if pow}
          <div class="rsa-pow-box">
            <div class="rsa-pow-head">
              <div>
                <span class="control-label">
                  {channelMode === "encrypt" ? "Расшифровка" : "Проверка подписи"}: степень
                </span>
                <div class="rsa-pow-formula">
                  <Formula tex={`${channelMode === "encrypt" ? "d" : "e"} = ${pow.bits}_2`} />
                </div>
              </div>
              <div class="rsa-pow-controls" role="group" aria-label="Шаги возведения в степень">
                <button type="button" onclick={() => stepPow(-1)} disabled={safePowStep <= 0} aria-label="Предыдущий шаг"><span class="ui-arrow-text" aria-hidden="true">←</span></button>
                <span class="rsa-pow-count">шаг {safePowStep + 1} / {pow.steps.length}</span>
                <button type="button" onclick={() => stepPow(1)} disabled={safePowStep >= pow.steps.length - 1} aria-label="Следующий шаг"><span class="ui-arrow-text" aria-hidden="true">→</span></button>
              </div>
            </div>
            <div class="rsa-pow-bits" aria-label="Биты показателя">
              {#each pow.steps as step, index}
                <button
                  type="button"
                  class:is-active={index === safePowStep}
                  aria-current={index === safePowStep ? "step" : undefined}
                  aria-label={`Шаг ${index + 1}, бит ${step.bit}`}
                  onclick={() => jumpPow(index)}
                >{step.bit}</button>
              {/each}
            </div>
            {#if currentPowStep}
              <div class="rsa-pow-step" aria-live="polite">
                <div>
                  <span class="rsa-flow-kicker">бит</span>
                  <b>{currentPowStep.bit}</b>
                </div>
                <div>
                  <span class="rsa-flow-kicker">квадрат</span>
                  <b>{currentPowStep.square}</b>
                </div>
                <div>
                  <span class="rsa-flow-kicker">умножение</span>
                  <b>{currentPowStep.multiply ?? "—"}</b>
                </div>
                <div>
                  <span class="rsa-flow-kicker">результат</span>
                  <b>{currentPowStep.value}</b>
                </div>
              </div>
              <p class="rsa-note">
                Бит 0: только квадрат предыдущего результата. Бит 1: после квадрата результат умножается на основание;
                всё считается по модулю n.
              </p>
            {/if}
          </div>
        {/if}
      </Panel>

      <Panel class="rsa-proof-panel" help={proofHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Основание</div>
            <h2>Почему расшифровка сходится</h2>
          </div>
        </div>
        <div class="rsa-proof-grid">
          <div class="rsa-proof-card">
            <span class="rsa-flow-kicker">1. Ключи</span>
            {#if keys.ok && keys.d !== null}
              <div class="rsa-proof-formula">
                <Formula tex={`e \\cdot d - 1 = ${e * keys.d - 1n} = ${keys.k ?? "?"}\\varphi(n)`} />
              </div>
              <p><MathText text={String.raw`Так выбирается $d$: $ed \equiv 1 \pmod{\varphi(n)}$.`} /></p>
            {:else}
              <p class="rsa-note">Ключи не построены.</p>
            {/if}
          </div>
          <div class="rsa-proof-card">
            <span class="rsa-flow-kicker">2. Эйлер</span>
            {#if messageEuler !== null && keys.ok && keys.d !== null}
              <div class="rsa-proof-formula">
                <Formula tex={`m^{ed} \\bmod n = ${messageEuler}`} />
              </div>
              <p><MathText text="Для обратимых $m$ показатель $ed$ возвращает $m$ по модулю $n$." /></p>
            {:else}
              <p class="rsa-note">Нужны допустимые ключи и сообщение.</p>
            {/if}
          </div>
          <div class="rsa-proof-card">
            <span class="rsa-flow-kicker">3. КТО</span>
            {#if pResidue !== null && qResidue !== null && crt !== null}
              <div class="rsa-proof-formula">
                <Formula tex={`c^d \\bmod p = ${pResidue},\\quad c^d \\bmod q = ${qResidue}`} />
              </div>
              <p>Остатки склеиваются в m = {crt}; это и есть расшифровка по двум простым.</p>
            {:else}
              <p class="rsa-note">КТО появится после допустимого шифротекста.</p>
            {/if}
          </div>
        </div>
        <p class="rsa-note rsa-try">
          Что попробовать: выберите малый пресет, поменяйте m и e, затем включите подпись и убедитесь, что открытый и закрытый
          ключи меняются ролями.
        </p>
      </Panel>
    </div>
  {/if}

  {#if activeTab === "attacks"}
    <div class="rsa-tab-panel" role="tabpanel" id="panel-rsa-attacks" aria-labelledby="tab-rsa-attacks">
      <Panel class="rsa-attack-picker-panel" help={attacksHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Сценарии</div>
            <h2>Выберите атаку</h2>
          </div>
          <span class="rsa-key-note">На одном экране — один механизм и его проверка.</span>
        </div>
        <div class="rsa-attack-picker" role="group" aria-label="Выбор атаки">
          {#each attackCards as item, index}
            <button
              type="button"
              class={`rsa-attack-card${attackId === item.id ? " is-active" : ""}`}
              aria-pressed={attackId === item.id}
              onclick={() => (attackId = item.id)}
            >
              <span class="rsa-attack-num">0{index + 1}</span>
              <b>{item.title}</b>
              <small>{item.subtitle}</small>
            </button>
          {/each}
        </div>
      </Panel>

      {#if attackId === "malleability"}
        <Panel class="rsa-attack-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Атака 01</div>
              <h2>Маллобильность шифротекста</h2>
            </div>
            <span class="rsa-formula"><Formula tex={"c' = c \\cdot r^e \\bmod n"} /></span>
          </div>
          <div class="rsa-attack-flow">
            <div class="rsa-flow-node">
              <span>Шифротекст</span>
              <b><Formula tex="c" /></b>
              <small>{mal?.ok ? mal.c : "—"}</small>
            </div>
            <span class="rsa-flow-arrow rsa-arrow-attack" aria-hidden="true">× r^e</span>
            <div class="rsa-flow-node is-tampered">
              <span>Подмена в канале</span>
              <b><Formula tex="c'" /></b>
              <small>{mal?.ok ? mal.tamperedCipher : "—"}</small>
            </div>
            <span class="rsa-flow-arrow rsa-arrow-attack" aria-hidden="true">→</span>
            <div class="rsa-flow-node is-result">
              <span>Оракул расшифровки</span>
              <b><Formula tex={"(c')^d \\bmod n"} /></b>
              <small>{mal?.ok ? mal.decrypted : "—"}</small>
            </div>
          </div>
          <p class="rsa-note">
            Если перехватить шифротекст и умножить его на <Formula tex="r^e" />, законный получатель по-прежнему расшифрует
            сообщение, но уже умноженное на <Formula tex="r" />. Атакующему не нужен закрытый ключ.
          </p>
          <div class="rsa-attack-controls">
            <label class="rsa-field rsa-r-input">
              <span class="control-label">Множитель r</span>
              <input
                type="text"
                inputmode="numeric"
                value={rText}
                oninput={(event) => setRValue(event.currentTarget.value)}
                onblur={commitR}
                spellcheck="false"
                autocomplete="off"
              />
            </label>
            <button type="button" onclick={() => { setRValue("2"); commitR(); }}>r = 2</button>
            <button type="button" onclick={() => { setRValue("7"); commitR(); }}>r = 7</button>
          </div>
          {#if rFieldError}
            <div class="rsa-error" role="alert">{rFieldError}</div>
          {:else if mal}
            {#if mal.ok}
              <div class="rsa-attack-grid">
                <div><span>c</span><b>{mal.c}</b></div>
                <div><span><Formula tex={"r^e \\bmod n"} /></span><b>{mal.rEncrypted}</b></div>
                <div><span>c'</span><b>{mal.tamperedCipher}</b></div>
                <div><span><Formula tex={"(c')^d \\bmod n"} /></span><b class="rsa-malleability-value">{mal.decrypted}</b></div>
                <div><span><Formula tex={"m\\,r \\bmod n"} /></span><b>{mal.expected}</b></div>
              </div>
              <div class={`rsa-verdict ${mal.decrypted === mal.expected ? "is-warn" : "is-bad"}`}>
                {mal.decrypted === mal.expected ? "Атака сработала: декодер вернул m·r mod n." : "Не сработало: проверьте r."}
              </div>
            {:else}
              <div class="rsa-error">{mal.error}</div>
            {/if}
          {/if}
        </Panel>
      {/if}

      {#if attackId === "common"}
        <Panel class="rsa-attack-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Атака 02</div>
              <h2>Общий модуль</h2>
            </div>
            <span class="rsa-formula"><Formula tex={"c_1^{u} c_2^{v} = m,\\quad 17u + 7v = 1"} /></span>
          </div>
          <div class="rsa-attack-flow">
            <div class="rsa-flow-node">
              <span>Одно сообщение</span>
              <b><Formula tex="m" /></b>
              <small>{commonMValue}</small>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-branches">
              <div class="rsa-flow-node">
                <span>Пользователь 1</span>
                <b><Formula tex={"c_1 = m^{17} \\bmod n"} /></b>
                <small>{common.ok ? common.c1 : "—"}</small>
              </div>
              <div class="rsa-flow-node">
                <span>Пользователь 2</span>
                <b><Formula tex={"c_2 = m^{7} \\bmod n"} /></b>
                <small>{common.ok ? common.c2 : "—"}</small>
              </div>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-node is-result">
              <span>Линейная комбинация</span>
              <b><Formula tex={"c_1^u c_2^v \\bmod n"} /></b>
              <small>{common.ok ? common.recovered : "—"}</small>
            </div>
          </div>
          <p class="rsa-note">
            Два корреспондента используют одно <Formula tex="n" /> и взаимно простые показатели. Коэффициенты Bézout дают
            <Formula tex="17u + 7v = 1" />, поэтому степени шифротекстов собираются в исходное сообщение.
          </p>
          <label class="rsa-field rsa-common-m-input">
            <span class="control-label">Сообщение m для атаки</span>
            <input
              type="text"
              inputmode="numeric"
              value={commonMText}
              oninput={(event) => setCommonMValue(event.currentTarget.value)}
              onblur={commitCommonM}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          {#if commonFieldError}
            <div class="rsa-error" role="alert">{commonFieldError}</div>
          {:else if common.ok}
            <div class="rsa-attack-grid">
              <div><span><Formula tex="c_1" /></span><b>{common.c1}</b></div>
              <div><span><Formula tex="c_2" /></span><b>{common.c2}</b></div>
              <div><span><Formula tex="u, v" /></span><b>{common.u}, {common.v}</b></div>
              <div><span><Formula tex="17u + 7v" /></span><b>{17n * common.u + 7n * common.v}</b></div>
              <div><span>восстановлено</span><b class="rsa-common-recovered">{common.recovered}</b></div>
            </div>
            {#if common.recovered === commonMValue && 17n * common.u + 7n * common.v === 1n}
              <div class="rsa-verdict is-warn">Общий модуль вскрыт: восстановлено m = {common.recovered}.</div>
            {:else}
              <div class="rsa-verdict is-bad rsa-common-mismatch">Атака не подтвердилась для выбранных параметров.</div>
            {/if}
          {:else}
            <div class="rsa-error">{common.error}</div>
          {/if}
        </Panel>
      {/if}

      {#if attackId === "broadcast"}
        <Panel class="rsa-attack-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Атака 03</div>
              <h2>Малая экспонента: широковещательная атака</h2>
            </div>
            <span class="rsa-formula"><Formula tex={"e = 3,\\quad m^3 < n_1 n_2 n_3"} /></span>
          </div>
          <div class="rsa-attack-flow rsa-attack-flow-three">
            <div class="rsa-flow-node">
              <span>Сообщение</span>
              <b><Formula tex="m" /></b>
              <small>{broadcastMValue}</small>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-branches rsa-flow-branches-three">
              {#each BROADCAST_MODULI as modulus, index}
                <div class="rsa-flow-node">
                  <span><Formula tex={`n_${index + 1} = ${modulus}`} /></span>
                  <b><Formula tex={`c_${index + 1} = m^3 \\bmod n_${index + 1}`} /></b>
                  <small>{broadcast ? broadcast.ciphers[index] : "—"}</small>
                </div>
              {/each}
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">КТО →</span>
            <div class="rsa-flow-node is-result">
              <span>Целое <Formula tex="m^3" /></span>
              <b><Formula tex="C" /></b>
              <small>{broadcast?.ok ? broadcast.combined : "—"}</small>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">∛ →</span>
            <div class="rsa-flow-node is-result">
              <span>Корень</span>
              <b><Formula tex="m" /></b>
              <small class="rsa-broadcast-recovered">{broadcast?.ok ? broadcast.root : "—"}</small>
            </div>
          </div>
          <p class="rsa-note">
            Одно и то же короткое сообщение отправлено трём получателям с <Formula tex="e = 3" /> и разными взаимно простыми
            модулями. КТО собирает <Formula tex={`m^${BROADCAST_EXPONENT}`} /> как обычное целое, а кубический корень возвращает m.
          </p>
          <label class="rsa-field rsa-broadcast-m-input">
            <span class="control-label">Сообщение m (меньше 55)</span>
            <input
              type="text"
              inputmode="numeric"
              value={broadcastMText}
              oninput={(event) => (broadcastMText = event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          {#if broadcastFieldError}
            <div class="rsa-error" role="alert">{broadcastFieldError}</div>
          {:else if broadcast?.ok}
            <div class="rsa-attack-grid">
              {#each broadcast.moduli as modulus, index}
                <div>
                  <span><Formula tex={`c_${index + 1} \\bmod ${modulus}`} /></span>
                  <b>{broadcast.ciphers[index]}</b>
                </div>
              {/each}
              <div><span>КТО: <Formula tex="C = m^3" /></span><b>{broadcast.combined}</b></div>
              <div><span>корень</span><b>{broadcast.root}</b></div>
            </div>
            <div class="rsa-verdict is-warn">
              Восстановлено m = {broadcast.root}: три шифротекста и малая экспонента выдали сообщение без факторизации.
            </div>
          {:else if broadcast}
            <div class="rsa-error" role="alert">{broadcast.error}</div>
          {/if}
        </Panel>
      {/if}

      {#if attackId === "factor"}
        <Panel class="rsa-attack-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Атака 04</div>
              <h2>Факторизация n</h2>
            </div>
            <span class="rsa-formula"><Formula tex={"n = p q \\;\\Rightarrow\\; \\varphi(n) \\;\\Rightarrow\\; d = e^{-1}"} /></span>
          </div>
          <div class="rsa-attack-flow">
            <div class="rsa-flow-node">
              <span>Открытый модуль</span>
              <b><Formula tex="n" /></b>
              <small>{n}</small>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">перебор →</span>
            <div class="rsa-flow-node">
              <span>Множители</span>
              <b><Formula tex="p, q" /></b>
              <small>{factor.complete ? factor.factors.join(" · ") : "не разложено"}</small>
            </div>
            <span class="rsa-flow-arrow" aria-hidden="true">→</span>
            <div class="rsa-flow-node is-result">
              <span>Закрытый ключ</span>
              <b><Formula tex="d" /></b>
              <small>{factorRecovered ?? "—"}</small>
            </div>
          </div>
          <div class="rsa-factor-meter" class:is-complete={factor.complete} aria-label="Объём пробного перебора">
            <span style={`width: ${factor.complete ? 100 : Math.min(100, (factor.trialDivisions / FACTOR_TRIAL_LIMIT) * 100)}%`}></span>
          </div>
          <div class="rsa-result-lines">
            <div class="rsa-result-line">
              <span class="rsa-result-label">n</span>
              <b>{n}</b>
              <span class="rsa-result-tail">{bitLength(n)} бит</span>
            </div>
            <div class="rsa-result-line">
              <span class="rsa-result-label">разложение</span>
              <b class="rsa-factor-row">{factor.complete ? factor.factors.join(" · ") || "—" : "не разложено"}</b>
              <span class="rsa-result-tail">пробных делений: {factor.trialDivisions}{factor.skipped ? ` / ${factor.limit}` : ""}</span>
            </div>
            {#if factor.factors.length > 0 && !factor.complete}
              <div class="rsa-result-line">
                <span class="rsa-result-label">найдено</span>
                <b>{factor.factors.join(" · ")}</b>
              </div>
            {/if}
            {#if factor.skipped}
              <div class="rsa-result-line">
                <span class="rsa-result-label">остаток</span>
                <b class="rsa-factor-remaining">{factor.remaining}</b>
              </div>
            {/if}
          </div>
          {#if factor.skipped}
            <div class="rsa-verdict is-warn rsa-factor-skipped">{factor.reason}</div>
          {:else if factorRecovered !== null}
            <div class="rsa-verdict is-ok rsa-factor-verdict">
              По p = {factor.factors[0]} и q = {factor.factors[1]} восстанавливается d = {factorRecovered}{#if keys.ok && keys.d === factorRecovered} (совпадает с ключом){/if}.
            </div>
          {:else}
            <p class="rsa-note">Для маленького n перебор находит p и q; для большого числа попыток ограничены {FACTOR_TRIAL_LIMIT}.</p>
          {/if}
        </Panel>
      {/if}
    </div>
  {/if}

  {#if activeTab === "dh"}
    <div class="rsa-tab-panel" role="tabpanel" id="panel-rsa-dh" aria-labelledby="tab-rsa-dh">
      <Panel class="rsa-dh-panel" help={dhHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Обмен ключами</div>
            <h2>Диффи — Хеллман</h2>
          </div>
          <span class="rsa-formula">
            <Formula tex={"A = g^a,\\quad B = g^b,\\quad s = B^a = A^b = g^{ab} \\bmod p"} />
          </span>
        </div>
        <div class="controls rsa-dh-controls">
          <PresetPicker
            mode="select"
            label="Пресет DH"
            className="rsa-field rsa-dh-preset-control"
            value={dhPresetId}
            groups={[{
              items: [
                ...DH_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
                { id: "custom", label: "своя конфигурация" },
              ],
            }]}
            onChoose={chooseDhPreset}
          />
          <label class="rsa-field rsa-dh-p-input">
            <span class="control-label">Простое p</span>
            <input
              type="text"
              inputmode="numeric"
              list="rsa-prime-options"
              value={dhPText}
              oninput={(event) => setDhP(event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-dh-g-input">
            <span class="control-label">Образующий g</span>
            <input
              type="text"
              inputmode="numeric"
              value={dhGText}
              oninput={(event) => setDhG(event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-dh-a-input">
            <span class="control-label">Секрет Алисы a</span>
            <input
              type="text"
              inputmode="numeric"
              value={dhAText}
              oninput={(event) => setDhA(event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
          <label class="rsa-field rsa-dh-b-input">
            <span class="control-label">Секрет Боба b</span>
            <input
              type="text"
              inputmode="numeric"
              value={dhBText}
              oninput={(event) => setDhB(event.currentTarget.value)}
              spellcheck="false"
              autocomplete="off"
            />
          </label>
        </div>
        {#if dhExchangeField}
          <div class="rsa-error" role="alert">Поле {dhExchangeField}: нужно целое неотрицательное число.</div>
        {:else if dhValidation && !dhValidation.ok}
          <div class="rsa-error" role="alert">{dhValidation.error}</div>
        {:else if dhExchangeResult && !dhExchangeResult.ok}
          <div class="rsa-error" role="alert">{dhExchangeResult.error}</div>
        {/if}
        {#if dhValidation}
          <div class="rsa-dh-meta">
            <span class="rsa-dh-prime-status">p = {dhP}: {primalityLabel(dhValidation.pPrime)}</span>
            <span>
              p − 1 = {dhValidation.order}{#if dhValidation.factors.length > 0} = {factorLabel(dhValidation.factors)}{/if}
            </span>
            {#if dhValidation.witness?.kind === "prime"}
              <span class="rsa-dh-witness">
                {#if dhValidation.witness.witnessKind === "divisor"}
                  свидетель: делитель {dhValidation.witness.value ?? "—"}
                {:else if dhValidation.witness.witnessKind === "miller-rabin"}
                  свидетель: Миллер — Рабин {dhValidation.witness.value ?? "—"}
                {:else}
                  нужно простое p ≥ 3
                {/if}
              </span>
            {:else if dhValidation.witness?.kind === "root"}
              <span class="rsa-dh-witness">
                свидетель: <Formula tex={`g^{(p-1)/${dhValidation.witness.prime}} = g^{${dhValidation.witness.exponent}} = ${dhValidation.witness.value} \\pmod{${dhP}}`} />
              </span>
            {:else if dhValidation.witness?.kind === "order"}
              <span class="rsa-dh-witness">свидетель: порядок не разложен при лимите {dhValidation.witness.limit}</span>
            {:else if dhValidation.ok}
              <span class="rsa-dh-root-ok">
                <Formula tex={`g = ${dhG}`} /> — образующий <Formula tex={`\\mathbb{Z}_{${dhP}}^*`} />: проверены простые делители p − 1.
              </span>
            {/if}
          </div>
        {/if}
        {#if dhExchangeResult?.ok}
          <div class="rsa-dh-flow">
            <div class="rsa-dh-party">
              <div class="eyebrow">Алиса</div>
              <div class="rsa-flow-node">
                <span>Секрет</span>
                <b><Formula tex={`a = ${dhA}`} /></b>
              </div>
              <div class="rsa-flow-node is-operation">
                <span>Публикует <Formula tex={"A = g^a \\bmod p"} /></span>
                <b class="rsa-dh-a-value">{dhExchangeResult.publicA}</b>
              </div>
              <div class="rsa-flow-node is-result">
                <span>Общий секрет</span>
                <b class="rsa-dh-secret-a">{dhExchangeResult.aliceSecret}</b>
              </div>
            </div>
            <div class="rsa-dh-channel" aria-hidden="true">
              <span>→ <Formula tex="A" /></span>
              <span>← <Formula tex="B" /></span>
              <div class="rsa-flow-node is-shared">
                <span><Formula tex="B^a = A^b" /></span>
                <b class="rsa-dh-combined-value">{dhExchangeResult.combinedSecret}</b>
              </div>
            </div>
            <div class="rsa-dh-party">
              <div class="eyebrow">Боб</div>
              <div class="rsa-flow-node">
                <span>Секрет</span>
                <b><Formula tex={`b = ${dhB}`} /></b>
              </div>
              <div class="rsa-flow-node is-operation">
                <span>Публикует <Formula tex={"B = g^b \\bmod p"} /></span>
                <b class="rsa-dh-b-value">{dhExchangeResult.publicB}</b>
              </div>
              <div class="rsa-flow-node is-result">
                <span>Общий секрет</span>
                <b class="rsa-dh-secret-b">{dhExchangeResult.bobSecret}</b>
              </div>
            </div>
          </div>
          <div class={`rsa-verdict ${dhExchangeResult.match ? "is-ok" : "is-bad"}`}>
            {#if dhExchangeResult.match}
              Секреты совпали: <Formula tex={`s_A = s_B = g^{ab} \\bmod p = ${dhExchangeResult.aliceSecret}`} />. По каналу идут только p, g, A и B.
            {:else}
              Секреты не совпали — проверьте параметры и показатели.
            {/if}
          </div>
        {/if}
      </Panel>

      <Panel class="rsa-dh-work-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Атаки на DH</div>
            <h2>{dhMode === "dlog" ? "Дискретный логарифм" : "Человек посередине"}</h2>
          </div>
          <Segmented options={dhModes} value={dhMode} onChange={(id) => (dhMode = id)} label="Режим атаки DH" />
        </div>

        {#if dhMode === "dlog"}
          <div class="rsa-dlog-top">
            <p class="rsa-note">
              По открытому <Formula tex={"h = g^x \\bmod p"} /> ищут x. Полный перебор идёт по степеням g; Полига — Хеллман
              раскладывает <Formula tex="p - 1" /> на простые степени и решает логарифм в каждой подгруппе, затем собирает ответ по КТО.
            </p>
            <div class="controls rsa-dlog-controls">
              <label class="rsa-field rsa-dlog-h-input">
                <span class="control-label">Цель h</span>
                <input
                  type="text"
                  inputmode="numeric"
                  value={dhHText}
                  oninput={(event) => (dhHText = event.currentTarget.value)}
                  spellcheck="false"
                  autocomplete="off"
                />
              </label>
              <button type="button" onclick={() => setDlogFrom("A")} disabled={!dhExchangeResult?.ok}>h = A</button>
              <button type="button" onclick={() => setDlogFrom("B")} disabled={!dhExchangeResult?.ok}>h = B</button>
            </div>
          </div>
          {#if dhDlogField}
            <div class="rsa-error" role="alert">Поле {dhDlogField}: нужно целое неотрицательное число.</div>
          {:else if dhValidation && !dhValidation.ok}
            <div class="rsa-error" role="alert">{dhValidation.error}</div>
          {:else}
            <div class="rsa-dlog-grid">
              <div class="rsa-dlog-card">
                <span class="rsa-key-label">Полный перебор</span>
                {#if dhNaiveResult?.ok}
                  <b class="rsa-dlog-naive-value">x = {dhNaiveResult.x}</b>
                  <span class="rsa-key-note">
                    Проверено степеней: {dhNaiveResult.steps}; {#if dhNaiveResult.checked}<Formula tex={"g^x \\bmod p = h"} /> ✓{:else}<Formula tex={"g^x \\bmod p \\ne h"} />{/if}.
                  </span>
                  <div class="rsa-dlog-bar"><span style={`width: ${Math.min(100, (dhNaiveResult.steps / dlogMaxSteps) * 100)}%`}></span></div>
                {:else if dhNaiveResult}
                  <span class="rsa-dlog-guard">{dhNaiveResult.error}</span>
                {/if}
              </div>
              <div class="rsa-dlog-card">
                <span class="rsa-key-label">Полига — Хеллман</span>
                {#if dhPohligResult?.ok}
                  <b class="rsa-dlog-pohlig-value">x = {dhPohligResult.x}</b>
                  <span class="rsa-key-note">
                    Проверено степеней в подгруппах: {dhPohligResult.steps}; {#if dhPohligResult.checked}<Formula tex={"g^x \\bmod p = h"} /> ✓{:else}<Formula tex={"g^x \\bmod p \\ne h"} />{/if}.
                  </span>
                  <div class="rsa-dlog-bar"><span style={`width: ${Math.min(100, (dhPohligResult.steps / dlogMaxSteps) * 100)}%`}></span></div>
                {:else if dhPohligResult}
                  <span class="rsa-dlog-guard">{dhPohligResult.error}</span>
                {/if}
              </div>
            </div>
            {#if dhPohligResult?.ok && dhPohligResult.parts.length > 0}
              <div class="rsa-trace-table rsa-dh-table-wrap">
                <table class="data rsa-table rsa-ph-table">
                  <thead>
                    <tr>
                      <th><Formula tex="q^a" /></th>
                      <th><Formula tex="g'" /></th>
                      <th><Formula tex="h'" /></th>
                      <th><Formula tex={"x \\bmod q^a"} /></th>
                      <th>шагов</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each dhPohligResult.parts as part}
                      <tr>
                        <td class="mono">{part.power}</td>
                        <td class="mono">{part.generator}</td>
                        <td class="mono">{part.target}</td>
                        <td class="mono">{part.residue}</td>
                        <td class="mono">{part.steps}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
            {#if dlogFound}
              <div class="rsa-verdict is-warn">{dlogFound}</div>
            {/if}
            <p class="rsa-note rsa-try">
              Что попробовать: пресет «Гладкий порядок» разбивает p − 1 на 2²·7; сравните число шагов в двух колонках.
            </p>
          {/if}
        {:else}
          <p class="rsa-note">
            Ева не решает дискретный логарифм: она подменяет публичные сообщения. Алиса считает секрет с Евой, Боб — с Евой;
            получаются два разных ключа <Formula tex="s_1" /> и <Formula tex="s_2" />.
          </p>
          <div class="rsa-attack-flow rsa-mitm-flow">
            <div class="rsa-dh-party">
              <div class="eyebrow">Алиса</div>
              <div class="rsa-flow-node">
                <span>Публикует</span>
                <b class="rsa-mitm-a-value"><Formula tex={`A = ${dhMitmResult?.ok ? dhMitmResult.alicePublic : "—"}`} /></b>
              </div>
              <div class="rsa-flow-node is-result">
                <span>Секрет с Евой</span>
                <b>{dhMitmResult?.ok ? dhMitmResult.aliceSecret : "—"}</b>
              </div>
            </div>
            <div class="rsa-dh-channel rsa-mitm-eve">
              <div class="eyebrow">Ева</div>
              <div class="rsa-flow-node is-tampered">
                <span>Подменяет Бобу</span>
                <b class="rsa-mitm-a-prime"><Formula tex={`A' = ${dhMitmResult?.ok ? dhMitmResult.eveToBob : "—"}`} /></b>
              </div>
              <div class="rsa-flow-node is-tampered">
                <span>Подменяет Алисе</span>
                <b class="rsa-mitm-b-prime"><Formula tex={`B' = ${dhMitmResult?.ok ? dhMitmResult.eveToAlice : "—"}`} /></b>
              </div>
            </div>
            <div class="rsa-dh-party">
              <div class="eyebrow">Боб</div>
              <div class="rsa-flow-node">
                <span>Публикует</span>
                <b class="rsa-mitm-b-value"><Formula tex={`B = ${dhMitmResult?.ok ? dhMitmResult.bobPublic : "—"}`} /></b>
              </div>
              <div class="rsa-flow-node is-result">
                <span>Секрет с Евой</span>
                <b>{dhMitmResult?.ok ? dhMitmResult.bobSecret : "—"}</b>
              </div>
            </div>
          </div>
          <div class="controls rsa-dh-controls rsa-mitm-controls">
            <label class="rsa-field rsa-mitm-x-input">
              <span class="control-label">Ева: x (подмена Бобу)</span>
              <input
                type="text"
                inputmode="numeric"
                value={dhXText}
                oninput={(event) => setDhX(event.currentTarget.value)}
                spellcheck="false"
                autocomplete="off"
              />
            </label>
            <label class="rsa-field rsa-mitm-y-input">
              <span class="control-label">Ева: y (подмена Алисе)</span>
              <input
                type="text"
                inputmode="numeric"
                value={dhYText}
                oninput={(event) => setDhY(event.currentTarget.value)}
                spellcheck="false"
                autocomplete="off"
              />
            </label>
          </div>
          {#if dhMitmField}
            <div class="rsa-error" role="alert">Поле {dhMitmField}: нужно целое неотрицательное число.</div>
          {:else if dhValidation && !dhValidation.ok}
            <div class="rsa-error" role="alert">{dhValidation.error}</div>
          {:else if dhMitmResult && !dhMitmResult.ok}
            <div class="rsa-error" role="alert">{dhMitmResult.error}</div>
          {/if}
          {#if dhMitmResult?.ok}
            <div class="rsa-mitm-secrets">
              <div class="rsa-mitm-secret">
                <span class="rsa-key-label">Алиса ↔ Ева: <Formula tex="s_1" /></span>
                <b class="rsa-mitm-s1">{dhMitmResult.aliceSecret}</b>
                <span class="rsa-key-note">
                  <Formula tex={`(B')^a = ${dhMitmResult.aliceSecret}`} />, <Formula tex={`A^y = ${dhMitmResult.eveWithAlice}`} />
                  {#if dhMitmResult.aliceChecked}✓{/if}
                </span>
              </div>
              <div class="rsa-mitm-secret">
                <span class="rsa-key-label">Боб ↔ Ева: <Formula tex="s_2" /></span>
                <b class="rsa-mitm-s2">{dhMitmResult.bobSecret}</b>
                <span class="rsa-key-note">
                  <Formula tex={`(A')^b = ${dhMitmResult.bobSecret}`} />, <Formula tex={`B^x = ${dhMitmResult.eveWithBob}`} />
                  {#if dhMitmResult.bobChecked}✓{/if}
                </span>
              </div>
            </div>
            <div class={`rsa-verdict ${dhMitmResult.separated ? "is-warn" : "is-ok"}`}>
              {#if dhMitmResult.separated}
                Ева знает оба секрета: <Formula tex={`s_1 = ${dhMitmResult.aliceSecret}`} /> с Алисой и <Formula tex={`s_2 = ${dhMitmResult.bobSecret}`} /> с Бобом. Алиса и Боб считают ключ общим, хотя <Formula tex={"s_1 \\ne s_2"} />; без аутентификации подмену не заметить.
              {:else}
                <Formula tex={`s_1 = s_2 = ${dhMitmResult.aliceSecret}`} /> совпали; в этом примере ключи не разошлись.
              {/if}
            </div>
          {/if}
        {/if}
      </Panel>
    </div>
  {/if}

  <ChallengeCard
    title="Найдите закрытый показатель"
    prompt="В учебном RSA выбраны параметры из записи ниже. Найдите закрытый ключ d. Введите целое число."
    formulas={["p = 61,\\quad q = 53,\\quad e = 17", "e \\cdot d \\equiv 1 \\bmod \\varphi(n)"]}
    inputLabel="Закрытый показатель d"
    placeholder="число"
    accepted={["2753"]}
    hint={"Сначала $\\varphi(n) = (p - 1)(q - 1) = 60 \\cdot 52 = 3120$. Затем найдите обратный к $17$ по модулю $3120$ расширенным алгоритмом Евклида."}
    explanation={"$\\varphi(n) = 60 \\cdot 52 = 3120$. Расширенный Евклид даёт $17 \\cdot 2753 = 46801 = 15 \\cdot 3120 + 1$, поэтому $d = 2753$. Открытый ключ — $(3233, 17)$, закрытый — $(3233, 2753)$."}
    applyLabel="Показать ключ на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Обратный элемент по модулю",
      summary: "Закрытый показатель d — обратный к e в кольце вычетов по модулю φ(n).",
      details: [
        "Для простых p и q функция Эйлера равна φ(n) = (p − 1)(q − 1).",
        "Условие e·d ≡ 1 (mod φ(n)) означает, что e·d − 1 делится на φ(n); d находится расширенным алгоритмом Евклида.",
        "Кнопка «Показать ключ на стенде» выставит p = 61, q = 53, e = 17 и сообщение 65, чтобы сверить все числа.",
      ],
    }}
  />
</div>
