(() => {
  const section = document.documentElement.dataset.section === "lab" ? "lab" : "site";
  document.documentElement.dataset.section = section;
  if (section === "lab") {
    document.title = "Лаборатория не найдена";
    const path = document.getElementById("lab-404-path");
    if (path) {
      try {
        path.textContent = decodeURIComponent(location.pathname);
      } catch {
        path.textContent = location.pathname;
      }
    }
    const themeButton = document.querySelector(".lab-404-page .sitebar-theme");
    const themeApi = window.__theme;
    if (themeButton && themeApi) {
      const names = { light: "светлая", dark: "тёмная" };
      const order = ["light", "dark"];
      const label = () => {
        const pref = themeApi.get();
        themeButton.title = `Тема: ${names[pref]}`;
        themeButton.setAttribute("aria-label", `Тема оформления: ${names[pref]}. Переключить`);
      };
      label();
      themeButton.addEventListener("click", () => {
        const pref = themeApi.get();
        themeApi.set(order[(order.indexOf(pref) + 1) % order.length]);
        label();
      });
    }
    const motion = document.querySelector(".lab-404-page .sitebar-motion");
    if (motion) {
      const key = "dm-motion";
      let on = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      try {
        const stored = localStorage.getItem(key);
        if (stored === "on") on = true;
        else if (stored === "off") on = false;
      } catch {
        // The default preference still applies when storage is unavailable.
      }
      const sync = () => {
        document.documentElement.dataset.motion = on ? "on" : "off";
        motion.classList.toggle("is-on", on);
        motion.setAttribute("aria-pressed", String(on));
        motion.title = `Анимация переходов: ${on ? "включена" : "выключена"}`;
        motion.setAttribute("aria-label", `Анимация переходов: ${on ? "включена" : "выключена"}. Переключить`);
      };
      motion.addEventListener("click", () => {
        on = !on;
        try {
          localStorage.setItem(key, on ? "on" : "off");
        } catch {
          // Preference still applies for the current page.
        }
        sync();
      });
      sync();
    }
    return;
  }

  const torch = document.querySelector(".torch");
  if (!torch) return;
  const cave = document.querySelector(".d1 .cave");
  const copy = document.querySelector(".d1 .copy");
  let raf = 0;
  const setDefault = () => {
    if (!cave) return;
    const r = cave.getBoundingClientRect();
    torch.style.setProperty("--mx", `${r.left + r.width * 0.75}px`);
    torch.style.setProperty("--my", `${r.top + r.height * 0.55}px`);
    if (copy) {
      const c = copy.getBoundingClientRect();
      torch.style.setProperty("--cx", `${c.left + c.width / 2}px`);
      torch.style.setProperty("--cy", `${c.top + c.height / 2}px`);
    }
    torch.style.setProperty("--lx", `${r.left + r.width * 0.25}px`);
    torch.style.setProperty("--ly", `${r.top + r.height * 0.6}px`);
  };
  const move = (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      torch.style.setProperty("--mx", `${e.clientX}px`);
      torch.style.setProperty("--my", `${e.clientY}px`);
    });
  };
  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", move, { passive: true });
  document.addEventListener("pointerleave", setDefault);
  addEventListener("blur", setDefault);
  addEventListener("resize", setDefault);
  setDefault();
})();
