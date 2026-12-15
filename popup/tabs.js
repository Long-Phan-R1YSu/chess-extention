// Independent tab navigation; does not modify existing settings logic.
(() => {
  const tabs = [...document.querySelectorAll('.tab-button')];
  const panels = [...document.querySelectorAll('.tab-panel')];
  function activate(tab, focus = false) {
    tabs.forEach(button => {
      const selected = button === tab;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    panels.forEach(panel => {
      panel.hidden = panel.id !== tab.getAttribute('aria-controls');
      panel.classList.toggle('active', !panel.hidden);
    });
    const content = document.getElementById('tab-content');
    if (content) content.scrollTop = 0;
    window.scrollTo(0, 0);
    if (focus) tab.focus();
  }
  // Restore last visited section in this browser popup.
  let stored = 'board';
  try { stored = localStorage.getItem('chessmodderActiveTab') || 'board'; } catch (_) {}
  const initial = tabs.find(tab => tab.dataset.tab === stored) || tabs[0];
  if (initial) activate(initial);
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => { activate(tab); try { localStorage.setItem('chessmodderActiveTab', tab.dataset.tab); } catch (_) {} });
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      activate(tabs[next], true);
      try { localStorage.setItem('chessmodderActiveTab', tabs[next].dataset.tab); } catch (_) {}
    });
  });
})();
