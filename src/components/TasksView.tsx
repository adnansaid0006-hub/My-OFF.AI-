import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Menu,
  Plus,
  Trash2,
} from 'lucide-react';
import { Task, TaskFilter, TaskPriority } from '../types/assistant';

interface TasksViewProps {
  tasks: Task[];
  onAddTask: (draft: { title: string; priority: TaskPriority; dueDate: string | null }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onOpenMobileMenu: () => void;
}

const FILTERS: TaskFilter[] = ['All', 'Pending', 'Completed'];
const PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  High: 'text-rose-300',
  Medium: 'text-amber-300',
  Low: 'text-sky-300',
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDueMeta(dueDate: string | null, completed: boolean): { label: string; isOverdue: boolean } | null {
  if (!dueDate) return null;
  const today = getTodayIso();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`;

  if (dueDate === today) return { label: 'Due today', isOverdue: false };
  if (dueDate === tomorrow) return { label: 'Due tomorrow', isOverdue: false };
  if (dueDate < today && !completed) return { label: `Overdue · ${dueDate}`, isOverdue: true };
  return { label: `Due ${dueDate}`, isOverdue: false };
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onOpenMobileMenu,
}) => {
  const [filter, setFilter] = useState<TaskFilter>('All');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [dueDate, setDueDate] = useState('');

  const counts = useMemo(() => {
    const pending = tasks.filter((t) => !t.completed).length;
    const completed = tasks.length - pending;
    return { All: tasks.length, Pending: pending, Completed: completed };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const priorityRank: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };
    return tasks
      .filter((task) => {
        if (filter === 'Pending') return !task.completed;
        if (filter === 'Completed') return task.completed;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (priorityRank[a.priority] !== priorityRank[b.priority]) {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddTask({
      title: trimmed,
      priority,
      dueDate: dueDate || null,
    });
    setTitle('');
    setDueDate('');
    setPriority('Medium');
  };

  return (
    <div className="flex h-full flex-col bg-[#07090d]">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800/70 px-4 sm:px-6 bg-[#07090d]/80 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800/70"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-slate-100">
              Tasks & Reminders
            </h1>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {counts.Pending} pending · {counts.Completed} completed
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Quick Add Task Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#0d121a] p-4 ring-1 ring-slate-800/90 space-y-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to get done?"
                className="flex-1 rounded-xl bg-[#111824] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 ring-1 ring-slate-800 focus:outline-none focus:ring-teal-400/50"
              />
              <button
                type="submit"
                disabled={!title.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-teal-400 to-sky-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:brightness-110 transition-all disabled:opacity-40 disabled:hover:brightness-100"
              >
                <Plus className="h-4 w-4 stroke-[2.2]" />
                <span>Add Task</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">Priority</span>
                {PRIORITIES.map((p) => {
                  const active = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-teal-500/18 text-teal-200 ring-1 ring-teal-400/35'
                          : 'bg-slate-900 text-slate-400 ring-1 ring-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-400 sm:ml-auto">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                <span className="sr-only">Due date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-lg bg-[#111824] px-2.5 py-1 font-mono text-xs text-slate-200 ring-1 ring-slate-800 focus:outline-none focus:ring-teal-400/50 [color-scheme:dark]"
                />
              </label>
            </div>
          </form>

          {/* Filter Tabs */}
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Filter tasks">
              {FILTERS.map((item) => {
                const active = filter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(item)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-teal-500/16 text-teal-200 ring-1 ring-teal-400/30'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    {item}{' '}
                    <span className="ml-1 font-mono tabular-nums opacity-75">{counts[item]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task List */}
          {filteredTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 py-14 px-6 text-center">
              <CheckSquare className="h-8 w-8 text-slate-600 mb-3" />
              <p className="text-sm font-medium text-slate-300">
                {filter === 'Completed'
                  ? 'No completed tasks yet'
                  : filter === 'Pending'
                    ? 'All caught up'
                    : 'Your task list is empty'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                {filter === 'All'
                  ? 'Add a task above or say "Add task: Finish draft tomorrow" in Chat Assistant.'
                  : 'Switch filters to view other tasks.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/65 rounded-2xl bg-[#0d121a] ring-1 ring-slate-800/90 overflow-hidden">
              {filteredTasks.map((task) => {
                const dueMeta = getDueMeta(task.dueDate, task.completed);
                return (
                  <li
                    key={task.id}
                    className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-slate-800/30"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" as pending`
                          : `Mark "${task.title}" as completed`
                      }
                      aria-pressed={task.completed}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.completed
                          ? 'border-teal-400 bg-teal-400 text-slate-950'
                          : 'border-slate-600 bg-transparent hover:border-teal-400/70'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14.5px] leading-snug break-words ${
                          task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span
                          className={`font-medium ${
                            task.completed ? 'text-slate-500' : PRIORITY_TEXT_CLASS[task.priority]
                          }`}
                        >
                          {task.priority} priority
                        </span>
                        {dueMeta && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span
                              className={`font-mono tabular-nums ${
                                dueMeta.isOverdue ? 'text-rose-300 font-medium' : 'text-slate-400'
                              }`}
                            >
                              {dueMeta.label}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete task "${task.title}"`}
                      title="Delete task"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-rose-500/12 hover:text-rose-300 transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
