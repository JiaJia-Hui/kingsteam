(() => {
  const { product, customerSignedIn } = document.currentScript.dataset;
  const triggerSelector = product ? '[data-ks-reward-review]' : '#judgeme_product_reviews .jdgm-write-rev-link';
  const servicePath = '/apps/kingsteam-gifts/reviews';
  const mediaLimits = product ? { photo: 3, video: 16, total: 24 } : { photo: 10, video: 100, total: Infinity };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const starShape = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="m13 2.5 3.15 6.38 7.04 1.03-5.09 4.96 1.2 7.02-6.3-3.31-6.3 3.31 1.2-7.02-5.09-4.96 7.04-1.03z"/></svg>';
  document.addEventListener('click', openPreview, true);
  if (product) {
    document.querySelectorAll('[data-ks-reward-review], [data-ks-reward-terms]').forEach(element => {
      element.hidden = false;
    });
    loadCustomerReviews();
  }

  async function requestReview(mode, body, offset = 0) {
    const query = new URLSearchParams({ mode, product });
    if (offset) query.set('offset', String(offset));
    const response = await fetch(`${servicePath}?${query}`, {
      method: body ? 'POST' : 'GET', body, cache: 'no-store',
    });
    return response.json();
  }

  async function loadCustomerReviews() {
    try {
      const data = await requestReview('list');
      if (!data.reviews?.length) return;
      const widget = document.querySelector('#judgeme_product_reviews');
      if (!widget) return;
      const cards = widget.closest('ks-product-reviews')?.querySelector('.ks-product-reviews__cards');
      const parent = cards || document.createElement('div');
      if (!cards) {
        parent.className = 'ks-site-reviews';
        widget.after(parent);
      }
      const load = document.createElement('button');
      load.type = 'button';
      load.textContent = 'Load more reviews';
      load.className = 'ks-site-reviews__more';
      append(data);
      parent.after(load);
      let offset = data.next;
      const expand = cards?.parentElement.querySelector('.ks-product-reviews__more');
      const limit = Number(cards?.closest('ks-product-reviews')?.dataset.initialLimit);
      load.hidden = offset === null || parent.children.length > limit;
      expand?.addEventListener('click', () => { load.hidden = offset === null || expand.getAttribute('aria-expanded') !== 'true'; });
      load.addEventListener('click', async () => {
        load.disabled = true;
        try {
          const next = await requestReview('list', undefined, offset);
          if (!next.reviews) throw new Error();
          append(next);
          offset = next.next;
          if (expand?.getAttribute('aria-expanded') === 'false') expand.click();
          load.hidden = offset === null;
        } catch {
          load.textContent = 'Retry loading reviews';
        } finally {
          load.disabled = false;
        }
      });

      function append(batch) {
        const fragment = document.createDocumentFragment();
        for (const review of batch.reviews) {
          const article = document.createElement('article');
          article.className = 'ks-product-reviews__card ks-site-reviews__card';
          article.dataset.ksStoreReview = '';
          const stars = document.createElement('span');
          stars.className = 'ks-product-reviews__rating';
          stars.setAttribute('role', 'img');
          stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
          stars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
          const name = document.createElement('p');
          name.className = 'ks-site-reviews__name';
          name.textContent = [review.name, review.verified ? 'Verified buyer' : ''].filter(Boolean).join(' · ');
          const body = document.createElement('p');
          body.textContent = review.body;
          article.append(stars, name, body);
          if (review.incentiveOffered) {
            const disclosure = document.createElement('small');
            disclosure.textContent = 'This review qualified for a discount.';
            article.append(disclosure);
          }
          for (const attachment of review.media) {
            if (!/^\/apps\/kingsteam-gifts\/reviews\/media\/[a-f0-9-]{36}$/.test(attachment.url)) continue;
            const media = document.createElement(attachment.type === 'video' ? 'video' : 'img');
            media.className = 'ks-site-reviews__media';
            media.src = attachment.url;
            if (media instanceof HTMLVideoElement) {
              media.controls = true;
              media.preload = 'none';
            } else {
              media.loading = 'lazy';
              media.alt = 'Photo attached to customer review';
            }
            article.append(media);
          }
          fragment.append(article);
        }
        parent.insertBefore(fragment, parent.querySelector('[data-ks-imported-review]'));
      }
    } catch {
      // The existing reviews and Write a review button still render on a backend outage.
    }
  }

  function openPreview(event) {
    const trigger = event.target.closest(triggerSelector);
    if (!trigger || !HTMLDialogElement.prototype.showModal) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const dialog = createDialog();
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
  }

  function createDialog() {
    const dialog = document.createElement('dialog');
    dialog.className = 'ks-review-dialog';
    dialog.setAttribute('aria-labelledby', 'ks-review-step-1');
    dialog.innerHTML = `
      <form class="ks-review-dialog__shell" method="dialog" autocomplete="off">
        <div class="ks-review-dialog__header">
          <button type="button" class="ks-review-dialog__close" aria-label="Close review" autofocus>×</button>
        </div>
        <div class="ks-review-dialog__content">
          <section data-review-step="1">
            <h2 id="ks-review-step-1" tabindex="-1">How would you rate this product?</h2>
            <div class="ks-review-dialog__stars" role="group" aria-label="Choose a star rating">
              ${[1, 2, 3, 4, 5].map(rating => `<button type="button" data-rating="${rating}" aria-label="${rating} ${rating === 1 ? 'star' : 'stars'}" aria-pressed="false">${starShape}</button>`).join('')}
            </div>
            <div class="ks-review-dialog__scale" aria-hidden="true"><span>Dislike it</span><span>Love it</span></div>
            ${product && customerSignedIn !== 'true' ? '<p class="ks-review-dialog__privacy">Sign in to your KingSteam account before submitting. <a data-review-login>Sign in</a></p>' : ''}
          </section>
          <section data-review-step="2" hidden>
            <h2 id="ks-review-step-2" tabindex="-1">Show us how you use it</h2>
            <div class="ks-review-dialog__offer">
              <strong>10% off your next order</strong>
              <p>For eligible buyers who leave an honest review. Every star rating qualifies.</p>
            </div>
            <div class="ks-review-dialog__upload">
              <p class="ks-review-dialog__note">Photos and video are optional.</p>
              <button type="button" data-pick="photos" class="ks-review-dialog__primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-5 4 5"/></svg>Add photos
              </button>
              <button type="button" data-pick="video" class="ks-review-dialog__primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4z"/></svg>Add video
              </button>
              <input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
              <input name="video" type="file" accept="video/mp4,video/quicktime,video/webm" hidden>
            </div>
            <ul class="ks-review-dialog__previews" aria-label="Selected media"></ul>
            <p class="ks-review-dialog__feedback" role="status"></p>
          </section>
          <section data-review-step="3" hidden>
            <h2 id="ks-review-step-3" tabindex="-1">Tell us about your experience</h2>
            <textarea name="comment" aria-label="Your review" placeholder="What did you like, or what could be better?" maxlength="5000" required></textarea>
          </section>
          <section data-review-step="4" hidden>
            <h2 id="ks-review-step-4" tabindex="-1">Finish your review</h2>
            <p class="ks-review-dialog__note" data-review-summary></p>
            <label class="ks-review-dialog__field">Display name
              <input name="reviewer" type="text" maxlength="${product ? 60 : 100}" required>
            </label>
            ${product ? `<p class="ks-review-dialog__privacy">${customerSignedIn === 'true'
                ? 'We use your KingSteam account to check your purchase and reward eligibility.'
                : 'Sign in to submit and check your eligibility. <a data-review-login>Sign in</a>'}</p>` : `<label class="ks-review-dialog__field">Email address
              <input name="email" type="email" maxlength="254" required>
            </label>
            <p class="ks-review-dialog__privacy">Preview only. Your review and files stay in this window.</p>`}
            <p class="ks-review-dialog__feedback" data-review-error role="status"></p>
          </section>
          <section data-review-step="5" hidden>
            <h2 id="ks-review-step-5" tabindex="-1">Preview complete</h2>
            <p class="ks-review-dialog__note" data-review-confirmation>No review was submitted or discount issued.</p>
            <div class="ks-review-dialog__offer" data-review-code hidden>
              <strong data-code-value></strong>
              <button class="ks-review-dialog__bare" type="button" data-copy-code>Copy code</button>
            </div>
            <button class="ks-review-dialog__bare" type="button" data-retry-reward hidden>Check your reward</button>
          </section>
        </div>
        <div class="ks-review-dialog__footer" hidden>
          <button type="button" class="ks-review-dialog__bare" data-review-back>← Back</button>
          <div class="ks-review-dialog__meter" role="progressbar" aria-label="Review progress" aria-valuemin="1" aria-valuemax="4" aria-valuenow="1">
            <span></span><span></span><span></span><span></span>
          </div>
          <button type="button" class="ks-review-dialog__forward" data-review-forward>Next</button>
        </div>
      </form>`;

    const form = dialog.querySelector('form');
    const fields = form.elements;
    for (const link of dialog.querySelectorAll('[data-review-login]')) {
      const returnUrl = location.pathname + location.search + location.hash;
      link.href = '/account/login?return_url=' + encodeURIComponent(returnUrl);
    }
    const panels = Array.from(dialog.querySelectorAll('[data-review-step]'));
    const productImage = document.querySelector('#ks-review-preview-product');
    if (productImage) panels[0].prepend(productImage.content.cloneNode(true));
    const stars = Array.from(dialog.querySelectorAll('[data-rating]'));
    const footer = dialog.querySelector('.ks-review-dialog__footer');
    const back = footer.querySelector('[data-review-back]');
    const forward = footer.querySelector('[data-review-forward]');
    const meter = footer.querySelector('[role="progressbar"]');
    const feedback = dialog.querySelector('.ks-review-dialog__feedback');
    const attachments = dialog.querySelector('.ks-review-dialog__previews');
    const media = [];
    const error = dialog.querySelector('[data-review-error]');
    const retryReward = dialog.querySelector('[data-retry-reward]');
    const codeCard = dialog.querySelector('[data-review-code]');
    const codeValue = dialog.querySelector('[data-code-value]');
    const copyCode = dialog.querySelector('[data-copy-code]');
    let busy = false;
    let step = 1;
    let rating = 0;
    let selectingRating = false;
    let transitioning = false;
    let arriving = null;

    function play(element, keyframes, options) {
      if (reducedMotion.matches || !element.animate) return null;
      return element.animate(keyframes, options);
    }

    function refreshForward() {
      const optionalStep = step === 2 && !media.length;
      forward.classList.toggle('ks-review-dialog__bare', optionalStep);
      forward.classList.toggle('ks-review-dialog__primary', !optionalStep);
      forward.textContent = optionalStep ? 'Skip' : step === 4 ? 'Submit review' : step === 5 ? 'Done' : 'Next';
      forward.disabled = busy || step === 3 && !fields.comment.value.trim() ||
        step === 4 && !!product && customerSignedIn !== 'true';
    }

    async function showStep(next) {
      if (transitioning || !dialog.open) return;
      transitioning = true;
      const direction = next > step ? 1 : -1;
      const current = panels[step - 1];
      const { opacity, transform } = getComputedStyle(current);
      arriving?.cancel();
      const outgoing = play(current, [
        { opacity, transform },
        { opacity: 0, transform: `translateX(${-direction * 26}px)` },
      ], { duration: 125, easing: 'ease-in', fill: 'forwards' });
      if (outgoing) await outgoing.finished.catch(() => {});
      if (!dialog.open) return;

      step = next;
      panels.forEach((panel, index) => { panel.hidden = index !== step - 1; });
      outgoing?.cancel();
      footer.hidden = step === 1;
      back.hidden = step === 5;
      meter.hidden = step === 5;
      meter.setAttribute('aria-valuenow', String(Math.min(step, 4)));
      meter.setAttribute('aria-valuetext', `Step ${Math.min(step, 4)} of 4`);
      Array.from(meter.children).forEach((bar, index) => bar.toggleAttribute('data-filled', index < step));
      dialog.querySelector('[data-review-summary]').textContent = `${rating} out of 5 stars${media.length ? ` · ${media.length} media ${media.length === 1 ? 'file' : 'files'}` : ''}`;
      refreshForward();
      const heading = panels[step - 1].querySelector('h2');
      dialog.setAttribute('aria-labelledby', heading.id);
      dialog.scrollTop = 0;
      arriving = play(panels[step - 1], [
        { opacity: 0, transform: `translateX(${direction * 42}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ], { duration: 235, easing: 'cubic-bezier(.2,.75,.25,1)' });
      heading.focus({ preventScroll: true });
      transitioning = false;
    }

    function renderMedia() {
      attachments.replaceChildren();
      for (const item of media) {
        const row = document.createElement('li');
        const caption = document.createElement(item.kind === 'photos' ? 'img' : 'span');
        if (item.kind === 'photos') {
          caption.src = item.url;
          caption.alt = item.file.name;
        } else {
          caption.textContent = item.file.name;
        }
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Remove ${item.file.name}`);
        remove.addEventListener('click', () => {
          if (item.url) URL.revokeObjectURL(item.url);
          media.splice(media.indexOf(item), 1);
          feedback.textContent = '';
          renderMedia();
          dialog.querySelector(`[data-pick="${item.kind}"]`).focus();
        });
        row.append(caption, remove);
        attachments.append(row);
      }
      refreshForward();
    }

    function collectFiles(input) {
      const files = Array.from(input.files);
      input.value = '';
      if (!files.length) return;
      const photos = input.name === 'photos';
      const allowed = input.accept.split(',');
      const sizeLimit = (photos ? mediaLimits.photo : mediaLimits.video) * 1024 * 1024;
      const nextCount = files.length + media.filter(item => item.kind === input.name).length;
      const total = [...files, ...media.map(item => item.file)].reduce((sum, file) => sum + file.size, 0);
      if (total > mediaLimits.total * 1024 * 1024) {
        feedback.textContent = `Choose files totaling ${mediaLimits.total} MB or less.`;
        return;
      }
      if (nextCount > (photos ? 5 : 1) || files.some(file => !allowed.includes(file.type) || file.size > sizeLimit)) {
        feedback.textContent = photos
          ? `Choose up to five JPG, PNG, or WebP photos, ${mediaLimits.photo} MB each.`
          : `Choose one MP4, MOV, or WebM video, up to ${mediaLimits.video} MB.`;
        return;
      }
      for (const file of files) {
        media.push({ kind: input.name, file, url: photos ? URL.createObjectURL(file) : null });
      }
      feedback.textContent = '';
      renderMedia();
    }

    for (const star of stars) {
      star.addEventListener('click', async () => {
        if (selectingRating || transitioning) return;
        selectingRating = true;
        rating = Number(star.dataset.rating);
        const animations = stars.map(choice => {
          const value = Number(choice.dataset.rating);
          choice.toggleAttribute('data-filled', value <= rating);
          choice.setAttribute('aria-pressed', String(value === rating));
          if (value > rating) return null;
          return play(choice.querySelector('svg'), [
            { transform: 'scale(.88)', fill: 'transparent', stroke: '#72543e', offset: 0 },
            { transform: 'scale(1.23)', fill: '#915a2d', stroke: '#915a2d', offset: .5 },
            { transform: 'scale(1)', fill: '#915a2d', stroke: '#915a2d', offset: 1 },
          ], { duration: 240, delay: (rating - value) * 43, easing: 'ease-out', fill: 'backwards' });
        }).filter(Boolean).map(animation => animation.finished.catch(() => {}));
        if (animations.length) await Promise.all(animations);
        selectingRating = false;
        showStep(2);
      });
    }
    for (const picker of dialog.querySelectorAll('[data-pick]')) {
      const input = fields.namedItem(picker.dataset.pick);
      picker.addEventListener('click', () => input.click());
      input.addEventListener('change', () => collectFiles(input));
    }
    fields.comment.addEventListener('input', refreshForward);
    fields.reviewer.addEventListener('input', () => fields.reviewer.setCustomValidity(''));
    back.addEventListener('click', () => showStep(step - 1));
    function showReceipt(data) {
      panels[4].querySelector('h2').textContent = 'Thanks for your review';
      panels[4].querySelector('[data-review-confirmation]').textContent = data.rewardState === 'issued'
        ? 'Your review is awaiting moderation. Use this code for 10% off your next order.'
        : data.rewardState === 'pending'
          ? 'Your review is awaiting moderation. Your coupon eligibility is still being checked.'
          : 'Your review was received. We could not verify an eligible purchase for a discount.';
      retryReward.hidden = data.rewardState !== 'pending';
      codeCard.hidden = data.rewardState !== 'issued';
      codeValue.textContent = data.code || '';
      if (step !== 5) showStep(5);
    }

    async function submitReview(mode) {
      if (busy) return;
      busy = true;
      back.disabled = true;
      refreshForward();
      retryReward.disabled = true;
      error.textContent = '';
      try {
        const latest = await requestReview('form');
        if (latest.state === 'saved' && latest.rewardState === 'issued') {
          showReceipt(latest);
          return;
        }
        if (!latest.token) throw new Error('Review submission is unavailable. Please sign in or try again later.');
        const payload = new FormData();
        payload.set('token', latest.token);
        if (mode === 'submit') {
          payload.set('rating', String(rating));
          payload.set('name', fields.reviewer.value);
          payload.set('body', fields.comment.value);
          for (const item of media) payload.append('media', item.file);
        }
        const receipt = await requestReview(mode, payload);
        if (receipt.state !== 'saved') {
          if (receipt.state === 'invalid_media' || receipt.state === 'media_capacity') {
            throw new Error('We could not save these files. You can go back to change or remove them.');
          }
          throw new Error('We could not complete this request. Please try again.');
        }
        showReceipt(receipt);
      } catch (failure) {
        if (mode === 'submit') error.textContent = failure.message;
        else panels[4].querySelector('[data-review-confirmation]').textContent = failure.message;
      } finally {
        busy = false;
        retryReward.disabled = false;
        back.disabled = false;
        refreshForward();
      }
    }

    retryReward.addEventListener('click', () => submitReview('reward'));
    copyCode.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(codeValue.textContent);
        copyCode.textContent = 'Copied';
      } catch {
        copyCode.textContent = 'Select the code to copy it';
      }
    });
    if (product && customerSignedIn === 'true') {
      requestReview('form').then(receipt => {
        if (dialog.open && step === 1 && receipt.state === 'saved') showReceipt(receipt);
      }).catch(() => {});
    }
    function advance() {
      if (transitioning || busy) return;
      if (step === 2 || (step === 3 && fields.comment.value.trim())) {
        showStep(step + 1);
      } else if (step === 4) {
        fields.reviewer.setCustomValidity(fields.reviewer.value.trim() ? '' : 'Enter a display name.');
        if (!fields.reviewer.reportValidity()) return;
        if (product && customerSignedIn === 'true') submitReview('submit');
        else if (!product && fields.email.reportValidity()) showStep(5);
      } else if (step === 5) {
        dialog.close();
      }
    }
    forward.addEventListener('click', advance);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (step === 4) advance();
    });
    dialog.querySelector('.ks-review-dialog__close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      for (const item of media) if (item.url) URL.revokeObjectURL(item.url);
    }, { once: true });
    return dialog;
  }
})();
