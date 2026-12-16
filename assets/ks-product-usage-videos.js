(function () {
  'use strict';

  if (customElements.get('ks-usage-videos')) return;

  customElements.define('ks-usage-videos', class extends HTMLElement {
    connectedCallback() {
      this.scope?.abort();
      this.scope = new AbortController();
      const {signal} = this.scope;
      const dialog = this.querySelector('dialog');
      if (!dialog?.showModal) return;

      const video = dialog.querySelector('video');
      const title = dialog.querySelector('[data-usage-title]');
      const error = dialog.querySelector('[data-usage-error]');
      let opener;

      this.addEventListener('click', event => {
        const link = event.target.closest('a[data-usage-video]');
        if (!link || event.defaultPrevented || event.button !== 0 ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        opener = link;
        title.textContent = link.dataset.usageVideo;
        video.poster = link.querySelector('img').src;
        error.hidden = true;
        dialog.showModal();
        video.src = link.href;
        video.play().catch(() => {});
      }, {signal});

      dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
      }, {signal});

      dialog.addEventListener('close', () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        opener?.focus({preventScroll: true});
      }, {signal});

      video.addEventListener('error', () => {
        error.hidden = !dialog.open;
      }, {signal});
    }

    disconnectedCallback() {
      this.querySelector('video')?.pause();
      this.scope?.abort();
    }
  });
}());
