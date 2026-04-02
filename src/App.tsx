import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Mic, Play, Speaker, Star, Volume2, Trophy } from 'lucide-react';

interface AnnotatedChar {
  char: string;
  bopomofo: string;
}

interface Idiom {
  id: number;
  name: string;
  bopomofo: string;
  pinyin: string;
  meaning: string;
  meaning_annotated: AnnotatedChar[];
  english: string;
  memo: string;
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

const API_BASE = "";

function App() {
  const [idioms, setIdioms] = useState<Idiom[]>([]);
  const [recordingIdiom, setRecordingIdiom] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    fetchIdioms();
  }, []);

  const fetchIdioms = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/idioms`);
      setIdioms(response.data);
    } catch (error) {
      console.error("Error fetching idioms:", error);
    }
  };

  const speak = (text: string) => {
    // 移除特殊符號，讓朗讀更流暢
    const cleanText = text.replace(/[○ㄨ～]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'zh-TW';
    utterance.rate = 0.8; // 稍微快一點，0.7 太慢了
    window.speechSynthesis.speak(utterance);
  };

  const playSuccessSound = () => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    oscillator.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.2); // C6
    
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
  };

  const startRecording = async (idiomName: string) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('file', audioBlob, `${idiomName}.webm`);

        try {
          await axios.post(`${API_BASE}/api/upload-audio/${idiomName}`, formData);
          playSuccessSound();
          fetchIdioms();
        } catch (error) {
          console.error("Error uploading recording:", error);
        }
      };

      mediaRecorder.start();
      setRecordingIdiom(idiomName);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("請允許麥克風權限來錄音喔！");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setRecordingIdiom(null);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const playRecording = (idiomName: string) => {
    const audio = new Audio(`${API_BASE}/api/audio/${idiomName}?t=${Date.now()}`);
    audio.play();
  };

  const parseMemo = (memo: string) => {
    if (!memo) return { examples: [], distinction: "" };
    
    // 簡單解析：尋找「例句○」之後的文字
    const parts = memo.split('例句');
    const distinction = parts[0] || "";
    const examplePart = parts[1] || "";
    
    // 移除 ○ ㄨ 等符號並分割句子
    const examples = examplePart
      .split('\n')
      .map(s => s.trim())
      .filter(s => s.length > 5) // 過濾掉太短的行
      .map(s => s.replace(/^[○ㄨ\s]+/, ''));
    
    return { examples, distinction };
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

export default App;
