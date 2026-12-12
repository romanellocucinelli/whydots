const KEY = "whydots_davomat";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, mahalliy vaqt

// db = { groups: { id: { name, students: { id: {ism, familya} }, davomat: { sana: { id: true|false } } } } }
let db = { groups: {} };
let activeId = null;

try {
    db = JSON.parse(localStorage.getItem(KEY)) || db;
} catch {
    alert("Saqlangan ma'lumot o'qilmadi. Hech narsa kiritmang, avval localStorage'ni tekshiring.");
    throw new Error("localStorage buzilgan");
}

function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
        alert("Saqlanmadi! Brauzer xotirasini tekshiring.");
    }
}

function showView() {
    const ok = sessionStorage.getItem("auth") === "1";
    $("loginView").classList.toggle("hidden", ok);
    $("appView").classList.toggle("hidden", !ok);
    if (ok) render();
}

const WEEK = [[1, "Du"], [2, "Se"], [3, "Chor"], [4, "Pay"], [5, "Ju"], [6, "Sha"], [0, "Yak"]];
const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"];
let month = today().slice(0, 7);
let editingId = null;

$("days").innerHTML = "Dars kunlari:" + WEEK.map(([n, t]) =>
    `<label><input type="checkbox" name="day" value="${n}"> ${t}</label>`).join("");

// Jadval bo'yicha sanalar + oldin belgilangan kunlar (hech narsa yo'qolmaydi)
function allDates(g) {
    const set = new Set(Object.keys(g.davomat).filter((d) => Object.keys(g.davomat[d]).length));
    if (g.start && g.end && g.days) {
        const d = new Date(g.start + "T12:00");
        for (let s = g.start; s <= g.end; d.setDate(d.getDate() + 1), s = d.toLocaleDateString("sv-SE")) {
            if (s <= g.end && g.days.includes(d.getDay())) set.add(s);
        }
    }
    return [...set].sort();
}

function stats(g, id, dates) {
    const marks = dates.map((d) => g.davomat[d]?.[id]).filter((v) => v !== undefined);
    const keldi = marks.filter(Boolean).length;
    const foiz = marks.length ? Math.round((keldi / marks.length) * 100) : 0;
    return `${keldi}/${marks.length} <span class="text-slate-500">(${foiz}%)</span>`;
}

function cell(g, id, d) {
    const v = g.davomat[d]?.[id];
    const style = v === true ? "bg-emerald-500 text-white" : v === false ? "bg-red-600 text-white" : "bg-white border";
    return `<td class="border-b text-center p-2"><button data-id="${esc(id)}" data-date="${esc(d)}"
    ${d > today() ? "disabled" : ""} aria-label="${esc(d)}"
    class="w-7 h-7 rounded-md font-bold disabled:opacity-40 ${style}">${v === true ? "✓" : v === false ? "Y" : ""}</button></td>`;
}

function render() {
    const ids = Object.keys(db.groups);
    if (!db.groups[activeId]) activeId = ids[0] || null;

    $("groups").innerHTML = ids.map((id) => `
    <button data-group="${esc(id)}" class="shrink-0 px-3 py-4 border-b text-sm break-words ${id === activeId ? "bg-sky-50 text-sky-600 border-l-4 border-l-sky-500" : "text-[#1e2f5e]"}">
      ${esc(db.groups[id].name)}</button>`).join("") +
        `<button id="newGroup" class="shrink-0 px-3 py-4 text-sm font-semibold">+ Guruh</button>`;

    const g = db.groups[activeId];
    if (!g) {
        $("groupView").innerHTML = "<p>Hali guruh yo'q. “+ Guruh” tugmasini bosing.</p>";
        return;
    }

    const dates = allDates(g);
    const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
    if (!months.includes(month)) month = months.find((m) => m >= today().slice(0, 7)) || months.at(-1);
    const shown = dates.filter((d) => d.startsWith(month || "-"));
    const dayNames = WEEK.filter(([n]) => g.days?.includes(n)).map((w) => w[1]).join(", ");

    const rows = Object.entries(g.students).map(([id, s], i) => `
    <tr>
      <td class="sticky left-0 bg-white border-b p-2 whitespace-nowrap">
        <span class="text-slate-400">${i + 1}.</span>
        <span class="bg-emerald-50 rounded px-2 py-1 text-[#1e2f5e]"><b>${esc(s.familya)}</b> ${esc(s.ism)}</span>
        <button data-remove="${esc(id)}" class="text-red-500 px-1" aria-label="O'chirish">×</button>
      </td>
      ${shown.map((d) => cell(g, id, d)).join("")}
      <td class="border-b text-center px-3 whitespace-nowrap">${stats(g, id, shown)}</td>
      <td class="border-b text-center px-3 whitespace-nowrap font-bold">${stats(g, id, dates)}</td>
    </tr>`).join("");

    $("groupView").innerHTML = `
    <div class="flex flex-wrap items-center gap-6">
      <h2 class="text-3xl font-bold text-[#1e2f5e]">${esc(g.name)}</h2>
      <div class="text-sm">
        <div>Dars vaqti: <b>${esc(g.time || "—")}</b>, ${dayNames || "kunlar tanlanmagan"}</div>
        <div>Muddat: <b>${esc(g.start || "—")} – ${esc(g.end || "—")}</b></div>
        <div>Darslar soni: <b>${dates.length}</b>, o'quvchilar: <b>${Object.keys(g.students).length}</b></div>
      </div>
      <button id="editGroup" class="text-sm underline">Tahrirlash</button>
      <button id="deleteGroup" class="text-sm underline text-red-600">Guruhni o'chirish</button>
    </div>
    <div class="flex gap-2 overflow-x-auto">${months.map((m) => `
      <button data-month="${esc(m)}" class="shrink-0 border rounded-lg px-4 py-2 text-sm ${m === month ? "bg-orange-500 text-white" : ""}">
        ${MONTHS[Number(m.slice(5)) - 1]} ${esc(m.slice(2, 4))}</button>`).join("")}</div>
    <form id="studentForm" class="flex flex-wrap gap-2">
      <input name="familya" placeholder="Familya" required class="border rounded-lg p-2">
      <input name="ism" placeholder="Ism" required class="border rounded-lg p-2">
      <button class="bg-[#1e2f5e] text-white rounded-lg px-4 py-2">Bola qo'shish</button>
    </form>
    <div class="overflow-x-auto border rounded-xl">
      <table class="w-full text-sm">
        <thead class="bg-slate-100"><tr>
          <th class="sticky left-0 bg-slate-100 text-left p-3">O'quvchilar ro'yxati</th>
          ${shown.map((d) => `<th class="p-2 font-normal">${d.slice(8)}.${d.slice(5, 7)}</th>`).join("")}
          <th class="p-2">Oy</th><th class="p-2">Umumiy</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function openForm(id) {
    editingId = id;
    const f = $("groupForm");
    const g = db.groups[id] || {};
    f.reset();
    ["name", "time", "start", "end"].forEach((k) => (f.elements[k].value = g[k] || ""));
    f.querySelectorAll('[name="day"]').forEach((c) => (c.checked = !!g.days?.includes(Number(c.value))));
    f.classList.remove("hidden");
}
$("cancel").onclick = () => $("groupForm").classList.add("hidden");

$("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if ($("login").value.trim() === "roma" && $("parol").value === "1234") {
        sessionStorage.setItem("auth", "1");
        e.target.reset();
        $("xato").textContent = "";
        showView();
    } else {
        $("xato").textContent = "Login yoki parol noto'g'ri";
    }
});

$("chiqish").onclick = () => {
    sessionStorage.removeItem("auth");
    showView();
};

document.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (e.target.id === "groupForm") {
        const info = {
            name: f.get("name").trim(), time: f.get("time"),
            start: f.get("start"), end: f.get("end"), days: f.getAll("day").map(Number),
        };
        if (!info.name) return;
        if (!info.days.length) return alert("Kamida bitta dars kunini tanlang.");
        if (info.end < info.start) return alert("Tugash sanasi boshlanishdan oldin bo'lmasin.");
        const id = editingId || newId();
        db.groups[id] = { students: {}, davomat: {}, ...db.groups[id], ...info };
        activeId = id;
        e.target.classList.add("hidden");
    } else if (e.target.id === "studentForm") {
        const ism = f.get("ism").trim();
        const familya = f.get("familya").trim();
        if (!ism || !familya) return;
        db.groups[activeId].students[newId()] = { ism, familya };
    } else return;
    save();
    render();
});

$("appView").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const g = db.groups[activeId];

    if (b.id === "newGroup") return openForm(null);
    if (b.id === "editGroup") return openForm(activeId);

    if (b.dataset.group) {
        activeId = b.dataset.group;
        $("groupForm").classList.add("hidden");
    } else if (b.dataset.month) {
        month = b.dataset.month;
    } else if (b.dataset.date) {
        // bo'sh -> keldi -> kelmadi -> bo'sh
        const day = (g.davomat[b.dataset.date] ||= {});
        const id = b.dataset.id;
        if (day[id] === undefined) day[id] = true;
        else if (day[id]) day[id] = false;
        else delete day[id];
        save();
    } else if (b.dataset.remove) {
        if (!confirm("Bola o'chirilsinmi?")) return;
        delete g.students[b.dataset.remove];
        save();
    } else if (b.id === "deleteGroup") {
        if (!confirm(`"${g.name}" guruhi va davomati o'chirilsinmi?`)) return;
        delete db.groups[activeId];
        save();
    } else return;

    const x = $("groupView").querySelector(".overflow-x-auto.border")?.scrollLeft || 0;
    render();
    const t = $("groupView").querySelector(".overflow-x-auto.border");
    if (t) t.scrollLeft = x;
});

$("appView").addEventListener("change", async (e) => {
    if (e.target.id === "import" && e.target.files[0]) {
        try {
            const data = JSON.parse(await e.target.files[0].text());
            const valid = data?.groups && Object.values(data.groups).every((g) => g.name && g.students && g.davomat);
            if (!valid) throw new Error("format");
            if (confirm("Hozirgi ma'lumot zaxira bilan almashtirilsinmi?")) {
                db = data;
                save();
                render();
            }
        } catch {
            alert("Bu fayl davomat zaxirasi emas.");
        }
        e.target.value = "";
    }
});

$("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }));
    a.download = `davomat-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
};

showView();