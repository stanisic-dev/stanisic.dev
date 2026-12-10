/* round 8: the new open-source demos load on request (camera demo asks for the camera only after its own click) */
(function () {
  document.querySelectorAll('[data-osx]').forEach(function (box) {
    var btn = box.querySelector('.osx-load');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = box.getAttribute('data-osx') + '#theme=' + (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
      f.title = (box.querySelector('img') || {}).alt || 'Live demo';
      f.loading = 'eager';
      if (box.getAttribute('data-allow')) f.allow = box.getAttribute('data-allow');
      box.textContent = '';
      box.appendChild(f);
      box.classList.add('on');
      f.focus();
    });
  });
})();
