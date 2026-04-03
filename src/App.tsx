import { useState, useEffect, useRef } from 'react';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Mic, Play, Speaker, Star, Volume2 } from 'lucide-react';
import { TextToSpeech } from '@capacitor-community/text-to-speech';


interface AnnotatedChar {
  char: string;
  bopomofo: string;
}

interface IdiomData {
  id: number;
  name: string;
  bopomofo: string;
  pinyin: string;
  meaning: string;
  meaning_annotated: AnnotatedChar[];
  english: string;
  memo: string;
}

interface Idiom extends IdiomData {
  has_recording: boolean;
}

const TONE_MARKS = ['ˊ', 'ˇ', 'ˋ', '˙'];

function reorderTone(bopomofo: string): string {
  const last = bopomofo[bopomofo.length - 1];
  if (TONE_MARKS.includes(last)) {
    return last + bopomofo.slice(0, -1);
  }
  return bopomofo;
}

function RubyText({ annotated, onClick }: { annotated: AnnotatedChar[]; onClick: () => void }) {
  return (
    <div className="meaning-box ruby-meaning" onClick={onClick}>
      {annotated.map((item, i) =>
        item.bopomofo ? (
          <ruby key={i}>
            {item.char}
            <rt>{reorderTone(item.bopomofo)}</rt>
          </ruby>
        ) : (
          <span key={i}>{item.char}</span>
        )
      )}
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
  const [idioms, setIdioms] = useState<Idiom[]>([]);
  const [recordingIdiom, setRecordingIdiom] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    loadIdioms();
  }, []);

  const loadIdioms = async () => {
    try {
      const response = await fetch('/idioms.json');
      const data: IdiomData[] = await response.json();
      const recorded = getRecordedSet();
      setIdioms(data.map(d => ({ ...d, has_recording: recorded.has(d.name) })));
    } catch (error) {
      console.error('Error loading idioms:', error);
    }
  };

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
    setIdioms(prev => prev.map(i =>
      i.name === idiomName ? { ...i, has_recording: true } : i
    ));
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

  const recordedCount = idioms.filter(i => i.has_recording).length;
  const progressPercent = idioms.length > 0 ? (recordedCount / idioms.length) * 100 : 0;

  return (
    <div className="container">
      <div className="header">
        <h1>成語練功房 <Volume2 color="#4ECDC4" size={32} /></h1>
        <p>學習進度：<b>{recordedCount}</b> / {idioms.length}</p>
        <div className="progress-container">
          <div className="progress-bar" style={{ width: `${progressPercent}%` }}></div>
        </div>
      </div>

      <div className="idiom-list">
        {idioms.map((idiom) => {
          const { examples } = parseMemo(idiom.memo);

          return (
            <div key={idiom.id} className={`idiom-card ${idiom.has_recording ? 'completed' : ''}`}>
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
                <div className="label">📖 意思 (點擊朗讀)</div>
                {idiom.meaning_annotated?.length > 0 ? (
                  <RubyText annotated={idiom.meaning_annotated} onClick={() => speak(idiom.meaning)} />
                ) : (
                  <div className="meaning-box" onClick={() => speak(idiom.meaning)}>
                    {idiom.meaning}
                  </div>
                )}

                {idiom.english && (
                  <>
                    <div className="label">🔤 English</div>
                    <div className="english-box">{idiom.english}</div>
                  </>
                )}

                {examples.length > 0 && (
                  <>
                    <div className="label">💡 例句 (點擊朗讀)</div>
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
                  <Speaker size={20} /> 老師唸法
                </button>

                {idiom.has_recording && (
                  <button className="btn btn-playback" onClick={() => playRecording(idiom.name)}>
                    <Play size={20} /> 聽我練習
                  </button>
                )}

                <button
                  className={`btn btn-record ${recordingIdiom === idiom.name ? 'recording' : ''}`}
                  onClick={() => recordingIdiom === idiom.name ? stopRecording() : startRecording(idiom.name)}
                >
                  <Mic size={20} /> {recordingIdiom === idiom.name ? '停止' : '錄製練習'}
                </button>
              </div>
            </div>
          );
        })}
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
