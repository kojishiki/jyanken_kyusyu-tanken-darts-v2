// 【学習A】fetch（フェッチ）で JSON のスポット一覧を読み込む。
const byId = id => document.getElementById(id);
const home = byId("home");
const result = byId("result");
const tripList = byId("trip-list");
const dart = document.querySelector(".dart");
const dartArea = document.querySelector(".dart-area");
const lists = { want: "行きたいリスト", planned: "今日の行き先", visited: "行ったリスト", search: "条件に合う場所" };
const labels = { ok: "OK", conditional: "条件付きOK", ng: "同伴不可", unknown: "要確認" };
const storageKey = "tankenTrips";
let places = [];
let selectedPlace;
let activeList = "";
let pendingDraw;

function readList(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

// 【学習C】昔は場所名で保存。今は場所IDで管理し、旧リストも引き継ぐ。
function trips() {
  const saved = readList(storageKey);
  if (Array.isArray(saved)) return saved;
  const legacy = readList("wantToGo");
  if (!Array.isArray(legacy)) return [];
  return places.filter(place => legacy.includes(place.name))
    .map(place => ({ id: place.id, state: "want" }));
}

async function loadPlaces() {
  try {
    const response = await fetch("./places.json");
    if (!response.ok) throw new Error("スポット一覧を取得できませんでした。");
    places = await response.json();
    byId("draw").disabled = false;
    byId("browse-places").disabled = false;
    byId("catalog-status").textContent = "";
    if (activeList) openList(activeList);
  } catch {
    byId("catalog-status").textContent = "スポット一覧を読み込めませんでした。ページを再読み込みしてください。";
  }
}
loadPlaces();

// 【学習B】filter（フィルター）で条件に合う候補だけを残す。
// 子ども・ペットを両方選んだときは、両方を満たす場所だけが残る。
function candidates() {
  const mood = byId("mood").value;
  const kids = byId("with-kids").checked;
  const pets = byId("with-pets").checked;
  const accepts = status => ["ok", "conditional"].includes(status);
  return places.filter(place =>
    !place.archived &&
    (mood === "random" || place.moods.includes(mood)) &&
    (!kids || accepts(place.kids)) &&
    (!pets || accepts(place.pets)));
}

function showScreen(screen) {
  home.hidden = screen !== home;
  result.hidden = screen !== result;
  tripList.hidden = screen !== tripList;
  if (screen !== result) byId("notebook").hidden = true;
  window.scrollTo(0, 0);
}

byId("draw").addEventListener("click", () => {
  const matches = candidates();
  if (!matches.length) {
    byId("catalog-status").textContent = "条件に合う場所がありません。条件を変えてみてください。";
    return;
  }
  byId("catalog-status").textContent = "";
  pendingDraw = matches[Math.floor(Math.random() * matches.length)];
  activeList = "";
  showScreen(dartArea);
  dartArea.hidden = false;
  dart.classList.add("flying");
});
dart.addEventListener("animationend", () => {
  if (!pendingDraw) return;
  dart.classList.remove("flying");
  dartArea.hidden = true;
  showPlaceDetail(pendingDraw);
  pendingDraw = null;
});

function openList(key) {
  activeList = key;
  byId("list-title").textContent = lists[key];
  const entries = key === "search" ? candidates().map(place => place.id)
    : trips().filter(trip => trip.state === key).map(trip => trip.id).reverse();
  const list = byId("list-items");
  list.replaceChildren();
  list.classList.toggle("catalog-list", key === "search");
  for (const id of entries) {
    const place = places.find(item => item.id === id);
    if (!place) continue;
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.name;
    button.addEventListener("click", () => showPlaceDetail(place));
    li.append(button);
    if (key === "search") {
      const conditions = document.createElement("span");
      conditions.className = "list-conditions";
      conditions.textContent = "子ども " + labels[place.kids] + " ／ " + (place.petAccess ?? ("ペット " + labels[place.pets]));
      li.append(conditions);
    }
    list.append(li);
  }
  if (!list.children.length) {
    const empty = document.createElement("li");
    empty.className = "list-empty";
    empty.textContent = key === "search" ? "条件に合う場所がありません。" : "まだ場所が登録されていません。";
    list.append(empty);
  }
  showScreen(tripList);
}
document.querySelectorAll("[data-list]").forEach(button => {
  button.addEventListener("click", () => openList(button.dataset.list));
});
byId("browse-places").addEventListener("click", () => openList("search"));
byId("back-home").addEventListener("click", () => {
  activeList = "";
  showScreen(home);
  byId("draw").focus({ preventScroll: true });
});
byId("back-detail").addEventListener("click", () => activeList ? openList(activeList) : showScreen(home));

// 【学習C】setItem（セット・アイテム）で自分用の状態を端末に保存。
// 同じ場所は一つの状態に所属。押し直すと解除できる。
function setTrip(id, state, toggle = true) {
  const saved = trips();
  const previous = saved.find(trip => trip.id === id);
  if (!toggle && previous?.state === state) return;
  const next = saved.filter(trip => trip.id !== id);
  if (!toggle || previous?.state !== state) next.push({ id, state });
  let message = previous?.state === state ? "リストから外しました。" : lists[state] + "に保存しました。";
  try { localStorage.setItem(storageKey, JSON.stringify(next)); }
  catch { message = "このブラウザにリストを保存できませんでした。"; }
  if (selectedPlace?.id === id) {
    byId("trip-status").textContent = message;
    updateTripButtons(id);
  }
}
const actions = { "save-place": "want", "save-plan": "planned", "save-visit": "visited" };
for (const [button, state] of Object.entries(actions)) {
  byId(button).addEventListener("click", () => setTrip(selectedPlace.id, state));
}
function updateTripButtons(id) {
  const state = trips().find(trip => trip.id === id)?.state;
  for (const [button, value] of Object.entries(actions)) {
    byId(button).setAttribute("aria-pressed", String(value === state));
  }
}
window.addEventListener("tanken-note-saved", event => setTrip(event.detail.id, "visited", false));

function showPlaceDetail(place) {
  selectedPlace = place;
  const name = place.name.split(" | ")[1];
  byId("place").textContent = place.name;
  byId("mission").textContent = place.mission;
  byId("kids-info").textContent = "子ども連れ：" + labels[place.kids];
  byId("kids-note").textContent = place.kidNote;
  byId("pets-info").textContent = place.petAccess ?? ("ペット連れ：" + labels[place.pets]);
  byId("pets-note").textContent = place.petNote;
  const source = byId("official-link");
  source.href = place.source;
  source.textContent = place.sourceLabel ?? "公式の利用案内を見る";
  const petSource = byId("pet-source");
  petSource.hidden = !place.petSource;
  if (place.petSource) petSource.href = place.petSource;
  else petSource.removeAttribute("href");
  const query = encodeURIComponent(name);
  byId("place-map").src = "https://maps.google.com/maps?q=" + query + "&output=embed";
  byId("map-link").href = "https://www.google.com/maps/search/?api=1&query=" + query;
  byId("map-link").hidden = false;
  const photos = [place.image, place.extras?.[0]];
  ["photo", "photo2"].forEach((id, index) => {
    const image = byId(id);
    image.hidden = !photos[index];
    if (photos[index]) image.src = photos[index];
    else image.removeAttribute("src");
  });
  document.querySelector(".photo-grid").hidden = !photos.some(Boolean);
  byId("trip-status").textContent = "";
  updateTripButtons(place.id);
  byId("notebook").hidden = true;
  window.currentTankenPlace = { id: place.id, name: place.name };
  // 【学習D】同名のイベントを notes.js が受け取る。場所IDは既存の投稿と共通。
  window.dispatchEvent(new CustomEvent("tanken-place", { detail: window.currentTankenPlace }));
  showScreen(result);
}
byId("open-notebook").addEventListener("click", () => {
  byId("notebook").hidden = false;
  byId("notes-title").scrollIntoView({ block: "start" });
  window.dispatchEvent(new Event("tanken-notebook-open"));
});
