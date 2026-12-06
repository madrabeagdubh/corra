// breath.js
// Location: js/game/ui/vase/breath.js
//
// Listens for someone blowing on the microphone, and reports how hard, 0 to 1. Nothing is recorded or kept: the sound goes into
// an analyser and no further, and stop() lets go of the microphone (the phone's recording dot goes out).
//
// The browser asks the person's permission when start() is first called, and only on https or localhost (a plain
// http://192.168.x.x address is refused: 'unsupported'). start() resolves to 'ok', 'denied' or 'unsupported'.
//
// What counts as a breath: sound well above the room's own level, and noise-like, not tonal (wind on a microphone is a rumble
// with no notes in it; a voice or music has peaks). Both are tuned by ear below; ?breathdebug=1 in the vase shows the numbers.

export function createBreath() {
  let ctx = null, stream = null, an = null, td = null, fd = null
  let base = 0.004, t0 = 0, s = 0, dbg = { rms: 0, base: 0, ratio: 0, flat: 0, s: 0 }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

  async function start() {
    if (an) return 'ok'
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) return 'unsupported'
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) }
    catch (e) { return e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'unsupported' }
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC(); if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
      const src = ctx.createMediaStreamSource(stream)
      an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.1; src.connect(an)       // (not connected onward: it is never played back)
      td = new Float32Array(an.fftSize); fd = new Uint8Array(an.frequencyBinCount)
    } catch (_) { stop(); return 'unsupported' }
    t0 = performance.now(); base = 0.004; s = 0
    return 'ok'
  }

  function read() {                                                                  // call every frame while listening
    if (!an) return 0
    an.getFloatTimeDomainData(td)
    let sum = 0; for (let i = 0; i < td.length; i++) sum += td[i] * td[i]
    const rms = Math.sqrt(sum / td.length)
    an.getByteFrequencyData(fd)
    let tot = 0, peak = 1; const N = 96; for (let i = 1; i < N; i++) { tot += fd[i]; if (fd[i] > peak) peak = fd[i] }
    const flat = (tot / (N - 1)) / peak                                                // 1 for hiss, low for a note
    const calibrating = performance.now() - t0 < 400
    if (calibrating) base = base * 0.8 + rms * 0.2
    else if (rms < base * 1.6) base = base * 0.985 + rms * 0.015                       // the room's own level, followed slowly
    const ratio = rms / (base + 0.003)
    const target = calibrating ? 0 : clamp((ratio - 2) / 5) * clamp((flat - 0.3) / 0.25)
    s += (target - s) * (target > s ? 0.5 : 0.12)
    dbg = { rms, base, ratio, flat, s }
    return s
  }

  function stop() {
    try { stream?.getTracks().forEach(t => t.stop()) } catch (_) {}
    try { ctx?.close() } catch (_) {}
    stream = null; ctx = null; an = null; s = 0
  }
  function resume() { try { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}) } catch (_) {} }
  return { start, read, stop, resume, get active() { return !!an }, get debug() { return dbg } }
}
