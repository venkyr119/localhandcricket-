(function () {
  const fab = document.getElementById("chat-fab");
  const fabBadge = document.getElementById("chat-fab-badge");
  const panel = document.getElementById("chat-panel");
  const closeBtn = document.getElementById("chat-close-btn");
  const messagesEl = document.getElementById("chat-messages");
  const emptyEl = document.getElementById("chat-empty");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const errorEl = document.getElementById("chat-error");

  let host = null;
  let isOpen = false;
  let loaded = false;
  let unreadCount = 0;
  let messages = [];
  let chatPollTimer = null;
  const seenIds = new Set();

  function formatTime(iso) {
    const d = iso ? new Date(iso) : null;
    if (!d || Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function updateBadge() {
    if (!fabBadge) return;
    if (unreadCount > 0 && !isOpen) {
      fabBadge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      fabBadge.hidden = false;
    } else {
      fabBadge.hidden = true;
    }
  }

  function appendMessageNode(msg) {
    const currentUser = host && host.getCurrentUser();
    const isMe = Boolean(currentUser && msg.userId === currentUser.id);

    const item = document.createElement("div");
    item.className = `chat-msg${isMe ? " is-me" : ""}`;

    const avatar = document.createElement("div");
    avatar.className = "brand-mark chat-avatar";
    if (host && typeof host.renderAvatarElement === "function") {
      host.renderAvatarElement(avatar, { name: msg.userName, avatarUrl: msg.userAvatarUrl });
    } else {
      avatar.textContent = (msg.userName || "U").trim().charAt(0).toUpperCase() || "U";
    }

    const bubbleWrap = document.createElement("div");
    bubbleWrap.className = "chat-bubble-wrap";

    const meta = document.createElement("div");
    meta.className = "chat-meta";
    const nameEl = document.createElement("span");
    nameEl.className = "chat-author";
    nameEl.textContent = isMe ? "You" : msg.userName || "Player";
    meta.appendChild(nameEl);

    if (msg.userRole === "organiser") {
      const roleTag = document.createElement("span");
      roleTag.className = "chat-role-tag";
      roleTag.textContent = "ORG";
      meta.appendChild(roleTag);
    }

    const timeEl = document.createElement("span");
    timeEl.className = "chat-time";
    timeEl.textContent = formatTime(msg.sentAt);
    meta.appendChild(timeEl);

    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = msg.text;

    bubbleWrap.append(meta, bubble);
    item.append(avatar, bubbleWrap);
    messagesEl.appendChild(item);
  }

  function scrollToBottom() {
    if (!messagesEl) return;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderAll() {
    if (!messagesEl) return;
    messagesEl.textContent = "";
    emptyEl.hidden = messages.length > 0;
    for (const msg of messages) {
      appendMessageNode(msg);
    }
    scrollToBottom();
  }

  function setError(msg) {
    if (!errorEl) return;
    if (!msg) {
      errorEl.hidden = true;
      errorEl.textContent = "";
      return;
    }
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }

  async function loadMessages() {
    if (!host) return;
    try {
      const res = await host.apiRequest("/api/chat");
      const list = Array.isArray(res.messages) ? res.messages : [];
      messages = [];
      seenIds.clear();
      for (const m of list) {
        if (!seenIds.has(m.id)) {
          seenIds.add(m.id);
          messages.push(m);
        }
      }
      loaded = true;
      renderAll();
    } catch (err) {
      setError(err.message);
    }
  }

  function openPanel() {
    if (!panel) return;
    isOpen = true;
    unreadCount = 0;
    updateBadge();
    panel.hidden = false;
    fab.classList.add("is-open");
    setError("");
    if (!loaded) {
      loadMessages();
    } else {
      renderAll();
    }
    if (!chatPollTimer) {
      chatPollTimer = setInterval(() => {
        if (isOpen) loadMessages();
      }, 4000);
    }
    setTimeout(() => {
      if (input && !input.disabled) input.focus();
    }, 50);
  }

  function closePanel() {
    if (!panel) return;
    isOpen = false;
    panel.hidden = true;
    fab.classList.remove("is-open");
    if (chatPollTimer) {
      clearInterval(chatPollTimer);
      chatPollTimer = null;
    }
    updateBadge();
  }

  function onMessage(msg) {
    if (!msg || !msg.id || seenIds.has(msg.id)) return;
    seenIds.add(msg.id);
    messages.push(msg);
    if (messages.length > 100) {
      const removed = messages.shift();
      if (removed) seenIds.delete(removed.id);
    }
    if (isOpen) {
      emptyEl.hidden = true;
      appendMessageNode(msg);
      scrollToBottom();
    } else {
      const currentUser = host && host.getCurrentUser();
      if (!currentUser || msg.userId !== currentUser.id) {
        unreadCount += 1;
        updateBadge();
      }
    }
  }

  function show() {
    if (!fab) return;
    fab.hidden = false;
    updateBadge();
    if (!loaded) loadMessages();
  }

  function hide() {
    closePanel();
    if (fab) fab.hidden = true;
    loaded = false;
    unreadCount = 0;
    messages = [];
    seenIds.clear();
    updateBadge();
  }

  function init(hostApi) {
    host = hostApi;
    if (!fab || !panel || !form) return;

    fab.addEventListener("click", () => {
      if (isOpen) closePanel();
      else openPanel();
    });

    closeBtn.addEventListener("click", closePanel);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen) closePanel();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      setError("");
      sendBtn.disabled = true;
      try {
        const res = await host.apiRequest("/api/chat", {
          method: "POST",
          body: JSON.stringify({ text }),
        });
        input.value = "";
        if (res.message) onMessage(res.message);
      } catch (err) {
        setError(err.message);
      } finally {
        sendBtn.disabled = false;
        input.focus();
      }
    });
  }

  window.GlobalChatUI = { init, show, hide, onMessage, open: openPanel, close: closePanel };
})();
