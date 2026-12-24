// The countdown, and above it the task it is for: the one being timed, or the one picked to be next.
import { useEffect } from 'react';
import { fmtClock, fmtFocus } from '../../shared/format';
import { PlayIcon } from '../../shared/icons';
import { useTimer } from './timerStore';

// focus: what is picked on the page ({ categoryId, categoryName, taskName, planId }) or null.
export function TimerCard({ focus }) {
  const timer = useTimer((s) => s.timer);
  const { start, togglePause, cancel } = useTimer.getState();
  const total = timer.unitMinutes * 60 * 1000;

  useEffect(() => {
    document.title = timer.running ? `${timer.paused ? '已暫停 ' : ''}${fmtClock(timer.remainingMs)} · ${timer.label}` : 'Control';
  }, [timer]);

  return (
    <div className="card timer-card">
      <div id="timer-idle" hidden={timer.running}>
        <div className="idle-main">
          {focus ? (
            <p className="focus-task" id="focus-task">
              當前選定任務：{fmtFocus(focus)}
            </p>
          ) : (
            <p className="muted">選一個類，或點選下方的空心方塊</p>
          )}
          <div className="clock dim" id="idle-clock">
            {fmtClock(total)}
          </div>
        </div>
        <button className="btn" id="start-btn" disabled={!focus} onClick={() => start(focus)}>
          <PlayIcon />
          開始計時
        </button>
      </div>
      <div id="timer-running" className={timer.paused ? 'paused' : undefined} hidden={!timer.running}>
        {timer.running && (
          <>
            <p className="focus-task" id="running-task">
              當前選定任務：{fmtFocus(timer)}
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
