const STORAGE_KEY = "gym-tracker-v1";

function log(...args) {
  console.info("[gym-tracker]", ...args);
}

/** Calendar-day arithmetic (DST-safe). Avoid raw 24h millisecond offsets. */
function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

const SPLIT = [
  {
    name: "Push",
    focus: "Chest, shoulders, triceps",
    exercises: [
      { name: "Bench press", sets: 4, reps: 6 },
      { name: "Overhead press", sets: 3, reps: 8 },
      { name: "Incline dumbbell press", sets: 3, reps: 10 },
      { name: "Lateral raise", sets: 3, reps: 12 },
      { name: "Tricep pushdown", sets: 3, reps: 12 },
      { name: "Overhead tricep extension", sets: 3, reps: 12 },
    ],
  },
  {
    name: "Pull",
    focus: "Back, rear delts, biceps",
    exercises: [
      { name: "Deadlift", sets: 3, reps: 5 },
      { name: "Pull-up", sets: 3, reps: 8 },
      { name: "Seated cable row", sets: 3, reps: 10 },
      { name: "Face pull", sets: 3, reps: 15 },
      { name: "Dumbbell curl", sets: 3, reps: 10 },
      { name: "Hammer curl", sets: 3, reps: 12 },
    ],
  },
  {
    name: "Legs",
    focus: "Quads, hamstrings, glutes, calves",
    exercises: [
      { name: "Squat", sets: 4, reps: 6 },
      { name: "Romanian deadlift", sets: 3, reps: 8 },
      { name: "Leg press", sets: 3, reps: 10 },
      { name: "Walking lunge", sets: 3, reps: 10 },
      { name: "Lying leg curl", sets: 3, reps: 12 },
      { name: "Standing calf raise", sets: 4, reps: 12 },
    ],
  },
  {
    name: "Push",
    focus: "Chest, shoulders, triceps",
    exercises: [
      { name: "Incline bench press", sets: 4, reps: 8 },
      { name: "Dumbbell shoulder press", sets: 3, reps: 10 },
      { name: "Chest fly", sets: 3, reps: 12 },
      { name: "Cable lateral raise", sets: 3, reps: 15 },
      { name: "Dip", sets: 3, reps: 8 },
      { name: "Skull crusher", sets: 3, reps: 10 },
    ],
  },
  {
    name: "Pull",
    focus: "Back, rear delts, biceps",
    exercises: [
      { name: "Lat pulldown", sets: 4, reps: 8 },
      { name: "Barbell row", sets: 3, reps: 8 },
      { name: "Single-arm dumbbell row", sets: 3, reps: 10 },
      { name: "Rear delt fly", sets: 3, reps: 15 },
      { name: "EZ-bar curl", sets: 3, reps: 10 },
      { name: "Reverse curl", sets: 3, reps: 12 },
    ],
  },
  {
    name: "Legs",
    focus: "Quads, hamstrings, glutes, calves",
    exercises: [
      { name: "Front squat", sets: 4, reps: 8 },
      { name: "Hip thrust", sets: 3, reps: 10 },
      { name: "Bulgarian split squat", sets: 3, reps: 8 },
      { name: "Leg extension", sets: 3, reps: 12 },
      { name: "Seated leg curl", sets: 3, reps: 12 },
      { name: "Seated calf raise", sets: 4, reps: 12 },
    ],
  },
  {
    name: "Rest",
    focus: "Recover for next Push day",
    exercises: [],
  },
];

function splitFor(date) {
  return SPLIT[(date.getDay() + 6) % 7];
}

const daysEl = document.getElementById("days");
const statsEl = document.getElementById("stats");
const bodyWeightEl = document.getElementById("body-weight");
const weekTitleEl = document.getElementById("week-title");
const weekRangeEl = document.getElementById("week-range");
const dialog = document.getElementById("entry-dialog");
const form = document.getElementById("entry-form");
const dialogTitle = document.getElementById("dialog-title");
const dialogDay = document.getElementById("dialog-day");

let weekStart = startOfWeek(new Date());
let editing = null;
let data = load();

function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const weekday = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - weekday);
  return d;
}

function isoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatRange(start) {
  const end = addDays(start, 6);
  const opts = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
}

function weekDates(start) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      days: parsed.days || {},
      weights: parsed.weights || {},
    };
  } catch {
    return { days: {}, weights: {} };
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  log("saved", { days: Object.keys(data.days).length, weights: Object.keys(data.weights).length });
}

function weekWeight(weekKey) {
  const value = data.weights[weekKey];
  return value === undefined || value === null || value === "" ? null : Number(value);
}

function formatWeight(value) {
  return Number.isInteger(value) ? String(value) : String(value);
}

function formatDelta(current, previous) {
  if (current === null || previous === null) return null;
  const delta = Math.round((current - previous) * 10) / 10;
  if (delta === 0) return { text: "No change vs last week", className: "delta-flat" };
  const sign = delta > 0 ? "+" : "";
  return {
    text: `${sign}${formatWeight(delta)} kg vs last week`,
    className: delta > 0 ? "delta-up" : "delta-down",
  };
}

function saveWeekWeight(weekKey, weight) {
  data.weights[weekKey] = weight;
  save();
  log("week weight saved", { week: weekKey, weight });
  render();
}

function clearWeekWeight(weekKey) {
  delete data.weights[weekKey];
  save();
  log("week weight cleared", { week: weekKey });
  render();
}

function entriesFor(dateKey) {
  return data.days[dateKey] || [];
}

function isSameDay(a, b) {
  return isoDate(a) === isoDate(b);
}

function isThisWeek(start) {
  return isoDate(start) === isoDate(startOfWeek(new Date()));
}

function openDialog(date, entry = null) {
  editing = { date, entry };
  form.reset();
  dialogTitle.textContent = entry ? "Edit exercise" : "Add exercise";
  dialogDay.textContent = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  if (entry) {
    form.name.value = entry.name;
    form.sets.value = entry.sets;
    form.reps.value = entry.reps;
    form.weight.value = entry.weight ?? "";
    form.notes.value = entry.notes ?? "";
  }
  dialog.showModal();
  form.name.focus();
}

function upsertEntry(date, payload) {
  const key = isoDate(date);
  const list = [...entriesFor(key)];
  if (editing?.entry) {
    const index = list.findIndex((item) => item.id === editing.entry.id);
    list[index] = { ...editing.entry, ...payload };
  } else {
    list.push({ id: crypto.randomUUID(), ...payload });
  }
  data.days[key] = list;
  save();
  render();
}

function deleteEntry(date, id) {
  const key = isoDate(date);
  data.days[key] = entriesFor(key).filter((item) => item.id !== id);
  if (!data.days[key].length) delete data.days[key];
  save();
  render();
}

function addFromPlan(date, exercise, { persist = true } = {}) {
  const key = isoDate(date);
  const list = [...entriesFor(key)];
  if (list.some((item) => item.name.toLowerCase() === exercise.name.toLowerCase())) return;
  list.push({
    id: crypto.randomUUID(),
    name: exercise.name,
    sets: exercise.sets,
    reps: exercise.reps,
    weight: null,
    notes: "",
  });
  data.days[key] = list;
  if (persist) {
    save();
    render();
  }
}

function fillPlan(date) {
  splitFor(date).exercises.forEach((exercise) => addFromPlan(date, exercise, { persist: false }));
  save();
  render();
}

function renderStats(dates) {
  const all = dates.flatMap((date) => entriesFor(isoDate(date)));
  const trainedDays = dates.filter((date) => entriesFor(isoDate(date)).length).length;
  const volume = all.reduce((sum, item) => {
    const weight = Number(item.weight) || 0;
    return sum + item.sets * item.reps * weight;
  }, 0);

  statsEl.innerHTML = `
    <article class="stat">
      <span>Training days</span>
      <strong>${trainedDays}/7</strong>
    </article>
    <article class="stat">
      <span>Exercises logged</span>
      <strong>${all.length}</strong>
    </article>
    <article class="stat">
      <span>Volume (kg)</span>
      <strong>${Math.round(volume)}</strong>
    </article>
  `;
}

function renderBodyWeight() {
  const weekKey = isoDate(weekStart);
  const current = weekWeight(weekKey);
  const previous = weekWeight(isoDate(addDays(weekStart, -7)));
  const delta = formatDelta(current, previous);
  const status =
    current === null
      ? "Not logged this week"
      : `${formatWeight(current)} kg logged`;

  bodyWeightEl.innerHTML = `
    <div class="body-weight-head">
      <h2 id="body-weight-title">Body weight</h2>
      <p class="body-weight-meta">
        ${escapeHtml(status)}${
          delta ? ` · <span class="${delta.className}">${escapeHtml(delta.text)}</span>` : ""
        }
      </p>
    </div>
    <form class="body-weight-form" id="body-weight-form">
      <label>
        Weekly weight (kg)
        <input
          id="body-weight-input"
          name="weight"
          type="number"
          min="1"
          max="400"
          step="0.1"
          inputmode="decimal"
          placeholder="e.g. 78.5"
          value="${current === null ? "" : escapeHtml(formatWeight(current))}"
          required
        />
      </label>
      <div class="body-weight-actions">
        <button type="submit" class="primary">${current === null ? "Save weight" : "Update"}</button>
        ${
          current === null
            ? ""
            : `<button type="button" class="ghost" id="clear-body-weight">Clear</button>`
        }
      </div>
    </form>
  `;

  const weightForm = document.getElementById("body-weight-form");
  weightForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("body-weight-input");
    const weight = Number(input.value);
    if (!Number.isFinite(weight) || weight <= 0) return;
    saveWeekWeight(weekKey, weight);
  });

  const clearBtn = document.getElementById("clear-body-weight");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => clearWeekWeight(weekKey));
  }
}

function render() {
  const dates = weekDates(weekStart);
  weekTitleEl.textContent = isThisWeek(weekStart) ? "This week" : "Week of";
  weekRangeEl.textContent = formatRange(weekStart);
  renderStats(dates);
  renderBodyWeight();
  const today = new Date();

  daysEl.innerHTML = dates
    .map((date) => {
      const key = isoDate(date);
      const entries = entriesFor(key);
      const plan = splitFor(date);
      const loggedNames = new Set(entries.map((item) => item.name.toLowerCase()));
      const missing = plan.exercises.filter((item) => !loggedNames.has(item.name.toLowerCase()));
      const entryHtml = entries.length
        ? entries
            .map(
              (entry) => `
            <article class="entry">
              <div class="entry-top">
                <div>
                  <h3>${escapeHtml(entry.name)}</h3>
                  <p>${entry.sets} × ${entry.reps}${entry.weight ? ` @ ${entry.weight} kg` : ""}${
                entry.notes ? ` · ${escapeHtml(entry.notes)}` : ""
              }</p>
                </div>
                <div class="entry-actions">
                  <button class="icon-btn" data-edit="${key}:${entry.id}" aria-label="Edit">✎</button>
                  <button class="icon-btn delete" data-delete="${key}:${entry.id}" aria-label="Delete">✕</button>
                </div>
              </div>
            </article>
          `
            )
            .join("")
        : `<p class="empty">${escapeHtml(plan.focus)}</p>`;

      const suggestedHtml = missing.length
        ? `
          <div class="plan">
            <div class="plan-head">
              <span>Proposed ${escapeHtml(plan.name)} workout</span>
              <button type="button" class="text-btn" data-fill="${key}">Use this workout</button>
            </div>
            <ul>
              ${missing
                .map(
                  (item) => `
                <li>
                  <span>${escapeHtml(item.name)} · ${item.sets} × ${item.reps}</span>
                  <button type="button" class="icon-btn" data-suggest="${key}:${escapeHtml(item.name)}" aria-label="Add ${item.name}">+</button>
                </li>
              `
                )
                .join("")}
            </ul>
          </div>
        `
        : "";

      return `
        <section class="day${isSameDay(date, today) ? " today" : ""}">
          <div class="day-head">
            <div>
              <h2>${date.toLocaleDateString(undefined, { weekday: "long" })}</h2>
              <p class="split-tag">${escapeHtml(plan.name)}</p>
            </div>
            <time datetime="${key}">${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
          </div>
          <div class="entries">${entryHtml}</div>
          ${suggestedHtml}
          <button class="add-btn" data-add="${key}">+ Add exercise</button>
        </section>
      `;
    })
    .join("");

  bindDayActions();
}

function bindDayActions() {
  daysEl.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => openDialog(new Date(`${btn.dataset.add}T00:00:00`)));
  });
  daysEl.querySelectorAll("[data-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [dateKey, id] = btn.dataset.edit.split(":");
      const entry = entriesFor(dateKey).find((item) => item.id === id);
      openDialog(new Date(`${dateKey}T00:00:00`), entry);
    });
  });
  daysEl.querySelectorAll("[data-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [dateKey, id] = btn.dataset.delete.split(":");
      deleteEntry(new Date(`${dateKey}T00:00:00`), id);
    });
  });
  daysEl.querySelectorAll("[data-fill]").forEach((btn) => {
    btn.addEventListener("click", () => fillPlan(new Date(`${btn.dataset.fill}T00:00:00`)));
  });
  daysEl.querySelectorAll("[data-suggest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [dateKey, ...nameParts] = btn.dataset.suggest.split(":");
      const date = new Date(`${dateKey}T00:00:00`);
      const name = nameParts.join(":");
      const exercise = splitFor(date).exercises.find((item) => item.name === name);
      if (exercise) addFromPlan(date, exercise);
    });
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

document.getElementById("prev-week").addEventListener("click", () => {
  weekStart = startOfWeek(addDays(weekStart, -7));
  render();
});

document.getElementById("next-week").addEventListener("click", () => {
  weekStart = startOfWeek(addDays(weekStart, +7));
  render();
});

document.getElementById("cancel-entry").addEventListener("click", () => dialog.close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  upsertEntry(editing.date, {
    name: form.name.value.trim(),
    sets: Number(form.sets.value),
    reps: Number(form.reps.value),
    weight: form.weight.value === "" ? null : Number(form.weight.value),
    notes: form.notes.value.trim(),
  });
  dialog.close();
});

const presetList = document.getElementById("exercise-presets");
const uniqueNames = [...new Set(SPLIT.flatMap((day) => day.exercises.map((item) => item.name)))];
presetList.innerHTML = uniqueNames.map((name) => `<option value="${escapeHtml(name)}"></option>`).join("");

render();
