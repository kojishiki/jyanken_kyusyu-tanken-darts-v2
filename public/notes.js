// 場所別の探検ノート。script.js から場所IDを受け取ります。
// 【学習B2】設定ファイルから接続先を受け取る。最初から Firestore で作る場合も、設定を用意し、JS で読み込むところから始める。
import { firebaseConfig } from "./firebase-config.js";
import { smallPhoto } from "./photo.js";

// 1. HTMLのidをつかむ。
const $ = id => document.getElementById(id);
const status = $("notes-status"), fields = $("note-fields");
let place = null, db, auth, api, stop;
let connecting = false, ready = false, saving = false, resizing = false;
let photo = "", photoVersion = 0;
let ownPost = null;
let ownReady = false;
let loadVersion = 0;
const quizPairs = [...document.querySelectorAll(".quiz-pair")];
$("add-quiz").addEventListener("click", () => {
  const next = quizPairs.find(pair => pair.hidden);
  if (!next) return;
  next.hidden = false;
  next.querySelector("input").focus();
  $("add-quiz").disabled = quizPairs.every(pair => !pair.hidden);
});
function resetDraft() {
  $("note-text").value = "";
  quizPairs.forEach((pair, index) => {
    pair.hidden = index > 0;
    pair.querySelectorAll("input").forEach(input => { input.value = ""; });
  });
  $("add-quiz").disabled = false;
  clearPhoto();
}

// 2. ダーツや行きたいリストで場所が変わったら、その場所の投稿に切り替える。
// 【学習B1】script.js から場所の通知を受け取る。接続済みなら、新しい場所の投稿を listen で読み込む。
window.addEventListener("tanken-place", event => selectPlace(event.detail));
if (window.currentTankenPlace) selectPlace(window.currentTankenPlace);
function selectPlace(selected) {
  place = selected;
  resetDraft();
  renderOwn(null);
  ownReady = false;
  ready = false;
  stop?.();
  stop = null;
  $("notes-title").textContent = selected.name.split(" | ")[1] + "の探検ノート";
  loadVersion++;
  status.textContent = "";
  $("connect-notes").hidden = true;
  $("notes-list").replaceChildren();
  updateFields();
}
function updateFields() {
  fields.disabled = !ready || !ownReady || saving || resizing;
  $("note-form").hidden = Boolean(ownPost);
  $("connect-notes").disabled = connecting || saving || ready;
}

// 3. 接続ボタンでFirebaseを読み込み、匿名ログインする。
window.addEventListener("tanken-notebook-open", () => {
  if (!ready && !connecting) $("connect-notes").click();
});
$("connect-notes").addEventListener("click", async () => {
  if (connecting || saving) return;
  if (Object.values(firebaseConfig).some(value => !value.trim())) {
    status.textContent = "探検ノートは現在利用できません。";
    return;
  }
  $("connect-notes").hidden = true;
  connecting = true;
  updateFields();
  status.textContent = "探検ノートを読み込んでいます…";
  try {
    if (!db) {
      const [appApi, authApi, firestoreApi] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js")
      ]);
      api = firestoreApi;
      // 【学習B2】initializeApp（イニシャライズ・アップ）で接続先を設定し、getFirestore（ゲット・ファイアストア）でDBを使う準備をする。
      const app = appApi.initializeApp(firebaseConfig, "tanken-notes");
      auth = authApi.getAuth(app);
      db = api.getFirestore(app);
      await auth.authStateReady();
      // 【学習B2】匿名ログインで投稿者IDを取得する。誰が読めるか・書けるかは firestore.rules が判定する。
      if (!auth.currentUser) await authApi.signInAnonymously(auth);
    } else if (!auth.currentUser) {
      const { signInAnonymously } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js");
      await signInAnonymously(auth);
    }
    listen();
  } catch (error) { fail(error); }
  finally { connecting = false; updateFields(); }
});

// 4. 場所IDごとの最新20件を、新しい順に受け取る。
async function listen() {
  if (!place) return;
  stop?.();
  const id = place.id;
  const version = ++loadVersion;
  ready = false;
  ownReady = false;
  render([]);
  status.textContent = "この場所の投稿を確認しています…";
  // 【学習C1】読込先は tankenPlaces → 選んだ場所の id → notes。保存側【学習C2】と同じ場所を指す。
  const notes = api.collection(db, "tankenPlaces", id, "notes");
  const newest = api.query(notes, api.orderBy("createdAt", "desc"), api.limit(20));
  // 【学習C1】onSnapshot（オン・スナップショット）は最初の一覧とその後の変更を受け取る。上の query で新しい順に最大20件にする。
  // 【学習C1】localStorage の getItem はその場で1回読む。ここでは受信した投稿を render に渡すので、別端末からの投稿も反映される。
  stop = api.onSnapshot(newest, { includeMetadataChanges: true }, snapshot => {
    if (version !== loadVersion) return;
    ready = !snapshot.metadata.fromCache;
    render(snapshot.docs.map(doc => doc.data()));
    if (!saving) status.textContent = ready ? "" : "探検ノートを読み込んでいます…";
    updateFields();
  }, error => { if (version === loadVersion) fail(error); });

  // 【学習E】自分の投稿は最新20件とは別に読む。以前の自動IDで作った投稿も見つかる。
  try {
    const mine = api.query(notes, api.where("uid", "==", auth.currentUser.uid), api.limit(1));
    const snapshot = await api.getDocsFromServer(mine);
    if (version !== loadVersion) return;
    renderOwn(snapshot.docs[0]?.data() ?? null);
    ownReady = true;
    updateFields();
  } catch (error) {
    if (version === loadVersion) fail(error);
  }
}

// 5. 写真1枚を小さくする。縮小処理の中身はphoto.jsの完成済み部品。
$("note-photo").addEventListener("change", async event => {
  const version = ++photoVersion;
  photo = "";
  $("photo-preview").hidden = true;
  $("clear-photo").hidden = true;
  resizing = true;
  updateFields();
  try {
    const result = await smallPhoto(event.target.files[0]);
    if (version !== photoVersion) return;
    photo = result;
    $("photo-preview").src = photo;
    $("photo-preview").hidden = !photo;
    $("clear-photo").hidden = !photo;
    status.textContent = photo ? "写真を小さくしました。まだクラウドには保存していません。" : "写真なしで投稿できます。";
  } catch (error) {
    if (version === photoVersion) {
      $("note-photo").value = "";
      status.textContent = error.message;
    }
  } finally {
    if (version === photoVersion) {
      resizing = false;
      updateFields();
    }
  }
});
$("clear-photo").addEventListener("click", () => { clearPhoto(); updateFields(); });
function clearPhoto() {
  photoVersion++;
  resizing = false;
  photo = "";
  $("note-photo").value = "";
  $("photo-preview").removeAttribute("src");
  $("photo-preview").hidden = true;
  $("clear-photo").hidden = true;
}

// 6. 感想・写真・任意のクイズを、一つの投稿としてFirestoreへ保存する。
// 【学習C2】submit（サブミット）はフォームの送信。入力取得とチェックのあとで保存する。
$("note-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!ready || !ownReady || ownPost || saving || resizing || !auth?.currentUser) return;
  const { uid } = auth.currentUser;
  const name = $("note-name").value.trim(), text = $("note-text").value.trim();
  const quizzes = quizPairs.filter(pair => !pair.hidden).map(pair => ({
    question: pair.querySelector('[name="question"]').value.trim(),
    answer: pair.querySelector('[name="answer"]').value.trim()
  })).filter(quiz => quiz.question || quiz.answer);
  if (!name || !text) { status.textContent = "名前と感想を入力してください。"; return; }
  if (quizzes.some(quiz => !quiz.question || !quiz.answer)) {
    status.textContent = "クイズは問題と答えをセットで入力してください。";
    return;
  }
  if (!navigator.onLine) { status.textContent = "通信を確認してから投稿してください。"; return; }
  const target = place;
  const post = { uid, name, text, photo, quizzes };
  saving = true;
  updateFields();
  status.textContent = "保存しています…";
  try {
    // 【学習F】投稿IDを UID（ユーアイディー）に固定。複数タブでも2件目はルールで更新扱いになり拒否される。
    await api.setDoc(api.doc(db, "tankenPlaces", target.id, "notes", uid), {
      ...post, createdAt: api.serverTimestamp()
    });
    if (place === target) {
      resetDraft();
      renderOwn({ ...post, createdAt: { toDate: () => new Date() } });
      status.textContent = "探検ノートを保存しました。";
    }
    window.dispatchEvent(new CustomEvent("tanken-note-saved", { detail: target }));
  } catch (error) {
    if (place === target) {
      fail(error);
      if (error.code === "permission-denied") {
        const mine = api.doc(db, "tankenPlaces", target.id, "notes", uid);
        const existing = await api.getDocFromServer(mine).catch(() => null);
        if (place === target && existing?.exists()) {
          renderOwn(existing.data());
          status.textContent = "この場所にはすでに投稿しています。";
        }
      }
    }
  } finally {
    saving = false;
    updateFields();
  }
});

// 7. 文字はtextContentで表示する。クイズの答えは開いたときに見える。
// 【学習C3】render（レンダー）は表示担当。受け取ったデータから HTML の notes-list に投稿を表示する。
function render(posts) {
  const list = $("notes-list");
  list.replaceChildren();
  if (!posts.length) { const p = document.createElement("p"); p.textContent = "まだ投稿がありません。最初の発見を残してみよう。"; list.append(p); }
  for (const post of posts) list.append(noteCard(post));
}

function noteCard(post) {
    const card = document.createElement("article");
    card.className = "note-card";
    const name = document.createElement("strong"), time = document.createElement("time"), text = document.createElement("p");
    name.textContent = post.name;
    time.textContent = post.createdAt?.toDate().toLocaleString("ja-JP") || "保存確認中";
    text.textContent = post.text;
    card.append(name, time, text);
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(post.photo ?? "")) {
      const img = document.createElement("img");
      img.src = post.photo;
      img.alt = "投稿者が残した探検写真";
      img.loading = "lazy";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "note-photo-button";
      button.setAttribute("aria-label", "写真を拡大する");
      button.append(img);
      button.addEventListener("click", () => {
        const dialog = $("photo-dialog");
        dialog.querySelector("img").src = post.photo;
        dialog.showModal();
      });
      card.append(button);
    }
    const quizzes = post.quizzes ?? (post.question ? [post] : []);
    for (const quiz of quizzes) {
      const question = document.createElement("p"), details = document.createElement("details"), summary = document.createElement("summary"), answer = document.createElement("p");
      question.textContent = "発見クイズ：" + quiz.question;
      summary.textContent = "答えを見る";
      answer.textContent = quiz.answer;
      details.append(summary, answer); card.append(question, details);
    }
    return card;
}

function renderOwn(post) {
  ownPost = post;
  const container = $("my-note");
  container.hidden = !post;
  container.replaceChildren();
  if (!post) return;
  const title = document.createElement("h3");
  title.textContent = "自分の探検ノート";
  container.append(title, noteCard(post));
}

// 8. 失敗した場合は入力を止め、原因を知らせる。
function fail(error) {
  ready = false;
  updateFields();
  console.error("探検ノート", error);
  $("connect-notes").hidden = false;
  status.textContent = "探検ノートを読み込めないか、投稿を保存できませんでした。もう一度お試しください。";
}
