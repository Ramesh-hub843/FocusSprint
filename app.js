const ring = document.getElementById('ringProgress');
const timeDisplay = document.getElementById('timeDisplay');
const modeLabel = document.getElementById('modeLabel');
const roundLabel = document.getElementById('roundLabel');
const startButton = document.getElementById('startButton');
const startLabel = document.getElementById('startLabel');
const resetButton = document.getElementById('resetButton');
const skipButton = document.getElementById('skipButton');
const taskInput = document.getElementById('taskInput');
const focusLength = document.getElementById('focusLength');
const breakLength = document.getElementById('breakLength');
const soundButton = document.getElementById('soundButton');
const historyList = document.getElementById('historyList');
const clearButton = document.getElementById('clearButton');
const todayCount = document.getElementById('todayCount');
const focusMinutes = document.getElementById('focusMinutes');
const sessionsCount = document.getElementById('sessionsCount');
const toast = document.getElementById('toast');
const toastIcon = document.getElementById('toastIcon');
const toastMessage = document.getElementById('toastMessage');
const todayDate = document.getElementById('todayDate');
const sprintDots = document.getElementById('sprintDots');
const spotifyWidget = document.getElementById('spotifyWidget');
const spotifyStatus = document.getElementById('spotifyStatus');
const spotifyConnect = document.getElementById('spotifyConnect');
const spotifyToggle = document.getElementById('spotifyToggle');
const spotifyVolume = document.getElementById('spotifyVolume');
const spotifyBreakMix = document.getElementById('spotifyBreakMix');
const spotifyDialog = document.getElementById('spotifyDialog');
const spotifySetupForm = document.getElementById('spotifySetupForm');
const spotifyClientId = document.getElementById('spotifyClientId');
const spotifyRedirectUri = document.getElementById('spotifyRedirectUri');
const localFiles = document.getElementById('localFiles');
const localAdd = document.getElementById('localAdd');
const localAudio = document.getElementById('localAudio');
const localToggle = document.getElementById('localToggle');
const localPrevious = document.getElementById('localPrevious');
const localNext = document.getElementById('localNext');
const localSeek = document.getElementById('localSeek');
const localVolume = document.getElementById('localVolume');
const localShuffle = document.getElementById('localShuffle');
const localRepeat = document.getElementById('localRepeat');
const localTrackName = document.getElementById('localTrackName');
const localTrackStatus = document.getElementById('localTrackStatus');
const localTime = document.getElementById('localTime');

const circumference = 2 * Math.PI * 146;
ring.style.strokeDasharray = `${circumference}`;

let state = JSON.parse(localStorage.getItem('focus-sprint-state') || '{}');
let mode = state.mode || 'focus';
let round = state.round || 1;
let remaining = state.remaining || (Number(focusLength.value) * 60);
let running = false;
let intervalId = null;
let muted = state.muted || false;
let history = JSON.parse(localStorage.getItem('focus-sprint-history') || '[]');
let spotifyPlayer = null;
let spotifyDeviceId = null;
let spotifyAccessToken = localStorage.getItem('spotify-access-token');
let spotifyIsPlaying = false;
let localTracks = [];
let localIndex = 0;
let localShuffleEnabled = false;
let localRepeatEnabled = false;

const spotifyRedirect = `${window.location.origin}${window.location.pathname}`;
spotifyRedirectUri.textContent = spotifyRedirect;
spotifyClientId.value = localStorage.getItem('spotify-client-id') || '';
spotifyBreakMix.value = localStorage.getItem('spotify-break-mix') || '';

soundButton.classList.toggle('muted', muted);

function saveState() {
  localStorage.setItem('focus-sprint-state', JSON.stringify({ mode, round, remaining, muted }));
}

function getDuration() {
  const minutes = mode === 'focus' ? Number(focusLength.value) : Number(breakLength.value);
  return Math.max(1, minutes) * 60;
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  timeDisplay.textContent = `${mins}:${secs}`;
  timeDisplay.dateTime = `PT${mins}M${secs}S`;
  document.title = running ? `${mins}:${secs} - Focus Sprint` : 'Focus Sprint';
}

function render() {
  const duration = getDuration();
  const progress = duration ? remaining / duration : 0;
  ring.style.strokeDashoffset = `${circumference * (1 - progress)}`;
  ring.style.stroke = mode === 'focus' ? 'var(--green)' : 'var(--coral)';
  modeLabel.textContent = mode === 'focus' ? 'FOCUS' : 'BREAK';
  roundLabel.textContent = mode === 'focus' ? `Sprint ${round} of 4` : 'Take a breath';
  sprintDots.innerHTML = Array.from({ length: 4 }, (_, index) =>
    `<span class="${index + 1 < round || (index + 1 === round && mode === 'break') ? 'done' : index + 1 === round ? 'active' : ''}"></span>`
  ).join('');
  formatTime(Math.max(0, remaining));
  startButton.classList.toggle('running', running);
  skipButton.classList.toggle('visible', mode === 'break');
  startLabel.textContent = running ? 'Pause' : (remaining < duration ? 'Resume' : (mode === 'focus' ? 'Start sprint' : 'Start break'));
  saveState();
}

function showToast(message, tone = 'success') {
  toast.classList.remove('show', 'success', 'break', 'info');
  void toast.offsetWidth;
  toastMessage.textContent = message;
  toastIcon.textContent = tone === 'break' ? '02' : tone === 'info' ? 'i' : '✓';
  toast.classList.add('show', tone);
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove('show'), 3200);
}

function playWaterMelody() {
  if (muted) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  const context = new AudioContextClass();
  const notes = [392, 523.25, 659.25, 783.99];

  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + index * 0.18;

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.01, start + 0.16);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.035, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.3);
  });
}

function announce(message) {
  if (muted || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.rate = 0.95;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

function base64UrlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createCodeChallenge(codeVerifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  return base64UrlEncode(digest);
}

async function startSpotifyLogin(clientId) {
  const verifier = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = await createCodeChallenge(verifier);
  localStorage.setItem('spotify-code-verifier', verifier);
  localStorage.setItem('spotify-client-id', clientId);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state',
    redirect_uri: spotifyRedirect,
    code_challenge_method: 'S256',
    code_challenge: challenge
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

async function exchangeSpotifyCode(code) {
  const clientId = localStorage.getItem('spotify-client-id');
  const verifier = localStorage.getItem('spotify-code-verifier');
  if (!clientId || !verifier) return;

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: spotifyRedirect,
      code_verifier: verifier
    })
  });
  if (!response.ok) throw new Error('Spotify authorization failed');

  const data = await response.json();
  localStorage.setItem('spotify-access-token', data.access_token);
  spotifyAccessToken = data.access_token;
  window.history.replaceState({}, document.title, spotifyRedirect);
  initializeSpotifyPlayer();
  showToast('Spotify connected', 'success');
}

function initializeSpotifyPlayer() {
  if (!spotifyAccessToken || !window.Spotify) return;
  if (spotifyPlayer) return;

  spotifyPlayer = new Spotify.Player({
    name: 'Focus Sprint',
    getOAuthToken: callback => callback(spotifyAccessToken),
    volume: Number(spotifyVolume.value) / 100
  });

  spotifyPlayer.addListener('ready', ({ device_id }) => {
    spotifyDeviceId = device_id;
    spotifyToggle.disabled = false;
    spotifyVolume.disabled = false;
    spotifyStatus.textContent = 'Ready on this browser';
    spotifyConnect.textContent = 'Connected';
  });

  spotifyPlayer.addListener('not_ready', () => {
    spotifyStatus.textContent = 'Player disconnected';
  });

  spotifyPlayer.addListener('player_state_changed', state => {
    spotifyIsPlaying = Boolean(state && !state.paused);
    spotifyToggle.classList.toggle('playing', spotifyIsPlaying);
  });
}

async function spotifyApi(method, path, body) {
  if (!spotifyAccessToken) return false;
  const response = await fetch(`https://api.spotify.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${spotifyAccessToken}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  return response.ok;
}

async function playSpotifyBreakMix() {
  if (!spotifyAccessToken || !spotifyDeviceId) return;
  const mix = spotifyBreakMix.value.trim() || 'spotify:playlist:37i9dQZF1DX4WYpdgoIcn6';
  await spotifyApi('PUT', `/me/player/play?device_id=${spotifyDeviceId}`, { context_uri: mix });
}

async function pauseSpotify() {
  if (!spotifyAccessToken || !spotifyDeviceId) return;
  await spotifyApi('PUT', `/me/player/pause?device_id=${spotifyDeviceId}`);
}

function formatTrackTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function getNextLocalIndex() {
  if (localShuffleEnabled && localTracks.length > 1) {
    let nextIndex = localIndex;
    while (nextIndex === localIndex) nextIndex = Math.floor(Math.random() * localTracks.length);
    return nextIndex;
  }
  return (localIndex + 1) % localTracks.length;
}

function loadLocalTrack(index, autoplay = false) {
  if (!localTracks.length) return;
  localIndex = (index + localTracks.length) % localTracks.length;
  localAudio.src = localTracks[localIndex].url;
  localTrackName.textContent = localTracks[localIndex].name;
  localTrackStatus.textContent = `${localIndex + 1} of ${localTracks.length} downloaded tracks`;
  localSeek.value = 0;
  localSeek.disabled = false;
  localToggle.disabled = false;
  localPrevious.disabled = localTracks.length < 2;
  localNext.disabled = localTracks.length < 2;
  if (autoplay) localAudio.play().catch(() => showToast('Press play to start local music', 'info'));
}

function startLocalBreakMusic() {
  if (!localTracks.length) return;
  if (localAudio.paused) {
    localAudio.play().catch(() => showToast('Press play to start local music', 'info'));
  }
}

function playLocalTrack() {
  if (!localTracks.length) {
    localFiles.click();
    return;
  }
  if (localAudio.paused) {
    localAudio.play().catch(() => showToast('Local playback could not start', 'info'));
  } else {
    localAudio.pause();
  }
}

function pauseLocalTrack() {
  if (!localAudio.paused) localAudio.pause();
}

function vibrateForTimeUp() {
  if ('vibrate' in navigator) {
    navigator.vibrate([400, 120, 400]);
  }
}

function completeSession() {
  running = false;
  clearInterval(intervalId);
  vibrateForTimeUp();

  if (mode === 'focus') {
    announce('Time is up Take a break');
    playWaterMelody();
    const entry = {
      task: taskInput.value.trim() || 'Untitled sprint',
      minutes: Number(focusLength.value),
      time: new Date().toISOString()
    };
    history.unshift(entry);
    history = history.slice(0, 20);
    localStorage.setItem('focus-sprint-history', JSON.stringify(history));
    renderHistory();
    mode = 'break';
    remaining = getDuration();
    playSpotifyBreakMix();
    startLocalBreakMusic();
    showToast(round === 4 ? 'Fourth sprint done. Long break starts now.' : 'Sprint complete. Break time.', 'break');
  } else {
    announce('Time to focus on work');
    mode = 'focus';
    pauseSpotify();
    pauseLocalTrack();
    round = round >= 4 ? 1 : round + 1;
    remaining = getDuration();
    showToast('Break complete. Ready for a new sprint.', 'success');
  }
  render();
}

function skipBreak() {
  if (mode !== 'break') return;
  running = false;
  clearInterval(intervalId);
  mode = 'focus';
  pauseSpotify();
  pauseLocalTrack();
  round = round >= 4 ? 1 : round + 1;
  remaining = getDuration();
  announce('Time to focus on work');
  showToast('Break skipped. Focus sprint started.', 'info');
  render();
}

function toggleTimer() {
  if (running) {
    running = false;
    clearInterval(intervalId);
  } else {
    running = true;
    intervalId = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) completeSession();
      else render();
    }, 1000);
  }
  render();
}

function resetTimer() {
  running = false;
  clearInterval(intervalId);
  remaining = getDuration();
  render();
  showToast('Timer reset', 'info');
}

function isToday(iso) {
  const date = new Date(iso);
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

function renderHistory() {
  const today = history.filter(item => isToday(item.time));
  todayCount.textContent = `${today.length} ${today.length === 1 ? 'sprint' : 'sprints'}`;
  focusMinutes.textContent = today.reduce((sum, item) => sum + item.minutes, 0);
  sessionsCount.textContent = today.length;

  if (!history.length) {
    historyList.innerHTML = '<div class="empty-state">Completed sprints appear here.</div>';
    return;
  }

  historyList.innerHTML = history.map(item => {
    const time = new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const safeTask = item.task.replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
    return `<div class="history-item"><span>${safeTask}</span><span>${time}</span></div>`;
  }).join('');
}

window.onSpotifyWebPlaybackSDKReady = initializeSpotifyPlayer;

const spotifyCode = new URLSearchParams(window.location.search).get('code');
if (spotifyCode) {
  exchangeSpotifyCode(spotifyCode).catch(() => showToast('Could not connect Spotify', 'info'));
} else if (spotifyAccessToken) {
  spotifyStatus.textContent = 'Connecting…';
  initializeSpotifyPlayer();
}

spotifyConnect.addEventListener('click', () => {
  if (spotifyAccessToken) {
    initializeSpotifyPlayer();
    showToast('Spotify player ready', 'info');
  } else {
    spotifyDialog.showModal();
  }
});

spotifySetupForm.addEventListener('submit', event => {
  event.preventDefault();
  if (event.submitter?.value === 'cancel') {
    spotifyDialog.close();
    return;
  }
  const clientId = spotifyClientId.value.trim();
  if (!clientId) {
    spotifyClientId.focus();
    return;
  }
  localStorage.setItem('spotify-client-id', clientId);
  startSpotifyLogin(clientId).catch(() => showToast('Spotify login could not start', 'info'));
});

spotifyToggle.addEventListener('click', () => {
  if (!spotifyPlayer) return;
  spotifyPlayer.togglePlay();
});

spotifyVolume.addEventListener('input', () => {
  if (spotifyPlayer) spotifyPlayer.setVolume(Number(spotifyVolume.value) / 100);
});

localAdd.addEventListener('click', () => localFiles.click());

localFiles.addEventListener('change', () => {
  localTracks.forEach(track => URL.revokeObjectURL(track.url));
  localTracks = Array.from(localFiles.files)
    .filter(file => file.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name))
    .map(file => ({ name: file.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(file) }));

  if (!localTracks.length) {
    showToast('Choose valid audio files', 'info');
    return;
  }

  localIndex = 0;
  loadLocalTrack(0, false);
  showToast(`${localTracks.length} local ${localTracks.length === 1 ? 'song' : 'songs'} added`, 'success');
});

localToggle.addEventListener('click', playLocalTrack);
localPrevious.addEventListener('click', () => loadLocalTrack(localIndex - 1, true));
localNext.addEventListener('click', () => loadLocalTrack(getNextLocalIndex(), true));

localAudio.addEventListener('play', () => {
  localToggle.classList.add('playing');
  localToggle.setAttribute('aria-label', 'Pause local music');
  localTrackStatus.textContent = 'Playing';
});

localAudio.addEventListener('pause', () => {
  localToggle.classList.remove('playing');
  localToggle.setAttribute('aria-label', 'Play local music');
  if (localTracks.length) localTrackStatus.textContent = 'Paused';
});

localAudio.addEventListener('loadedmetadata', () => {
  localTime.textContent = `0:00 / ${formatTrackTime(localAudio.duration)}`;
});

localAudio.addEventListener('timeupdate', () => {
  if (localAudio.duration) localSeek.value = String((localAudio.currentTime / localAudio.duration) * 100);
  localTime.textContent = `${formatTrackTime(localAudio.currentTime)} / ${formatTrackTime(localAudio.duration)}`;
});

localAudio.addEventListener('ended', () => {
  if (localRepeatEnabled) {
    localAudio.currentTime = 0;
    localAudio.play();
  } else {
    loadLocalTrack(getNextLocalIndex(), true);
  }
});

localSeek.addEventListener('input', () => {
  if (localAudio.duration) localAudio.currentTime = (Number(localSeek.value) / 100) * localAudio.duration;
});

localVolume.addEventListener('input', () => {
  localAudio.volume = muted ? 0 : Number(localVolume.value) / 100;
});

localShuffle.addEventListener('click', () => {
  localShuffleEnabled = !localShuffleEnabled;
  localShuffle.setAttribute('aria-pressed', String(localShuffleEnabled));
  showToast(localShuffleEnabled ? 'Shuffle on' : 'Shuffle off', 'info');
});

localRepeat.addEventListener('click', () => {
  localRepeatEnabled = !localRepeatEnabled;
  localRepeat.setAttribute('aria-pressed', String(localRepeatEnabled));
  showToast(localRepeatEnabled ? 'Repeat on' : 'Repeat off', 'info');
});

localAudio.volume = Number(localVolume.value) / 100;

spotifyBreakMix.addEventListener('change', () => {
  localStorage.setItem('spotify-break-mix', spotifyBreakMix.value.trim());
  showToast('Break mix updated', 'info');
});

startButton.addEventListener('click', toggleTimer);
resetButton.addEventListener('click', resetTimer);
skipButton.addEventListener('click', skipBreak);
soundButton.addEventListener('click', () => {
  muted = !muted;
  soundButton.classList.toggle('muted', muted);
  soundButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound');
  saveState();
  localAudio.volume = muted ? 0 : Number(localVolume.value) / 100;
  showToast(muted ? 'Sound muted' : 'Sound on', 'info');
});
clearButton.addEventListener('click', () => {
  history = [];
  localStorage.removeItem('focus-sprint-history');
  renderHistory();
});

[focusLength, breakLength].forEach(input => input.addEventListener('change', () => {
  input.value = Math.max(Number(input.min), Math.min(Number(input.max), Number(input.value) || Number(input.min)));
  if (!running) {
    remaining = getDuration();
    render();
  }
}));

document.addEventListener('keydown', event => {
  if (event.target === taskInput || event.target.matches('input')) return;
  if (event.code === 'Space') { event.preventDefault(); toggleTimer(); }
  if (event.key.toLowerCase() === 'r') resetTimer();
});

window.addEventListener('beforeunload', saveState);

const savedTask = localStorage.getItem('focus-sprint-task');
if (savedTask) taskInput.value = savedTask;
taskInput.addEventListener('input', () => localStorage.setItem('focus-sprint-task', taskInput.value));
todayDate.textContent = new Intl.DateTimeFormat([], { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
todayDate.dateTime = new Date().toISOString().slice(0, 10);
renderHistory();
render();
