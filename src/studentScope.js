// studentScope.js
import { supabase } from './supabaseClient';

// Supabase отдаёт максимум 1000 строк за запрос — читаем порциями,
// иначе у тренера с большой историей уроков часть учеников «пропадала».
const fetchAllLessonStudentIds = async (teacherId) => {
  const CHUNK = 1000;
  const result = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await supabase
      .from('crm_lessons')
      .select('student_ids')
      .eq('teacher_id', teacherId)
      .order('id', { ascending: true })
      .range(from, from + CHUNK - 1);
    if (error || !data) break;
    result.push(...data);
    if (data.length < CHUNK) break;
  }
  return result;
};

export const fetchMyStudentIds = async (teacherId) => {
  if (!teacherId) return [];
  const ids = new Set();

  // Три независимых запроса — выполняем одновременно, а не по очереди
  const [{ data: owned }, lessons, { data: groups }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id')
      .eq('role', 'student')
      .eq('owner_teacher_id', teacherId),
    fetchAllLessonStudentIds(teacherId),
    supabase.from('groups').select('id').eq('teacher_id', teacherId),
  ]);

  (owned || []).forEach((s) => ids.add(s.id));
  (lessons || []).forEach((l) => (l.student_ids || []).forEach((id) => ids.add(id)));

  const gIds = (groups || []).map((g) => g.id);
  if (gIds.length) {
    const { data: members } = await supabase
      .from('group_members')
      .select('student_id')
      .in('group_id', gIds);
    (members || []).forEach((m) => ids.add(m.student_id));
  }

  return [...ids];
};
