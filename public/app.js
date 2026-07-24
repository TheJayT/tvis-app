const weekdayLabel = document.getElementById('weekdayLabel');
const dateLabel = document.getElementById('dateLabel');
const datePicker = document.getElementById('datePicker');
const content = document.getElementById('content');
const sourceLink = document.getElementById('sourceLink');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const todayBtn = document.getElementById('todayBtn');

function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToLocalDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso, days) {
  const date = isoToLocalDate(iso);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

function formatDateLabel(iso) {
  const date = isoToLocalDate(iso);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function yesterdayISO() {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  return toISO(now);
}

let currentISO = yesterdayISO();

async function loadDay(iso) {
  currentISO = iso;
  prevBtn.disabled = true;
  nextBtn.disabled = true;
  content.innerHTML = '<p class="status">Loading…</p>';
  dateLabel.textContent = formatDateLabel(iso);

  try {
    const res = await fetch(`api/day?date=${iso}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }

    if (!data.hasData) {
      weekdayLabel.textContent = '';
      content.innerHTML = '<p class="status">No schedule found for this day.</p>';
      sourceLink.innerHTML = '';
      return;
    }

    weekdayLabel.textContent = data.weekday;
    content.innerHTML = data.html;
    sourceLink.innerHTML = `From <a href="${data.sourceUrl}" target="_blank" rel="noopener">${data.weekTitle}</a>`;
  } catch (err) {
    content.innerHTML = `<p class="status error">Couldn't load schedule: ${err.message}</p>`;
  } finally {
    prevBtn.disabled = false;
    nextBtn.disabled = false;
  }
}

prevBtn.addEventListener('click', () => loadDay(addDays(currentISO, -1)));
nextBtn.addEventListener('click', () => loadDay(addDays(currentISO, 1)));
todayBtn.addEventListener('click', () => loadDay(toISO(new Date())));

dateLabel.addEventListener('click', () => {
  datePicker.value = currentISO;
  if (typeof datePicker.showPicker === 'function') {
    datePicker.showPicker();
  } else {
    datePicker.focus();
  }
});

datePicker.addEventListener('change', () => {
  if (datePicker.value) loadDay(datePicker.value);
});

loadDay(currentISO);
