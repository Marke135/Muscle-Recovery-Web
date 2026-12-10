"use strict";

const STORAGE_KEY = "muscle-recovery.web.v1";
const MUSCLES = [
  { id: "chest", name: "Грудные мышцы", short: "ГР", views: ["front"] },
  { id: "front-delts", name: "Передние дельты", short: "ПД", views: ["front"] },
  { id: "side-delts", name: "Средние дельты", short: "СД", views: ["front", "back"] },
  { id: "rear-delts", name: "Задние дельты", short: "ЗД", views: ["back"] },
  { id: "biceps", name: "Бицепсы", short: "БЦ", views: ["front"] },
  { id: "triceps", name: "Трицепсы", short: "ТЦ", views: ["back"] },
  { id: "forearms", name: "Предплечья", short: "ПР", views: ["front", "back"] },
  { id: "traps", name: "Трапеции", short: "ТР", views: ["back"] },
  { id: "lats", name: "Широчайшие мышцы спины", short: "ШР", views: ["back"] },
  { id: "rhomboids", name: "Ромбовидные мышцы", short: "РМ", views: ["back"] },
  { id: "abs", name: "Пресс", short: "ПР", views: ["front"] },
  { id: "obliques", name: "Косые мышцы живота", short: "КС", views: ["front", "back"] },
  { id: "spinal-erectors", name: "Разгибатели спины", short: "РС", views: ["back"] },
  { id: "quadriceps", name: "Квадрицепсы", short: "КВ", views: ["front"] },
  { id: "hamstrings", name: "Бицепс бедра", short: "ББ", views: ["back"] },
  { id: "glutes", name: "Ягодичные мышцы", short: "ЯГ", views: ["back"] },
  { id: "calves", name: "Икры", short: "ИК", views: ["front", "back"] },
  { id: "adductors", name: "Приводящие мышцы бедра", short: "ПМ", views: ["front"] }
];

const POSITIONS = {
  front: {
    "front-delts": [[105, 91, 16, 13], [195, 91, 16, 13]],
    "side-delts": [[87, 94, 12, 14], [213, 94, 12, 14]],
    chest: [[125, 120, 23, 18], [175, 120, 23, 18]],
    biceps: [[82, 145, 11, 20], [218, 145, 11, 20]],
    forearms: [[70, 190, 9, 25], [230, 190, 9, 25]],
    abs: [[150, 166, 20, 32]],
    obliques: [[122, 166, 9, 25], [178, 166, 9, 25]],
    quadriceps: [[132, 255, 17, 39], [168, 255, 17, 39]],
    adductors: [[145, 252, 9, 33], [155, 252, 9, 33]],
    calves: [[132, 344, 11, 25], [168, 344, 11, 25]]
  },
  back: {
    traps: [[150, 99, 22, 16]],
    "rear-delts": [[105, 96, 15, 13], [195, 96, 15, 13]],
    "side-delts": [[87, 96, 11, 14], [213, 96, 11, 14]],
    triceps: [[82, 144, 11, 20], [218, 144, 11, 20]],
    forearms: [[70, 190, 9, 25], [230, 190, 9, 25]],
    rhomboids: [[150, 127, 20, 16]],
    lats: [[122, 151, 17, 26], [178, 151, 17, 26]],
    "spinal-erectors": [[150, 166, 10, 25]],
    obliques: [[121, 165, 8, 24], [179, 165, 8, 24]],
    glutes: [[150, 211, 27, 21]],
    hamstrings: [[132, 270, 16, 37], [168, 270, 16, 37]],
    calves: [[132, 344, 11, 25], [168, 344, 11, 25]]
  }
};

const defaultState = () => ({
  version: 1,
  workouts: [],
  connections: [],
  conversations: { trainer: [], analyst: [] },
  analyses: [],
  settings: {
    recoveryHours: 48,
    aiEnabled: false,
    activeConnectionId: "",
    trainerConnectionId: "",
    analystConnectionId: ""
  }
});

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!stored || stored.version !== 1) return defaultState();
    const fresh = defaultState();
    return {
      ...fresh,
      ...stored,
      workouts: Array.isArray(stored.workouts) ? stored.workouts : [],
      connections: Array.isArray(stored.connections) ? stored.connections : [],
      conversations: {
        trainer: Array.isArray(stored.conversations?.trainer) ? stored.conversations.trainer : [],
        analyst: Array.isArray(stored.conversations?.analyst) ? stored.conversations.analyst : []
      },
      analyses: Array.isArray(stored.analyses) ? stored.analyses : [],
      settings: { ...fresh.settings, ...(stored.settings || {}) }
    };
  } catch {
    return defaultState();
  }
}

let state = loadState();
let activeView = "home";
let bodyView = "front";
let editorView = "front";
let selectedMuscle = "";
let editorSelection = new Set();
let editingWorkoutId = "";
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let coachAgent = "trainer";
let generationController = null;
let generationAgent = "";
let notificationTimers = new Map();
let noticeTimer = 0;
const sessionKeys = new Map();
const byId = (id) => document.getElementById(id);

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showNotice(`Не удалось сохранить данные браузера: ${error.message}`, "error");
  }
}

function muscleById(id) {
  return MUSCLES.find((muscle) => muscle.id === id);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showNotice(message, type = "success") {
  const region = byId("notice-region");
  if (!region) return;
  region.innerHTML = `<div class="notice ${type}" role="status"><span>${escapeHtml(message)}</span><button aria-label="Закрыть уведомление">×</button></div>`;
  clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => { region.innerHTML = ""; }, 5500);
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDate(timestamp, options = {}) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", ...options
  }).format(new Date(timestamp));
}

function dateForInput(timestamp) {
  const date = new Date(timestamp);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function recoveryFor(muscleId, now = Date.now()) {
  const matching = state.workouts
    .filter((workout) => workout.muscles.includes(muscleId))
    .sort((a, b) => b.timestamp - a.timestamp);
  if (matching.length === 0) return { state: "unknown", endsAt: null, lastTrainedAt: null };
  const lastTrainedAt = matching[0].timestamp;
  const endsAt = lastTrainedAt + state.settings.recoveryHours * 60 * 60 * 1000;
  return { state: endsAt <= now ? "ready" : "recovering", endsAt, lastTrainedAt };
}

function statusLabel(status, now = Date.now()) {
  if (status.state === "unknown") return "Нет данных";
  if (status.state === "ready") return "Восстановилась по таймеру";
  return `Восстанавливается · ${formatRemaining(status.endsAt - now)}`;
}

function formatRemaining(milliseconds) {
  const minutes = Math.max(0, Math.ceil(milliseconds / 60_000));
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const remainder = minutes % 60;
  if (days) return `${days} д ${hours} ч`;
  if (hours) return `${hours} ч ${remainder} мин`;
  return `${remainder} мин`;
}

function workoutGroups(workout) {
  return workout.muscles.map((id) => muscleById(id)?.name).filter(Boolean).join(" · ");
}

function startOfWeek(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  result.setHours(0, 0, 0, 0);
  return result;
}

function sessionsInPeriod(start) {
  return state.workouts.filter((workout) => workout.timestamp >= start.getTime()).length;
}

function recoveryCssClass(status) {
  return status.state === "ready" ? "status-ready" : status.state === "recovering" ? "status-recovering" : "status-unknown";
}

function bodySvg(view, selected = new Set()) {
  const muscles = MUSCLES.filter((muscle) => muscle.views.includes(view)).map((muscle) => {
    const points = POSITIONS[view][muscle.id];
    const centerY = points.reduce((sum, point) => sum + point[1], 0) / points.length;
    const centerX = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    return { muscle, points, centerX, centerY };
  });
  let leftCount = 0;
  let rightCount = 0;
  const entries = muscles.map((entry) => {
    if (entry.centerX < 140) entry.side = "left";
    else if (entry.centerX > 160) entry.side = "right";
    else entry.side = leftCount <= rightCount ? "left" : "right";
    if (entry.side === "left") leftCount += 1;
    else rightCount += 1;
    return entry;
  });
  const leaders = ["left", "right"].flatMap((side) => {
    const sideEntries = entries.filter((entry) => entry.side === side)
      .sort((a, b) => a.centerY - b.centerY);
    return sideEntries.map((entry, index) => {
      const startY = sideEntries.length === 1
        ? 195
        : 24 + index * (342 / (sideEntries.length - 1));
      const point = entry.points.reduce((best, candidate) =>
        side === "left"
          ? candidate[0] < best[0] ? candidate : best
          : candidate[0] > best[0] ? candidate : best
      );
      const targetX = point[0] + 120;
      const targetY = point[1];
      const startX = side === "left" ? 172 : 368;
      const elbowX = side === "left" ? 185 : 355;
      const muscleId = escapeHtml(entry.muscle.id);
      const recovery = recoveryFor(entry.muscle.id);
      const stateClass = selected.has(entry.muscle.id) ? "status-selected" : recoveryCssClass(recovery);
      return {
        entry,
        startY,
        markup: `<path class="muscle-leader ${stateClass}" data-leader-muscle="${muscleId}" d="M ${startX} ${startY} L ${elbowX} ${startY} L ${targetX} ${targetY}"/>`
      };
    });
  });
  const base = `
    <g transform="translate(120 0)">
    <ellipse class="body-silhouette" cx="150" cy="33" rx="22" ry="27"/>
    <path class="body-silhouette" d="M137 57h26l7 18 27 7 19 18-13 34-12-5-7-28-13-7-2 64 18 39-12 21H125l-12-21 18-39-2-64-13 7-7 28-12 5-13-34 19-18 27-7z"/>
    <path class="body-silhouette" d="M101 101 77 113l-10 73 13 3 19-61 8-14zm98 0 24 12 10 73-13 3-19-61-8-14z"/>
    <path class="body-silhouette" d="m125 218 23 3-3 72-7 80h-17l2-79-13-52zm50 0-23 3 3 72 7 80h17l-2-79 13-52z"/>
    <path class="body-detail" d="M150 92v78m-28-3h56M123 208h54M150 222v55"/>
    <path class="body-detail" d="M150 60v16m-24 13 24 7 24-7"/>
    </g>
  `;
  const zones = entries.map(({ muscle, points }) => {
    const recovery = recoveryFor(muscle.id);
    const className = selected.has(muscle.id) ? "status-selected" : recoveryCssClass(recovery);
    return points.map(([cx, cy, rx, ry]) => `
      <g class="muscle-zone ${className}" data-muscle="${escapeHtml(muscle.id)}" role="button" tabindex="0" aria-label="${escapeHtml(muscle.name)}: ${escapeHtml(statusLabel(recovery))}">
        <ellipse cx="${cx + 120}" cy="${cy}" rx="${rx}" ry="${ry}"></ellipse>
        <title>${escapeHtml(muscle.name)} · ${escapeHtml(statusLabel(recovery))}</title>
      </g>`).join("");
  }).join("");
  const buttons = leaders.map(({ entry, startY }) => {
    const { muscle, side } = entry;
    const recovery = recoveryFor(muscle.id);
    const active = selected.has(muscle.id);
    const stateClass = active ? "status-selected" : recoveryCssClass(recovery);
    const status = escapeHtml(recovery.state === "unknown"
      ? "Нет данных"
      : recovery.state === "ready" ? "Готова" : formatRemaining(recovery.endsAt - Date.now()));
    const sideClass = side === "left" ? "muscle-choice-left" : "muscle-choice-right";
    return `<button type="button" class="muscle-choice ${sideClass} ${stateClass}${active ? " is-active" : ""}" data-muscle="${escapeHtml(muscle.id)}" aria-pressed="${active}" aria-label="${escapeHtml(muscle.name)}: ${status}" style="top:${(startY / 390) * 100}%"><span class="muscle-choice-name">${escapeHtml(muscle.name)}</span><span class="muscle-choice-state">${escapeHtml(recovery.state === "unknown" ? "Нет данных" : recovery.state === "ready" ? "Готова" : "Таймер")}</span></button>`;
  }).join("");
  return `<div class="map-stage">
    <svg viewBox="0 0 540 390" preserveAspectRatio="none" aria-label="Модель тела, вид ${view === "front" ? "спереди" : "сзади"}">
      <g class="leader-layer">${leaders.map((leader) => leader.markup).join("")}</g>
      ${base}
      <g>${zones}</g>
    </svg>
    <div class="muscle-choice-layer">${buttons}</div>
  </div>`;
}

function renderHomeMap() {
  byId("home-map").innerHTML = bodySvg(bodyView, selectedMuscle ? new Set([selectedMuscle]) : new Set());
  document.querySelectorAll("[data-body-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.bodyView === bodyView);
  });
}

function highlightMapMuscle(muscleId, highlighted) {
  if (!muscleId) return;
  document.querySelectorAll(`[data-muscle="${muscleId}"], [data-leader-muscle="${muscleId}"]`).forEach((element) => {
    element.classList.toggle("is-highlighted", highlighted || (!byId("workout-dialog").open && selectedMuscle === muscleId));
  });
}

function updateInspector(muscleId) {
  const muscle = muscleById(muscleId);
  if (!muscle) return;
  selectedMuscle = muscleId;
  const recovery = recoveryFor(muscleId);
  const dotClass = recovery.state === "ready" ? "green" : recovery.state === "recovering" ? "red" : "gray";
  const detail = recovery.lastTrainedAt
    ? `Последняя запись: ${escapeHtml(formatDate(recovery.lastTrainedAt))}. Таймер — ориентир, а не гарантия физиологической готовности.`
    : "Эта группа ещё не отмечалась в тренировках.";
  byId("muscle-inspector").innerHTML = `
    <span class="inspector-kicker">МЫШЕЧНАЯ ГРУППА</span>
    <h3>${escapeHtml(muscle.name)}</h3>
    <p class="muted">${detail}</p>
    <span class="inspector-state"><i class="legend-dot ${dotClass}"></i>${escapeHtml(statusLabel(recovery))}</span>`;
  renderHomeMap();
}

function renderHome() {
  const now = Date.now();
  const statuses = MUSCLES.map((muscle) => ({ muscle, recovery: recoveryFor(muscle.id, now) }));
  byId("recovering-count").textContent = String(statuses.filter((item) => item.recovery.state === "recovering").length);
  byId("ready-count").textContent = String(statuses.filter((item) => item.recovery.state === "ready").length);
  byId("week-count").textContent = String(sessionsInPeriod(startOfWeek(new Date(now))));
  byId("today-label").textContent = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long", day: "numeric", month: "long"
  }).format(new Date(now));
  byId("recovery-setting-note").textContent = `Настройка таймера: ${state.settings.recoveryHours} ч · ориентир`;

  const next = statuses
    .filter((item) => item.recovery.state === "recovering")
    .sort((a, b) => a.recovery.endsAt - b.recovery.endsAt)[0];
  if (!next) {
    byId("next-muscle").textContent = "Пока нет таймеров";
    byId("next-time").textContent = "Добавь тренировку, чтобы начать отсчёт.";
    byId("next-progress").style.width = "0%";
  } else {
    byId("next-muscle").textContent = next.muscle.name;
    byId("next-time").textContent = `Осталось ${formatRemaining(next.recovery.endsAt - now)}`;
    const duration = state.settings.recoveryHours * 3_600_000;
    const elapsed = now - next.recovery.lastTrainedAt;
    byId("next-progress").style.width = `${Math.max(0, Math.min(100, (elapsed / duration) * 100))}%`;
  }
  renderHomeMap();
}

function renderCalendar() {
  const monthTitle = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(calendarMonth);
  byId("calendar-month").textContent = monthTitle;
  const grid = byId("calendar-grid");
  const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const numberOfDays = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const previousMonthDays = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 0).getDate();
  const workoutDates = new Set(state.workouts.map((workout) => localDateKey(new Date(workout.timestamp))));
  const html = days.map((day) => `<span class="calendar-day weekday">${day}</span>`).join("");
  let cells = "";
  const count = Math.ceil((offset + numberOfDays) / 7) * 7;
  for (let index = 0; index < count; index += 1) {
    let dayNumber = index - offset + 1;
    let date;
    let otherMonth = false;
    if (dayNumber < 1) {
      dayNumber = previousMonthDays + dayNumber;
      date = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, dayNumber);
      otherMonth = true;
    } else if (dayNumber > numberOfDays) {
      date = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, dayNumber - numberOfDays);
      dayNumber -= numberOfDays;
      otherMonth = true;
    } else {
      date = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), dayNumber);
    }
    const classes = ["calendar-day"];
    if (otherMonth) classes.push("other-month");
    if (!otherMonth && localDateKey(date) === localDateKey(new Date())) classes.push("today");
    if (workoutDates.has(localDateKey(date))) classes.push("workout-day");
    cells += `<span class="${classes.join(" ")}" aria-label="${escapeHtml(date.toLocaleDateString("ru-RU"))}${workoutDates.has(localDateKey(date)) ? ", тренировка" : ""}">${dayNumber}</span>`;
  }
  grid.innerHTML = html + cells;
}

function renderHistory() {
  renderCalendar();
  const workouts = [...state.workouts].sort((a, b) => b.timestamp - a.timestamp);
  byId("history-total").textContent = String(workouts.length);
  const list = byId("workout-list");
  if (workouts.length === 0) {
    list.innerHTML = byId("empty-workouts-template").innerHTML;
    return;
  }
  list.innerHTML = workouts.map((workout) => `
    <article class="workout-row">
      <div class="workout-row-head">
        <time class="workout-date" datetime="${new Date(workout.timestamp).toISOString()}">${escapeHtml(formatDate(workout.timestamp))}</time>
        <div class="workout-actions">
          <button class="mini-button" data-edit-workout="${escapeHtml(workout.id)}" aria-label="Изменить тренировку">Изменить</button>
          <button class="mini-button delete" data-delete-workout="${escapeHtml(workout.id)}" aria-label="Удалить тренировку">Удалить</button>
        </div>
      </div>
      <div class="workout-groups">${escapeHtml(workoutGroups(workout))}</div>
    </article>`).join("");
}

function renderAnalytics() {
  const now = Date.now();
  byId("stats-week").textContent = String(sessionsInPeriod(startOfWeek(new Date(now))));
  byId("stats-month").textContent = String(sessionsInPeriod(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1)));
  byId("stats-total").textContent = String(state.workouts.length);
  byId("frequency-list").innerHTML = MUSCLES.map((muscle) => {
    const timestamps = state.workouts
      .filter((workout) => workout.muscles.includes(muscle.id))
      .map((workout) => workout.timestamp)
      .sort((a, b) => a - b);
    const intervals = timestamps.slice(1).map((timestamp, index) => (timestamp - timestamps[index]) / 3_600_000);
    const average = intervals.length ? `${intervals.reduce((sum, value) => sum + value, 0) / intervals.length}` : "";
    const recovery = recoveryFor(muscle.id, now);
    const intervalLabel = average ? `${Number(average).toFixed(1)} ч` : "Недостаточно данных";
    return `<tr><td>${escapeHtml(muscle.name)}</td><td class="table-count">${timestamps.length}</td><td>${intervalLabel}</td><td><span class="state-text ${recovery.state}">${escapeHtml(statusLabel(recovery, now))}</span></td></tr>`;
  }).join("");
}

function renderConnections() {
  const list = byId("connection-list");
  const activeId = state.settings.activeConnectionId;
  if (state.connections.length === 0) {
    list.innerHTML = `<p class="connection-empty">Нет подключений. Основные функции приложения работают без AI.</p>`;
  } else {
    list.innerHTML = state.connections.map((connection) => `
      <article class="connection-card ${activeId === connection.id ? "active" : ""}">
        <div class="connection-card-head">
          <div>
            <div class="connection-name">${escapeHtml(connection.name)}${activeId === connection.id ? " · основное" : ""}</div>
            <div class="connection-url">${escapeHtml(connection.url)}</div>
            <div class="connection-model">Модель: ${escapeHtml(connection.defaultModel)} · ключ ${sessionKeys.has(connection.id) ? "в памяти вкладки" : "не загружен"}</div>
          </div>
        </div>
        <div class="connection-buttons">
          ${activeId !== connection.id ? `<button class="mini-button" data-set-default="${escapeHtml(connection.id)}">Сделать основным</button>` : ""}
          <button class="mini-button" data-edit-connection="${escapeHtml(connection.id)}">Изменить</button>
          <button class="mini-button" data-test-connection="${escapeHtml(connection.id)}">Проверить</button>
          <button class="mini-button delete" data-delete-connection="${escapeHtml(connection.id)}">Удалить</button>
        </div>
      </article>`).join("");
  }
  for (const [selectId, settingKey] of [
    ["trainer-connection", "trainerConnectionId"],
    ["analyst-connection", "analystConnectionId"]
  ]) {
    const select = byId(selectId);
    const previousValue = state.settings[settingKey] || "";
    select.innerHTML = `<option value="">Использовать основное подключение</option>` +
      state.connections.map((connection) => `<option value="${escapeHtml(connection.id)}">${escapeHtml(connection.name)}</option>`).join("");
    select.value = state.connections.some((item) => item.id === previousValue) ? previousValue : "";
  }
  byId("ai-enabled").checked = Boolean(state.settings.aiEnabled);
}

function renderAll() {
  renderHome();
  renderHistory();
  renderAnalytics();
  renderConnections();
  byId("recovery-hours").value = String(state.settings.recoveryHours);
}

function switchView(view) {
  activeView = view;
  document.querySelectorAll(".view").forEach((section) => section.classList.toggle("active", section.id === `view-${view}`));
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  renderAll();
}

function renderMusclePicker() {
  byId("muscle-picker").innerHTML = MUSCLES.map((muscle) => `
    <label class="muscle-option">
      <input type="checkbox" data-muscle-check="${muscle.id}" ${editorSelection.has(muscle.id) ? "checked" : ""}>
      <span>${escapeHtml(muscle.name)}</span>
    </label>`).join("");
  byId("editor-map").innerHTML = bodySvg(editorView, editorSelection);
  document.querySelectorAll("[data-editor-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.editorView === editorView);
  });
}

function openWorkoutDialog(workout = null) {
  editingWorkoutId = workout?.id || "";
  editorSelection = new Set(workout?.muscles || []);
  editorView = "front";
  byId("workout-dialog-title").textContent = workout ? "Изменить тренировку" : "Добавить тренировку";
  byId("workout-datetime").value = dateForInput(workout?.timestamp || Date.now());
  byId("workout-error").textContent = "";
  renderMusclePicker();
  byId("workout-dialog").showModal();
}

function saveWorkout(event) {
  event.preventDefault();
  const timestamp = new Date(byId("workout-datetime").value).getTime();
  if (!Number.isFinite(timestamp)) {
    byId("workout-error").textContent = "Укажи корректные дату и время.";
    return;
  }
  if (editorSelection.size === 0) {
    byId("workout-error").textContent = "Выбери хотя бы одну мышечную группу.";
    return;
  }
  const workout = {
    id: editingWorkoutId || crypto.randomUUID(),
    timestamp,
    muscles: [...editorSelection]
  };
  const index = state.workouts.findIndex((item) => item.id === workout.id);
  if (index >= 0) state.workouts[index] = workout;
  else state.workouts.push(workout);
  persist();
  scheduleNotifications();
  byId("workout-dialog").close();
  renderAll();
  showNotice(index >= 0 ? "Тренировка обновлена." : "Тренировка сохранена.");
}

function deleteWorkout(id) {
  if (!window.confirm("Удалить эту тренировку?")) return;
  state.workouts = state.workouts.filter((workout) => workout.id !== id);
  persist();
  scheduleNotifications();
  renderAll();
  showNotice("Тренировка удалена.");
}

function openConnectionDialog(connection = null) {
  byId("connection-error").textContent = "";
  byId("connection-dialog-title").textContent = connection ? "Изменить подключение" : "Добавить подключение";
  byId("connection-name").value = connection?.name || "";
  byId("connection-url").value = connection?.url || "";
  byId("connection-key").value = "";
  byId("connection-key").placeholder = connection && !sessionKeys.has(connection.id)
    ? "Введите ключ снова — он не хранится после перезагрузки"
    : "Ключ останется только в памяти вкладки";
  byId("connection-model").value = connection?.defaultModel || "";
  byId("trainer-model").value = connection?.trainerModel || "";
  byId("analyst-model").value = connection?.analystModel || "";
  byId("connection-form").dataset.connectionId = connection?.id || "";
  byId("connection-form").dataset.activate = connection ? "false" : "true";
  byId("connection-dialog").showModal();
}

function saveConnection(event) {
  event.preventDefault();
  const form = byId("connection-form");
  const editingId = form.dataset.connectionId;
  const name = byId("connection-name").value.trim();
  const url = byId("connection-url").value.trim();
  const model = byId("connection-model").value.trim();
  if (!/^https?:\/\//i.test(url)) {
    byId("connection-error").textContent = "URL должен начинаться с https:// или http://.";
    return;
  }
  if (!name || !model) {
    byId("connection-error").textContent = "Заполни название подключения и модель.";
    return;
  }
  const id = editingId || crypto.randomUUID();
  const old = state.connections.find((connection) => connection.id === id);
  const connection = {
    id,
    name,
    url,
    defaultModel: model,
    trainerModel: byId("trainer-model").value.trim(),
    analystModel: byId("analyst-model").value.trim()
  };
  const key = byId("connection-key").value;
  if (key) sessionKeys.set(id, key);
  const index = state.connections.findIndex((item) => item.id === id);
  if (index >= 0) state.connections[index] = connection;
  else state.connections.push(connection);
  if ((!state.settings.activeConnectionId && form.dataset.activate === "true") || !old) {
    if (form.dataset.activate === "true") state.settings.activeConnectionId = id;
  }
  persist();
  byId("connection-dialog").close();
  renderConnections();
  showNotice("AI-подключение сохранено.");
}

function deleteConnection(id) {
  if (!window.confirm("Удалить это AI-подключение?")) return;
  state.connections = state.connections.filter((connection) => connection.id !== id);
  sessionKeys.delete(id);
  if (state.settings.activeConnectionId === id) state.settings.activeConnectionId = "";
  if (state.settings.trainerConnectionId === id) state.settings.trainerConnectionId = "";
  if (state.settings.analystConnectionId === id) state.settings.analystConnectionId = "";
  persist();
  renderConnections();
  showNotice("Подключение удалено.");
}

function selectedConnection(agent) {
  const requested = agent === "trainer" ? state.settings.trainerConnectionId : state.settings.analystConnectionId;
  const id = requested || state.settings.activeConnectionId;
  return state.connections.find((connection) => connection.id === id) || null;
}

async function postChatCompletion(
  connection,
  messages,
  signal,
  testMode = false,
  modelName = connection.defaultModel,
  keyOverride = null
) {
  const key = keyOverride ?? sessionKeys.get(connection.id) ?? "";
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (key) headers.Authorization = `Bearer ${key}`;
  let response;
  try {
    response = await fetch(connection.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: modelName,
        messages,
        temperature: testMode ? 0 : 0.6,
        ...(testMode ? { max_tokens: 8 } : {})
      }),
      signal
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(`Не удалось обратиться к endpoint. Проверь URL, доступность сервера и CORS. Детали: ${error.message}`);
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 450);
    throw new Error(`API вернул HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  const payload = await response.json();
  if (testMode) return "Подключение отвечает успешно.";
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Сервер ответил без текста. Проверь формат OpenAI Chat Completions.");
  }
  return content.trim();
}

async function testConnection(connection, draftKey = "") {
  try {
    const response = await postChatCompletion(connection, [
      { role: "user", content: "Reply with OK." }
    ], undefined, true, connection.defaultModel, draftKey || null);
    showNotice(response, "success");
  } catch (error) {
    showNotice(error.message, "error");
  }
}

function snapshotForAi() {
  const now = Date.now();
  const statuses = MUSCLES.map((muscle) => {
    const recovery = recoveryFor(muscle.id, now);
    return {
      muscle: muscle.name,
      state: recovery.state,
      lastTrainedAt: recovery.lastTrainedAt,
      expectedTimerEnd: recovery.endsAt
    };
  });
  const frequencies = MUSCLES.map((muscle) => {
    const timestamps = state.workouts.filter((workout) => workout.muscles.includes(muscle.id))
      .map((workout) => workout.timestamp).sort((a, b) => a - b);
    const intervals = timestamps.slice(1).map((timestamp, index) => (timestamp - timestamps[index]) / 3_600_000);
    return {
      muscle: muscle.name,
      sessions: timestamps.length,
      averageIntervalHours: intervals.length
        ? Number((intervals.reduce((sum, value) => sum + value, 0) / intervals.length).toFixed(1))
        : null
    };
  });
  return {
    generatedAt: now,
    recoveryHoursSetting: state.settings.recoveryHours,
    statistics: {
      weekCount: sessionsInPeriod(startOfWeek(new Date(now))),
      monthCount: sessionsInPeriod(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1)),
      allTimeCount: state.workouts.length,
      frequencyByMuscle: frequencies
    },
    recoveryStatus: statuses,
    workoutHistory: [...state.workouts]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 100)
      .map((workout) => ({
        timestamp: workout.timestamp,
        muscles: workout.muscles.map((id) => muscleById(id)?.name).filter(Boolean)
      })),
    previousAnalyses: state.analyses.slice(-5)
  };
}

function systemPrompt(agent, snapshot) {
  if (agent === "analyst") {
    return `Ты — женщина-аналитик тренировочных данных. Не веди общий small talk: изучай только переданный контекст и ответы пользователя. Числа бери исключительно из JSON; не выдумывай статистику. Если данных о целях или самочувствии не хватает, задай один самый полезный уточняющий вопрос, дождись ответа и продолжи. Когда информации достаточно, выдай структурированный отчёт: общая оценка, восстановление, распределение нагрузки, закономерности, рекомендации, ближайший план. Разделяй факты и предположения. Не ставь медицинских диагнозов и не считай таймер гарантией физиологического восстановления. Общайся профессионально и спокойно.\n\nКонтекст приложения (реальные локальные данные):\n${JSON.stringify(snapshot)}`;
  }
  return `Ты — Алина, дружелюбный и компетентный виртуальный персональный тренер с женской личностью. Отвечай естественно, спокойно и мотивирующе, без чрезмерного давления. Помогай с планами, упражнениями, техникой, мышцами и восстановлением. Используй контекст приложения, но не выдумывай показатели. Не ставь диагнозов; при боли или травме советуй обратиться к врачу. Таймер не гарантирует физиологическую готовность.\n\nДоступный локальный контекст:\n${JSON.stringify(snapshot)}`;
}

function renderMessages(agent) {
  const container = byId("chat-messages");
  const messages = state.conversations[agent] || [];
  if (!messages.length) {
    container.innerHTML = `<div class="chat-empty">${agent === "trainer"
      ? "Привет! Я помогу с планом, упражнениями и восстановлением. Что обсудим?"
      : "Нажми «Начать анализ», чтобы изучить фактическую историю тренировок."}</div>`;
  } else {
    container.innerHTML = messages.map((message, index) => `
      <article class="chat-message ${message.role === "user" ? "user" : "assistant"}" data-message-index="${index}">
        <div>${escapeHtml(message.content)}</div>
        ${message.role === "assistant" ? `<button class="copy-answer" data-copy-message="${index}">Копировать ответ</button>` : ""}
      </article>`).join("");
  }
  if (generationController && generationAgent === agent) {
    container.insertAdjacentHTML("beforeend", `<div class="typing-indicator"><i class="spinner"></i><span>Формирую ответ…</span></div>`);
  }
  container.scrollTop = container.scrollHeight;
}

function switchAgent(agent) {
  if (generationController) return;
  coachAgent = agent;
  document.querySelectorAll(".agent-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.agent === agent));
  byId("coach-agent-label").textContent = agent === "trainer" ? "AI Personal Trainer" : "AI Workout Analyst";
  byId("analyst-banner").hidden = agent !== "analyst";
  byId("chat-input").placeholder = agent === "trainer" ? "Спроси о тренировках или восстановлении…" : "Ответь аналитику или задай вопрос…";
  renderMessages(agent);
  updateSendButton();
}

function updateSendButton() {
  byId("send-message").disabled = !state.settings.aiEnabled || !byId("chat-input").value.trim() || Boolean(generationController);
}

function setChatStatus(message, isError = false) {
  const status = byId("chat-status");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function saveConversationMessage(agent, role, content) {
  state.conversations[agent].push({ role, content, timestamp: Date.now() });
  state.conversations[agent] = state.conversations[agent].slice(-100);
  persist();
}

async function sendMessage(text, isAnalysis = false) {
  const prompt = text.trim();
  if (!prompt || generationController) return;
  if (!state.settings.aiEnabled) {
    setChatStatus("AI Coach выключен. Включи его в настройках.", true);
    return;
  }
  const connection = selectedConnection(coachAgent);
  if (!connection) {
    setChatStatus("Сначала выбери AI-подключение в настройках.", true);
    return;
  }
  saveConversationMessage(coachAgent, "user", prompt);
  const agent = coachAgent;
  const snapshot = snapshotForAi();
  const history = state.conversations[agent].slice(-24).map(({ role, content }) => ({ role, content }));
  const messages = [
    { role: "system", content: systemPrompt(agent, snapshot) },
    ...history
  ];
  generationController = new AbortController();
  generationAgent = agent;
  const modelName = agent === "trainer"
    ? connection.trainerModel || connection.defaultModel
    : connection.analystModel || connection.defaultModel;
  byId("chat-input").value = "";
  setChatStatus(isAnalysis ? "Сбор статистики → анализ тренировок → формирование ответа" : "");
  byId("stop-generation").hidden = false;
  updateSendButton();
  renderMessages(agent);
  try {
    const answer = await postChatCompletion(connection, messages, generationController.signal, false, modelName);
    saveConversationMessage(agent, "assistant", answer);
    if (agent === "analyst" && answer.toLowerCase().includes("общая оценка") && answer.toLowerCase().includes("рекомендац")) {
      state.analyses.push(answer);
      state.analyses = state.analyses.slice(-10);
      persist();
    }
    setChatStatus(isAnalysis ? "Анализ завершён." : "");
  } catch (error) {
    if (error.name === "AbortError") setChatStatus("Генерация остановлена.");
    else setChatStatus(error.message, true);
  } finally {
    generationController = null;
    generationAgent = "";
    byId("stop-generation").hidden = true;
    updateSendButton();
    renderMessages(agent);
  }
}

function openCoach(agent = "trainer") {
  byId("coach-dialog").showModal();
  switchAgent(agent);
  setChatStatus("");
}

function closeCoach() {
  byId("coach-dialog").close();
}

function scheduleNotifications() {
  for (const timer of notificationTimers.values()) window.clearTimeout(timer);
  notificationTimers.clear();
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = Date.now();
  for (const muscle of MUSCLES) {
    const recovery = recoveryFor(muscle.id, now);
    if (recovery.state !== "recovering") continue;
    const timer = window.setTimeout(() => {
      const current = recoveryFor(muscle.id);
      if (current.state === "ready") {
        new Notification("Таймер восстановления завершён", {
          body: `${muscle.name}: установленное время таймера истекло.`,
          tag: `recovery-${muscle.id}`
        });
        renderAll();
      }
    }, Math.max(0, recovery.endsAt - now));
    notificationTimers.set(muscle.id, timer);
  }
}

function exportData() {
  const content = JSON.stringify({
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    workouts: state.workouts,
    settings: { recoveryHours: state.settings.recoveryHours, aiEnabled: state.settings.aiEnabled },
    conversations: state.conversations,
    analyses: state.analyses
  }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "muscle-recovery-backup.json";
  link.click();
  URL.revokeObjectURL(url);
  showNotice("Резервная копия скачана. API-ключи в неё не входят.");
}

async function importData(file) {
  try {
    const imported = JSON.parse(await file.text());
    if (imported.formatVersion !== 1 || !Array.isArray(imported.workouts)) {
      throw new Error("Неподдерживаемый формат резервной копии.");
    }
    const validIds = new Set(MUSCLES.map((muscle) => muscle.id));
    const workouts = imported.workouts.map((workout) => {
      if (!Number.isFinite(workout.timestamp) || workout.timestamp <= 0 ||
          !Array.isArray(workout.muscles) || !workout.muscles.length ||
          workout.muscles.some((id) => !validIds.has(id))) {
        throw new Error("В резервной копии найдена некорректная тренировка.");
      }
      return {
        id: typeof workout.id === "string" ? workout.id : crypto.randomUUID(),
        timestamp: workout.timestamp,
        muscles: [...new Set(workout.muscles)]
      };
    });
    state.workouts.push(...workouts);
    if (imported.settings && Number.isInteger(imported.settings.recoveryHours) &&
        imported.settings.recoveryHours >= 1 && imported.settings.recoveryHours <= 336) {
      state.settings.recoveryHours = imported.settings.recoveryHours;
    }
    if (typeof imported.settings?.aiEnabled === "boolean") {
      state.settings.aiEnabled = imported.settings.aiEnabled;
    }
    for (const agent of ["trainer", "analyst"]) {
      if (Array.isArray(imported.conversations?.[agent])) {
        state.conversations[agent].push(...imported.conversations[agent].filter(
          (message) => ["user", "assistant"].includes(message.role) && typeof message.content === "string"
        ));
        state.conversations[agent] = state.conversations[agent].slice(-100);
      }
    }
    if (Array.isArray(imported.analyses)) state.analyses.push(...imported.analyses.filter((item) => typeof item === "string"));
    persist();
    renderAll();
    scheduleNotifications();
    showNotice(`Импортировано тренировок: ${workouts.length}.`);
  } catch (error) {
    showNotice(`Импорт не выполнен: ${error.message}`, "error");
  } finally {
    byId("import-file").value = "";
  }
}

function handleClick(event) {
  const target = event.target.closest("button, [data-muscle]");
  if (!target) return;
  if (target.matches(".nav-link")) return switchView(target.dataset.view);
  if (target.matches(".add-workout")) return openWorkoutDialog();
  if (target.matches(".open-coach") || target.id === "open-coach") return openCoach("trainer");
  if (target.matches(".open-analyst")) return openCoach("analyst");
  if (target.matches("[data-body-view]")) {
    bodyView = target.dataset.bodyView;
    renderHomeMap();
    return;
  }

  if (target.matches("[data-editor-view]")) {
    editorView = target.dataset.editorView;
    renderMusclePicker();
    return;
  }
  if (target.dataset.muscle) {
    if (byId("workout-dialog").open) {
      if (editorSelection.has(target.dataset.muscle)) editorSelection.delete(target.dataset.muscle);
      else editorSelection.add(target.dataset.muscle);
      renderMusclePicker();
    } else {
      updateInspector(target.dataset.muscle);
    }
    return;
  }
  if (target.matches(".close-dialog")) return byId("workout-dialog").close();
  if (target.matches(".close-connection")) return byId("connection-dialog").close();
  if (target.matches(".close-coach")) return closeCoach();
  if (target.matches(".new-chat")) {
    if (window.confirm("Очистить текущий разговор этого агента?")) {
      state.conversations[coachAgent] = [];
      persist();
      renderMessages(coachAgent);
      setChatStatus("Разговор очищен.");
    }
    return;
  }
  if (target.matches("#calendar-prev")) {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
    renderCalendar();
    return;
  }
  if (target.matches("#calendar-next")) {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
    renderCalendar();
    return;
  }
  if (target.dataset.editWorkout) {
    const workout = state.workouts.find((item) => item.id === target.dataset.editWorkout);
    if (workout) openWorkoutDialog(workout);
    return;
  }
  if (target.dataset.deleteWorkout) return deleteWorkout(target.dataset.deleteWorkout);
  if (target.matches("#save-recovery")) {
    const hours = Number(byId("recovery-hours").value);
    if (!Number.isInteger(hours) || hours < 1 || hours > 336) return showNotice("Укажи значение от 1 до 336 часов.", "error");
    state.settings.recoveryHours = hours;
    persist();
    scheduleNotifications();
    renderAll();
    return showNotice("Настройка таймера сохранена.");
  }
  if (target.matches("#enable-notifications")) {
    if (!("Notification" in window)) return showNotice("Этот браузер не поддерживает уведомления.", "error");
    Notification.requestPermission().then((permission) => {
      if (permission === "granted") {
        scheduleNotifications();
        showNotice("Уведомления разрешены. Они работают, пока вкладка открыта.");
      } else {
        showNotice("Разрешение не выдано. Измени его в настройках браузера.", "error");
      }
    }).catch((error) => showNotice(`Не удалось запросить разрешение: ${error.message}`, "error"));
    return;
  }
  if (target.matches("#add-connection")) return openConnectionDialog();
  if (target.dataset.editConnection) {
    const connection = state.connections.find((item) => item.id === target.dataset.editConnection);
    if (connection) openConnectionDialog(connection);
    return;
  }
  if (target.dataset.deleteConnection) return deleteConnection(target.dataset.deleteConnection);
  if (target.dataset.setDefault) {
    state.settings.activeConnectionId = target.dataset.setDefault;
    persist();
    renderConnections();
    return showNotice("Основное AI-подключение выбрано.");
  }
  if (target.dataset.testConnection) {
    const connection = state.connections.find((item) => item.id === target.dataset.testConnection);
    if (connection) void testConnection(connection);
    return;
  }
  if (target.matches(".test-connection")) {
    const key = byId("connection-key").value;
    const draftId = byId("connection-form").dataset.connectionId || "connection-test";
    const connection = {
      id: draftId,
      name: byId("connection-name").value.trim() || "Проверка",
      url: byId("connection-url").value.trim(),
      defaultModel: byId("connection-model").value.trim()
    };
    if (!/^https?:\/\//i.test(connection.url) || !connection.defaultModel) {
      byId("connection-error").textContent = "Укажи полный URL и модель перед проверкой.";
    } else {
      byId("connection-error").textContent = "";
      void testConnection(connection, key);
    }
    return;
  }
  if (target.matches("#export-data")) return exportData();
  if (target.matches("#import-data")) return byId("import-file").click();
  if (target.matches("#reset-data")) {
    if (!window.confirm("Удалить все тренировки, чаты и отчёты с этого устройства?")) return;
    state.workouts = [];
    state.conversations = { trainer: [], analyst: [] };
    state.analyses = [];
    persist();
    scheduleNotifications();
    renderAll();
    return showNotice("Локальная история удалена.");
  }
  if (target.matches("[data-agent]")) return switchAgent(target.dataset.agent);
  if (target.matches("#start-analysis")) {
    return void sendMessage(
      "Проанализируй мою тренировочную активность по переданной статистике. Если для безопасного и качественного вывода не хватает важных сведений о самочувствии или целях, задай сначала один наиболее полезный уточняющий вопрос. Не выдумывай показатели.",
      true
    );
  }
  if (target.matches("#send-message")) return void sendMessage(byId("chat-input").value);
  if (target.matches("#stop-generation")) {
    generationController?.abort();
    return;
  }
  if (target.matches("[data-copy-message]")) {
    const message = state.conversations[coachAgent][Number(target.dataset.copyMessage)];
    if (!message) return;
    navigator.clipboard?.writeText(message.content)
      .then(() => showNotice("Ответ скопирован."))
      .catch(() => showNotice("Браузер не разрешил доступ к буферу обмена.", "error"));
  }
}

function handleMapPointer(event, highlighted) {
  const target = event.target.closest(".map-stage [data-muscle]");
  if (!target) return;
  const related = event.relatedTarget?.closest?.(".map-stage [data-muscle]");
  if (related?.dataset.muscle === target.dataset.muscle) return;
  highlightMapMuscle(target.dataset.muscle, highlighted);
}

function handleChange(event) {
  const target = event.target;
  if (target.matches("[data-muscle-check]")) {
    if (target.checked) editorSelection.add(target.dataset.muscleCheck);
    else editorSelection.delete(target.dataset.muscleCheck);
    byId("editor-map").innerHTML = bodySvg(editorView, editorSelection);
    return;
  }
  if (target.matches("#ai-enabled")) {
    state.settings.aiEnabled = target.checked;
    persist();
    updateSendButton();
    showNotice(target.checked ? "AI Coach включён." : "AI Coach выключен.");
    return;
  }
  if (target.matches("#trainer-connection, #analyst-connection")) {
    const setting = target.id === "trainer-connection" ? "trainerConnectionId" : "analystConnectionId";
    state.settings[setting] = target.value;
    persist();
    showNotice("Подключение агента сохранено.");
    return;
  }
  if (target.matches("#import-file") && target.files?.[0]) void importData(target.files[0]);
}

function handleKeydown(event) {
  if (event.target.matches("[data-muscle]") && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    event.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
  if (event.target.matches("#chat-input") && event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    void sendMessage(event.target.value);
  }
  if (event.key === "Escape") {
    byId("workout-dialog").close();
    byId("connection-dialog").close();
    if (byId("coach-dialog").open) closeCoach();
  }
}

function initialize() {
  document.addEventListener("click", handleClick);
  document.addEventListener("pointerover", (event) => handleMapPointer(event, true));
  document.addEventListener("pointerout", (event) => handleMapPointer(event, false));
  document.addEventListener("focusin", (event) => handleMapPointer({ target: event.target, relatedTarget: null }, true));
  document.addEventListener("focusout", (event) => handleMapPointer({ target: event.target, relatedTarget: event.relatedTarget }, false));
  document.addEventListener("change", handleChange);
  document.addEventListener("keydown", handleKeydown);
  byId("workout-form").addEventListener("submit", saveWorkout);
  byId("connection-form").addEventListener("submit", saveConnection);
  byId("chat-input").addEventListener("input", updateSendButton);
  renderAll();
  scheduleNotifications();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Service worker registration failed:", error));
  }
  window.setInterval(() => {
    if (!document.hidden) {
      renderHome();
      if (activeView === "analytics") renderAnalytics();
    }
  }, 15_000);
}

initialize();
