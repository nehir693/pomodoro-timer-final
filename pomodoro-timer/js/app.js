(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  ready(function init() {
    const workInput = document.getElementById("workDuration");
    const breakInput = document.getElementById("breakDuration");
    const cyclesInput = document.getElementById("cycles");

    const startBtn = document.getElementById("startBtn");
    const pauseBtn = document.getElementById("pauseBtn");
    const resetBtn = document.getElementById("resetBtn");

    const modeLabel = document.getElementById("modeLabel");
    const cycleLabel = document.getElementById("cycleLabel");
    const timeDisplay = document.getElementById("timeDisplay");
    const phaseHint = document.getElementById("phaseHint");
    const ringProgress = document.getElementById("ringProgress");
    const timerCard = document.querySelector(".timer-card");
    const workPreview = document.getElementById("workPreview");
    const breakPreview = document.getElementById("breakPreview");
    const themeButtons = document.querySelectorAll(".theme-btn");

    const htmlRoot = document.documentElement;
    const body = document.body;

    const required = [
      workInput, breakInput, cyclesInput,
      startBtn, pauseBtn, resetBtn,
      modeLabel, cycleLabel, timeDisplay,
      phaseHint, ringProgress, workPreview, breakPreview,
    ];
    if (required.some(function (el) { return !el; })) return;

    const MAX_WORK_MINUTES = 300;
    const MAX_BREAK_MINUTES = 60;
    const RING_RADIUS = 100;
    const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

    ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);

    let timer = null;
    let currentMode = "work";
    let isRunning = false;
    let currentCycle = 1;
    let totalCycles = 4;
    let remainingSeconds = 25 * 60;
    let sessionDurationSeconds = 25 * 60;

    function clamp(value, min, max) {
      return Math.min(Math.max(value, min), max);
    }

    function formatTime(totalSeconds) {
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
    }

    function updatePreview() {
      workPreview.textContent = workInput.value + " min";
      breakPreview.textContent = breakInput.value + " min";
    }

    function validateInputs() {
      workInput.value = String(clamp(Number(workInput.value) || 25, 1, MAX_WORK_MINUTES));
      breakInput.value = String(clamp(Number(breakInput.value) || 5, 1, MAX_BREAK_MINUTES));
      cyclesInput.value = String(clamp(Number(cyclesInput.value) || 4, 1, 20));
      updatePreview();
    }

    function syncRing() {
      if (!sessionDurationSeconds || sessionDurationSeconds <= 0) {
        ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
        return;
      }
      let progress = 1 - remainingSeconds / sessionDurationSeconds;
      progress = Math.min(Math.max(progress, 0), 1);
      ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    }

    function syncUI() {
      body.setAttribute("data-mode", currentMode);
      modeLabel.textContent = currentMode === "work" ? "Çalışma" : "Mola";
      phaseHint.textContent = currentMode === "work" ? "Odakta kal" : "Biraz nefes al";
      cycleLabel.textContent = "Tur " + currentCycle + "/" + totalCycles;
      timeDisplay.textContent = formatTime(remainingSeconds);
      syncRing();
    }

    function loadSessionFromInputs(mode) {
      const workSeconds = Number(workInput.value) * 60;
      const breakSeconds = Number(breakInput.value) * 60;
      sessionDurationSeconds = mode === "work" ? workSeconds : breakSeconds;
      remainingSeconds = Math.max(sessionDurationSeconds, 60);
    }

    function playSwitchSound() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const audioCtx = new AC();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = "sine";
        osc.frequency.value = currentMode === "work" ? 720 : 520;
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        function startBeep() {
          try {
            osc.start();
            osc.stop(audioCtx.currentTime + 0.35);
          } catch (_) {}
        }

        if (audioCtx.state === "suspended" && audioCtx.resume) {
          audioCtx.resume().then(startBeep).catch(startBeep);
        } else {
          startBeep();
        }
      } catch (_) {}
    }

    function pulseAnimation() {
      if (!timerCard) return;
      timerCard.classList.remove("pulse");
      void timerCard.offsetWidth;
      timerCard.classList.add("pulse");
    }

    function stopTimer() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      isRunning = false;
    }

    function tick() {
      if (remainingSeconds > 0) {
        remainingSeconds -= 1;
        syncUI();
        return;
      }

      pulseAnimation();
      playSwitchSound();

      if (currentMode === "work") {
        currentMode = "break";
        loadSessionFromInputs("break");
      } else {
        if (currentCycle >= totalCycles) {
          stopTimer();
          phaseHint.textContent = "Bitti, eline sağlık.";
          return;
        }
        currentCycle += 1;
        currentMode = "work";
        loadSessionFromInputs("work");
      }

      syncUI();
    }

    function startTimer() {
      if (isRunning) return;
      validateInputs();
      totalCycles = Number(cyclesInput.value);
      if (remainingSeconds <= 0) loadSessionFromInputs(currentMode);
      isRunning = true;
      timer = setInterval(tick, 1000);
    }

    function pauseTimer() { stopTimer(); }

    function resetTimer() {
      stopTimer();
      validateInputs();
      currentMode = "work";
      currentCycle = 1;
      totalCycles = Number(cyclesInput.value);
      loadSessionFromInputs("work");
      syncUI();
    }

    function changeTheme(theme) {
      htmlRoot.setAttribute("data-theme", theme);
      themeButtons.forEach(function (btn) {
        btn.classList.toggle("active", btn.dataset.theme === theme);
      });
    }

    workInput.addEventListener("input", function () {
      validateInputs();
      if (!isRunning && currentMode === "work") {
        loadSessionFromInputs("work");
        syncUI();
      }
    });

    breakInput.addEventListener("input", function () {
      validateInputs();
      if (!isRunning && currentMode === "break") {
        loadSessionFromInputs("break");
        syncUI();
      }
    });

    cyclesInput.addEventListener("input", function () {
      validateInputs();
      totalCycles = Number(cyclesInput.value);
      if (!isRunning) syncUI();
    });

    themeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        changeTheme(button.dataset.theme);
      });
    });

    startBtn.addEventListener("click", startTimer);
    pauseBtn.addEventListener("click", pauseTimer);
    resetBtn.addEventListener("click", resetTimer);

    resetTimer();
  });
})();
