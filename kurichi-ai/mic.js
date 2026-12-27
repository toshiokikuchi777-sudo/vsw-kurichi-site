const outputRate = 16000;
const noVoiceMs = 15000;
const maxSpeechMs = 25000;
const preRollSeconds = 0.25;
const startLevel = 0.013;
const keepLevel = 0.009;

/** @param {Float32Array[]} frames @param {number} sampleRate */
function encodePcm(frames, sampleRate) {
  const input = new Float32Array(frames.reduce((count, frame) => count + frame.length, 0));
  let offset = 0;
  for (const frame of frames) {
    input.set(frame, offset);
    offset += frame.length;
  }

  const ratio = sampleRate / outputRate;
  const output = new DataView(new ArrayBuffer(Math.floor(input.length / ratio) * 2));
  for (let i = 0; i < output.byteLength / 2; i++) {
    const start = i * ratio;
    const index = Math.floor(start);
    let sample = 0;
    if (ratio < 1) {
      const next = input[Math.min(index + 1, input.length - 1)];
      sample = input[index] + (next - input[index]) * (start - index);
    } else {
      // Average the source samples covered by each output sample.
      const end = Math.min(start + ratio, input.length);
      for (let j = index; j < end; j++) {
        sample += input[j] * (Math.min(end, j + 1) - Math.max(start, j));
      }
      sample /= ratio;
    }
    const limited = Math.max(-1, Math.min(1, sample));
    output.setInt16(i * 2, Math.round(limited * (limited < 0 ? 32768 : 32767)), true);
  }
  return output.buffer;
}

/**
 * @param {{audioContext?: AudioContext, quietSeconds?: number, onReady: () => void, onSpeech: () => void, onAudio: (audio: ArrayBuffer) => void, onError: (message: string) => void}} options
 */
export function startMic({ audioContext, quietSeconds = 1.1, onReady, onSpeech, onAudio, onError }) {
  /** @type {AudioContext} */
  let context;
  /** @type {MediaStream} */
  let stream;
  /** @type {MediaStreamAudioSourceNode | undefined} */
  let source;
  /** @type {ScriptProcessorNode | undefined} */
  let processor;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let closed = false;
  let heardVoice = false;
  let audibleSeconds = 0;
  let silentSeconds = 0;
  let bufferedSamples = 0;
  /** @type {Float32Array[]} */
  const frames = [];

  function cleanup() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onBackground);
    for (const track of stream?.getTracks() ?? []) {
      track.removeEventListener('ended', onTrackEnd);
      track.stop();
    }
    if (processor) {
      processor.onaudioprocess = null;
      processor.disconnect();
    }
    source?.disconnect();
    if (!audioContext && context && context.state !== 'closed') void context.close().catch(() => {});
    frames.length = 0;
  }

  /** @param {string} message */
  function fail(message) {
    if (closed) return;
    cleanup();
    onError(message);
  }

  function finish() {
    if (closed) return;
    const recording = frames.slice();
    const rate = context.sampleRate;
    cleanup();
    let audio;
    try {
      audio = encodePcm(recording, rate);
    } catch {
      onError('録音した音声を読み込めませんでした。');
      return;
    }
    onAudio(audio);
  }

  function onBackground() {
    fail('画面を離れたため、マイクをオフにしました。');
  }

  function onVisibility() {
    if (document.hidden) onBackground();
  }

  function onTrackEnd() {
    fail('マイクの接続が切れました。');
  }

  /** @param {AudioProcessingEvent} event */
  function onFrame(event) {
    if (closed) return;
    const samples = event.inputBuffer.getChannelData(0);
    const seconds = samples.length / context.sampleRate;
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    const volume = Math.sqrt(sum / samples.length);

    frames.push(samples.slice());
    if (heardVoice) {
      silentSeconds = volume > keepLevel ? 0 : silentSeconds + seconds;
      if (silentSeconds >= quietSeconds) finish();
      return;
    }

    bufferedSamples += samples.length;
    while (bufferedSamples - frames[0].length >= context.sampleRate * preRollSeconds) {
      bufferedSamples -= /** @type {Float32Array} */ (frames.shift()).length;
    }
    audibleSeconds = volume > startLevel ? audibleSeconds + seconds : 0;
    if (audibleSeconds >= 0.075) {
      heardVoice = true;
      clearTimeout(timer);
      timer = setTimeout(finish, maxSpeechMs);
      onSpeech();
    }
  }

  async function begin() {
    const AudioContext = window.AudioContext ?? /** @type {Window & {webkitAudioContext?: typeof globalThis.AudioContext}} */ (window).webkitAudioContext;
    if ((!audioContext && !AudioContext) || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('unsupported');
    }
    if (document.hidden) {
      throw new Error('hidden');
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onBackground);

    // Resume during the button gesture, before waiting for microphone permission.
    context = audioContext ?? new AudioContext();
    const resume = context.state === 'running' ? Promise.resolve() : context.resume();
    const permission = navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    }).then((openedStream) => {
      if (closed) {
        openedStream.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = openedStream;
      const tracks = stream.getAudioTracks();
      if (!tracks.length || tracks.every((track) => track.readyState === 'ended')) {
        throw new Error('unavailable');
      }
      for (const track of tracks) track.addEventListener('ended', onTrackEnd);
      timer = setTimeout(() => fail('マイクを起動できませんでした。'), 5000);
    });
    await Promise.all([resume, permission]);
    if (closed) return;

    clearTimeout(timer);
    source = context.createMediaStreamSource(stream);
    processor = context.createScriptProcessor(2048, 1, 1);
    processor.onaudioprocess = onFrame;
    source.connect(processor);
    // The processor writes no output, so the active graph plays silence.
    processor.connect(context.destination);
    timer = setTimeout(() => fail('声が聞こえなかったため、マイクをオフにしました。'), noVoiceMs);
    onReady();
  }

  void begin().catch((error) => {
    if (error.message === 'unsupported') {
      fail('このブラウザではマイクを使えません。');
    } else if (error.message === 'hidden') {
      onBackground();
    } else if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      fail('ブラウザの設定でマイクを許可してください。');
    } else if (error.name === 'NotFoundError' || error.name === 'NotReadableError' || error.message === 'unavailable') {
      fail('マイクを確認して、もう一度お試しください。');
    } else {
      fail('マイクを起動できませんでした。');
    }
  });
  return cleanup;
}
