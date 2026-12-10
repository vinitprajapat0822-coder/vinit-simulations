(function (global, document) {
  "use strict";
  var config = global.VSH_SUPABASE_CONFIG || {};
  var state = { client: null, user: null, root: null, room: null, polling: null, channel: null, busy: false };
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
  var QUESTION_CACHE_DB = "vsh-pyq-question-cache-v1";
  var QUESTION_CACHE_STORE = "filter-pages";
  function openQuestionCache() {
    if (!global.indexedDB) return Promise.resolve(null);
    return new Promise(function(resolve){
      try {
        var request=global.indexedDB.open(QUESTION_CACHE_DB,1);
        request.onupgradeneeded=function(){
          var db=request.result;
          if(!db.objectStoreNames.contains(QUESTION_CACHE_STORE)){
            db.createObjectStore(QUESTION_CACHE_STORE,{keyPath:"key"});
          }
        };
        request.onsuccess=function(){resolve(request.result);};
        request.onerror=function(){resolve(null);};
      } catch(error) { resolve(null); }
    });
  }
  async function readQuestionCache(key) {
    var db=await openQuestionCache();
    if(!db) return [];
    return new Promise(function(resolve){
      try {
        var tx=db.transaction(QUESTION_CACHE_STORE,"readonly");
        var request=tx.objectStore(QUESTION_CACHE_STORE).get(key);
        request.onsuccess=function(){
          var row=request.result;
          resolve(row && Array.isArray(row.questions) ? row.questions : []);
        };
        request.onerror=function(){resolve([]);};
      } catch(error) { resolve([]); }
    });
  }
  async function writeQuestionCache(key,questions) {
    var db=await openQuestionCache();
    if(!db) return;
    await new Promise(function(resolve){
      try {
        var tx=db.transaction(QUESTION_CACHE_STORE,"readwrite");
        tx.objectStore(QUESTION_CACHE_STORE).put({key:key,questions:questions,updatedAt:Date.now()});
        tx.oncomplete=function(){resolve();};
        tx.onerror=function(){resolve();};
        tx.onabort=function(){resolve();};
      } catch(error){resolve();}
    });
    await new Promise(function(resolve){
      try {
        var tx=db.transaction(QUESTION_CACHE_STORE,"readwrite");
        var store=tx.objectStore(QUESTION_CACHE_STORE);
        var request=store.getAll();
        request.onsuccess=function(){
          var rows=(request.result||[]).sort(function(a,b){return Number(b.updatedAt||0)-Number(a.updatedAt||0);});
          rows.slice(50).forEach(function(row){store.delete(row.key);});
        };
        tx.oncomplete=function(){resolve();};
        tx.onerror=function(){resolve();};
      } catch(error){resolve();}
    });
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
  function stopRealtime() {
    if (state.channel && state.client) {
      try { state.client.removeChannel(state.channel); } catch (error) {}
    }
    state.channel = null;
  }
  function startPollingFallback() {
    if (state.polling || !state.room) return;
    state.polling = global.setInterval(function () {
      if (!document.hidden) refreshScoreboard();
    }, 20000);
  }
  function subscribeToRoom() {
    stopRealtime();
    stopPolling();
    if (!state.client || !state.room || !state.user) return;
    state.channel = state.client
      .channel("vsh-pyq-room-" + state.room.id)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "pyq_room_attempts",
        filter: "room_id=eq." + state.room.id
      }, function () {
        refreshScoreboard();
      })
      .subscribe(function (status) {
        if (status === "SUBSCRIBED") {
          stopPolling();
          showStatus("Live WebSocket score sync connected.", false);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          showStatus("Realtime is unavailable; using a 20-second scoreboard refresh.", true);
          startPollingFallback();
        }
      });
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
    stopRealtime();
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
    var created = await state.client.from("pyq_profiles").upsert(
      { user_id: state.user.id, display_name: "Learner" },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
    if (created.error) return created;
    return state.client.from("pyq_profiles")
      .select("display_name,leaderboard_opt_in")
      .eq("user_id", state.user.id)
      .maybeSingle();
  }
  async function renderSignedIn() {
    if (!state.root || !state.root.isConnected || !state.user) {
      if (state.root && state.root.isConnected) renderSignedOut(state.root.querySelector(".vsh-pyq-social-body"));
      return;
    }
    stopPolling();
    stopRealtime();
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
    nameInput.value = profileResult.data && profileResult.data.display_name ? profileResult.data.display_name : "Learner";
    nameLabel.appendChild(nameInput);
    var optInLabel = el("label", "vsh-pyq-social-field vsh-pyq-leaderboard-optin");
    var optIn = el("input");
    optIn.type = "checkbox";
    optIn.checked = !!(profileResult.data && profileResult.data.leaderboard_opt_in);
    optInLabel.appendChild(optIn);
    optInLabel.appendChild(el("span", "", "Show my chosen display name on the weekly public leaderboard"));
    var saveName = el("button", "vsh-pyq-social-button is-secondary", "Save profile");
    saveName.type = "submit";
    nameForm.appendChild(nameLabel);
    nameForm.appendChild(optInLabel);
    nameForm.appendChild(saveName);
    nameForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var result = await state.client.from("pyq_profiles").upsert(
        { user_id: state.user.id, display_name: nameInput.value.trim(), leaderboard_opt_in: optIn.checked },
        { onConflict: "user_id" }
      );
      showStatus(result.error ? messageOf(result.error, "Name save failed.") : "Display name saved.", !!result.error);
      if (!result.error) {
        refreshScoreboard();
        renderWeeklyLeague(body);
      }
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
    renderWeeklyLeague(body);
    if (room) {
      renderRoom(body, room);
      refreshScoreboard();
      subscribeToRoom();
    } else {
      body.appendChild(el("p", "vsh-pyq-social-muted", "Create a room or enter a friend’s invite code. Rooms allow two learners and expire after 14 days."));
      showStatus("Online social practice is connected.", false);
    }
  }
  function mondayKey() {
    var d = new Date();
    d.setHours(0,0,0,0);
    d.setDate(d.getDate()-((d.getDay()+6)%7));
    return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  }
  function renderWeeklyLeague(body) {
    var panel = el("section", "vsh-pyq-weekly-league");
    panel.appendChild(el("h4", "", "Weekly League"));
    panel.appendChild(el("p", "vsh-pyq-social-muted", "Opt-in learners only · 10 practice points per server-verified correct answer. Beginner: 0–99 points · Bronze: 100–499 points."));
    var tabs = el("div", "vsh-pyq-league-tabs");
    var beginner = button("Beginner League", false, function(){draw("beginner");});
    var bronze = button("Bronze League", true, function(){draw("bronze");});
    tabs.appendChild(beginner); tabs.appendChild(bronze); panel.appendChild(tabs);
    var board = el("div", "vsh-pyq-social-leaderboard");
    var status = el("p", "vsh-pyq-social-muted", "Loading this week's opt-in leaderboard…");
    panel.appendChild(status); panel.appendChild(board); body.appendChild(panel);
    var allRows = [];
    function draw(league) {
      beginner.classList.toggle("is-secondary",league!=="beginner");
      bronze.classList.toggle("is-secondary",league!=="bronze");
      board.textContent = "";
      var rows = allRows.filter(function(row){
        var points=Number(row.practice_points||0);
        return league==="beginner" ? points<100 : points>=100 && points<500;
      });
      if(!rows.length){
        board.appendChild(el("p","vsh-pyq-social-muted",league==="beginner"
          ? "No opted-in Beginner League scores this week yet."
          : "No Bronze League scores this week yet."));
        return;
      }
      rows.forEach(function(row,index){
        var line=el("div","vsh-pyq-social-rank");
        line.appendChild(el("strong","vsh-pyq-social-place","#"+(index+1)));
        line.appendChild(el("span","vsh-pyq-social-name",row.display_name||"Learner"));
        line.appendChild(el("span","vsh-pyq-social-metric",String(row.practice_points||0)+" pts · "+String(row.solved_count||0)+" solved"));
        board.appendChild(line);
      });
    }
    state.client.from("pyq_weekly_scores")
      .select("user_id,display_name,practice_points,solved_count,correct_count")
      .eq("week_start",mondayKey())
      .order("practice_points",{ascending:false})
      .limit(100)
      .then(function(result){
        if(result.error){
          status.textContent="Weekly leaderboard is unavailable until the v2 schema is applied.";
          return;
        }
        allRows=Array.isArray(result.data)?result.data:[];
        status.textContent=allRows.length
          ? "This week's opt-in scores · "+allRows.length+" learner(s)"
          : "No scores yet. Opt in and complete server-verified questions to appear.";
        draw("beginner");
      });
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
    panel.appendChild(el("p", "vsh-pyq-social-muted", "Friendly practice points: 10 per correct answer. Local starter-bank attempts are browser-reported; database-linked imported questions use server-side answer verification. These are not official JEE marks."));
    panel.appendChild(el("h4", "", "Room leaderboard"));
    panel.appendChild(el("div", "vsh-pyq-social-leaderboard"));
    panel.appendChild(button("Refresh scoreboard", true, refreshScoreboard));
    panel.appendChild(button("Hide room on this device", true, function () {
      setRoomId("");
      state.room = null;
      stopPolling();
      stopRealtime();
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
  async function recordAttempt(question, correct, response, mode, mockSessionId) {
    if (!state.client || !state.user || !question || !question.id) {
      return { error: new Error("Sign in to verify and save database question attempts.") };
    }
    if (question.remoteQuestionId) {
      var graded = await state.client.rpc("submit_pyq_answer", {
        p_question_id: question.remoteQuestionId,
        p_selected_option_keys: response && response.selectedOptionKeys ? response.selectedOptionKeys : null,
        p_numeric_response: response && response.numericResponse ? response.numericResponse : null,
        p_mode: mode || "practice",
        p_room_id: state.room ? state.room.id : null,
        p_mock_session_id: mockSessionId || null
      });
      if (graded.error) {
        showStatus(messageOf(graded.error,"Server-side grading/sync failed."),true);
        return { error: graded.error };
      }
      if (graded.data && graded.data[0] && Boolean(graded.data[0].is_correct)!==Boolean(correct)) {
        showStatus("The verified server score differs from the local calculation. The server score was saved.",true);
      } else {
        showStatus("Verified attempt synced to your friend room.",false);
      }
      if (state.room) refreshScoreboard();
      return graded.data && graded.data[0] ? graded.data[0] : { error: new Error("No grading result returned.") };
    }
    if (!state.room) return { localOnly: true };
    var result = await state.client.from("pyq_room_attempts").upsert({
      room_id: state.room.id,
      user_id: state.user.id,
      question_id: String(question.id),
      is_correct: !!correct,
      answered_at: new Date().toISOString()
    }, { onConflict: "room_id,user_id,question_id" });
    if (result.error) {
      showStatus(messageOf(result.error, "Could not sync this starter-bank attempt."), true);
      return { error: result.error };
    }
    showStatus("Starter-bank attempt synced. This local sample is browser-reported, not server-verified.",false);
    refreshScoreboard();
    return { localOnly: true };
  }
  async function createMockTestSession(options) {
    options=options||{};
    if(!hasConfig()) return {error:new Error("Online database is not configured.")};
    try {
      await loadSdk();
      var client=getClient();
      if(!client) return {error:new Error("Supabase client unavailable.")};
      var session=await client.auth.getSession();
      var user=session && session.data && session.data.session && session.data.session.user;
      if(!user) return {error:new Error("Sign in to start a server-scored mock test.")};
      var questions=Array.isArray(options.questions)?options.questions:[];
      if(!questions.length || questions.some(function(q){return !q.remoteQuestionId || !q.appearanceId || q.marks===null || q.marks===undefined || q.negativeMarks===null || q.negativeMarks===undefined;})) {
        return {error:new Error("Every online mock question must have a published paper appearance and exact marking metadata.")};
      }
      var appearanceIds=questions.map(function(q){return q.appearanceId;});
      if(new Set(appearanceIds).size!==appearanceIds.length) return {error:new Error("A paper appearance was selected more than once.")};
      var result=await client.rpc("start_pyq_mock_test",{
        p_title:String(options.title||"My JEE mock test").slice(0,80),
        p_filters:options.filters||{},
        p_question_appearance_ids:appearanceIds,
        p_duration_minutes:Number(options.durationMinutes||60)
      });
      if(result.error) return {error:result.error};
      var row=Array.isArray(result.data)?result.data[0]:result.data;
      if(!row || !row.session_id) return {error:new Error("The server did not create a mock-test session.")};
      showStatus("Secure online mock-test session created. Answers and final score are checked on the server.",false);
      return {mockTestId:row.mock_test_id,sessionId:row.session_id};
    } catch(error) {
      return {error:error};
    }
  }
  async function finishMockTestSession(sessionId) {
    if(!sessionId) return {error:new Error("Mock-test session ID is missing.")};
    if(!hasConfig()) return {error:new Error("Online database is not configured.")};
    try {
      await loadSdk();
      var client=getClient();
      if(!client) return {error:new Error("Supabase client unavailable.")};
      var result=await client.rpc("finish_pyq_mock_test",{p_session_id:sessionId});
      if(result.error) return {error:result.error};
      var row=Array.isArray(result.data)?result.data[0]:result.data;
      if(!row) return {error:new Error("The server did not return a final mock-test score.")};
      return row;
    } catch(error) {
      return {error:error};
    }
  }
  var publishedQuestionPoolPromise = null;
  var publishedQuestionPoolSource = "unavailable";
  var PUBLISHED_QUESTION_CACHE_KEY = "published-verified-questions-v2";

  function publicApiEndpoint(path) {
    var base = String(config.url || "");
    while (base.charAt(base.length - 1) === "/") base = base.slice(0, -1);
    return base + path;
  }

  function publicApiHeaders(json) {
    var headers = {
      apikey: config.publishableKey,
      Accept: "application/json"
    };
    if (json) headers["Content-Type"] = "application/json";
    return headers;
  }

  async function callPublishedQuestionRpc(name, payload) {
    var response = await global.fetch(publicApiEndpoint("/rest/v1/rpc/" + name), {
      method: "POST",
      headers: publicApiHeaders(true),
      body: JSON.stringify(payload)
    });
    var raw = await response.text();
    var result = {};
    try { result = raw ? JSON.parse(raw) : {}; }
    catch (error) { result = { message: raw }; }
    if (!response.ok) {
      throw new Error("Supabase " + name + " RPC HTTP " + response.status + ": " +
        String(result.message || raw || "Request failed").slice(0, 240));
    }
    return result;
  }

  function mapPublishedQuestion(row, index) {
    var options = Array.isArray(row.options) ? row.options : [];
    var optionKeys = [];
    var optionTexts = [];
    options.forEach(function (option, optionIndex) {
      if (typeof option === "string") {
        optionKeys.push(String.fromCharCode(65 + optionIndex));
        optionTexts.push(option);
      } else {
        optionKeys.push(String(option && (option.key || option.option_key) ||
          String.fromCharCode(65 + optionIndex)));
        optionTexts.push(String(option && (option.text || option.option_text) || ""));
      }
    });
    var examNames = {
      "jee-main": "JEE Main",
      "jee-advanced": "JEE Advanced",
      "aieee": "AIEEE",
      "iit-jee": "IIT-JEE"
    };
    return {
      id: String(row.id),
      remoteQuestionId: String(row.id),
      publishedQuestionId: String(row.id),
      isPublishedQuestion: true,
      subject: row.subject,
      examId: row.exam_type,
      chapter: row.chapter || "Unclassified",
      topicId: null,
      subtopicId: null,
      difficulty: "Unclassified",
      year: row.year,
      session: row.session || "",
      shift: row.shift || "",
      paper: row.paper_code || "JEE PYQ",
      paperType: row.paper_code || "",
      questionType: row.question_type,
      type: row.question_type === "multiple-correct-mcq"
        ? "multiple-mcq"
        : (row.question_type === "single-correct-mcq" ? "mcq" : "numeric"),
      prompt: row.question_text,
      hint: "Identify the governing concept before choosing your answer.",
      options: optionTexts,
      optionKeys: optionKeys,
      answerStatus: "server-verified-on-submit",
      explanation: "Answer keys are not sent to the browser. Supabase checks this answer securely.",
      url: "#",
      date: "",
      examLabel: examNames[row.exam_type] || row.exam_type || "JEE",
      questionNumber: null,
      sourceIndex: index
    };
  }

  async function fetchPublishedQuestionRows() {
    var pageSize = 1000;
    var offset = 0;
    var expectedTotal = null;
    var rows = [];
    while (offset < 50000) {
      var params = new URLSearchParams({
        select: "id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at,practice_label",
        order: "year.desc,created_at.asc,id.asc",
        limit: String(pageSize),
        offset: String(offset)
      });
      var response = await global.fetch(
        publicApiEndpoint("/rest/v1/" + (config.questionView || "pyq_verified_questions")) + "?" + params.toString(),
        {
          method: "GET",
          headers: Object.assign(publicApiHeaders(false), {
            Prefer: "count=exact",
            "Range-Unit": "items",
            Range: offset + "-" + (offset + pageSize - 1)
          }),
          cache: "no-store"
        }
      );
      if (!response.ok) {
        throw new Error("Supabase question feed HTTP " + response.status + ": " +
          String(await response.text()).slice(0, 240));
      }
      var contentRange = response.headers.get("content-range") || "";
      var slashAt = contentRange.lastIndexOf("/");
      var totalText = slashAt >= 0 ? contentRange.slice(slashAt + 1) : "";
      if (totalText && totalText !== "*") {
        var parsedTotal = Number(totalText);
        if (Number.isSafeInteger(parsedTotal) && parsedTotal >= 0) {
          if (expectedTotal !== null && expectedTotal !== parsedTotal) {
            throw new Error("Supabase question feed count changed during pagination.");
          }
          expectedTotal = parsedTotal;
        }
      }
      var batch = await response.json();
      if (!Array.isArray(batch)) throw new Error("Supabase returned an invalid PYQ page.");
      rows = rows.concat(batch);
      offset += batch.length;
      if (expectedTotal !== null) {
        if (rows.length >= expectedTotal) break;
        if (!batch.length) break;
      } else if (batch.length < pageSize) {
        break;
      }
    }
    if (expectedTotal !== null && rows.length !== expectedTotal) {
      throw new Error("Incomplete Supabase PYQ feed: received " + rows.length + " of " + expectedTotal + " rows.");
    }
    return rows;
  }

  global.VSHPYQSocial = {
    render: render,
    recordAttempt: recordAttempt,
    createMockTestSession: createMockTestSession,
    finishMockTestSession: finishMockTestSession,
    checkPublishedAnswer: async function (questionId, selectedAnswer) {
      try {
        return await callPublishedQuestionRpc("check_pyq_answer", {
          p_question_id: questionId,
          p_selected_answer: String(selectedAnswer || "").slice(0, 120)
        });
      } catch (error) {
        return { error: error };
      }
    },
    reportPublishedIssue: async function (questionId, issueType, notes) {
      try {
        return await callPublishedQuestionRpc("report_pyq_issue", {
          p_question_id: questionId,
          p_issue_type: issueType,
          p_notes: String(notes || "").slice(0, 500)
        });
      } catch (error) {
        return { error: error };
      }
    },
    getPublishedQuestionPoolSource: function () {
      return publishedQuestionPoolSource;
    },
    loadPublishedQuestionPool: async function () {
      if (publishedQuestionPoolPromise) return publishedQuestionPoolPromise;
      publishedQuestionPoolPromise = (async function () {
        var cached = await readQuestionCache(PUBLISHED_QUESTION_CACHE_KEY);
        if (!global.navigator || !global.navigator.onLine) {
          publishedQuestionPoolSource = cached.length ? "offline-cache" : "unavailable";
          if (!cached.length) throw new Error("Offline and no saved published PYQ pack is available.");
          return cached;
        }
        if (!hasConfig()) {
          publishedQuestionPoolSource = cached.length ? "offline-cache" : "unavailable";
          if (cached.length) return cached;
          throw new Error("Supabase public question feed is not configured.");
        }
        try {
          var rows = await fetchPublishedQuestionRows();
          var questions = rows.map(mapPublishedQuestion);
          await writeQuestionCache(PUBLISHED_QUESTION_CACHE_KEY, questions);
          publishedQuestionPoolSource = "supabase";
          return questions;
        } catch (error) {
          if (cached.length) {
            publishedQuestionPoolSource = "offline-cache";
            return cached;
          }
          publishedQuestionPoolSource = "unavailable";
          publishedQuestionPoolPromise = null;
          throw error;
        }
      })();
      return publishedQuestionPoolPromise;
    }
  };
})(window, document);
