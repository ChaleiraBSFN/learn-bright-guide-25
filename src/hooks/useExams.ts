import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { MAX_EXAMS, sortExams, type Exam, type ExamDraft } from "@/lib/examCalendar";

const GUEST_KEY = "lb_exams";
const COLUMNS = "id, subject, topics, exam_date, exam_time, kind, notes, lead_days, done_days, created_at";
// Tabela nova ainda fora dos tipos gerados.
const table = () => (supabase as any).from("exam_events");

function loadGuest(): Exam[] {
  try {
    const list = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
    return Array.isArray(list) ? list.filter((e) => e?.id && e.subject && e.exam_date) : [];
  } catch { return []; }
}
const saveGuest = (list: Exam[]) => localStorage.setItem(GUEST_KEY, JSON.stringify(list.slice(0, MAX_EXAMS)));
const fields = ({ subject, topics, exam_date, exam_time, kind, notes, lead_days, done_days = [] }: ExamDraft & { done_days?: string[] }) =>
  ({ subject, topics, exam_date, exam_time, kind, notes, lead_days, done_days });

let moving = false;

/** Provas da conta (no servidor) ou, sem login, só neste aparelho; ao entrar, elas vão para a conta. */
export function useExams() {
  const { user, loading: authLoading } = useAuth();
  const client = useQueryClient();
  const uid = user?.id ?? null;
  const key = ["exams", uid];

  const query = useQuery({
    queryKey: key,
    enabled: !authLoading,
    staleTime: 60_000,
    queryFn: async (): Promise<Exam[]> => {
      if (!uid) return loadGuest();
      const { data, error } = await table().select(COLUMNS).order("exam_date");
      if (error) throw error;
      return (data as Exam[]).map((e) => ({ ...e, exam_time: e.exam_time?.slice(0, 5) ?? null }));
    },
  });

  useEffect(() => {
    const local = uid ? loadGuest() : [];
    if (!local.length || moving) return;
    moving = true;
    void (async () => {
      const { error } = await table().insert(local.map(fields));
      if (!error) {
        localStorage.removeItem(GUEST_KEY);
        await client.invalidateQueries({ queryKey: ["exams", uid] });
      }
      moving = false;
    })();
  }, [uid, client]);

  const refresh = () => client.invalidateQueries({ queryKey: key });

  const save = async (draft: ExamDraft, id?: string) => {
    const old = id ? query.data?.find((e) => e.id === id) : undefined;
    // Mudou a data: os dias já marcados eram de outro plano.
    const done_days = old && old.exam_date === draft.exam_date ? old.done_days : [];
    if (!uid) {
      const list = loadGuest();
      const next: Exam = { ...fields({ ...draft, done_days }), id: id ?? crypto.randomUUID(), created_at: old?.created_at ?? new Date().toISOString() };
      saveGuest(id ? list.map((e) => (e.id === id ? next : e)) : [...list, next]);
    } else {
      const row = fields({ ...draft, done_days });
      const { error } = id ? await table().update(row).eq("id", id) : await table().insert(row);
      if (error) throw error;
    }
    await refresh();
  };

  const remove = async (id: string) => {
    if (!uid) saveGuest(loadGuest().filter((e) => e.id !== id));
    else {
      const { error } = await table().delete().eq("id", id);
      if (error) throw error;
    }
    await refresh();
  };

  const toggleDay = async (exam: Exam, day: string) => {
    const done_days = exam.done_days.includes(day) ? exam.done_days.filter((d) => d !== day) : [...exam.done_days, day];
    client.setQueryData<Exam[]>(key, (list) => list?.map((e) => (e.id === exam.id ? { ...e, done_days } : e)));
    if (!uid) saveGuest(loadGuest().map((e) => (e.id === exam.id ? { ...e, done_days } : e)));
    else {
      const { error } = await table().update({ done_days }).eq("id", exam.id);
      if (error) { await refresh(); throw error; }
    }
  };

  return { exams: sortExams(query.data ?? []), loading: authLoading || query.isLoading, failed: query.isError, retry: refresh, save, remove, toggleDay, signedIn: !!uid };
}
