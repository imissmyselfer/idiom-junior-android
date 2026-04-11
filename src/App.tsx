import { useState, useEffect, useRef } from 'react';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { EyeOff, Languages, Mic, Play, Search, Speaker, Star, Trophy, Type, Volume2 } from 'lucide-react';
import { TextToSpeech } from '@capacitor-community/text-to-speech';


interface AnnotatedChar {
  char: string;
  bopomofo: string;
  pinyin: string;
}

interface IdiomData {
  id: number;
  name: string;
  name_annotated: AnnotatedChar[];
  bopomofo: string;
  pinyin: string;
  meaning: string;
  meaning_annotated: AnnotatedChar[];
  tag: number;
  english: string;
  memo: string;
}

interface Idiom extends IdiomData {
  has_recording: boolean;
}

const DAILY_NEW_GOAL = 5;
const DAILY_REVIEW_GOAL = 5;

const TONE_MARKS = ['ˊ', 'ˇ', 'ˋ', '˙'];

function reorderTone(bopomofo: string): string {
  const last = bopomofo[bopomofo.length - 1];
  if (TONE_MARKS.includes(last)) {
    return last + bopomofo.slice(0, -1);
  }
  return bopomofo;
}

type DisplayMode = 'bopomofo' | 'pinyin' | 'none';

function RubyText({ 
  annotated, 
  onClick, 
  mode 
}: { 
  annotated: AnnotatedChar[]; 
  onClick: () => void; 
  mode: DisplayMode 
}) {
  return (
    <div className="meaning-box ruby-meaning" onClick={onClick}>
      {annotated.map((item, i) => {
        const annotation = mode === 'bopomofo' ? reorderTone(item.bopomofo) : (mode === 'pinyin' ? item.pinyin : '');
        
        return annotation ? (
          <ruby key={i}>
            {item.char}
            <rt>{annotation}</rt>
          </ruby>
        ) : (
          <span key={i}>{item.char}</span>
        );
      })}
    </div>
  );
}

const RECORDINGS_KEY = 'recorded_idioms';

function getRecordedSet(): Set<string> {
  try {
    const stored = localStorage.getItem(RECORDINGS_KEY);
    return new Set(stored ? JSON.parse(stored) : []);
  } catch {
    return new Set();
  }
}

function saveRecordedSet(set: Set<string>) {
  localStorage.setItem(RECORDINGS_KEY, JSON.stringify([...set]));
}

function App() {
  const [allIdioms, setAllIdioms] = useState<Idiom[]>([]);
  const [displayIdioms, setDisplayIdioms] = useState<Idiom[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isChallengeMode, setIsChallengeMode] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);
  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => {
    return (localStorage.getItem('display_mode') as DisplayMode) || 'bopomofo';
  });
  const [displayCount, setDisplayCount] = useState(20);
  const [recordingIdiom, setRecordingIdiom] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadIdioms();
  }, []);

  useEffect(() => {
    localStorage.setItem('display_mode', displayMode);
  }, [displayMode]);

  const generateDailyTasks = (idioms: Idiom[]) => {
    const today = new Date().toLocaleDateString('zh-TW');
    const savedData = localStorage.getItem('daily_tasks');
    const parsed = savedData ? JSON.parse(savedData) : null;

    if (parsed && parsed.date === today && parsed.ids.length === (DAILY_NEW_GOAL + DAILY_REVIEW_GOAL)) {
      const tasks = parsed.ids.map((id: number) => idioms.find(t => t.id === id)).filter(Boolean);
      setDisplayIdioms(tasks);
      checkCompletion(tasks);
      return;
    }

    const unrecorded = idioms.filter(i => !i.has_recording);
    const recorded = idioms.filter(i => i.has_recording);

    const newTasks = unrecorded.slice(0, DAILY_NEW_GOAL);
    const reviewTasks = [...recorded]
      .sort(() => 0.5 - Math.random())
      .slice(0, DAILY_REVIEW_GOAL);

    const dailyTasks = [...newTasks, ...reviewTasks];
    setDisplayIdioms(dailyTasks);
    
    localStorage.setItem('daily_tasks', JSON.stringify({
      date: today,
      ids: dailyTasks.map(t => t.id)
    }));
    
    checkCompletion(dailyTasks);
  };

  const checkCompletion = (tasks: Idiom[]) => {
    if (tasks.length > 0 && tasks.every(t => t.has_recording)) {
      setShowCelebration(true);
    } else {
      setShowCelebration(false);
    }
  };

  useEffect(() => {
    if (isChallengeMode) return; // In challenge mode, we don't use infinite scroll on filtered results

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          setDisplayCount(prev => prev + 20);
        }
      },
      { threshold: 1.0 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [allIdioms, searchTerm, isChallengeMode]);

  const loadIdioms = async () => {
    try {
      const response = await fetch('/idioms.json');
      const data: IdiomData[] = await response.json();
      const recorded = getRecordedSet();
      const idiomsWithRecording = data.map(d => ({ ...d, has_recording: recorded.has(d.name) }));
      
      const sorted = [...idiomsWithRecording].sort((a, b) => (a.tag || 99) - (b.tag || 99) || a.id - b.id);
      setAllIdioms(sorted);
      generateDailyTasks(sorted);
    } catch (error) {
      console.error('Error loading idioms:', error);
    }
  };

  const filteredIdioms = allIdioms.filter(i => 
    i.name.includes(searchTerm) || 
    i.pinyin.includes(searchTerm) || 
    i.bopomofo.includes(searchTerm) ||
    i.meaning.includes(searchTerm)
  );

  const displayedIdioms = isChallengeMode ? displayIdioms : filteredIdioms.slice(0, displayCount);

  const speak = async (text: string) => {
  const cleanText = text.replace(/[○ㄨ～]/g, ' ');
   try {
    await TextToSpeech.speak({
      text: cleanText,
      lang: 'zh-TW',
      rate: 0.8,
      pitch: 1.0,
      volume: 1.0,
      category: 'ambient',
    });
   } catch (e) {
    console.error('TTS error:', e);
   }
  };
  const markRecorded = (idiomName: string) => {
    const recorded = getRecordedSet();
    recorded.add(idiomName);
    saveRecordedSet(recorded);
    
    setAllIdioms(prev => prev.map(i =>
      i.name === idiomName ? { ...i, has_recording: true } : i
    ));

    setDisplayIdioms(prev => {
      const next = prev.map(i => i.name === idiomName ? { ...i, has_recording: true } : i);
      checkCompletion(next);
      return next;
    });
  };

  const playSuccessSound = () => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.2);
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
  };

  const startRecording = async (idiomName: string) => {
    try {
      // 停止 TTS，釋放音頻硬體資源再錄音
      try { await TextToSpeech.stop(); } catch (_) {}
 
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        try {
          const base64 = await blobToBase64(audioBlob);
          await Filesystem.writeFile({
            path: `recordings/${idiomName}.webm`,
            data: base64,
            directory: Directory.Data,
            recursive: true,
          });
          playSuccessSound();
          markRecorded(idiomName);
        } catch (error) {
          console.error('Error saving recording:', error);
        }
      };

      mediaRecorder.start();
      setRecordingIdiom(idiomName);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('請允許麥克風權限來錄音喔！');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setRecordingIdiom(null);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const playRecording = async (idiomName: string) => {
    try {
      const result = await Filesystem.readFile({
        path: `recordings/${idiomName}.webm`,
        directory: Directory.Data,
      });
      const base64 = result.data as string;
      const byteChars = atob(base64);
      const byteNumbers = Array.from(byteChars, c => c.charCodeAt(0));
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'audio/webm' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play();
    } catch (error) {
      console.error('Error playing recording:', error);
    }
  };

  const parseMemo = (memo: string) => {
    if (!memo) return { examples: [] };
    const parts = memo.split('例句');
    const examplePart = parts[1] || '';
    const examples = examplePart
      .split('\n')
      .map(s => s.trim())
      .filter(s => s.length > 5)
      .map(s => s.replace(/^[○ㄨ\s]+/, ''));
    return { examples };
  };

  const recordedCount = allIdioms.filter(i => i.has_recording).length;
  const completedToday = displayIdioms.filter(i => i.has_recording).length;
  const progressPercent = isChallengeMode 
    ? (displayIdioms.length > 0 ? (completedToday / displayIdioms.length) * 100 : 0)
    : (allIdioms.length > 0 ? (recordedCount / allIdioms.length) * 100 : 0);

  return (
    <div className="container">
      <div className="header">
        <h1>
          {isChallengeMode ? '今日挑戰' : '成語字典'}
          <div className="sub-h1">{isChallengeMode ? 'Daily Challenge' : 'Idiom Dictionary'}</div>
        </h1>
        
        <div className="mode-tabs">
          <button 
            className={`tab ${isChallengeMode ? 'active' : ''}`}
            onClick={() => setIsChallengeMode(true)}
          >
            任務 Tasks
          </button>
          <button 
            className={`tab ${!isChallengeMode ? 'active' : ''}`}
            onClick={() => {
              setIsChallengeMode(false);
              setSearchTerm('');
            }}
          >
            字典 Library
          </button>
        </div>

        {/* 顯示模式切換區 */}
        <div className="display-mode-selector">
          <button 
            onClick={() => setDisplayMode('bopomofo')}
            className={displayMode === 'bopomofo' ? 'active' : ''}
          >
            <Languages size={18} /> 注音 <small>Zhuyin</small>
          </button>
          <button 
            onClick={() => setDisplayMode('pinyin')}
            className={displayMode === 'pinyin' ? 'active' : ''}
          >
            <Type size={18} /> 拼音 <small>Pinyin</small>
          </button>
          <button 
            onClick={() => setDisplayMode('none')}
            className={displayMode === 'none' ? 'active' : ''}
          >
            <EyeOff size={18} /> 隱藏 <small>Hide</small>
          </button>
        </div>

        {isChallengeMode ? (
          <>
            <div style={{ marginTop: '10px', fontSize: '1.1rem' }}>
              今日進度 Today's Goal: <b style={{ color: '#FF6B6B', fontSize: '1.5rem' }}>{completedToday}</b> / {displayIdioms.length}
            </div>
            <div className="progress-container" style={{ marginTop: '15px' }}>
              <div className="progress-bar" style={{ width: `${progressPercent}%` }}></div>
            </div>
            <p style={{ fontSize: '0.9rem', color: '#888' }}>總進度 Total Progress: {recordedCount} / {allIdioms.length}</p>
          </>
        ) : (
          <>
            <p>學習進度 Learning Progress: <b>{recordedCount}</b> / {allIdioms.length}</p>
            <div className="progress-container">
              <div className="progress-bar" style={{ width: `${progressPercent}%` }}></div>
            </div>
          </>
        )}

        <div className="search-bar">
          <Search size={20} color="#999" />
          <input 
            type="text" 
            placeholder="Search Idioms, Pinyin, or Meaning..." 
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsChallengeMode(false);
              setDisplayCount(20);
            }}
          />
        </div>
      </div>

      {isChallengeMode && showCelebration && (
        <div className="celebration-box">
          <Trophy color="#F59E0B" size={64} style={{ margin: '0 auto' }} />
          <h2>太棒了！達成目標！</h2>
          <p>Great Job! Goal Completed!</p>
          <p>You did amazing today! 🎉</p>
        </div>
      )}

      <div className="idiom-list">
        {displayedIdioms.map((idiom, index) => {
          const { examples } = parseMemo(idiom.memo);
          const isReview = isChallengeMode && index >= DAILY_NEW_GOAL;

          return (
            <div key={`${idiom.id}-${index}`} className={`idiom-card ${idiom.has_recording ? 'completed' : ''}`}>
              {isChallengeMode && (
                <div className="challenge-badge">
                  <span className={isReview ? 'review' : 'new'}>
                    {isReview ? '🔄 溫故知新 Review' : '🆕 今日挑戰 New'}
                  </span>
                </div>
              )}

              {idiom.has_recording && (
                <div className="star-badge">
                  <Star fill="#4ECDC4" color="#4ECDC4" size={24} />
                </div>
              )}

              <div className="idiom-name" onClick={() => speak(idiom.name)}>
                {idiom.name} <Volume2 size={24} style={{ color: '#FF6B6B' }} />
              </div>

              <div className="phonetics">
                <span className="bopomofo">{idiom.bopomofo}</span>
                <span className="pinyin">{idiom.pinyin}</span>
              </div>

              <div className="info-section">
                <div className="label">📖 意思 Definition</div>
                {idiom.meaning_annotated?.length > 0 ? (
                  <RubyText annotated={idiom.meaning_annotated} onClick={() => speak(idiom.meaning)} mode={displayMode} />
                ) : (
                  <div className="meaning-box" onClick={() => speak(idiom.meaning)}>
                    {idiom.meaning}
                  </div>
                )}

                {idiom.english && (
                  <>
                    <div className="label">🔤 English Translation</div>
                    <div className="english-box">{idiom.english}</div>
                  </>
                )}

                {examples.length > 0 && (
                  <>
                    <div className="label">💡 例句 Examples</div>
                    <div className="examples-container">
                      {examples.map((ex, idx) => (
                        <div key={idx} className="example-item" onClick={() => speak(ex)}>
                          {ex} <Volume2 size={16} style={{ color: '#4ECDC4', flexShrink: 0 }} />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="controls">
                <button className="btn btn-tts" onClick={() => speak(idiom.name)}>
                  <Speaker size={20} /> 老師唸法 <small>Listen</small>
                </button>

                {idiom.has_recording && (
                  <button className="btn btn-playback" onClick={() => playRecording(idiom.name)}>
                    <Play size={20} /> 聽我練習 <small>Playback</small>
                  </button>
                )}

                <button
                  className={`btn btn-record ${recordingIdiom === idiom.name ? 'recording' : ''}`}
                  onClick={() => recordingIdiom === idiom.name ? stopRecording() : startRecording(idiom.name)}
                >
                  <Mic size={20} /> 
                  {recordingIdiom === idiom.name ? '停止 Stop' : '錄製練習 Record'}
                </button>
              </div>
            </div>
          );
        })}
        {!isChallengeMode && displayCount < filteredIdioms.length && (
          <div ref={observerTarget} className="loading-trigger">
            載入更多 Loading More...
          </div>
        )}
      </div>
    </div>
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default App;
