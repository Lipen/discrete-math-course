<script>
  let { index, total, label, onPrev, onNext } = $props();
</script>

<div class="proto-switcher" role="group" aria-label="Формат прототипа">
  <button type="button" onclick={onPrev} aria-label="Предыдущий формат">←</button>
  <span class="proto-switch-label"><b>{index + 1} / {total}</b> {label}</span>
  <button type="button" onclick={onNext} aria-label="Следующий формат">→</button>
</div>
