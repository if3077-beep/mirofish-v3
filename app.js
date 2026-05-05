/**
 * MiroFish v3 - 主应用
 */

class App {
  constructor() {
    this.engine = new PredictionEngine();
    this.currentScreen = 'input';
    this.selectedMood = null;
    this.selectedFactors = new Set();
    this.history = JSON.parse(localStorage.getItem('mf_history') || '[]');
    this.audioEnabled = true;
    this.audioCtx = null;

    this.init();
  }

  init() {
    this.setupParticles();
    this.setupInput();
    this.setupMood();
    this.setupSliders();
    this.setupFactors();
    this.setupNavigation();
    this.setupHistory();
    this.setupSound();
    this.setupExport();
  }

  // ===== 背景粒子 =====
  setupParticles() {
    const canvas = document.getElementById('particles');
    const ctx = canvas.getContext('2d');
    let particles = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 2 + 0.5,
        a: Math.random() * 0.3 + 0.05
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(139, 92, 246, ${p.a})`;
        ctx.fill();
      });

      // 连线
      particles.forEach((a, i) => {
        particles.slice(i + 1).forEach(b => {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 120) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(139, 92, 246, ${0.05 * (1 - d / 120)})`;
            ctx.stroke();
          }
        });
      });

      requestAnimationFrame(draw);
    };
    draw();
  }

  // ===== 音效 =====
  setupSound() {
    document.getElementById('soundBtn').addEventListener('click', () => {
      this.audioEnabled = !this.audioEnabled;
      document.getElementById('soundBtn').textContent = this.audioEnabled ? '🔊' : '🔇';
    });
  }

  playSound(type) {
    if (!this.audioEnabled) return;
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (type === 'click') {
        osc.frequency.setValueAtTime(600, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
      } else if (type === 'success') {
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(784, now + 0.2);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now); osc.stop(now + 0.35);
      } else if (type === 'whoosh') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.3);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now); osc.stop(now + 0.4);
      } else if (type === 'reveal') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.setValueAtTime(500, now + 0.15);
        osc.frequency.setValueAtTime(600, now + 0.3);
        osc.frequency.setValueAtTime(800, now + 0.45);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now); osc.stop(now + 0.6);
      }
    } catch(e) {}
  }

  // ===== 输入 =====
  setupInput() {
    const textarea = document.getElementById('mainInput');
    const charCount = document.getElementById('charCount');
    const nextBtn = document.getElementById('nextBtn');

    textarea.addEventListener('input', () => {
      charCount.textContent = textarea.value.length;
      nextBtn.disabled = textarea.value.trim().length === 0;
    });

    // 快速入口
    document.querySelectorAll('.pill').forEach(pill => {
      pill.addEventListener('click', () => {
        textarea.value = pill.dataset.text;
        charCount.textContent = textarea.value.length;
        nextBtn.disabled = false;
        this.playSound('click');
        pill.classList.add('active');
        setTimeout(() => pill.classList.remove('active'), 300);
      });
    });

    nextBtn.addEventListener('click', () => {
      if (textarea.value.trim()) {
        this.playSound('whoosh');
        this.showScreen('calibrate');
        this.analyzeInput();
      }
    });
  }

  // ===== 情绪选择 =====
  setupMood() {
    document.querySelectorAll('.mood-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.selectedMood = btn.dataset.mood;
        this.playSound('click');
      });
    });
  }

  // ===== 滑块 =====
  setupSliders() {
    const sliders = [
      { id: 'scopeSlider', valueId: 'scopeValue', labels: SCOPE_LABELS },
      { id: 'intensitySlider', valueId: 'intensityValue', labels: INTENSITY_LABELS },
      { id: 'timeSlider', valueId: 'timeValue', labels: TIME_LABELS },
      { id: 'uncertaintySlider', valueId: 'uncertaintyValue', labels: UNCERTAINTY_LABELS }
    ];

    sliders.forEach(s => {
      const slider = document.getElementById(s.id);
      const valueEl = document.getElementById(s.valueId);
      slider.addEventListener('input', () => {
        valueEl.textContent = s.labels[slider.value];
      });
    });
  }

  // ===== 关联因素 =====
  setupFactors() {
    document.querySelectorAll('.factor-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const factor = btn.dataset.factor;
        if (this.selectedFactors.has(factor)) {
          this.selectedFactors.delete(factor);
          btn.classList.remove('selected');
        } else {
          this.selectedFactors.add(factor);
          btn.classList.add('selected');
        }
        this.playSound('click');
      });
    });
  }

  // ===== 导航 =====
  setupNavigation() {
    document.getElementById('backToInput').addEventListener('click', () => {
      this.playSound('click');
      this.showScreen('input');
    });

    document.getElementById('startPredict').addEventListener('click', () => {
      this.startPrediction();
    });

    document.getElementById('newPredict').addEventListener('click', () => {
      this.playSound('click');
      this.reset();
      this.showScreen('input');
    });
  }

  // ===== 分析输入 =====
  analyzeInput() {
    const text = document.getElementById('mainInput').value;
    const keywords = this.engine.extractKeywords(text);

    // 渲染标签
    const tagsEl = document.getElementById('extractedTags');
    tagsEl.innerHTML = keywords.map(k =>
      `<span class="tag">${k.icon} ${k.tag}</span>`
    ).join('');

    // 自动推荐因素
    this.selectedFactors.clear();
    document.querySelectorAll('.factor-btn').forEach(b => b.classList.remove('selected'));

    const autoFactors = [];
    if (text.includes('群里') || text.includes('微博') || text.includes('朋友圈') || text.includes('抖音')) {
      autoFactors.push('media');
    }
    if (text.includes('父母') || text.includes('家人') || text.includes('亲戚')) {
      autoFactors.push('family');
    }
    if (text.includes('同事') || text.includes('朋友') || text.includes('同学')) {
      autoFactors.push('peer');
    }
    if (text.includes('钱') || text.includes('工资') || text.includes('投资') || text.includes('房贷')) {
      autoFactors.push('money');
    }
    if (text.includes('面子') || text.includes('别人怎么看') || text.includes('丢人')) {
      autoFactors.push('reputation');
    }

    autoFactors.forEach(f => {
      this.selectedFactors.add(f);
      const btn = document.querySelector(`.factor-btn[data-factor="${f}"]`);
      if (btn) btn.classList.add('selected');
    });
  }

  // ===== 开始推演 =====
  async startPrediction() {
    const text = document.getElementById('mainInput').value;
    const mood = this.selectedMood || 'neutral';
    const scope = parseInt(document.getElementById('scopeSlider').value);
    const intensity = parseInt(document.getElementById('intensitySlider').value);
    const timeScale = parseInt(document.getElementById('timeSlider').value);
    const uncertainty = parseInt(document.getElementById('uncertaintySlider').value);

    this.engine.configure(text, mood, scope, intensity, timeScale, uncertainty, [...this.selectedFactors]);

    this.playSound('whoosh');
    this.showScreen('simulate');

    // 清空推演流
    document.getElementById('simFlow').innerHTML = '';
    document.getElementById('simMetrics').innerHTML = '';

    // 初始化波形
    this.initEmotionWave();

    // 运行推演
    await this.engine.run((step, index, total) => {
      this.addSimCard(step);
      this.updateSimDay(step.day, total);
      this.updateEmotionWave(step.emotion);
      this.updateSimMetrics(step);

      // 最后一步
      if (index === total - 1) {
        setTimeout(() => {
          const result = this.engine.generateResult(
            this.engine.extractKeywords(text)[0]?.tag || '日常',
            this.engine.extractKeywords(text)
          );
          this.showResult(result);
        }, 1000);
      }
    });
  }

  // ===== 推演卡片 =====
  addSimCard(step) {
    const flow = document.getElementById('simFlow');
    const card = document.createElement('div');
    card.className = `sim-card ${step.emotion.valence > 0.1 ? 'positive' : (step.emotion.valence < -0.1 ? 'negative' : 'neutral')}`;
    card.innerHTML = `
      <div class="sim-card-day">Day ${step.day}</div>
      <div class="sim-card-text">${step.event}</div>
      <div class="sim-card-meta">
        <span class="sim-card-mood">${step.mood}</span>
        <span class="sim-card-insight">${step.insight}</span>
      </div>
    `;
    flow.appendChild(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  updateSimDay(day, total) {
    document.getElementById('simDay').textContent = `Day ${day}`;
    document.getElementById('simStatus').textContent = day === total ? '推演完成' : '推演中...';
  }

  updateSimMetrics(step) {
    const metrics = document.getElementById('simMetrics');
    const v = Math.round((step.emotion.valence + 1) / 2 * 100);
    const a = Math.round((step.emotion.arousal + 1) / 2 * 100);
    metrics.innerHTML = `
      <div class="metric"><span class="metric-label">情绪</span><span class="metric-bar"><span style="width:${v}%;background:${v > 60 ? '#10b981' : (v < 40 ? '#ef4444' : '#f59e0b')}"></span></span></div>
      <div class="metric"><span class="metric-label">波动</span><span class="metric-bar"><span style="width:${a}%;background:#8b5cf6"></span></span></div>
      <div class="metric"><span class="metric-label">预测</span><span class="metric-val">${step.probability}%</span></div>
    `;
  }

  // ===== 情绪波形 =====
  initEmotionWave() {
    this.wavePoints = [{ valence: 0, arousal: 0 }];
  }

  updateEmotionWave(emotion) {
    this.wavePoints.push(emotion);
    const canvas = document.getElementById('emotionWave');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 背景线
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // 波形
    const points = this.wavePoints;
    const step = w / Math.max(points.length - 1, 1);

    ctx.beginPath();
    points.forEach((p, i) => {
      const x = i * step;
      const y = h / 2 - p.valence * (h / 2 - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 填充
    ctx.lineTo((points.length - 1) * step, h / 2);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.15)');
    grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.05)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0.15)');
    ctx.fillStyle = grad;
    ctx.fill();

    // 最新点
    const last = points[points.length - 1];
    const lx = (points.length - 1) * step;
    const ly = h / 2 - last.valence * (h / 2 - 10);
    ctx.beginPath();
    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.fill();
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ===== 显示结果 =====
  showResult(result) {
    this.playSound('reveal');
    this.showScreen('result');

    // 保存历史
    const record = {
      text: document.getElementById('mainInput').value,
      time: new Date().toLocaleString(),
      result: result.summary.title
    };
    this.history.unshift(record);
    if (this.history.length > 20) this.history.pop();
    localStorage.setItem('mf_history', JSON.stringify(this.history));

    // 英雄区
    document.getElementById('resultEmoji').textContent = result.summary.emoji;
    document.getElementById('resultTitle').textContent = result.summary.title;
    document.getElementById('resultSub').textContent = result.summary.sub;

    // 主预测
    document.getElementById('mainPrediction').innerHTML = `
      <div class="pred-text">${result.summary.sub}</div>
      <div class="pred-domain">${result.keywords.map(k => k.icon + ' ' + k.tag).join(' · ')}</div>
    `;

    // 概率分布
    document.getElementById('probabilityBars').innerHTML = result.outcomes.map(o => `
      <div class="prob-row">
        <div class="prob-label">${o.text}</div>
        <div class="prob-bar-track">
          <div class="prob-bar-fill ${o.type}" style="width:${o.probability}%"></div>
        </div>
        <div class="prob-val">${o.probability}%</div>
      </div>
    `).join('');

    // 情绪轨迹
    this.drawEmotionTrail(result.emotionHistory);

    // 关键转折
    document.getElementById('momentsList').innerHTML = result.moments.map(m => `
      <div class="moment-item ${m.type}">
        <span class="moment-day">Day ${m.day}</span>
        <span class="moment-text">${m.text}</span>
      </div>
    `).join('');

    // 建议
    document.getElementById('adviceCards').innerHTML = result.advice.map(a => `
      <div class="advice-card">
        <span class="advice-icon">${a.icon}</span>
        <span class="advice-text">${a.text}</span>
      </div>
    `).join('');
  }

  drawEmotionTrail(history) {
    const canvas = document.getElementById('emotionTrail');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    if (history.length < 2) return;

    // 背景
    ctx.fillStyle = 'rgba(17, 24, 39, 0.5)';
    ctx.fillRect(0, 0, w, h);

    // 中线
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(40, h / 2);
    ctx.lineTo(w - 20, h / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 坐标
    const pad = 40;
    const plotW = w - pad - 20;
    const plotH = h - 40;

    // 绘制情绪曲线
    const step = plotW / (history.length - 1);

    ctx.beginPath();
    history.forEach((p, i) => {
      const x = pad + i * step;
      const y = h / 2 - p.valence * (plotH / 2 - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 填充
    ctx.lineTo(pad + (history.length - 1) * step, h / 2);
    ctx.lineTo(pad, h / 2);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.1)');
    grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.02)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0.1)');
    ctx.fillStyle = grad;
    ctx.fill();

    // 标签
    ctx.fillStyle = '#64748b';
    ctx.font = '11px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    history.forEach((p, i) => {
      const x = pad + i * step;
      ctx.fillText(`Day ${p.day}`, x, h - 8);
    });

    // 点
    history.forEach((p, i) => {
      const x = pad + i * step;
      const y = h / 2 - p.valence * (plotH / 2 - 10);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = p.valence > 0 ? '#10b981' : '#ef4444';
      ctx.fill();
    });
  }

  // ===== 屏幕切换 =====
  showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(`screen${name.charAt(0).toUpperCase() + name.slice(1)}`).classList.add('active');
    this.currentScreen = name;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ===== 历史 =====
  setupHistory() {
    document.getElementById('historyBtn').addEventListener('click', () => {
      const panel = document.getElementById('historyPanel');
      panel.classList.toggle('open');
      this.renderHistory();
      this.playSound('click');
    });

    document.getElementById('closeHistory').addEventListener('click', () => {
      document.getElementById('historyPanel').classList.remove('open');
      this.playSound('click');
    });
  }

  renderHistory() {
    const list = document.getElementById('historyList');
    if (this.history.length === 0) {
      list.innerHTML = '<p class="history-empty">暂无记录</p>';
      return;
    }
    list.innerHTML = this.history.map(h => `
      <div class="history-item">
        <div class="history-text">${h.text.substring(0, 30)}...</div>
        <div class="history-meta">${h.time} · ${h.result}</div>
      </div>
    `).join('');
  }

  // ===== 导出 =====
  setupExport() {
    document.getElementById('exportResult').addEventListener('click', () => {
      const text = document.getElementById('mainInput').value;
      const title = document.getElementById('resultTitle').textContent;
      const sub = document.getElementById('resultSub').textContent;
      const content = `未来推演报告\n\n原始输入：${text}\n\n结论：${title}\n${sub}\n\n生成时间：${new Date().toLocaleString()}`;

      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `future-report-${Date.now()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      this.playSound('success');
    });
  }

  // ===== 重置 =====
  reset() {
    this.engine.reset();
    this.selectedMood = null;
    this.selectedFactors.clear();
    document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
    document.querySelectorAll('.factor-btn').forEach(b => b.classList.remove('selected'));
    document.getElementById('mainInput').value = '';
    document.getElementById('charCount').textContent = '0';
    document.getElementById('nextBtn').disabled = true;
  }
}

// 启动
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
