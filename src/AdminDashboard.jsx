import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from './supabaseClient';

const PAGE_SIZE = 50;

export const AdminDashboard = ({ userRole, onObserveRoom }) => {
  const isSuper = userRole === 'admin';
  const [activeTab, setActiveTab] = useState(isSuper ? 'users' : 'subscriptions');

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-gray-200 shadow-sm w-fit flex-wrap">
        {isSuper && (
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            ⚙️ Тренеры и ученики
          </button>
        )}
        <button
          onClick={() => setActiveTab('subscriptions')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            activeTab === 'subscriptions'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          💳 Абонементы
        </button>
        {isSuper && (
          <button
            onClick={() => setActiveTab('salary')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'salary'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            💰 Зарплата
          </button>
        )}
        {isSuper && (
          <button
            onClick={() => setActiveTab('finance')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'finance'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            📊 Финансы
          </button>
        )}
        {isSuper && (
          <button
            onClick={() => setActiveTab('admins')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'admins'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            🛡️ Админы
          </button>
        )}
      </div>

      {isSuper && activeTab === 'users' && <UsersTab onObserveRoom={onObserveRoom} />}
      {activeTab === 'subscriptions' && <SubscriptionsTab />}
      {isSuper && activeTab === 'salary' && <SalaryTab />}
      {isSuper && activeTab === 'finance' && <FinanceTab />}
      {isSuper && activeTab === 'admins' && <AdminsTab />}
    </div>
  );
};

/* ============================================================
   Вспомогательный компонент: пагинация
   ============================================================ */
const Pagination = ({ page, totalPages, onChange, total }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 mt-4 text-xs">
      <span className="text-gray-500">
        Всего: <strong className="text-gray-800">{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold disabled:opacity-40 cursor-pointer"
        >
          ← Назад
        </button>
        <span className="font-semibold text-gray-700 px-2">
          {page} / {totalPages}
        </span>
        <button
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold disabled:opacity-40 cursor-pointer"
        >
          Вперёд →
        </button>
      </div>
    </div>
  );
};

/* ============================================================
   Вкладка 1: Пользователи (с пагинацией)
   ============================================================ */
const UsersTab = ({ onObserveRoom }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [deletingUserId, setDeletingUserId] = useState(null);

  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [fetchingUsers, setFetchingUsers] = useState(true);

  const [activeLessons, setActiveLessons] = useState([]);
  const [fetchingLessons, setFetchingLessons] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchUsers = useCallback(async () => {
    setFetchingUsers(true);
    try {
      let query = supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      const q = searchDebounced.trim();
      if (q) {
        query = query.or(`email.ilike.%${q}%,name.ilike.%${q}%`);
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data, error, count } = await query.range(from, to);

      if (error) throw error;
      setUsers(data || []);
      setTotalUsers(count || 0);
    } catch (err) {
      console.error('Не удалось загрузить пользователей:', err);
    } finally {
      setFetchingUsers(false);
    }
  }, [page, searchDebounced]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const fetchActiveLessons = useCallback(async () => {
    try {
      const cutoff = new Date(Date.now() - 70000).toISOString();
      const { data: presence, error: presenceError } = await supabase
        .from('lesson_presence')
        .select('lesson_id, teacher_id, last_seen_at')
        .gte('last_seen_at', cutoff)
        .order('last_seen_at', { ascending: false });

      if (presenceError) throw presenceError;

      const rawIds = (presence || []).map((i) => i.lesson_id);
      const teacherIds = (presence || []).map((i) => i.teacher_id);
      const allIds = [...new Set([...rawIds, ...teacherIds])];

      if (allIds.length === 0) {
        setActiveLessons([]);
        return;
      }

      const [{ data: profiles }, { data: groups }] = await Promise.all([
        supabase.from('profiles').select('id, name, email, role').in('id', allIds),
        // Прямое чтение groups не отдаёт админу чужие группы, поэтому через функцию
        supabase.rpc('finance_groups').in('id', rawIds),
      ]);

      const profileById = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
      const groupById = Object.fromEntries((groups || []).map((g) => [g.id, g]));

      setActiveLessons(
        (presence || [])
          .map((item) => {
            const group = groupById[item.lesson_id];
            return {
              ...item,
              isGroup: !!group,
              group,
              student: group ? null : profileById[item.lesson_id],
              teacher: profileById[item.teacher_id],
            };
          })
          .filter((i) => i.isGroup || i.student)
      );
    } catch (err) {
      console.error('Не удалось загрузить активные уроки:', err);
      setActiveLessons([]);
    } finally {
      setFetchingLessons(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveLessons();

    const channel = supabase
      .channel('admin-presence')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lesson_presence' },
        () => {
          fetchActiveLessons();
        }
      )
      .subscribe();

    const safetyInterval = window.setInterval(fetchActiveLessons, 30000);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(safetyInterval);
    };
  }, [fetchActiveLessons]);

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const { error: rpcError } = await supabase.rpc('create_user_by_admin', {
        target_email: email,
        target_password: 'beechess123',
        target_role: 'teacher',
      });
      if (rpcError) throw rpcError;

      setMessage(`Тренер создан! Email: ${email}, пароль: beechess123`);
      setEmail('');
      fetchUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId, userEmail) => {
    if (deletingUserId === userId) return;
    if (!window.confirm(`Удалить пользователя ${userEmail} безвозвратно?`)) return;
    setDeletingUserId(userId);
    setMessage(null);
    setError(null);
    try {
      const { error: deleteError } = await supabase.rpc('delete_user_by_admin', {
        target_user_id: userId,
      });
      if (deleteError) throw deleteError;
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setTotalUsers((t) => Math.max(0, t - 1));
      setMessage(`Пользователь ${userEmail} удалён из системы.`);
    } catch (err) {
      console.error('Ошибка удаления:', err);
      setError('Не удалось удалить: ' + err.message);
    } finally {
      setDeletingUserId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">🟢 Активные уроки</h3>
            <p className="text-xs text-gray-400 mt-1">
              Режим наблюдателя: без права делать ходы и управлять уроком
            </p>
          </div>
          <button
            type="button"
            onClick={fetchActiveLessons}
            className="text-xs text-blue-600 hover:underline cursor-pointer font-medium"
          >
            Обновить
          </button>
        </div>

        {fetchingLessons ? (
          <div className="text-xs text-gray-400 py-5 text-center">Проверяем активные комнаты...</div>
        ) : activeLessons.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-6 text-center text-xs text-gray-500">
            Сейчас нет активных уроков
          </div>
        ) : (
          <div className="space-y-2">
            {activeLessons.map((item) => (
              <div
                key={item.lesson_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">
                    {item.isGroup
                      ? `👥 Группа: ${item.group?.name || '—'} · тренер ${
                          item.teacher?.name || item.teacher?.email || '—'
                        }`
                      : `${item.teacher?.name || item.teacher?.email || 'Тренер'} → ${
                          item.student?.name || item.student?.email || 'Ученик'
                        }`}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    {item.isGroup ? 'Групповой урок идёт' : 'Урок идёт'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onObserveRoom?.(
                      item.isGroup
                        ? {
                            id: item.group.id,
                            name: item.group.name,
                            isGroup: true,
                            teacher: item.teacher,
                          }
                        : item.student
                    )
                  }
                  className="shrink-0 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-purple-700 cursor-pointer"
                >
                  👁 Наблюдать
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Добавить тренера</h3>

        {message && <div className="mb-4 p-3 bg-green-50 text-green-700 text-xs rounded-lg">{message}</div>}
        {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg">{error}</div>}

        <form onSubmit={handleCreateTeacher} className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-700 mb-1">Email тренера</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              required
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Пароль по умолчанию: <span className="font-semibold text-gray-600">beechess123</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="py-2 px-5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm cursor-pointer disabled:opacity-50 h-[38px]"
          >
            {loading ? 'Создание...' : 'Добавить тренера'}
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <h3 className="text-lg font-bold text-gray-900">Пользователи системы</h3>
          <button
            onClick={() => fetchUsers()}
            className="text-xs text-blue-600 hover:underline cursor-pointer font-medium"
          >
            Обновить список
          </button>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по email или имени…"
          className="w-full mb-4 px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-500"
        />

        {fetchingUsers ? (
          <div className="text-xs text-gray-400 py-4 text-center">Загрузка пользователей...</div>
        ) : users.length === 0 ? (
          <div className="text-xs text-gray-400 py-4 text-center">
            {searchDebounced ? 'Ничего не найдено' : 'Пользователей пока нет'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400">
                    <th className="py-2.5 px-3 font-medium">Email</th>
                    <th className="py-2.5 px-3 font-medium">Роль</th>
                    <th className="py-2.5 px-3 font-medium">Создан</th>
                    <th className="py-2.5 px-3 font-medium text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-gray-700">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3 font-medium text-gray-900">{u.email}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] ${
                            u.role === 'admin'
                              ? 'bg-purple-50 text-purple-700'
                              : u.role === 'crm_admin'
                              ? 'bg-emerald-50 text-emerald-700'
                              : u.role === 'teacher'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-gray-400">
                        {new Date(u.created_at).toLocaleString('ru-RU')}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            disabled={deletingUserId === u.id}
                            onClick={() => handleDeleteUser(u.id, u.email)}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 font-medium rounded transition cursor-pointer disabled:opacity-40"
                          >
                            {deletingUserId === u.id ? 'Удаление...' : 'Удалить'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={setPage}
              total={totalUsers}
            />
          </>
        )}
      </div>
    </div>
  );
};
/* ============================================================
   Вкладка 2: Абонементы (с пагинацией)
   ============================================================ */
const SubscriptionsTab = () => {
  const [allStudents, setAllStudents] = useState([]);
  const [subsByStudent, setSubsByStudent] = useState({});
  // Снимок балансов на момент загрузки — по нему идёт сортировка,
  // чтобы строка не «убегала» из-под курсора после нажатия +1 / −1.
  const [sortSnapshot, setSortSnapshot] = useState({});
  // Тренеры каждого ученика: { studentId: ['Имя основного', 'Имя другого'] }
  const [teachersByStudent, setTeachersByStudent] = useState({});
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [fetching, setFetching] = useState(true);
  const [busyStudentId, setBusyStudentId] = useState(null);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  // Загружает все строки запроса порциями (у Supabase лимит 1000 строк за раз)
  const fetchAllRows = async (buildQuery) => {
    const CHUNK = 1000;
    let all = [];
    for (let from = 0; ; from += CHUNK) {
      const { data, error } = await buildQuery().range(from, from + CHUNK - 1);
      if (error) throw error;
      all = all.concat(data || []);
      if (!data || data.length < CHUNK) break;
    }
    return all;
  };

  const fetchData = useCallback(async () => {
    setFetching(true);
    try {
      const q = searchDebounced.trim();

      const studentsData = await fetchAllRows(() => {
        let query = supabase
          .from('profiles')
          .select('id, email, name, role, created_at, owner_teacher_id')
          .eq('role', 'student')
          .order('created_at', { ascending: false });
        if (q) {
          query = query.or(`email.ilike.%${q}%,name.ilike.%${q}%`);
        }
        return query;
      });

      const subsData = await fetchAllRows(() =>
        supabase
          .from('subscriptions')
          .select('student_id, balance')
          .order('student_id', { ascending: true })
      );

      const map = {};
      subsData.forEach((s) => {
        map[s.student_id] = s.balance;
      });

      // --- Тренеры учеников ---
      // Если что-то из этого не удалось загрузить (например, нет прав),
      // просто пропускаем: основной список от этого не ломается.
      const safeFetchAll = async (buildQuery) => {
        try {
          return await fetchAllRows(buildQuery);
        } catch (e) {
          console.warn('Не удалось загрузить данные о тренерах:', e);
          return [];
        }
      };

      const [staffRows, groupRows, memberRows, lessonRows] = await Promise.all([
        safeFetchAll(() =>
          supabase
            .from('profiles')
            .select('id, name, email')
            .in('role', ['teacher', 'admin', 'crm_admin'])
            .order('id', { ascending: true })
        ),
        safeFetchAll(() =>
          supabase.from('groups').select('id, teacher_id').order('id', { ascending: true })
        ),
        safeFetchAll(() =>
          supabase
            .from('group_members')
            .select('group_id, student_id')
            .order('group_id', { ascending: true })
            .order('student_id', { ascending: true })
        ),
        safeFetchAll(() =>
          supabase
            .from('crm_lessons')
            .select('id, teacher_id, student_ids')
            .order('id', { ascending: true })
        ),
      ]);

      const staffName = {};
      staffRows.forEach((t) => {
        staffName[t.id] = t.name || t.email || 'Без имени';
      });
      const groupTeacher = {};
      groupRows.forEach((g) => {
        groupTeacher[g.id] = g.teacher_id;
      });

      // Для каждого ученика собираем набор id тренеров (основной — первым)
      const teacherIdsByStudent = {};
      const addTeacher = (studentId, teacherId) => {
        if (!studentId || !teacherId) return;
        if (!teacherIdsByStudent[studentId]) teacherIdsByStudent[studentId] = new Set();
        teacherIdsByStudent[studentId].add(teacherId);
      };

      studentsData.forEach((st) => addTeacher(st.id, st.owner_teacher_id));
      memberRows.forEach((m) => addTeacher(m.student_id, groupTeacher[m.group_id]));
      lessonRows.forEach((l) =>
        (l.student_ids || []).forEach((sid) => addTeacher(sid, l.teacher_id))
      );

      const teachersMap = {};
      studentsData.forEach((st) => {
        const ids = [...(teacherIdsByStudent[st.id] || [])];
        teachersMap[st.id] = ids.map((tid) => staffName[tid]).filter(Boolean);
      });

      setAllStudents(studentsData);
      setSubsByStudent(map);
      setSortSnapshot(map);
      setTeachersByStudent(teachersMap);
    } catch (err) {
      console.error('Ошибка загрузки абонементов:', err);
      setError(err.message);
    } finally {
      setFetching(false);
    }
  }, [searchDebounced]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const adjust = async (studentId, delta, reason = 'Ручная корректировка') => {
    setBusyStudentId(studentId);
    setMessage(null);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('adjust_subscription', {
        p_student_id: studentId,
        p_delta: delta,
        p_reason: reason,
        p_lesson_id: null,
      });
      if (rpcError) throw rpcError;

      const newBalance = data?.balance ?? (subsByStudent[studentId] || 0) + delta;
      setSubsByStudent((prev) => ({ ...prev, [studentId]: newBalance }));
      setMessage(`Баланс обновлён: ${delta > 0 ? '+' : ''}${delta}`);
      setTimeout(() => setMessage(null), 2500);
    } catch (err) {
      console.error('Ошибка изменения абонемента:', err);
      setError(err.message);
    } finally {
      setBusyStudentId(null);
    }
  };

  const openHistory = async (student) => {
    setHistoryStudent(student);
    setHistoryLoading(true);
    setHistoryRows([]);
    try {
      const { data, error } = await supabase
        .from('subscription_transactions')
        .select('id, delta, reason, created_at, lesson_id')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      setHistoryRows(data || []);
    } catch (err) {
      console.error('Ошибка истории:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const askCustomAmount = (student) => {
    const input = window.prompt(
      `Сколько занятий добавить/списать для ${student.name || student.email}?\nВведите положительное число для добавления, отрицательное — для списания.`
    );
    if (!input) return;
    const delta = parseInt(input, 10);
    if (!Number.isFinite(delta) || delta === 0) {
      alert('Нужно ввести целое число, не равное нулю.');
      return;
    }
    const reason = delta > 0 ? 'Ручное пополнение' : 'Ручное списание';
    adjust(student.id, delta, reason);
  };

  // От меньшего баланса к большему: долги → 0 → остальные.
  // При равном балансе — по имени (или email).
  const sortedStudents = useMemo(() => {
    return [...allStudents].sort((x, y) => {
      const bx = sortSnapshot[x.id] ?? 0;
      const by = sortSnapshot[y.id] ?? 0;
      if (bx !== by) return bx - by;
      return (x.name || x.email || '').localeCompare(y.name || y.email || '', 'ru');
    });
  }, [allStudents, sortSnapshot]);

  const totalStudents = sortedStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalStudents / PAGE_SIZE));
  const students = sortedStudents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">💳 Абонементы учеников</h3>
            <p className="text-xs text-gray-400 mt-1">
              Баланс — количество оставшихся занятий. Может быть отрицательным (в долг). Список отсортирован по возрастанию баланса; порядок обновляется при нажатии «Обновить».
            </p>
          </div>
          <button
            onClick={fetchData}
            className="text-xs text-blue-600 hover:underline cursor-pointer font-medium self-start sm:self-auto"
          >
            Обновить
          </button>
        </div>

        {message && <div className="mb-3 p-2 bg-green-50 text-green-700 text-xs rounded-lg">{message}</div>}
        {error && <div className="mb-3 p-2 bg-red-50 text-red-600 text-xs rounded-lg">{error}</div>}

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по имени или email…"
          className="w-full mb-4 px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-500"
        />

        {fetching ? (
          <div className="text-xs text-gray-400 py-6 text-center">Загрузка…</div>
        ) : students.length === 0 ? (
          <div className="text-xs text-gray-400 py-6 text-center">
            {searchDebounced ? 'Ничего не найдено' : 'Учеников пока нет'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400">
                    <th className="py-2.5 px-3 font-medium">Ученик</th>
                    <th className="py-2.5 px-3 font-medium w-24 text-center">Баланс</th>
                    <th className="py-2.5 px-3 font-medium text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-gray-700">
                  {students.map((s) => {
                    const balance = subsByStudent[s.id] ?? 0;
                    const busy = busyStudentId === s.id;
                    const isNegative = balance < 0;
                    return (
                      <tr key={s.id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-3">
                          <div className="font-medium text-gray-900">{s.name || '—'}</div>
                          <div className="text-[11px] text-gray-400">{s.email}</div>
                          <div className="text-[11px] mt-0.5">
                            {teachersByStudent[s.id]?.length ? (
                              <span className="text-purple-600 font-medium">
                                🎓 {teachersByStudent[s.id].join(', ')}
                              </span>
                            ) : (
                              <span className="text-gray-300">🎓 тренер не назначен</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-block min-w-[42px] px-2 py-1 rounded-lg font-bold text-sm ${
                              isNegative
                                ? 'bg-red-50 text-red-600'
                                : balance === 0
                                ? 'bg-slate-100 text-slate-500'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {balance}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              disabled={busy}
                              onClick={() => adjust(s.id, 1, 'Ручное пополнение')}
                              className="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded font-bold disabled:opacity-40 cursor-pointer"
                              title="Добавить 1 занятие"
                            >
                              +1
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => adjust(s.id, 8, 'Пополнение абонемента (8 занятий)')}
                              className="px-2 py-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-200 rounded font-bold disabled:opacity-40 cursor-pointer"
                              title="Добавить 8 занятий"
                            >
                              +8
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => adjust(s.id, -1, 'Ручное списание')}
                              className="px-2 py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded font-bold disabled:opacity-40 cursor-pointer"
                              title="Списать 1 занятие"
                            >
                              −1
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => askCustomAmount(s)}
                              className="px-2 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded font-semibold disabled:opacity-40 cursor-pointer"
                              title="Другая сумма"
                            >
                              ±N
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => openHistory(s)}
                              className="px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded font-semibold disabled:opacity-40 cursor-pointer"
                              title="История операций"
                            >
                              📜
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              onChange={setPage}
              total={totalStudents}
            />
          </>
        )}
      </div>

      {historyStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-gray-200 shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">История абонемента</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {historyStudent.name || '—'} · {historyStudent.email}
                </p>
              </div>
              <button
                onClick={() => setHistoryStudent(null)}
                className="text-gray-400 hover:text-gray-700 text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            {historyLoading ? (
              <div className="text-xs text-gray-400 py-6 text-center">Загрузка…</div>
            ) : historyRows.length === 0 ? (
              <div className="text-xs text-gray-400 py-6 text-center">Операций пока нет</div>
            ) : (
              <div className="space-y-1.5">
                {historyRows.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-slate-100 bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gray-800 truncate">
                        {r.reason}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(r.created_at).toLocaleString('ru-RU')}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-bold ${
                        r.delta > 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {r.delta > 0 ? '+' : ''}
                      {r.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setHistoryStudent(null)}
              className="mt-4 w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm cursor-pointer"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================
   Вкладка 3: Зарплата тренеров (ОБНОВЛЕНА)
   ============================================================ */
const SalaryTab = () => {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const [dateFrom, setDateFrom] = useState(() => {
    const d = firstDay;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [dateTo, setDateTo] = useState(() => {
    const d = lastDay;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [teacherFilter, setTeacherFilter] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const fetchTeachers = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, name, email')
      .eq('role', 'teacher')
      .order('name');
    setTeachers(data || []);
  }, []);

  const fetchEarnings = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const fromIso = new Date(dateFrom + 'T00:00:00').toISOString();
      const toIso = new Date(dateTo + 'T23:59:59').toISOString();

      let query = supabase
        .from('teacher_earnings')
        .select('id, teacher_id, lesson_id, amount, duration_min, student_count, is_group, lesson_date')
        .gte('lesson_date', fromIso)
        .lte('lesson_date', toIso)
        .order('lesson_date', { ascending: false });

      if (teacherFilter) {
        query = query.eq('teacher_id', teacherFilter);
      }

      const { data: earningsData, error: earnErr } = await query;
      if (earnErr) throw earnErr;

      if (!earningsData || earningsData.length === 0) {
        setEarnings([]);
        return;
      }

      // Подтягиваем данные об уроках
      const lessonIds = [...new Set(earningsData.map((e) => e.lesson_id))];
      const { data: lessonsData, error: lesErr } = await supabase
        .from('crm_lessons')
        .select('id, starts_at, group_id, student_ids')
        .in('id', lessonIds);

      if (lesErr) throw lesErr;

      const lessonsMap = Object.fromEntries((lessonsData || []).map((l) => [l.id, l]));

      // Названия групп
      const groupIds = [...new Set((lessonsData || []).map((l) => l.group_id).filter(Boolean))];
      let groupsMap = {};
      if (groupIds.length > 0) {
        const { data: groupsData } = await supabase
          .from('groups')
          .select('id, name')
          .in('id', groupIds);
        groupsMap = Object.fromEntries((groupsData || []).map((g) => [g.id, g.name]));
      }

      // Имена учеников (только для индивидуальных)
      const studentIds = [
        ...new Set(
          (lessonsData || [])
            .filter((l) => l.student_ids && l.student_ids.length > 0)
            .flatMap((l) => l.student_ids)
        ),
      ];
      let profilesMap = {};
      if (studentIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, name, email')
          .in('id', studentIds);
        profilesMap = Object.fromEntries(
          (profilesData || []).map((p) => [p.id, p.name || p.email])
        );
      }

      // Собираем всё вместе
      const enrichedEarnings = earningsData.map((e) => {
        const lesson = lessonsMap[e.lesson_id] || {};
        let who = '—';

        if (e.is_group) {
          // Если есть название группы, пишем его, иначе просто "Группа"
          if (lesson.group_id && groupsMap[lesson.group_id]) {
            who = `👥 ${groupsMap[lesson.group_id]}`;
          } else {
            who = '👥 Группа';
          }
        } else {
          const firstStudentId = lesson.student_ids?.[0];
          who = firstStudentId ? `👤 ${profilesMap[firstStudentId] || 'Ученик'}` : '👤 Ученик';
        }

        return {
          ...e,
          lesson_time: lesson.starts_at,
          who,
        };
      });

      setEarnings(enrichedEarnings);
    } catch (err) {
      console.error('Ошибка загрузки зарплаты:', err);
      setError(err.message);
    } finally {
      setFetching(false);
    }
  }, [dateFrom, dateTo, teacherFilter]);

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  useEffect(() => {
    fetchEarnings();
  }, [fetchEarnings]);

  const handleRecalculate = async () => {
    if (
      !window.confirm(
        'Пересчитать все уже проведённые уроки?\n\nБудут добавлены записи только для уроков, у которых их ещё нет.'
      )
    )
      return;
    setRecalculating(true);
    setMessage(null);
    setError(null);
    try {
      const { data, error } = await supabase.rpc('recalculate_all_earnings');
      if (error) throw error;
      setMessage(`Добавлено записей: ${data || 0}`);
      await fetchEarnings();
    } catch (err) {
      setError(err.message);
    } finally {
      setRecalculating(false);
    }
  };

  const teacherMap = useMemo(() => {
    const m = {};
    teachers.forEach((t) => (m[t.id] = t));
    return m;
  }, [teachers]);

  const total = useMemo(
    () => earnings.reduce((sum, e) => sum + (e.amount || 0), 0),
    [earnings]
  );

  const byTeacher = useMemo(() => {
    const m = {};
    earnings.forEach((e) => {
      if (!m[e.teacher_id]) {
        m[e.teacher_id] = { total: 0, count: 0 };
      }
      m[e.teacher_id].total += e.amount || 0;
      m[e.teacher_id].count += 1;
    });
    return m;
  }, [earnings]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">💰 Зарплата тренеров</h3>
            <p className="text-xs text-gray-400 mt-1">
              Период — по дате урока. Считается по фактически пришедшим ученикам.
            </p>
          </div>
          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="text-xs px-3 py-1.5 bg-amber-100 text-amber-800 hover:bg-amber-200 rounded-lg font-bold disabled:opacity-50 cursor-pointer"
          >
            {recalculating ? 'Пересчёт...' : '🔄 Пересчитать всё'}
          </button>
        </div>

        {message && (
          <div className="mb-3 p-2 bg-green-50 text-green-700 text-xs rounded-lg">{message}</div>
        )}
        {error && (
          <div className="mb-3 p-2 bg-red-50 text-red-600 text-xs rounded-lg">{error}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">С даты</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">По дату</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Тренер</label>
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white cursor-pointer"
            >
              <option value="">Все тренеры</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.email}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-amber-700 uppercase tracking-wide">
              Итого за период
            </div>
            <div className="text-2xl font-black text-amber-900 mt-1">
              {total.toLocaleString('ru-RU')} ₸
            </div>
          </div>
          <div className="text-right text-xs text-amber-700">
            Уроков: <strong>{earnings.length}</strong>
          </div>
        </div>

        {Object.keys(byTeacher).length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="text-xs font-bold text-gray-700 uppercase tracking-wide">
              По тренерам
            </div>
            {Object.entries(byTeacher).map(([tid, info]) => {
              const t = teacherMap[tid];
              return (
                <div
                  key={tid}
                  className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl border border-slate-100"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-gray-900 truncate">
                      {t?.name || t?.email || 'Тренер'}
                    </div>
                    <div className="text-[11px] text-gray-400">
                      Уроков: {info.count}
                    </div>
                  </div>
                  <div className="text-base font-black text-emerald-700 shrink-0">
                    {info.total.toLocaleString('ru-RU')} ₸
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <h3 className="text-base font-bold text-gray-900 mb-4">Детализация</h3>

        {fetching ? (
          <div className="text-xs text-gray-400 py-6 text-center">Загрузка…</div>
        ) : earnings.length === 0 ? (
          <div className="text-xs text-gray-400 py-6 text-center">
            За выбранный период начислений нет
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400">
                  <th className="py-2.5 px-3 font-medium">Дата</th>
                  <th className="py-2.5 px-3 font-medium">Время</th>
                  <th className="py-2.5 px-3 font-medium">Тренер</th>
                  <th className="py-2.5 px-3 font-medium">С кем</th>
                  <th className="py-2.5 px-3 font-medium text-center">Длит.</th>
                  <th className="py-2.5 px-3 font-medium text-center">Уч.</th>
                  <th className="py-2.5 px-3 font-medium text-center">Тип</th>
                  <th className="py-2.5 px-3 font-medium text-right">Сумма</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-gray-700">
                {earnings.map((e) => {
                  const t = teacherMap[e.teacher_id];
                  const timeString = e.lesson_time
                    ? new Date(e.lesson_time).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  return (
                    <tr key={e.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3 text-gray-500 font-mono text-[11px]">
                        {new Date(e.lesson_date).toLocaleDateString('ru-RU', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-3 text-gray-600 font-mono text-[11px] font-semibold">
                        {timeString}
                      </td>
                      <td className="py-3 px-3 font-medium text-gray-900 truncate max-w-[120px]" title={t?.name || t?.email}>
                        {t?.name || t?.email || '—'}
                      </td>
                      <td className="py-3 px-3 font-medium text-gray-900 truncate max-w-[150px]" title={e.who}>
                        {e.who}
                      </td>
                      <td className="py-3 px-3 text-center">{e.duration_min}м</td>
                      <td className="py-3 px-3 text-center">{e.student_count}</td>
                      <td className="py-3 px-3 text-center text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold uppercase ${
                            e.is_group
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {e.is_group ? 'Группа' : 'Индив.'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-700">
                        {e.amount.toLocaleString('ru-RU')} ₸
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
/* ============================================================
   Вкладка: Финансы (сколько можно забрать себе)
   ============================================================ */
// Владельцы: их уроки не попадают в долг по зарплате
const OWNER_EMAILS = ['magnuscarlsen@gmail.com'];

// Supabase отдаёт не больше 1000 строк за раз, поэтому читаем порциями
const loadAll = async (buildQuery) => {
  let all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await buildQuery().range(from, from + 999);
    if (error) throw error;
    all = all.concat(data || []);
    if (!data || data.length < 1000) return all;
  }
};

// Ставки как в функции calculate_lesson_payout в базе
const payout = (minutes, count) => {
  if (minutes <= 30) return 2000;
  if (count <= 2) return 3000;
  if (count === 3) return 3500;
  return 4000 + (count - 4) * 300;
};

const money = (n) => `${Math.round(n).toLocaleString('ru-RU')} ₸`;

const FinanceTab = () => {
  const [unpaidFrom, setUnpaidFrom] = useState(() => {
    const now = new Date();
    // 1-го числа по умолчанию считаем долг за прошлый месяц
    const month = now.getDate() === 1 ? now.getMonth() - 1 : now.getMonth();
    const d = new Date(now.getFullYear(), month, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setData(null);
      setError(null);
      try {
        const fromIso = new Date(unpaidFrom + 'T00:00:00').toISOString();
        const [allSubs, earnings, profiles, members, indLessons, groups] = await Promise.all([
          loadAll(() =>
            supabase.from('subscriptions').select('student_id, balance').order('student_id')
          ),
          loadAll(() =>
            supabase
              .from('teacher_earnings')
              .select('id, amount, teacher_id')
              .gte('lesson_date', fromIso)
              .order('id')
          ),
          loadAll(() => supabase.from('profiles').select('id, email, name, owner_teacher_id').order('id')),
          loadAll(() =>
            supabase.from('group_members').select('group_id, student_id').order('group_id').order('student_id')
          ),
          loadAll(() =>
            supabase
              .from('crm_lessons')
              .select('id, student_ids, starts_at, ends_at, teacher_id')
              .is('group_id', null)
              .eq('is_group', false)
              .order('starts_at')
              .order('id')
          ),
          // Через функцию: прямое чтение groups отдаёт админу только его собственные группы
          loadAll(() => supabase.rpc('finance_groups').order('id')),
        ]);
        if (cancelled) return;
        // Тестовые аккаунты (то же правило, что и в complete_lesson) не считаем
        const testIds = new Set(
          profiles.filter((p) => /^test[0-9]*@/i.test(p.email || '')).map((p) => p.id)
        );
        const subs = allSubs.filter((s) => !testIds.has(s.student_id));
        const profileById = Object.fromEntries(profiles.map((p) => [p.id, p]));
        const ownerIds = new Set(
          profiles.filter((p) => OWNER_EMAILS.includes((p.email || '').toLowerCase())).map((p) => p.id)
        );
        const nameOf = (id) => profileById[id]?.name || profileById[id]?.email || 'Ученик';
        const balance = Object.fromEntries(
          subs.map((x) => [x.student_id, Math.max(0, x.balance || 0)])
        );
        const rows = [];

        // Группы: идём по занятиям и смотрим, у скольких ещё есть остаток
        const counted = new Set();
        groups.forEach((g) => {
          const ids = members.filter((m) => m.group_id === g.id).map((m) => m.student_id);
          const lefts = [];
          ids.forEach((id) => {
            if (counted.has(id)) return;
            counted.add(id);
            if (balance[id] && !ownerIds.has(g.teacher_id)) lefts.push(balance[id]);
          });
          if (!lefts.length) return;
          const minutes = ids.length === 1 ? 30 : 45;
          let sum = 0;
          for (let i = 1; i <= Math.max(...lefts); i++) {
            const count = lefts.filter((left) => left >= i).length;
            // Пришёл один из группы: урок 30 минут
            sum += payout(count === 1 ? 30 : minutes, count);
          }
          rows.push({
            id: g.id,
            name: `👥 ${g.name}`,
            left: lefts.sort((x, y) => y - x).join(', '),
            sum,
          });
        });

        // Индивидуальные: остаток × ставка (длительность по последнему уроку)
        const last = {};
        indLessons.forEach((l) => {
          const minutes = Math.round((new Date(l.ends_at) - new Date(l.starts_at)) / 60000);
          (l.student_ids || []).forEach((id) => (last[id] = { minutes, teacher: l.teacher_id }));
        });
        Object.keys(balance).forEach((id) => {
          if (counted.has(id) || !balance[id]) return;
          const teacher = last[id]?.teacher || profileById[id]?.owner_teacher_id;
          if (ownerIds.has(teacher)) return;
          rows.push({
            id,
            name: `👤 ${nameOf(id)}`,
            left: balance[id],
            sum: balance[id] * payout(last[id]?.minutes || 45, 1),
          });
        });

        setData({
          rows,
          future: rows.reduce((total, r) => total + r.sum, 0),
          salary: earnings
            .filter((e) => !ownerIds.has(e.teacher_id))
            .reduce((total, e) => total + (e.amount || 0), 0),
        });
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };
    if (unpaidFrom) load();
    return () => {
      cancelled = true;
    };
  }, [unpaidFrom, reload]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-gray-900">📊 Сколько отложить тренерам</h3>
        <button
          onClick={() => setReload((n) => n + 1)}
          className="text-xs px-3 py-1.5 bg-teal-50 text-teal-800 hover:bg-teal-100 rounded-lg font-bold cursor-pointer"
        >
          Обновить
        </button>
      </div>

      <label className="block text-xs font-bold text-gray-700">
        Зарплата не выплачена за уроки начиная с
        <input
          type="date"
          value={unpaidFrom}
          onChange={(e) => setUnpaidFrom(e.target.value)}
          className="mt-1 block px-3 py-2 border border-gray-200 rounded-lg text-sm font-normal"
        />
      </label>

      {error && <div className="p-2 bg-red-50 text-red-600 text-xs rounded-lg">{error}</div>}

      {!data ? (
        !error && <div className="text-xs text-gray-400 py-4 text-center">Загрузка…</div>
      ) : (
        <div className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <span>За проведённые уроки (выплатить 1-го)</span>
            <b>{money(data.salary)}</b>
          </div>
          <div className="flex justify-between gap-3">
            <span>За оставшиеся занятия (отложить заранее)</span>
            <b>{money(data.future)}</b>
          </div>
          <div className="flex justify-between gap-3 border-t border-gray-200 pt-3 text-base">
            <span className="font-bold">Всего держать для тренеров</span>
            <b className="text-emerald-700">{money(data.salary + data.future)}</b>
          </div>
          <details className="text-xs text-gray-600">
            <summary className="cursor-pointer font-semibold">
              Из чего складываются оставшиеся
            </summary>
            {data.rows.map((r) => (
              <div key={r.id} className="flex justify-between gap-3 py-1">
                <span>
                  {r.name} (осталось: {r.left})
                </span>
                <span>{money(r.sum)}</span>
              </div>
            ))}
          </details>
        </div>
      )}
    </div>
  );
};

/* ============================================================
   Вкладка 4: Админы (только для суперадмина)
   ============================================================ */
const AdminsTab = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('beechess123');
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchAdmins = useCallback(async () => {
    setFetching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, name, role, created_at')
        .in('role', ['admin', 'crm_admin'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      setAdmins(data || []);
    } catch (err) {
      console.error('Ошибка загрузки админов:', err);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setCreating(true);
    setMessage(null);
    setError(null);
    try {
      const { error: rpcErr } = await supabase.rpc('create_user_by_admin', {
        target_email: email.trim(),
        target_password: password || 'beechess123',
        target_role: 'crm_admin',
      });
      if (rpcErr) throw rpcErr;
      setMessage(`Админ CRM создан: ${email} · пароль: ${password}`);
      setEmail('');
      setPassword('beechess123');
      await fetchAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleChangeRole = async (userId, newRole) => {
    const roleNames = {
      admin: 'админ',
      crm_admin: 'админ CRM',
      teacher: 'тренер',
      student: 'ученик',
    };
    if (!window.confirm(`Сменить роль на «${roleNames[newRole]}»?`)) return;
    setBusyId(userId);
    setMessage(null);
    setError(null);
    try {
      const { error: rpcErr } = await supabase.rpc('update_user_role', {
        target_user_id: userId,
        new_role: newRole,
      });
      if (rpcErr) throw rpcErr;
      setMessage(`Роль изменена на «${roleNames[newRole]}»`);
      await fetchAdmins();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (userId, userEmail) => {
    if (!window.confirm(`Удалить админа ${userEmail}? Действие необратимо.`)) return;
    setBusyId(userId);
    setMessage(null);
    setError(null);
    try {
      const { error: rpcErr } = await supabase.rpc('delete_user_by_admin', {
        target_user_id: userId,
      });
      if (rpcErr) throw rpcErr;
      setMessage(`Админ ${userEmail} удалён.`);
      setAdmins((prev) => prev.filter((a) => a.id !== userId));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Создать админа CRM</h3>
        <p className="text-xs text-gray-400 mb-4">
          Админ CRM видит только раздел «Абонементы» — может пополнять и списывать занятия.
          Доступа к тренерам, ученикам и расписанию у него нет.
        </p>

        {message && (
          <div className="mb-4 p-3 bg-green-50 text-green-700 text-xs rounded-lg">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-xs rounded-lg">{error}</div>
        )}

        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Пароль</label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="beechess123"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={creating || !email.trim()}
            className="py-2 px-5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg text-sm cursor-pointer disabled:opacity-50 h-[38px]"
          >
            {creating ? 'Создание...' : 'Создать админа'}
          </button>
        </form>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900">Список админов</h3>
          <button
            onClick={fetchAdmins}
            className="text-xs text-blue-600 hover:underline cursor-pointer font-medium"
          >
            Обновить
          </button>
        </div>

        {fetching ? (
          <div className="text-xs text-gray-400 py-4 text-center">Загрузка…</div>
        ) : admins.length === 0 ? (
          <div className="text-xs text-gray-400 py-4 text-center">Админов пока нет</div>
        ) : (
          <div className="space-y-2">
            {admins.map((a) => {
              const busy = busyId === a.id;
              const isSuper = a.role === 'admin';
              return (
                <div
                  key={a.id}
                  className={`flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between p-3 rounded-xl border ${
                    isSuper
                      ? 'bg-purple-50/50 border-purple-100'
                      : 'bg-emerald-50/40 border-emerald-100'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-gray-900 truncate">
                        {a.name || a.email}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          isSuper
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {isSuper ? 'админ' : 'админ CRM'}
                      </span>
                    </div>
                    {a.name && (
                      <div className="text-[11px] text-gray-400 mt-0.5 truncate">
                        {a.email}
                      </div>
                    )}
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      Создан: {new Date(a.created_at).toLocaleString('ru-RU')}
                    </div>
                  </div>

                  {!isSuper && (
                    <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
                      <button
                        disabled={busy}
                        onClick={() => handleChangeRole(a.id, 'teacher')}
                        className="px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-40 cursor-pointer"
                        title="Сменить на тренера"
                      >
                        → тренер
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleChangeRole(a.id, 'student')}
                        className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                        title="Сменить на ученика"
                      >
                        → ученик
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleDelete(a.id, a.email)}
                        className="px-2.5 py-1 text-xs font-bold rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                      >
                        Удалить
                      </button>
                    </div>
                  )}

                  {isSuper && (
                    <div className="text-[10px] text-purple-600 font-bold uppercase">
                      Суперадмин
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};