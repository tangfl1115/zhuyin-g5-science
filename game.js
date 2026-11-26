/**
 * 一字千金 — 康軒國小五年級自然《注音密碼》核心遊戲邏輯
 * Version: 1.0.0
 * Changelog:
 *   v1.0.0 (2026-11-27) - 初版建立：支援三階段解密提示、聲調符號顯示、行動端輸入框解鎖重置、
 *                         Enter 快捷作答與換題、Web Audio 音效與教師題庫總覽。
 */

const TONE_MARK_MAP = {
  "一聲": "一聲",
  "二聲": "ˊ",
  "三聲": "ˇ",
  "四聲": "ˋ",
  "輕聲": "˙"
};

const AudioSynth = (() => {
  let ctx = null;
  function getCtx() {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return ctx;
  }
  function beep(freq, dur, type = "sine", vol = 0.14) {
    const c = getCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }
  return {
    playClick: () => beep(520, 0.06, "triangle", 0.08),
    playCorrect: () => {
      beep(587.33, 0.12, "sine", 0.14);
      setTimeout(() => beep(880, 0.22, "sine", 0.16), 90);
    },
    playWrong: () => beep(220, 0.22, "sawtooth", 0.1)
  };
})();

let activeUnitKey = "mysteriousSky";
let questionList = [];
let currentIndex = 0;
let currentScore = 0;
let correctCount = 0;
let roundSolved = false;
let hintsUsedInRound = 0;

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  document.getElementById(screenId).classList.add("active");
  document.getElementById("btn-back-menu").style.display =
    screenId === "menu-screen" ? "none" : "inline-block";
}

function getOrderMode() {
  const checked = document.querySelector('input[name="orderMode"]:checked');
  return checked ? checked.value : "random";
}

function startUnit(unitKey) {
  AudioSynth.playClick();
  activeUnitKey = unitKey;
  const db = QuestionDatabase.zhuyinCode;
  let raw = [];
  let label = "";

  if (unitKey === "combined") {
    raw = [
      ...db.mysteriousSky.all.map((q) => ({ ...q, unitName: db.mysteriousSky.name })),
      ...db.combustionRust.all.map((q) => ({ ...q, unitName: db.combustionRust.name }))
    ];
    label = "雙單元綜合挑戰";
  } else {
    const u = db[unitKey];
    raw = u.all.map((q) => ({ ...q, unitName: u.name }));
    label = u.name;
  }

  questionList = getOrderMode() === "random" ? shuffle(raw) : raw;
  currentIndex = 0;
  currentScore = 0;
  correctCount = 0;

  document.getElementById("game-unit-badge").innerText = label;
  showScreen("game-screen");
  loadQuestion();
}

function restartUnit() {
  startUnit(activeUnitKey);
}

function backToMenu() {
  AudioSynth.playClick();
  showScreen("menu-screen");
}

function loadQuestion() {
  const q = questionList[currentIndex];
  if (!q) {
    showResult();
    return;
  }

  roundSolved = false;
  hintsUsedInRound = 0;

  document.getElementById("zc-progress").innerText = `${currentIndex + 1} / ${questionList.length}`;
  document.getElementById("zc-score").innerText = currentScore;
  document.getElementById("zc-length-tag").innerText = `${q.unitName}｜共 ${q.target.length} 個字`;
  document.getElementById("zc-feedback").innerText = "請根據上方注音聲母猜出科學名詞！";
  document.getElementById("zc-feedback").style.color = "var(--accent-gold)";

  // 重置三階段提示按鈕與提示框
  [1, 2, 3].forEach((n) => {
    const btn = document.getElementById(`zc-hint${n}-btn`);
    const box = document.getElementById(`zc-hint${n}-box`);
    btn.disabled = false;
    btn.style.opacity = "1";
    box.style.display = "none";
    box.innerText = "";
  });

  // 渲染注音密碼字框
  const row = document.getElementById("zc-initials-row");
  row.innerHTML = "";
  q.initials.forEach((initial, idx) => {
    const box = document.createElement("div");
    box.className = "zc-char-box";
    const toneText = TONE_MARK_MAP[q.tones[idx]] || q.tones[idx];
    box.innerHTML = `
      <span class="zc-initial-symbol">${initial}</span>
      <span class="zc-tone-symbol" id="zc-tone-${idx}">${toneText}</span>
    `;
    row.appendChild(box);
  });

  // 嚴格依技能規範：行動端下一題必須徹底解鎖輸入框並重置焦點
  const inputEl = document.getElementById("zc-input");
  inputEl.disabled = false;
  inputEl.value = "";
  inputEl.blur();
  setTimeout(() => inputEl.focus(), 30);

  document.getElementById("zc-submit-btn").style.display = "inline-block";
  document.getElementById("zc-answer-btn").disabled = false;
  document.getElementById("zc-next-btn").style.display = "none";
}

function showZcHint(stage) {
  if (roundSolved) return;
  AudioSynth.playClick();
  const q = questionList[currentIndex];
  if (!q) return;

  hintsUsedInRound++;
  const btn = document.getElementById(`zc-hint${stage}-btn`);
  const box = document.getElementById(`zc-hint${stage}-box`);

  if (stage === 1) {
    q.tones.forEach((_, idx) => {
      const toneEl = document.getElementById(`zc-tone-${idx}`);
      if (toneEl) toneEl.style.display = "block";
    });
    box.innerText = `聲調提示：${q.tones.join("、")}`;
  } else if (stage === 2) {
    box.innerText = q.hint2 || q.hint;
  } else if (stage === 3) {
    box.innerText = `第一個字為「${q.target[0]}」`;
    const firstBox = document.querySelectorAll("#zc-initials-row .zc-char-box")[0];
    if (firstBox) {
      const sym = firstBox.querySelector(".zc-initial-symbol");
      if (sym) {
        sym.innerText = q.target[0];
        sym.style.color = "var(--accent-cyan)";
      }
      const toneEl = firstBox.querySelector(".zc-tone-symbol");
      if (toneEl) toneEl.style.display = "none";
    }
  }

  box.style.display = "block";
  btn.disabled = true;
  btn.style.opacity = "0.55";
}

function revealWordBoxes(target, isCorrect) {
  const boxes = document.querySelectorAll("#zc-initials-row .zc-char-box");
  target.split("").forEach((ch, idx) => {
    const box = boxes[idx];
    if (!box) return;
    if (isCorrect) box.classList.add("revealed");
    const sym = box.querySelector(".zc-initial-symbol");
    if (sym) {
      sym.innerText = ch;
      sym.style.color = isCorrect ? "var(--accent-green)" : "var(--accent-gold)";
    }
    const toneEl = box.querySelector(".zc-tone-symbol");
    if (toneEl) toneEl.style.display = "none";
  });
}

function submitZcAnswer() {
  if (roundSolved) return;
  const q = questionList[currentIndex];
  const inputEl = document.getElementById("zc-input");
  const userAns = inputEl.value.trim();

  if (!userAns) {
    document.getElementById("zc-feedback").innerText = "⚠️ 請先輸入答案再提交！";
    return;
  }

  if (userAns === q.target) {
    roundSolved = true;
    correctCount++;
    const earned = Math.max(10, 20 - hintsUsedInRound * 3);
    currentScore += earned;
    document.getElementById("zc-score").innerText = currentScore;

    AudioSynth.playCorrect();
    revealWordBoxes(q.target, true);

    const fb = document.getElementById("zc-feedback");
    fb.innerText = `🎉 答對了！+${earned} 分（${q.hint}）`;
    fb.style.color = "var(--accent-green)";

    inputEl.disabled = true;
    document.getElementById("zc-submit-btn").style.display = "none";
    document.getElementById("zc-answer-btn").disabled = true;
    document.getElementById("zc-next-btn").style.display = "inline-block";
  } else {
    AudioSynth.playWrong();
    const fb = document.getElementById("zc-feedback");
    fb.innerText = `❌「${userAns}」不太對喔，可以再試試看或開啟左側提示！`;
    fb.style.color = "var(--accent-flame)";
    inputEl.select();
  }
}

function revealAnswer() {
  if (roundSolved) return;
  AudioSynth.playClick();
  const q = questionList[currentIndex];
  roundSolved = true;
  revealWordBoxes(q.target, false);

  const fb = document.getElementById("zc-feedback");
  fb.innerText = `🔑 正確答案：「${q.target}」— ${q.hint}`;
  fb.style.color = "var(--accent-cyan)";

  document.getElementById("zc-input").disabled = true;
  document.getElementById("zc-submit-btn").style.display = "none";
  document.getElementById("zc-answer-btn").disabled = true;
  document.getElementById("zc-next-btn").style.display = "inline-block";
}

function nextQuestion() {
  AudioSynth.playClick();
  currentIndex++;
  loadQuestion();
}

function showResult() {
  showScreen("result-screen");
  document.getElementById("final-score").innerText = `${currentScore} 分`;
  document.getElementById("result-detail").innerText =
    `共完成 ${questionList.length} 題，答對 ${correctCount} 題（正確率 ${Math.round((correctCount / questionList.length) * 100)}%）`;
}

function openRefModal() {
  AudioSynth.playClick();
  const body = document.getElementById("ref-modal-body");
  body.innerHTML = "";
  const db = QuestionDatabase.zhuyinCode;
  [db.mysteriousSky, db.combustionRust].forEach((unit) => {
    unit.all.forEach((q, idx) => {
      const code = q.initials.map((ini, i) => `${ini}(${q.tones[i].replace("聲", "")})`).join(" ");
      const div = document.createElement("div");
      div.className = "ref-item";
      div.innerHTML = `
        <div style="color:var(--accent-cyan);font-size:0.78rem;">${unit.name} #${idx + 1}</div>
        <strong>${q.target}</strong>
        <div style="color:#cbd5e1;margin:4px 0;">${code}</div>
        <div style="color:var(--text-muted);font-size:0.8rem;">${q.hint}</div>
      `;
      body.appendChild(div);
    });
  });
  document.getElementById("ref-modal").classList.add("open");
}

function closeRefModal() {
  document.getElementById("ref-modal").classList.remove("open");
}

// 初始化計數與事件
document.addEventListener("DOMContentLoaded", () => {
  const db = QuestionDatabase.zhuyinCode;
  const skyLen = db.mysteriousSky.all.length;
  const fireLen = db.combustionRust.all.length;
  document.getElementById("count-sky").innerText = `${skyLen} 題`;
  document.getElementById("count-fire").innerText = `${fireLen} 題`;
  document.getElementById("count-all").innerText = `${skyLen + fireLen} 題`;

  document.getElementById("btn-back-menu").addEventListener("click", backToMenu);
  document.getElementById("btn-ref-sheet").addEventListener("click", openRefModal);
  document.getElementById("ref-modal").addEventListener("click", (e) => {
    if (e.target.id === "ref-modal") closeRefModal();
  });

  document.addEventListener("keydown", (e) => {
    if (!document.getElementById("game-screen").classList.contains("active")) return;
    if (e.key === "Enter") {
      if (roundSolved) nextQuestion();
      else submitZcAnswer();
    }
  });
});
