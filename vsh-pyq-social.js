(function (global, document) {
  "use strict";
  var config = global.VSH_SUPABASE_CONFIG || {};
  var state = { client: null, user: null, root: null, room: null, polling: null, busy: false };
  var roomKey = "vsh-pyq-active-room-v1";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function button(text, secondary, action) {
    var n = el("button", "vsh-pyq-social-button" + (secondary ? " is-secondary" : ""), text);
    n.type = "button";
    n.addEventListener("click", action);
    return n;
  }
  function showStatus(message, error) {
    var n = state.root && state.root.querySelector(".vsh-pyq-social-status");
    if (!n) return;
    n.textContent = message;
    n.classList.toggle("is-error", !!error);
  }
  function hasConfig() {
    return !!(/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(String(config.url || "")) &&
      String(config.publishableKey || "").length > 20);
  }
  var sdkPromise = null;
  function loadSdk() {
    if (global.supabase && typeof global.supabase.createClient === "function") return Promise.resolve();
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0";
      script.async = true;
      script.onload = function () {
        if (global.supabase && typeof global.supabase.createClient === "function") resolve();
        else reject(new Error("Supabase JavaScript SDK did not initialise."));
      };
      script.onerror = function () { reject(new Error("Supabase SDK could not load. Check your connection.")); };
      document.head.appendChild(script);
    });
    return sdkPromise;
  }
  function getClient() {
    if (!hasConfig() || !global.supabase || typeof global.supabase.createClient !== "function") return null;
    if (!state.client) {
      state.client = global.supabase.createClient(config.url, config.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      state.client.auth.onAuthStateChange(function (_event, session) {
        state.user = session && session.user ? session.user : null;
        global.setTimeout(function () {
          if (state.root && state.root.isConnected) renderSignedIn();
        }, 0);
      });
      state.client.auth.getSession().then(function (result) {
        state.user = result.data && result.data.session ? result.data.session.user : null;
        if (state.root && state.root.isConnected) renderSignedIn();
      });
    }
    return state.client;
  }
  function code() {
    var bytes = new Uint8Array(16);
    global.crypto.getRandomValues(bytes);
    var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var out = "";
    for (var i = 0; i < bytes.length; i++) out += alphabet[bytes[i] & 31];
    return out;
  }
  function getRoomId() {
    try { return global.localStorage.getItem(roomKey) || ""; } catch (error) { return ""; }
  }
  function setRoomId(id) {
    try { if (id) global.localStorage.setItem(roomKey, id); else global.localStorage.removeItem(roomKey); } catch (error) {}
    state.room = null;
  }
  function messageOf(error, fallback) {
    return error && error.message ? String(error.message).slice(0, 180) : fallback;
  }
  function stopPolling() {
    if (state.polling) global.clearInterval(state.polling);
    state.polling = null;
  }
  function inviteLink(inviteCode) {
    var url = new URL(global.location.href);
    url.searchParams.set("pyq-room", inviteCode);
    url.hash = "vsh-practice";
    return url.toString();
  }
  async function roomFromStorage() {
    var id = getRoomId();
    if (!id) return null;
    var result = await state.client.from("pyq_study_rooms")
      .select("id,title,invite_code,expires_at").eq("id", id).maybeSingle();
    if (result.error || !result.data) { setRoomId(""); return null; }
    return result.data;
  }
  async function refreshScoreboard() {
    if (!state.room || !state.root || !state.root.isConnected) return;
    var result = await state.client.rpc("get_pyq_study_leaderboard", { p_room_id: state.room.id });
    if (result.error) { showStatus(messageOf(result.error, "Scoreboard refresh failed."), true); return; }
    var board = state.root.querySelector(".vsh-pyq-social-leaderboard");
    if (!board) return;
    board.textContent = "";
    var rows = Array.isArray(result.data) ? result.data : [];
    if (!rows.length) board.appendChild(el("p", "vsh-pyq-social-muted", "No attempts yet. Solve a question to start the leaderboard."));
    rows.forEach(function (row, i) {
      var line = el("div", "vsh-pyq-social-rank");
      line.appendChild(el("strong", "vsh-pyq-social-place", "#" + (i + 1)));
      var label = el("span", "vsh-pyq-social-name", row.display_name || "Learner");
      if (state.user && row.user_id === state.user.id) label.appendChild(el("small", "", "You"));
      line.appendChild(label);
      line.appendChild(el("span", "vsh-pyq-social-metric",
        String(row.practice_points || 0) + " points · " +
        String(row.questions_solved || 0) + " solved · " +
        String(row.accuracy || 0) + "% accuracy"));
      board.appendChild(line);
    });
    showStatus("Room scoreboard updated · " + new Date().toLocaleTimeString(), false);
  }
  function renderSignedOut(body) {
    stopPolling();
    body.textContent = "";
    body.appendChild(el("p", "vsh-pyq-social-muted", "Sign in with email to create or join a private two-person practice room. Your email is not displayed to your friend."));
    var form = el("form", "vsh-pyq-social-form");
    var label = el("label", "vsh-pyq-social-field");
    label.appendChild(el("span", "", "Email address"));
    var input = el("input");
    input.type = "email"; input.required = true; input.maxLength = 254; input.autocomplete = "email";
    input.placeholder = "you@example.com";
    label.appendChild(input);
    var send = el("button", "vsh-pyq-social-button", "Send sign-in link");
    send.type = "submit";
    form.appendChild(label); form.appendChild(send);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (state.busy) return;
      state.busy = true; send.disabled = true;
      var result = await state.client.auth.signInWithOtp({
        email: input.value.trim(),
        options: { emailRedirectTo: global.location.href }
      });
      state.busy = false; send.disabled = false;
      showStatus(result.error ? messageOf(result.error, "Could not send sign-in link.") : "Sign-in link sent. Open the email on this device.", !!result.error);
    });
    body.appendChild(form);
    var params = new URLSearchParams(global.location.search);
    if (params.get("pyq-room")) body.appendChild(el("p", "vsh-pyq-social-muted", "Your friend’s invite code is ready in the page URL. Sign in first, then use it in Join room."));
  }
  async function ensureProfile() {
    return state.client.from("pyq_profiles").upsert(
      { user_id: state.user.id, display_name: "Learner" },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
  }
  async function renderSignedIn() {
    if (!state.root || !state.root.isConnected || !state.user) {
      if (state.root && state.root.isConnected) renderSignedOut(state.root.querySelector(".vsh-pyq-social-body"));
      return;
    }
    stopPolling();
    var body = state.root.querySelector(".vsh-pyq-social-body");
    if (!body) return;
    body.textContent = "";
    var profileResult = await ensureProfile();
    if (profileResult.error) { showStatus(messageOf(profileResult.error, "Profile setup failed. Apply the SQL setup file."), true); return; }

    var account = el("div", "vsh-pyq-social-account");
    account.appendChild(el("span", "vsh-pyq-social-muted", "Signed in · email kept private"));
    account.appendChild(button("Sign out", true, async function () {
      await state.client.auth.signOut();
      setRoomId("");
      state.user = null;
      renderSignedOut(body);
    }));
    body.appendChild(account);

    var nameForm = el("form", "vsh-pyq-social-form");
    var nameLabel = el("label", "vsh-pyq-social-field");
    nameLabel.appendChild(el("span", "", "Scoreboard display name"));
    var nameInput = el("input");
    nameInput.required = true; nameInput.minLength = 2; nameInput.maxLength = 32;
    nameInput.value = "Learner";
    nameLabel.appendChild(nameInput);
    var saveName = el("button", "vsh-pyq-social-button is-secondary", "Save name");
    saveName.type = "submit";
    nameForm.appendChild(nameLabel); nameForm.appendChild(saveName);
    nameForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var result = await state.client.from("pyq_profiles").upsert(
        { user_id: state.user.id, display_name: nameInput.value.trim() },
        { onConflict: "user_id" }
      );
      showStatus(result.error ? messageOf(result.error, "Name save failed.") : "Display name saved.", !!result.error);
      if (!result.error) refreshScoreboard();
    });
    body.appendChild(nameForm);

    var create = button("Create private 1-v-1 room", false, async function () {
      if (state.busy) return;
      state.busy = true; create.disabled = true;
      try {
        var inviteCode = code();
        var result = await state.client.rpc("create_pyq_study_room", {
          p_invite_code: inviteCode, p_title: "JEE Practice Room"
        });
        if (result.error) throw result.error;
        setRoomId(result.data);
        await renderSignedIn();
        showStatus("Room created. Share the invite code with one friend.", false);
      } catch (error) {
        showStatus(messageOf(error, "Room creation failed. Apply the SQL setup file."), true);
      } finally { state.busy = false; create.disabled = false; }
    });
    body.appendChild(create);

    var joinForm = el("form", "vsh-pyq-social-form");
    var joinLabel = el("label", "vsh-pyq-social-field");
    joinLabel.appendChild(el("span", "", "Join a friend’s room"));
    var joinCode = el("input", "vsh-pyq-social-code");
    joinCode.minLength = 12; joinCode.maxLength = 32; joinCode.autocomplete = "off";
    joinCode.placeholder = "12–32 character invite code";
    var params = new URLSearchParams(global.location.search);
    if (params.get("pyq-room")) joinCode.value = params.get("pyq-room").toUpperCase().slice(0, 32);
    joinLabel.appendChild(joinCode);
    var join = el("button", "vsh-pyq-social-button is-secondary", "Join room");
    join.type = "submit";
    joinForm.appendChild(joinLabel); joinForm.appendChild(join);
    joinForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (state.busy) return;
      state.busy = true; join.disabled = true;
      try {
        var result = await state.client.rpc("join_pyq_study_room", { p_invite_code: joinCode.value.trim().toUpperCase() });
        if (result.error) throw result.error;
        setRoomId(result.data);
        await renderSignedIn();
        showStatus("You joined the room. Both learners’ progress will sync here.", false);
      } catch (error) {
        showStatus(messageOf(error, "Could not join this room."), true);
      } finally { state.busy = false; join.disabled = false; }
    });
    body.appendChild(joinForm);

    var room = await roomFromStorage();
    state.room = room;
    if (room) {
      renderRoom(body, room);
      refreshScoreboard();
      state.polling = global.setInterval(function () {
        if (!document.hidden) refreshScoreboard();
      }, 20000);
    } else {
      body.appendChild(el("p", "vsh-pyq-social-muted", "Create a room or enter a friend’s invite code. Rooms allow two learners and expire after 14 days."));
      showStatus("Online social practice is connected.", false);
    }
  }
  function renderRoom(body, room) {
    var panel = el("section", "vsh-pyq-social-room");
    panel.appendChild(el("h4", "", room.title || "Practice room"));
    var invite = el("div", "vsh-pyq-social-invite");
    invite.appendChild(el("strong", "", room.invite_code));
    invite.appendChild(button("Share invite", true, async function () {
      var url = inviteLink(room.invite_code);
      try {
        if (global.navigator.share) await global.navigator.share({ title: "VSH JEE practice room", text: "Join my practice room.", url: url });
        else if (global.navigator.clipboard) { await global.navigator.clipboard.writeText(url); showStatus("Invite link copied.", false); }
        else showStatus("Share the invite code: " + room.invite_code, false);
      } catch (error) { showStatus("Invite share cancelled.", false); }
    }));
    panel.appendChild(invite);
    panel.appendChild(el("p", "vsh-pyq-social-muted", "Friendly practice points: 10 per correct answer. These are not official JEE marks; correctness is currently reported by the browser."));
    panel.appendChild(el("h4", "", "Room leaderboard"));
    panel.appendChild(el("div", "vsh-pyq-social-leaderboard"));
    panel.appendChild(button("Refresh scoreboard", true, refreshScoreboard));
    panel.appendChild(button("Hide room on this device", true, function () {
      setRoomId("");
      state.room = null;
      stopPolling();
      renderSignedIn();
      showStatus("Room hidden on this device. Server membership remains until the room expires.", false);
    }));
    body.appendChild(panel);
  }
  function render(root) {
    state.root = root;
    root.textContent = "";
    var panel = el("section", "vsh-pyq-social");
    panel.appendChild(el("h3", "", "Study with a friend"));
    panel.appendChild(el("p", "vsh-pyq-social-intro", "Private two-person practice rooms with shared progress and a live leaderboard."));
    var body = el("div", "vsh-pyq-social-body");
    var liveStatus = el("p", "vsh-pyq-social-status", "Checking online room setup…");
    liveStatus.setAttribute("role", "status");
    liveStatus.setAttribute("aria-live", "polite");
    panel.appendChild(body); panel.appendChild(liveStatus); root.appendChild(panel);
    if (!hasConfig()) {
      body.appendChild(el("p", "vsh-pyq-social-muted", "Cloud rooms are not connected in this build. Configure a dedicated VSH Supabase project and apply supabase/pyq-social-setup.sql. Local practice and offline access continue to work."));
      showStatus("Cloud sync is not connected yet.", false);
      return;
    }
    showStatus("Connecting to the VSH practice backend…", false);
    loadSdk().then(function () {
      if (!getClient()) throw new Error("Supabase client configuration is invalid.");
      if (state.user) renderSignedIn();
      else renderSignedOut(body);
    }).catch(function (error) {
      showStatus(messageOf(error, "Cloud rooms could not connect. Local practice remains available."), true);
    });
  }
  async function recordAttempt(question, correct) {
    if (!state.client || !state.user || !state.room || !question || !question.id) return;
    var result = await state.client.from("pyq_room_attempts").upsert({
      room_id: state.room.id,
      user_id: state.user.id,
      question_id: String(question.id),
      is_correct: !!correct,
      answered_at: new Date().toISOString()
    }, { onConflict: "room_id,user_id,question_id" });
    if (result.error) showStatus(messageOf(result.error, "Could not sync this attempt."), true);
    else refreshScoreboard();
  }
  global.VSHPYQSocial = { render: render, recordAttempt: recordAttempt };
})(window, document);
