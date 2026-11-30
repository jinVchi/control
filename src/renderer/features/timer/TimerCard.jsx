import { useEffect } from 'react';
import { fmtClock } from '../../shared/format';
import { useTimer } from './timerStore';

export function TimerCard() {
  const timer = useTimer((s) => s.timer);
  const { togglePause, cancel } = useTimer.getState();
  const total = timer.unitMinutes * 60 * 1000;

  useEffect(() => {
    document.title = timer.running ? `${timer.paused ? '已暫停 ' : ''}${fmtClock(timer.remainingMs)} · ${timer.label}` : 'Control';
  }, [timer]);

  return (
    <div className="card timer-card">
      <div id="timer-idle" hidden={timer.running}>
        <p className="muted">選一個類，開始一個單位</p>
        <div className="clock dim" id="idle-clock">
          {fmtClock(total)}
        </div>
      </div>
      <div id="timer-running" className={timer.paused ? 'paused' : undefined} hidden={!timer.running}>
        {timer.running && (
          <>
            <p className="running-task" id="running-task">
              {timer.label}
            </p>
            <div className="clock" id="clock">
              {fmtClock(timer.remainingMs)}
            </div>
            <div className="bar">
              <div className="bar-fill" id="bar-fill" style={{ width: `${((total - timer.remainingMs) / total) * 100}%` }} />
            </div>
          </>
        )}
        <div className="timer-actions">
          <button className="btn" id="pause-btn" onClick={togglePause}>
            {timer.paused ? '繼續' : '暫停'}
          </button>
          <button className="btn ghost" id="cancel-btn" onClick={cancel}>
            停止（不記錄）
          </button>
        </div>
      </div>
    </div>
  );
}
