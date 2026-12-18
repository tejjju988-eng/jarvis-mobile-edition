// ===== 1. API KEY & SMART MODELS =====
let API_KEY = localStorage.getItem('jarvis_key');
if (!API_KEY) {
  API_KEY = prompt('Enter your Gemini API Key:');
  if (API_KEY) {
    API_KEY = API_KEY.trim();
    localStorage.setItem('jarvis_key', API_KEY);
  }
}

const MODELS = [
  'gemini-flash-latest',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
];

// ===== 2. MEMORY SYSTEM =====
let MEMORY = [];
try {
  MEMORY = JSON.parse(localStorage.getItem('jarvis_memory') || '[]');
  if (!Array.isArray(MEMORY)) MEMORY = [];
} catch (e) {
  MEMORY = [];
}

function saveMemory() {
  localStorage.setItem('jarvis_memory', JSON.stringify(MEMORY));
}

const chat = document.getElementById('chat');
const input = document.getElementById('msg');
const micBtn = document.getElementById('mic-btn');
const clearBtn = document.getElementById('clear-btn');
const camBtn = document.getElementById('cam-btn');
const imgInput = document.getElementById('img-input');

function add(text, roleClass) {
  const d = document.createElement('div');
  d.className = 'msg ' + roleClass;
  d.innerText = text;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
  return d;
}

MEMORY.forEach((m) => {
  const prefix = m.role === 'user' ? 'YOU: ' : 'J.A.R.V.I.S: ';
  add(prefix + m.text, m.role === 'user' ? 'user' : 'ai');
});

function shouldRetry(msg) {
  return /high demand|temporar|quota|rate|unavailable|no longer available|deprecated|not found|404|429|503/i.test(msg || '');
}

// ===== 3. GEMINI BRAIN (MEMORY INTEGRATED) =====
async function callGemini(promptText) {
  if (!API_KEY) throw new Error('API Key missing. Refresh to enter it.');

  const contents = MEMORY.slice(-12).map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: m.text }]
  }));
  contents.push({ role: 'user', parts: [{ text: promptText }] });

  let lastErr = new Error('No response from Gemini');
  for (const model of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(API_KEY)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents })
      });
      const data = await res.json();
      if (data.error) {
        lastErr = new Error(data.error.message || 'API error');
        if (shouldRetry(lastErr.message)) continue;
        throw lastErr;
      }
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!reply) {
        lastErr = new Error('Empty response from Gemini');
        continue;
      }
      return reply;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

async function askGemini(promptText) {
  const bubble = add('J.A.R.V.I.S: Thinking...', 'ai');
  try {
    const reply = await callGemini(promptText);
    MEMORY.push({ role: 'user', text: promptText });
    MEMORY.push({ role: 'model', text: reply });
    saveMemory();
    bubble.innerText = 'J.A.R.V.I.S: ' + reply;
    speak(reply);
  } catch (e) {
    bubble.innerText = 'J.A.R.V.I.S: ERROR ' + e.message;
  }
}

// ===== 4. VISION ENGINE (EYES) =====
if (camBtn && imgInput) {
  camBtn.onclick = () => imgInput.click();
  imgInput.onchange = () => {
    const file = imgInput.files && imgInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      const q = input.value.trim() || 'What do you see? Describe briefly in Telugu if appropriate.';
      add('YOU: [IMAGE] ' + q, 'user');
      input.value = '';
      askVision(base64, file.type || 'image/jpeg', q);
    };
    reader.readAsDataURL(file);
  };
}

async function askVision(base64, mime, q) {
  const bubble = add('J.A.R.V.I.S: Analyzing image...', 'ai');
  if (!API_KEY) {
    bubble.innerText = 'J.A.R.V.I.S: ERROR API Key missing.';
    return;
  }

  let lastErr = new Error('Vision failed');
  for (const model of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(API_KEY)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: q },
              { inline_data: { mime_type: mime, data: base64 } }
            ]
          }]
        })
      });
      const data = await res.json();
      if (data.error) {
        lastErr = new Error(data.error.message || 'Vision API error');
        if (shouldRetry(lastErr.message)) continue;
        throw lastErr;
      }
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!reply) {
        lastErr = new Error('Empty vision reply');
        continue;
      }
      bubble.innerText = 'J.A.R.V.I.S: ' + reply;
      speak(reply);
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  bubble.innerText = 'J.A.R.V.I.S: ERROR ' + lastErr.message;
}

// ===== 5. SPEECH RECOGNITION & VOICE =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
if (SR) {
  rec = new SR();
  rec.lang = 'en-US';
  rec.onresult = (e) => {
    const t = e.results[0][0].transcript;
    add('YOU: ' + t, 'user');
    askGemini(t);
  };
  rec.onend = () => {
    if (micBtn) micBtn.innerText = '🎤';
  };
  rec.onerror = () => {
    if (micBtn) micBtn.innerText = '🎤';
  };
  if (micBtn) {
    micBtn.onclick = () => {
      micBtn.innerText = '🎙️';
      rec.start();
    };
  }
}

let voices = [];
function loadVoices() {
  voices = speechSynthesis.getVoices() || [];
}
loadVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
  speechSynthesis.onvoiceschanged = loadVoices;
}

function pickBestVoice(text) {
  if (!voices.length) return null;
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  if (hasTelugu) {
    return voices.find((v) => /te/i.test(v.lang)) || voices.find((v) => /en-IN/i.test(v.lang)) || null;
  }
  return (
    voices.find((v) => /en-GB|en-IN|Google UK English Male|Natural/i.test(v.name + ' ' + v.lang)) ||
    voices.find((v) => v.lang.startsWith('en')) ||
    voices[0]
  );
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const cleanText = String(text || '').replace(/[*#`_]/g, '').slice(0, 600);
  const u = new SpeechSynthesisUtterance(cleanText);
  const v = pickBestVoice(cleanText);
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  }
  u.rate = 0.98;
  u.pitch = 0.92;
  speechSynthesis.speak(u);
}

const sendBtn = document.getElementById('send');
if (sendBtn) {
  sendBtn.onclick = () => {
    const t = input.value.trim();
    if (!t) return;
    add('YOU: ' + t, 'user');
    input.value = '';
    askGemini(t);
  };
}

if (clearBtn) {
  clearBtn.onclick = () => {
    MEMORY = [];
    saveMemory();
    localStorage.removeItem('jarvis_memory');
    chat.innerHTML = '';
    add('SYSTEM: Memory cleared.', 'ai');
  };
}
