/**
 * MiroFish v3 - 推演引擎
 * 情绪驱动 + 社会心理学规则 + 个人/群体事件通用
 */

const EMOTION_PROFILES = {
  anxious:   { valence: -0.6, arousal:  0.7, dominance: -0.4, label: '焦虑' },
  angry:     { valence: -0.7, arousal:  0.9, dominance:  0.3, label: '愤怒' },
  sad:       { valence: -0.8, arousal: -0.5, dominance: -0.6, label: '难过' },
  confused:  { valence: -0.3, arousal:  0.2, dominance: -0.5, label: '迷茫' },
  hopeful:   { valence:  0.5, arousal:  0.3, dominance:  0.2, label: '期待' },
  fearful:   { valence: -0.7, arousal:  0.8, dominance: -0.7, label: '恐惧' },
  neutral:   { valence:  0.0, arousal:  0.0, dominance:  0.0, label: '平静' },
  excited:   { valence:  0.8, arousal:  0.9, dominance:  0.5, label: '兴奋' }
};

const SCOPE_LABELS = ['', '仅自己', '身边几个人', '一个群体', '大范围', '全社会'];
const TIME_LABELS = ['', '明天', '一周', '一个月', '三个月', '一年'];
const INTENSITY_LABELS = ['', '微弱', '轻微', '中等', '强烈', '剧烈'];
const UNCERTAINTY_LABELS = ['', '几乎确定', '比较确定', '中等', '不确定', '完全未知'];

const FACTOR_EFFECTS = {
  media:     { amplify: 0.3, volatility: 0.2, label: '社交媒体放大' },
  authority: { stabilize: 0.2, pressure: 0.15, label: '权威介入' },
  peer:      { conform: 0.25, amplify: 0.15, label: '同辈压力' },
  money:     { stress: 0.2, urgency: 0.15, label: '经济因素' },
  time:      { urgency: 0.3, stress: 0.15, label: '时间紧迫' },
  reputation:{ anxiety: 0.2, conform: 0.15, label: '面子/声誉' },
  health:    { stress: 0.25, urgency: 0.2, label: '健康相关' },
  family:    { pressure: 0.2, guilt: 0.15, label: '家庭牵扯' }
};

class PredictionEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.text = '';
    this.mood = 'neutral';
    this.scope = 2;
    this.intensity = 3;
    this.timeScale = 2;
    this.uncertainty = 3;
    this.factors = [];
    this.emotionHistory = [];
    this.state = {};
    this.events = [];
  }

  // 配置
  configure(text, mood, scope, intensity, timeScale, uncertainty, factors) {
    this.text = text;
    this.mood = mood;
    this.scope = scope;
    this.intensity = intensity;
    this.timeScale = timeScale;
    this.uncertainty = uncertainty;
    this.factors = factors || [];
  }

  // 提取关键词
  extractKeywords(text) {
    const keywords = [];
    const patterns = [
      { regex: /跳槽|换工作|辞职|离职|求职|面试/g, tag: '职业', icon: '💼' },
      { regex: /对象|男友|女友|老公|老婆|分手|吵架|冷战|恋爱|结婚|离婚/g, tag: '感情', icon: '💕' },
      { regex: /公司|老板|同事|领导|团队|项目|加班|升职|降薪/g, tag: '职场', icon: '🏢' },
      { regex: /创业|开公司|合伙人|融资|生意/g, tag: '创业', icon: '🚀' },
      { regex: /孩子|高考|考试|学校|成绩|老师|同学/g, tag: '教育', icon: '📚' },
      { regex: /股票|基金|投资|理财|亏损|赚钱|房价/g, tag: '财务', icon: '💰' },
      { regex: /焦虑|抑郁|失眠|压力|崩溃|迷茫|害怕/g, tag: '心理', icon: '🧠' },
      { regex: /父母|家人|亲戚|家庭|养老|带娃/g, tag: '家庭', icon: '👨‍👩‍👧' },
      { regex: /健康|生病|医院|体检|减肥|运动/g, tag: '健康', icon: '❤️' },
      { regex: /朋友|社交|聚会|人脉|圈子/g, tag: '社交', icon: '👥' },
      { regex: /AI|人工智能|裁员|失业|转型|学习/g, tag: '趋势', icon: '🤖' },
      { regex: /物业|小区|邻居|装修|搬家|租房/g, tag: '居住', icon: '🏠' },
      { regex: /旅行|度假|休息|放松|充电/g, tag: '生活', icon: '✈️' },
      { regex: /目标|计划|习惯|自律|改变/g, tag: '成长', icon: '📈' }
    ];

    patterns.forEach(p => {
      const matches = text.match(p.regex);
      if (matches) {
        keywords.push({ tag: p.tag, icon: p.icon, words: [...new Set(matches)].slice(0, 3) });
      }
    });

    if (keywords.length === 0) {
      keywords.push({ tag: '日常', icon: '📌', words: [text.substring(0, 10)] });
    }

    return keywords;
  }

  // 运行推演
  async run(onStep) {
    const days = [1, 3, 7, 14, 30, 90, 180, 365];
    const targetDays = days.slice(0, this.timeScale + 2);

    // 初始情绪状态
    const profile = EMOTION_PROFILES[this.mood] || EMOTION_PROFILES.neutral;
    let emotionalState = {
      valence: profile.valence * (this.intensity / 3),
      arousal: profile.arousal * (this.intensity / 3),
      dominant: profile.dominant || 0
    };

    this.emotionHistory = [{ day: 0, ...emotionalState }];

    // 关键词分析
    const keywords = this.extractKeywords(this.text);
    const domain = keywords[0]?.tag || '日常';

    // 推演各阶段
    for (let i = 0; i < targetDays.length; i++) {
      const day = targetDays[i];
      await this.delay(800 + Math.random() * 600);

      // 计算该阶段状态
      const step = this.computeStep(day, i, targetDays.length, emotionalState, domain, keywords);

      emotionalState = step.emotion;
      this.emotionHistory.push({ day, ...emotionalState });
      this.events.push(step);

      if (onStep) onStep(step, i, targetDays.length);
    }

    return this.generateResult(domain, keywords);
  }

  // 计算单步
  computeStep(day, index, total, prevEmotion, domain, keywords) {
    const progress = index / (total - 1);
    const unc = this.uncertainty / 5;

    // 情绪演化（均值回归 + 事件冲击）
    let v = prevEmotion.valence;
    let a = prevEmotion.arousal;

    // 均值回归（情绪不会永远极端）
    v *= 0.85;
    a *= 0.9;

    // 不确定性带来的波动
    v += (Math.random() - 0.5) * unc * 0.4;
    a += (Math.random() - 0.5) * unc * 0.3;

    // 因素影响
    this.factors.forEach(f => {
      const effect = FACTOR_EFFECTS[f];
      if (effect) {
        if (effect.amplify) v += (Math.random() - 0.3) * effect.amplify;
        if (effect.stress) { a += effect.stress; v -= effect.stress * 0.5; }
        if (effect.stabilize) v *= (1 - effect.stabilize * 0.3);
        if (effect.conform) a += effect.conform * 0.3;
        if (effect.pressure) a += effect.pressure;
        if (effect.urgency) a += effect.urgency * 0.5;
      }
    });

    // 范围影响（大范围事件波动更大）
    v += (Math.random() - 0.5) * (this.scope / 5) * 0.2;
    a += (Math.random() - 0.5) * (this.scope / 5) * 0.15;

    v = Math.max(-1, Math.min(1, v));
    a = Math.max(-1, Math.min(1, a));

    // 生成事件描述
    const event = this.generateEvent(day, v, a, domain, keywords, progress);

    return {
      day,
      emotion: { valence: v, arousal: a },
      event: event.text,
      mood: event.mood,
      insight: event.insight,
      probability: event.probability
    };
  }

  // 生成事件描述
  generateEvent(day, valence, arousal, domain, keywords, progress) {
    const isPositive = valence > 0.1;
    const isNegative = valence < -0.1;
    const isHighArousal = Math.abs(arousal) > 0.5;
    const scope = this.scope;

    // 根据领域和情绪生成描述
    const templates = this.getTemplates(domain);

    // 选择模板
    let text, mood, insight, probability;

    if (progress < 0.3) {
      // 早期：情绪发酵
      const t = isNegative ? templates.earlyNegative : templates.earlyPositive;
      text = this.fillTemplate(t, day);
      mood = isNegative ? '波动' : '平稳';
      insight = isNegative
        ? '负面情绪在持续积累，周围的反馈也在强化这种感受'
        : '事情在往好的方向发展，但需要保持观察';
      probability = 50 + Math.round(valence * 20 + (Math.random() - 0.5) * 15);
    } else if (progress < 0.7) {
      // 中期：分化
      const t = isHighArousal ? templates.midVolatile : templates.midStable;
      text = this.fillTemplate(t, day);
      mood = isHighArousal ? '紧张' : '变化中';
      insight = isHighArousal
        ? '情况变得更加复杂，多方力量在博弈，结果还不明朗'
        : '事态在缓慢演变，大多数人开始适应新的状态';
      probability = 45 + Math.round(valence * 15 + arousal * 10 + (Math.random() - 0.5) * 20);
    } else {
      // 后期：趋向稳定
      const t = isPositive ? templates.latePositive : (isNegative ? templates.lateNegative : templates.lateNeutral);
      text = this.fillTemplate(t, day);
      mood = isPositive ? '好转' : (isNegative ? '承压' : '平衡');
      insight = isPositive
        ? '经过一段时间的调整，情况开始趋于稳定，积极的变化在发生'
        : '虽然压力还在，但你正在找到应对的方式';
      probability = 40 + Math.round(valence * 25 + (Math.random() - 0.5) * 15);
    }

    probability = Math.max(15, Math.min(90, probability));

    return { text, mood, insight, probability };
  }

  // 获取领域模板
  getTemplates(domain) {
    const all = {
      职业: {
        earlyNegative: [
          '第{day}天：内心的纠结越来越强烈，每次想到工作就感到不安',
          '第{day}天：开始频繁刷招聘网站，但又不敢真的投简历',
          '第{day}天：和朋友聊了这个话题，发现很多人有类似的感受'
        ],
        earlyPositive: [
          '第{day}天：开始认真思考未来的方向，列出了利弊清单',
          '第{day}天：和信任的人聊了想法，获得了一些新的视角',
          '第{day}天：内心逐渐清晰，开始有了倾向性的判断'
        ],
        midVolatile: [
          '第{day}天：可能收到了一个意外的机会，或者情况发生了变化',
          '第{day}天：周围人的意见开始分化，有人说走有人说留',
          '第{day}天：情绪起伏很大，白天觉得该走，晚上又犹豫'
        ],
        midStable: [
          '第{day}天：开始默默做准备，更新简历、学习新技能',
          '第{day}天：对现状的忍耐度在变化，有些事开始看淡',
          '第{day}天：内心的声音越来越清晰，但还在等待一个契机'
        ],
        latePositive: [
          '第{day}天：做出了决定，无论结果如何，至少不再纠结',
          '第{day}天：新的工作/状态开始步入正轨，适应期虽然难但有希望',
          '第{day}回头看：这段纠结其实是成长的必经之路'
        ],
        lateNegative: [
          '第{day}天：还在原地，但心态已经不一样了，变得更务实',
          '第{day}天：虽然没动，但积累了一些东西，为下一次机会做准备',
          '第{day}天：接受了现状，开始在现有位置上寻找新的可能性'
        ],
        lateNeutral: [
          '第{day}天：找到了一种平衡，既不激进也不消极',
          '第{day}天：事情的走向比预想的平淡，没有大起大落',
          '第{day}天：回头看，最难的其实是做决定的过程本身'
        ]
      },
      感情: {
        earlyNegative: [
          '第{day}天：冷战还在继续，每天都在等对方先开口',
          '第{day}天：翻看了以前的聊天记录，心情复杂',
          '第{day}天：朋友问起情况，不知道该怎么回答'
        ],
        earlyPositive: [
          '第{day}天：开始反思自己在关系中的问题',
          '第{day}天：虽然还没联系，但愤怒在消退，开始想念',
          '第{day}天：写了一段话但没发出去，还在犹豫'
        ],
        midVolatile: [
          '第{day}天：可能有了第一次接触，但气氛仍然尴尬',
          '第{day}天：看到了对方的动态，情绪又波动了',
          '第{day}天：双方的朋友开始介入，情况变得更复杂'
        ],
        midStable: [
          '第{day}天：开始接受这种状态，不再每天盯着手机等消息',
          '第{day}天：把注意力转移到自己身上，开始做一些自己的事',
          '第{day}天：偶尔会想起，但已经不像最初那么难受'
        ],
        latePositive: [
          '第{day}天：和好了，或者各自释怀了，关系有了新的理解',
          '第{day}天：这段经历让双方都成长了，沟通方式也变了',
          '第{day}回头看：那次冷战其实是关系的转折点'
        ],
        lateNegative: [
          '第{day}天：渐行渐远，虽然不舍但知道回不去了',
          '第{day}天：开始接受现实，慢慢学会和遗憾共处',
          '第{day}天：偶尔还会想起，但已经能平静面对'
        ],
        lateNeutral: [
          '第{day}天：关系回到了一种微妙的平衡，不热不冷',
          '第{day}天：学会了不再过度解读对方的每一个动作',
          '第{day}天：感情的事急不来，顺其自然'
        ]
      },
      default: {
        earlyNegative: [
          '第{day}天：这件事的影响在持续发酵，周围的气氛变得紧张',
          '第{day}天：开始感受到压力，睡眠和注意力都受到了影响',
          '第{day}天：试图找人倾诉，但发现很难完全说清楚'
        ],
        earlyPositive: [
          '第{day}天：开始理清思路，对事情有了更清楚的认识',
          '第{day}天：找到了一些可以尝试的方向，准备行动',
          '第{day}天：心态逐渐积极，觉得事情没那么糟'
        ],
        midVolatile: [
          '第{day}天：情况出现了意想不到的转折，需要重新评估',
          '第{day}天：各方反应不一，很难判断最终会怎样',
          '第{day}天：情绪像过山车，一天之内能从乐观到悲观'
        ],
        midStable: [
          '第{day}天：事情在缓慢变化，虽然不确定方向但能感觉到',
          '第{day}天：开始适应新的状态，找到了一些应对方法',
          '第{day}天：周围人的态度在微妙变化，有人支持有人观望'
        ],
        latePositive: [
          '第{day}天：积极的变化在发生，虽然缓慢但方向是对的',
          '第{day}天：回头看，最难的时候已经过去了',
          '第{day}天：这件事带来了意想不到的收获'
        ],
        lateNegative: [
          '第{day}天：压力还在，但已经学会了和它共处',
          '第{day}天：虽然结果不如预期，但过程中的成长是真实的',
          '第{day}天：接受了一些无法改变的事情，把精力放在能改变的上'
        ],
        lateNeutral: [
          '第{day}天：事情找到了一个平衡点，不好不坏',
          '第{day}天：回头看，最焦虑的阶段反而最短',
          '第{day}天：生活继续，这件事慢慢变成了日常的一部分'
        ]
      }
    };

    return all[domain] || all.default;
  }

  // 填充模板
  fillTemplate(templates, day) {
    const t = templates[Math.floor(Math.random() * templates.length)];
    return t.replace('{day}', day);
  }

  // 生成最终结果
  generateResult(domain, keywords) {
    const history = this.emotionHistory;
    const finalEmotion = history[history.length - 1];
    const avgValence = history.reduce((s, h) => s + h.valence, 0) / history.length;

    // 概率分布
    const outcomes = this.generateOutcomes(avgValence, finalEmotion);

    // 关键转折
    const moments = this.findTurningPoints();

    // 建议
    const advice = this.generateAdvice(domain, avgValence, finalEmotion);

    // 总结
    const summary = this.generateSummary(domain, avgValence, outcomes);

    return {
      summary,
      outcomes,
      moments,
      advice,
      emotionHistory: history,
      domain,
      keywords
    };
  }

  // 生成结果
  generateOutcomes(avgValence, finalEmotion) {
    const outcomes = [];

    if (avgValence > 0.15) {
      outcomes.push({ text: '事情会往好的方向发展，虽然过程会有波折', probability: 55, type: 'positive' });
      outcomes.push({ text: '会经历一段调整期，但最终找到新的平衡', probability: 30, type: 'neutral' });
      outcomes.push({ text: '可能出现意外的困难，需要提前准备', probability: 15, type: 'negative' });
    } else if (avgValence < -0.15) {
      outcomes.push({ text: '短期内压力会持续，需要做好心理准备', probability: 45, type: 'negative' });
      outcomes.push({ text: '情况会在波动中逐渐找到平衡', probability: 35, type: 'neutral' });
      outcomes.push({ text: '可能出现转机，但需要主动寻找和把握', probability: 20, type: 'positive' });
    } else {
      outcomes.push({ text: '事情会平稳发展，不会大起大落', probability: 40, type: 'neutral' });
      outcomes.push({ text: '有向好的可能，关键在于你的行动', probability: 35, type: 'positive' });
      outcomes.push({ text: '存在恶化的风险，需要关注关键信号', probability: 25, type: 'negative' });
    }

    // 不确定性调整
    const unc = this.uncertainty / 5;
    outcomes.forEach(o => {
      o.probability += Math.round((Math.random() - 0.5) * unc * 20);
      o.probability = Math.max(5, Math.min(80, o.probability));
    });

    // 归一化
    const total = outcomes.reduce((s, o) => s + o.probability, 0);
    outcomes.forEach(o => o.probability = Math.round(o.probability / total * 100));

    return outcomes;
  }

  // 找转折点
  findTurningPoints() {
    const moments = [];
    const h = this.emotionHistory;

    for (let i = 1; i < h.length; i++) {
      const delta = h[i].valence - h[i - 1].valence;
      if (Math.abs(delta) > 0.25) {
        moments.push({
          day: h[i].day,
          text: delta > 0 ? '情绪出现明显好转' : '情绪出现明显下降',
          type: delta > 0 ? 'positive' : 'negative'
        });
      }
    }

    // 确保至少有一个
    if (moments.length === 0) {
      const mid = Math.floor(h.length / 2);
      moments.push({
        day: h[mid]?.day || 7,
        text: '这是一段相对平稳的时期',
        type: 'neutral'
      });
    }

    return moments.slice(0, 3);
  }

  // 生成建议
  generateAdvice(domain, avgValence, finalEmotion) {
    const advice = [];

    // 基于情绪
    if (avgValence < -0.3) {
      advice.push({ icon: '🧘', text: '先照顾好自己的情绪，深呼吸、运动、和信任的人聊聊' });
    }
    if (finalEmotion.arousal > 0.5) {
      advice.push({ icon: '⏸️', text: '在做重大决定前，给自己一个冷静期，至少 24 小时' });
    }

    // 基于领域
    const domainAdvice = {
      职业: [
        { icon: '📝', text: '列出你真正在意的 3 件事，用它们来做判断' },
        { icon: '💬', text: '找一个做过类似决定的人聊聊，比网上搜 100 篇文章有用' }
      ],
      感情: [
        { icon: '🪞', text: '先想清楚自己想要什么，再去看对方做了什么' },
        { icon: '⏰', text: '给彼此一些空间和时间，情绪过去后再沟通' }
      ],
      default: [
        { icon: '🎯', text: '聚焦在你能控制的事情上，放下无法控制的' },
        { icon: '📊', text: '把大问题拆成小步骤，每完成一步都是进展' }
      ]
    };

    const da = domainAdvice[domain] || domainAdvice.default;
    advice.push(...da);

    // 基于不确定性
    if (this.uncertainty >= 4) {
      advice.push({ icon: '🔄', text: '接受不确定性本身，把注意力放在当下能做的事上' });
    }

    return advice.slice(0, 4);
  }

  // 生成总结
  generateSummary(domain, avgValence, outcomes) {
    const positive = outcomes.find(o => o.type === 'positive');
    const negative = outcomes.find(o => o.type === 'negative');

    let title, sub, emoji;

    if (avgValence > 0.2) {
      title = '向好的方向前进';
      sub = `有 ${positive?.probability || 50}% 的概率事情会好转，但过程可能有波折`;
      emoji = '🌅';
    } else if (avgValence < -0.2) {
      title = '需要做好准备';
      sub = `短期内可能面临挑战，有 ${negative?.probability || 40}% 的概率会比较艰难`;
      emoji = '🌧️';
    } else {
      title = '充满不确定性';
      sub = '结果取决于很多因素，但你有能力影响它的走向';
      emoji = '🌊';
    }

    return { title, sub, emoji };
  }

  delay(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
}

// 导出
window.PredictionEngine = PredictionEngine;
window.EMOTION_PROFILES = EMOTION_PROFILES;
window.SCOPE_LABELS = SCOPE_LABELS;
window.TIME_LABELS = TIME_LABELS;
window.INTENSITY_LABELS = INTENSITY_LABELS;
window.UNCERTAINTY_LABELS = UNCERTAINTY_LABELS;
