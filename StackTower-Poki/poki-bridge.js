window.PokiBridge = (() => {
  const mock = false; // Set true on localhost to simulate ads without the SDK.
  const local = mock && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let sdk, initializing = false, loaded = false, reported = false;
  let active = false, playing = false, busy = false;

  function call(method) {
    try { Promise.resolve(sdk[method]()).catch(() => {}); } catch {}
  }
  function sync() {
    if (!sdk || !loaded) return;
    if (!reported) {
      reported = true;
      call('gameLoadingFinished');
    }
    if (playing !== active) {
      playing = active;
      call(active ? 'gameplayStart' : 'gameplayStop');
    }
  }
  async function init() {
    if (local || initializing) return;
    let candidate;
    try { candidate = window.PokiSDK; } catch { return; }
    if (!candidate) {
      if (document.readyState !== 'complete')
        window.addEventListener('load', init, {once:true});
      return;
    }
    initializing = true;
    try {
      await candidate.init();
      sdk = candidate;
      sync();
    } catch {} // Continue offline.
  }
  function gameplayStop() { active = false; sync(); }
  function canReward() {
    try { return local || typeof sdk?.rewardedBreak === 'function'; }
    catch { return false; }
  }
  async function bounded(result, ms) {
    let timer;
    try {
      return await Promise.race([
        result,
        new Promise(resolve => { timer = setTimeout(() => resolve(false), ms); })
      ]);
    } finally { clearTimeout(timer); }
  }
  async function ad(rewarded, pause, resume, reward) {
    if (busy) return;
    busy = true;
    gameplayStop();
    try {
      // Skip the break if Web Audio cannot suspend promptly.
      if (await bounded(pause(), 1000) === false) return;
      let granted = false;
      if (local) {
        granted = rewarded ? confirm('Mock ad — grant revive?') :
          await new Promise(resolve => setTimeout(resolve, 600));
      } else if (sdk) {
        const method = rewarded ? 'rewardedBreak' : 'commercialBreak';
        granted = await bounded(sdk[method](), 90000);
      }
      if (rewarded && granted === true) reward();
    } catch {} finally {
      busy = false;
      resume();
    }
  }
  return {
    init, gameplayStop,
    gameLoadingFinished() { loaded = true; sync(); },
    gameplayStart() { if (busy) return; active = true; sync(); },
    canReward,
    showMidroll: (p,r) => ad(false,p,r),
    showRewarded: (p,r,g) => ad(true,p,r,g)
  };
})();
