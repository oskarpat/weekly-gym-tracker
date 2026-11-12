const STORAGE_KEY = "gym-tracker-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

const daysEl = document.getElementById("days");
const statsEl = document.getElementById("stats");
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
  const end = new Date(start.getTime() + 6 * DAY_MS);
  const opts = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
}

function weekDates(start) {
  return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * DAY_MS));
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { days: {} };
  } catch {
    return { days: {} };
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

function render() {
  const dates = weekDates(weekStart);
  weekTitleEl.textContent = isThisWeek(weekStart) ? "This week" : "Week of";
  weekRangeEl.textContent = formatRange(weekStart);
  renderStats(dates);
  const today = new Date();

  daysEl.innerHTML = dates
    .map((date) => {
      const key = isoDate(date);
      const entries = entriesFor(key);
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
        : `<p class="empty">Rest day — or add a lift.</p>`;

      return `
        <section class="day${isSameDay(date, today) ? " today" : ""}">
          <div class="day-head">
            <h2>${date.toLocaleDateString(undefined, { weekday: "long" })}</h2>
            <time datetime="${key}">${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
          </div>
          <div class="entries">${entryHtml}</div>
          <button class="add-btn" data-add="${key}">+ Add exercise</button>
        </section>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

document.getElementById("prev-week").addEventListener("click", () => {
  weekStart = new Date(weekStart.getTime() - 7 * DAY_MS);
  render();
});

document.getElementById("next-week").addEventListener("click", () => {
  weekStart = new Date(weekStart.getTime() + 7 * DAY_MS);
  render();
});

document.getElementById("cancel-entry").addEventListener("click", () => dialog.close());

daysEl.addEventListener("click", (event) => {
  const add = event.target.closest("[data-add]");
  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");

  if (add) {
    openDialog(new Date(`${add.dataset.add}T00:00:00`));
  } else if (edit) {
    const [dateKey, id] = edit.dataset.edit.split(":");
    const entry = entriesFor(dateKey).find((item) => item.id === id);
    openDialog(new Date(`${dateKey}T00:00:00`), entry);
  } else if (remove) {
    const [dateKey, id] = remove.dataset.delete.split(":");
    deleteEntry(new Date(`${dateKey}T00:00:00`), id);
  }
});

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

render();
