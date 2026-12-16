(function () {
  'use strict';

  const size = 240;
  const rate = 24;
  const leadFrames = 7;
  const exitFrames = 7;
  const reactionBlendMs = 120;
  const retryDelays = [400, 1000, 2500];
  const idleRetryDelay = 15000;
  const clips = {
    idle: {frames: 121, join: 2},
    idleSnow: {frames: 169, join: 5},
    wave: {frames: 97, join: 5},
    point: {frames: 97, join: 5},
    beg: {frames: 97, join: 5},
    pat: {frames: 97, join: 2}
  };
  const idleChoices = ['idle', 'idleSnow', 'wave'];
  const scenes = {index: 'wave', product: 'point', cart: 'beg'};
  const gestures = {
    idle: 'idle', wave: 'wave', point: 'point', pat: 'pat',
    answer: 'point', think: 'idle', curious: 'idle'
  };

  function mount(portrait, launcher, signal, avatar, {assets, stage, autoplay}) {
    const poster = document.createElement('img');
    poster.src = avatar.src = assets.poster;
    poster.width = poster.height = size;
    poster.alt = '';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.hidden = true;
    const context = canvas.getContext('2d');
    const previous = document.createElement('canvas');
    previous.width = previous.height = size;
    const previousContext = previous.getContext('2d');
    portrait.append(poster, canvas);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sheets = new Map();
    const readySheets = new Map();
    const pageLoop = autoplay !== false && (stage === 'product' || stage === 'cart') ? scenes[stage] : 'idle';
    let restingClip = pageLoop;
    let active, loading, requested;
    let retryTimer;
    let idleCycleStart = -1;
    let interrupt = false;
    let firstFrame = 0, exitAt = null, blendMs = 0;
    let raf = 0, last = 0, elapsed = 0, lastFrame = -1, visible = true;
    let pending = autoplay === false || !Object.hasOwn(scenes, stage) ? 'idle' : scenes[stage];

    function fetchSheet(name) {
      if (!sheets.has(name)) {
        const image = new Image();
        image.src = assets[name];
        const {frames: motionFrames, join} = clips[name];
        const cycle = motionFrames + join;
        const frames = leadFrames + cycle + exitFrames;
        const columns = 11;
        sheets.set(name, image.decode().then(() => {
          if (image.naturalWidth !== columns * size ||
              image.naturalHeight !== Math.ceil(frames / columns) * size) {
            throw new Error('Invalid Curla animation sheet');
          }
          const sheet = {image, name, columns, cycle, motionFrames};
          readySheets.set(name, sheet);
          return sheet;
        }).catch(() => {
          sheets.delete(name);
          return null;
        }));
      }
      return sheets.get(name);
    }

    function clipIsActive(name) {
      return active?.name === name || (name === 'idle' && (active?.name === 'idleSnow' || active?.name === 'idleWave'));
    }

    function preloadIdleChoices() {
      for (const name of idleChoices) {
        if (assets[name] && !sheets.has(name)) fetchSheet(name);
      }
    }

    function schedule() {
      if (!raf && visible && !document.hidden && !reduced.matches && !signal.aborted && context && previousContext) {
        raf = requestAnimationFrame(draw);
      }
    }

    function request(name, attempt = 0) {
      if (reduced.matches || loading === name || active?.name === name) return;
      clearTimeout(retryTimer);
      loading = name;
      fetchSheet(name).then(sheet => {
        if (signal.aborted || loading !== name) return;
        loading = undefined;
        if (!sheet) {
          if (pending !== name) return;
          const delay = retryDelays[attempt] ?? (name === 'idle' ? idleRetryDelay : undefined);
          if (delay !== undefined) {
            retryTimer = setTimeout(() => {
              retryTimer = undefined;
              if (!signal.aborted && visible && !document.hidden && pending === name) {
                request(name, Math.min(attempt + 1, retryDelays.length));
              }
            }, delay);
            return;
          }
          if (restingClip === name) restingClip = 'idle';
          selectClip(restingClip);
          return;
        }
        if (pending === name) requested = sheet;
        schedule();
      });
    }

    function prepare() {
      if (!retryTimer && !clipIsActive(pending) && requested?.name !== pending) request(pending);
      schedule();
    }

    function selectClip(name, immediate = false) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
      pending = name;
      interrupt = immediate;
      requested = undefined;
      exitAt = null;
      prepare();
    }

    function play(gesture, {immediate = false} = {}) {
      if (!Object.hasOwn(gestures, gesture) || reduced.matches) return;
      const next = gestures[gesture];
      if (next === active?.name && next !== 'idle') return;
      if (next === 'wave' && active?.name === 'idleWave') return;
      selectClip(next, immediate);
    }

    function setBrowsing(browsing) {
      const next = browsing ? 'point' : pageLoop;
      if (next === restingClip) return;
      const wasLooping = clipIsActive(restingClip);
      restingClip = next;
      // Let an explicitly requested reaction play before returning to the current scene.
      if (!interrupt) selectClip(restingClip, wasLooping);
    }

    function switchTo(sheet, fromNeutral = false) {
      const replacing = active && !canvas.hidden;
      if (replacing && !fromNeutral) {
        previousContext.clearRect(0, 0, size, size);
        previousContext.drawImage(canvas, 0, 0);
      }
      firstFrame = !replacing ? 0 : fromNeutral ? 1 : leadFrames;
      blendMs = replacing && !fromNeutral ? reactionBlendMs : 0;
      active = sheet;
      elapsed = 0;
      exitAt = null;
      lastFrame = -1;
      requested = undefined;
      idleCycleStart = -1;
      const isIdle = clipIsActive('idle');
      portrait.dataset.motion = isIdle ? 'idle' : active.name;
      if (isIdle) preloadIdleChoices();
      interrupt = false;
      pending = restingClip;
      if (!clipIsActive(restingClip)) {
        // Prepare the scene loop while the reaction plays.
        prepare();
      }
    }

    function draw(now) {
      raf = 0;
      const delta = last ? Math.min(now - last, 100) : 0;
      last = now;
      elapsed += delta;
      if (requested && (!active || interrupt)) switchTo(requested);
      if (!active) return;

      let timeline = firstFrame + Math.floor(elapsed * rate / 1000);
      if (exitAt === null) {
        const cycleStart = leadFrames + Math.floor(Math.max(0, timeline - leadFrames) / active.cycle) * active.cycle;
        const motionEnd = cycleStart + active.motionFrames;
        // Choose the next idle near the end of a full cycle and use the shared neutral pose to switch.
        if (!requested && !loading && pending === 'idle' && restingClip === 'idle' && clipIsActive('idle') &&
            idleCycleStart !== cycleStart && timeline >= motionEnd - 6 && timeline <= motionEnd) {
          idleCycleStart = cycleStart;
          preloadIdleChoices();
          const choices = idleChoices.filter(name => readySheets.has(name));
          const selected = choices[Math.floor(Math.random() * choices.length)];
          const current = active.name === 'idleWave' ? 'wave' : active.name;
          if (selected !== current) {
            const sheet = readySheets.get(selected);
            // Keep auto-waving in the idle rotation while a gesture wave remains a reaction.
            requested = selected === 'wave' ? {...sheet, name: 'idleWave'} : sheet;
          }
        }
        if (requested && requested !== active) {
          exitAt = timeline <= motionEnd ? motionEnd : motionEnd + active.cycle;
        }
      }
      if (requested && exitAt !== null && timeline >= exitAt + exitFrames) {
        switchTo(requested, true);
        timeline = firstFrame;
      }

      // The steady loop joins its own end and start, without replaying the neutral pose.
      const frame = exitAt !== null && timeline >= exitAt
        ? leadFrames + active.cycle + timeline - exitAt
        : timeline < leadFrames ? timeline : leadFrames + (timeline - leadFrames) % active.cycle;
      const blend = blendMs ? Math.min(1, elapsed / blendMs) : 1;
      const fade = blend * blend * (3 - 2 * blend);
      if (frame !== lastFrame || fade < 1) {
        context.clearRect(0, 0, size, size);
        if (fade < 1) {
          context.globalAlpha = 1 - fade;
          context.drawImage(previous, 0, 0);
          // Add premultiplied pixel contributions to avoid dimming transparent edges.
          context.globalCompositeOperation = 'lighter';
        }
        context.globalAlpha = fade;
        context.drawImage(active.image, frame % active.columns * size, Math.floor(frame / active.columns) * size,
          size, size, 0, 0, size, size);
        context.globalAlpha = 1;
        context.globalCompositeOperation = 'source-over';
        lastFrame = frame;
        portrait.dataset.frame = String(frame);
        canvas.hidden = false;
        poster.hidden = true;
      }
      schedule();
    }

    function sync() {
      last = 0;
      if (reduced.matches || !visible || document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (reduced.matches) {
        poster.hidden = false;
        canvas.hidden = true;
        lastFrame = -1;
        portrait.dataset.motion = 'poster';
      } else if (visible && !document.hidden) {
        prepare();
      }
    }

    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    });
    observer.observe(launcher);
    reduced.addEventListener('change', sync, {signal});
    document.addEventListener('visibilitychange', sync, {signal});
    window.addEventListener('pageshow', sync, {signal});
    window.addEventListener('online', sync, {signal});
    signal.addEventListener('abort', () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(retryTimer);
    }, {once: true});
    launcher.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && clipIsActive('idle')) play('wave', {immediate: true});
    }, {signal});
    sync();
    return {play, setBrowsing, refresh: sync};
  }

  window.CurlyGuideMotion = {mount};
}());
