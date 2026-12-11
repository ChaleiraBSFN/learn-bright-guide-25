import { useCallback, useEffect, useState } from "react";
import {
  ROUTINE_EVENT,
  loadLog,
  loadRoutine,
  routineStreak,
  saveRoutine,
  studiedToday,
  isStudyDay,
  type RoutineSessionLog,
  type StudyRoutine,
} from "@/lib/studyRoutine";

export function useStudyRoutine() {
  const [routine, setRoutine] = useState<StudyRoutine | null>(() => loadRoutine());
  const [log, setLog] = useState<RoutineSessionLog[]>(() => loadLog());

  useEffect(() => {
    const sync = () => {
      setRoutine(loadRoutine());
      setLog(loadLog());
    };
    window.addEventListener(ROUTINE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ROUTINE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((r: StudyRoutine | null) => saveRoutine(r), []);

  const totalMinutes = log.reduce((s, l) => s + l.minutes, 0);
  const totalXp = log.reduce((s, l) => s + l.xp, 0);

  return {
    routine,
    log,
    update,
    streak: routineStreak(routine, log),
    doneToday: studiedToday(log),
    todayIsStudyDay: isStudyDay(routine),
    totalMinutes,
    totalXp,
  };
}
