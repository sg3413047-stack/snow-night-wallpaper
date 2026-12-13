/* 界面文案字典：中文为 key，另提供英 / 日 / 韩。所有操作均 try/catch，绝不干扰主程序。 */
(function () {
  'use strict';
  try {
    const DICT = {
      '点按': { en: 'Tap', ja: 'タップ', ko: '탭' },
      '长按': { en: 'Hold', ja: '長押し', ko: '길게 누르기' },
      '拖动': { en: 'Drag', ja: 'ドラッグ', ko: '드래그' },
      '落点': { en: 'Target', ja: 'ドロップ位置', ko: '드롭 지점' },
      '按住': { en: 'Hold', ja: '長押し中', ko: '누르는 중' },
      '松开': { en: 'Release', ja: '離す', ko: '놓기' },
      '继续互动': { en: 'Continue', ja: '続けて操作', ko: '계속 조작' },
      '手势': { en: 'Gesture', ja: 'ジェスチャー', ko: '제스처' },
      '道具': { en: 'Tool', ja: '道具', ko: '도구' },
      '已经是第 1 段': { en: 'Already the first stage', ja: 'すでに第1幕です', ko: '이미 첫 단계입니다' },
      '上滑：返回上一段': { en: 'Swipe up: previous stage', ja: '上スワイプ：前の幕へ', ko: '위로 스와이프: 이전 단계' },
      '动作播放中，稍后再切换': { en: 'Action playing — switch later', ja: '動作中です。後で切り替えてください', ko: '동작 재생 중, 나중에 전환하세요' },
      '已切换：手势': { en: 'Switched: gesture', ja: '切り替え：ジェスチャー', ko: '전환: 제스처' },
      '已切换：道具': { en: 'Switched: tool', ja: '切り替え：道具', ko: '전환: 도구' },
      '互动已重置': { en: 'Interaction reset', ja: '操作をリセットしました', ko: '상호작용 초기화됨' },
      '正在读取互动配置': { en: 'Loading interaction data', ja: '操作データを読み込み中', ko: '상호작용 설정 불러오는 중' },
      '互动配置与模型不匹配': { en: 'Interaction data does not match the model', ja: '操作データとモデルが一致しません', ko: '상호작용 설정과 모델 불일치' },
      'Spine 运行库未载入': { en: 'Spine runtime not loaded', ja: 'Spine ランタイム未読み込み', ko: 'Spine 런타임 미로드' },
      '无法创建 WebGL 画布': { en: 'Cannot create WebGL canvas', ja: 'WebGL キャンバスを作成できません', ko: 'WebGL 캔버스 생성 실패' },
      '正在读取': { en: 'Loading', ja: '読み込み中', ko: '불러오는 중' },
      '正在准备画面': { en: 'Preparing scene', ja: '画面を準備中', ko: '화면 준비 중' },
      '载入失败：': { en: 'Load failed: ', ja: '読み込み失敗：', ko: '로드 실패: ' },
      '互动': { en: 'Interaction', ja: '操作', ko: '상호작용' },
      '待机': { en: 'Idle', ja: '待機', ko: '대기' },
      '转场': { en: 'Transition', ja: 'トランジション', ko: '전환' },
      '计量': { en: 'Gauge', ja: 'ゲージ', ko: '게이지' },
      '复位': { en: 'Reset', ja: 'リセット', ko: '리셋' },
      '其他动画': { en: 'Other animations', ja: 'その他のアニメ', ko: '기타 애니메이션' },
      '其他': { en: 'Other', ja: 'その他', ko: '기타' },
      '拖到落点后按住': { en: 'Drag to the target, then hold', ja: 'ドロップ位置までドラッグして長押し', ko: '드롭 지점까지 드래그 후 길게 누르기' },
      '碰到落点就会触发': { en: 'Triggers on reaching the target', ja: 'ドロップ位置に触れると発動', ko: '드롭 지점에 닿으면 발동' },
      '在这里继续按住': { en: 'Keep holding here', ja: 'ここで長押しを続けてください', ko: '여기서 계속 누르세요' },
      '保持到动作触发': { en: 'Hold until it triggers', ja: '発動まで保持', ko: '발동까지 유지' },
      '松开触发': { en: 'Release to trigger', ja: '離すと発動', ko: '놓으면 발동' },
      '动作播放中': { en: 'Action playing', ja: '動作中', ko: '동작 재생 중' },
      '继续按住': { en: 'Keep holding', ja: '長押しを続けて', ko: '계속 누르세요' },
      '按圆点上的方式操作立绘': { en: 'Operate the art as the dots indicate', ja: '円点の指示どおりに操作してください', ko: '점 표시대로 조작하세요' },
      '连续点按，还需': { en: 'Tap repeatedly — remaining ', ja: '連続タップ 残り ', ko: '연속 탭, 남은 ' },
      '次': { en: ' times', ja: '回', ko: '회' },
      '触发高亮位置，留意随后出现的触点': { en: 'Trigger the highlighted spot, then watch for the next point', ja: 'ハイライトを発動し、次に現れる触点に注目', ko: '하이라이트를 발동하고 다음 접점을 주목' },
      '连续点按': { en: 'Tap repeatedly', ja: '連続タップ', ko: '연속 탭' },
      '次（': { en: ' times (', ja: '回（', ko: '회 (' },
      '按住提示点拖到落点': { en: 'Hold the hint point and drag it to the target', ja: 'ヒント点を長押ししてドロップ位置へ', ko: '힌트 지점을 눌러 드롭 지점으로' },
      '按住提示点直到触发': { en: 'Hold the hint point until it triggers', ja: 'ヒント点を発動まで長押し', ko: '힌트 지점을 발동까지 누르기' },
      '点按高亮位置继续': { en: 'Tap the highlighted spot to continue', ja: 'ハイライトをタップして続行', ko: '하이라이트를 탭하여 계속' },
      '操作提示点，提升计量': { en: 'Use the hint points to fill the gauge', ja: 'ヒント点を操作してゲージを上げる', ko: '힌트 지점을 조작해 게이지 상승' },
      '计量已满，操作高亮位置': { en: 'Gauge full — use the highlighted spot', ja: 'ゲージ満タン。ハイライトを操作', ko: '게이지 최대, 하이라이트 조작' },
      '动作结束后可切换道具': { en: 'You can switch tools after the action', ja: '動作終了後に道具を切り替えできます', ko: '동작 종료 후 도구 전환 가능' },
      '切换到「': { en: 'Switch to "', ja: '「', ko: '「' },
      '」继续探索': { en: '" to keep exploring', ja: '」で続行', ko: '」로 계속' },
      '等下一处触点出现': { en: 'Wait for the next point to appear', ja: '次の触点を待つ', ko: '다음 접점을 기다리세요' },
      '当前画面没有可用的触点，可尝试恢复视角': { en: 'No available points here — try restoring the view', ja: '利用できる触点がありません。視点を戻してみてください', ko: '사용 가능한 접점이 없습니다. 시점 복원을 시도하세요' },
      '限时触点已放慢，点按继续': { en: 'Timed point slowed down — tap to continue', ja: '制限時間付き触点を減速しました。タップで続行', ko: '시간 제한 접점 감속됨, 탭하여 계속' },
      '雪夜街头 · 互动壁纸': { en: 'Snowy Night Street · Interactive Wallpaper', ja: '雪の夜の街 · インタラクティブ壁紙', ko: '설야의 거리 · 인터랙티브 배경화면' },
      '壁纸设置': { en: 'Wallpaper Settings', ja: '壁紙設定', ko: '배경화면 설정' },
      '互动触点': { en: 'Hotspots', ja: '操作触点', ko: '상호작용 접점' },
      '关': { en: 'Off', ja: 'オフ', ko: '끄기' },
      '圆点': { en: 'Dots', ja: '円点', ko: '점' },
      '圆点＋提示': { en: 'Dots + hints', ja: '円点＋ヒント', ko: '점+힌트' },
      '飘雪': { en: 'Snowfall', ja: '雪', ko: '눈' },
      '语音': { en: 'Voice', ja: 'ボイス', ko: '음성' },
      '角色台词': { en: 'Character lines', ja: 'キャラ台詞', ko: '캐릭터 대사' },
      '互动音效': { en: 'SFX', ja: '操作効果音', ko: '상호작용 효과음' },
      '动作 / 反馈': { en: 'Action / feedback', ja: '動作 / フィードバック', ko: '동작 / 피드백' },
      '环境音': { en: 'Ambience', ja: '環境音', ko: '환경음' },
      '夜风 / 街景': { en: 'Wind / street', ja: '夜風 / 街並み', ko: '밤바람 / 거리' },
      '背景音乐': { en: 'BGM', ja: 'BGM', ko: '배경음악' },
      '静音': { en: 'Mute', ja: 'ミュート', ko: '음소거' },
      '全部声音': { en: 'All sound', ja: 'すべての音', ko: '모든 소리' },
      '阶段': { en: 'Stage', ja: '幕', ko: '단계' },
      '上一段 · 下一段': { en: 'Prev · next', ja: '前 · 次', ko: '이전 · 다음' },
      '画面尺度': { en: 'Art rating', ja: '表現尺度', ko: '표현 수위' },
      '和谐 · 未和谐': { en: 'Censored · uncensored', ja: '修正 · 無修正', ko: '검열 · 무검열' },
      '和谐': { en: 'Censored', ja: '修正版', ko: '검열' },
      '未和谐': { en: 'Uncensored', ja: '無修正', ko: '무검열' },
      '高级选项': { en: 'Advanced', ja: '詳細設定', ko: '고급 옵션' },
      '互动道具': { en: 'Tools', ja: '操作道具', ko: '상호작용 도구' },
      '道具栏': { en: 'Tool bar', ja: '道具バー', ko: '도구 모음' },
      '画面下方的胶囊': { en: 'Bottom pill bar', ja: '画面下のピル', ko: '화면 하단 캡슐' },
      '画面缩放': { en: 'Zoom', ja: 'ズーム', ko: '확대' },
      '飘雪密度': { en: 'Snow density', ja: '雪の密度', ko: '눈 밀도' },
      '上下位置': { en: 'Vertical offset', ja: '上下位置', ko: '상하 위치' },
      '画面适配': { en: 'Fit', ja: '画面フィット', ko: '화면 맞춤' },
      '完整': { en: 'Fit', ja: '全体', ko: '전체' },
      '满屏裁切': { en: 'Cover', ja: '全面', ko: '꽉 채우기' },
      '雪夜街头': { en: 'Snowy Night Street', ja: '雪の夜の街', ko: '설야의 거리' },
      '正在载入…': { en: 'Loading…', ja: '読み込み中…', ko: '불러오는 중…' },
      '重置互动（回到第 1 段）': { en: 'Reset interaction (back to stage 1)', ja: '操作リセット（第1幕へ）', ko: '상호작용 리셋 (1단계로)' },
      '重置互动': { en: 'Reset interaction', ja: '操作リセット', ko: '상호작용 리셋' },
      '设置': { en: 'Settings', ja: '設定', ko: '설정' },
      '关闭': { en: 'Close', ja: '閉じる', ko: '닫기' },
      '语音音量': { en: 'Voice volume', ja: 'ボイス音量', ko: '음성 볼륨' },
      '音效音量': { en: 'SFX volume', ja: '効果音音量', ko: '효과음 볼륨' },
      '环境音音量': { en: 'Ambience volume', ja: '環境音量', ko: '환경음 볼륨' },
      '音乐音量': { en: 'Music volume', ja: '音楽音量', ko: '음악 볼륨' },
      '上一段': { en: 'Previous stage', ja: '前の幕', ko: '이전 단계' },
      '下一段': { en: 'Next stage', ja: '次の幕', ko: '다음 단계' },
      '语言': { en: 'Language', ja: '言語', ko: '언어' },
      '界面文字': { en: 'UI language', ja: '表示言語', ko: '인터페이스 언어' }
    };

    let lang = 'zh';
    const original = new WeakMap();
    const ATTRS = ['title', 'aria-label', 'placeholder'];

    function t(text) {
      try {
        if (lang === 'zh' || !text) return text;
        const entry = DICT[text.trim()];
        return entry && entry[lang] ? entry[lang] : text;
      } catch (e) { return text; }
    }

    function translateText(node) {
      try {
        const raw = node.nodeValue;
        if (!raw || !raw.trim()) return;
        // 切回中文：直接还原最初记录的中文原文。
        if (lang === 'zh') {
          const orig = original.get(node);
          if (orig !== undefined && raw !== orig) node.nodeValue = orig;
          return;
        }
        const key = raw.trim();
        if (!(key in DICT)) return;
        if (!original.has(node)) original.set(node, raw);
        const lead = raw.slice(0, raw.indexOf(key));
        const tail = raw.slice(raw.indexOf(key) + key.length);
        const target = lead + t(key) + tail;
        if (raw !== target) node.nodeValue = target;
      } catch (e) {}
    }

    function translateAttrs(el) {
      try {
        for (const attr of ATTRS) {
          const value = el.getAttribute && el.getAttribute(attr);
          if (!value) continue;
          const dk = 'i18n_' + attr.replace('-', '_');
          if (!el.dataset[dk]) el.dataset[dk] = value;
          const src = el.dataset[dk];
          const want = lang === 'zh' ? src : t(src);
          if (el.getAttribute(attr) !== want) el.setAttribute(attr, want);
        }
      } catch (e) {}
    }

    function walk(root) {
      try {
        if (!root) return;
        if (root.nodeType === 3) { translateText(root); return; }
        if (root.nodeType === 1) translateAttrs(root);
        const kids = root.childNodes;
        if (!kids) return;
        for (let i = 0; i < kids.length; i++) walk(kids[i]);
      } catch (e) {}
    }

    function apply() { try { walk(document.body); } catch (e) {} }

    function setLang(next) {
      try {
        lang = next || 'zh';
        if (document.documentElement) {
          document.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : lang);
        }
        apply();
      } catch (e) {}
    }

    let observer = null;
    try {
      observer = new MutationObserver(mutations => {
        try {
          if (lang === 'zh') return;
          for (const m of mutations) {
            if (m.type === 'characterData') translateText(m.target);
            else for (const n of m.addedNodes) walk(n);
          }
        } catch (e) {}
      });
    } catch (e) {}

    window.I18N = { t, apply, setLang, get lang() { return lang; }, dict: DICT };

    document.addEventListener('DOMContentLoaded', () => {
      try { if (observer) observer.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    });
  } catch (e) {
    window.I18N = { t: s => s, apply() {}, setLang() {}, lang: 'zh', dict: {} };
  }
})();
