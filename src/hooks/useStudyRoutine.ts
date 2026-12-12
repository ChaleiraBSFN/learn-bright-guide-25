import { useCallback, useEffect, useState } from "react";
import {
  ROUTINE_EVENT,
  loadLog,
  loadRoutine,
  routineStreakInfo,
  saveRoutine,
  studiedToday,
  isStudyDay,
  type RoutineSessionLog,
  type StudyRoutine,
} from "@/lib/studyRoutine";
import { missionXp } from "@/lib/missions";
import { useBuddys } from "@/hooks/useBuddys";
import { activePerks } from "@/lib/buddys";

export function useStudyRoutine() {
  const [routine, setRoutine] = useState<StudyRoutine | null>(() => loadRoutine());
  const [log, setLog] = useState<RoutineSessionLog[]>(() => loadLog());
  const { state: buddys } = useBuddys();
  const perks = activePerks(buddys);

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
  const totalXp = log.reduce((s, l) => s + l.xp, 0) + missionXp();
  const streakInfo = routineStreakInfo(routine, log, 1 + perks.extraShields);

  return {
    routine,
    log,
    update,
    streak: streakInfo.streak,
    shieldUsedThisWeek: streakInfo.shieldUsedThisWeek,
    shieldsLeft: streakInfo.shieldsLeft,
    shieldsPerWeek: streakInfo.shieldsPerWeek,
    perks,
    doneToday: studiedToday(log),
    todayIsStudyDay: isStudyDay(routine),
    totalMinutes,
    totalXp,
  };
}
