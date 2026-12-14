(() => {
  "use strict";

  const STORAGE_KEY = "pdf_chatbot_sessions_v1";
  const API_ENDPOINT = "/chat";
  const MOBILE_BREAKPOINT = 840;

  // DOM Elements
  const appShell = document.getElementById("app-shell");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
  const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
  const newChatBtn = document.getElementById("new-chat-btn");
  const headerNewChatBtn = document.getElementById("header-new-chat-btn");
  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const historyList = document.getElementById("history-list");
  const historyEmpty = document.getElementById("history-empty");
  const activeChatLabel = document.getElementById("active-chat-label");

  const chatViewport = document.getElementById("chat-viewport");
  const welcomeScreen = document.getElementById("welcome-screen");
  const chatMessages = document.getElementById("chat-messages");
  const suggestionCards = document.querySelectorAll(".suggestion-card");

  const chatForm = document.getElementById("chat-form");
  const messageInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");

  // Application State
  let sessions = loadSessions();
  let currentSessionId = generateId();
  let isSending = false;

  const COPY_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  // ------------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------------

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "sess-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function loadSessions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) => item && typeof item.id === "string" && Array.isArray(item.messages)
      );
    } catch {
      return [];
    }
  }

  function saveSessions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function getSessionById(id) {
    return sessions.find((s) => s.id === id) || null;
  }

  function createTitleFromMessage(text) {
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) return "New conversation";
    return cleaned.length > 42 ? cleaned.slice(0, 42).trimEnd() + "..." : cleaned;
  }

  function formatTime(timestamp) {
    if (!timestamp) return "";
    try {
      return new Date(timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  }

  function formatRelativeDate(timestamp) {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return formatTime(timestamp);
    }
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function isMobileViewport() {
    return window.innerWidth <= MOBILE_BREAKPOINT;
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    document.execCommand("copy");
    document.body.removeChild(helper);
  }

  // ------------------------------------------------------------------------
  // Sidebar Controls
  // ------------------------------------------------------------------------

  function closeMobileSidebar() {
    appShell.classList.remove("sidebar-open");
  }

  function toggleSidebar() {
    if (isMobileViewport()) {
      appShell.classList.toggle("sidebar-open");
    } else {
      appShell.classList.toggle("sidebar-collapsed");
    }
  }

  // ------------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------------

  function renderHistory() {
    historyList.innerHTML = "";

    const sorted = [...sessions].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const hasSessions = sorted.length > 0;

    historyEmpty.hidden = hasSessions;
    clearHistoryBtn.hidden = !hasSessions;

    sorted.forEach((session) => {
      const li = document.createElement("li");
      li.className = "history-item" + (session.id === currentSessionId ? " active" : "");

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "history-item-btn";
      selectBtn.title = session.title;
      selectBtn.addEventListener("click", () => selectSession(session.id));

      const iconSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      iconSvg.setAttribute("viewBox", "0 0 24 24");
      iconSvg.setAttribute("fill", "none");
      iconSvg.setAttribute("stroke", "currentColor");
      iconSvg.setAttribute("stroke-width", "2");
      iconSvg.setAttribute("stroke-linecap", "round");
      iconSvg.setAttribute("stroke-linejoin", "round");
      iconSvg.setAttribute("class", "history-item-icon");
      iconSvg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute(
        "d",
        "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      );
      iconSvg.appendChild(path);

      const metaDiv = document.createElement("div");
      metaDiv.className = "history-item-meta";

      const titleSpan = document.createElement("span");
      titleSpan.className = "history-item-title";
      titleSpan.textContent = session.title || "Untitled chat";

      const subSpan = document.createElement("span");
      subSpan.className = "history-item-sub";
      const count = session.messages.length;
      subSpan.textContent = `${count} msg${count === 1 ? "" : "s"} • ${formatRelativeDate(
        session.updatedAt
      )}`;

      metaDiv.appendChild(titleSpan);
      metaDiv.appendChild(subSpan);
      selectBtn.appendChild(iconSvg);
      selectBtn.appendChild(metaDiv);

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "history-delete-btn";
      deleteBtn.setAttribute("aria-label", `Delete chat ${session.title}`);
      deleteBtn.title = "Delete chat";
      deleteBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
      deleteBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteSession(session.id);
      });

      li.appendChild(selectBtn);
      li.appendChild(deleteBtn);
      historyList.appendChild(li);
    });
  }

  function createAvatar(role) {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.setAttribute("aria-hidden", "true");

    if (role === "assistant") {
      avatar.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10.7l-5.1 3.7 1.9 5.9L12 16.7l-4.8 3.6 1.9-5.9L4 10.7l6.1-1.9z"></path></svg>';
    } else {
      avatar.textContent = "You";
    }
    return avatar;
  }

  function createCopyButton(getTextFn) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.setAttribute("aria-label", "Copy answer");
    btn.title = "Copy answer";
    btn.innerHTML = `${COPY_ICON}<span>Copy</span>`;

    let resetTimer = null;
    btn.addEventListener("click", async () => {
      try {
        await copyTextToClipboard(getTextFn());
        btn.classList.add("copied");
        btn.innerHTML = `${CHECK_ICON}<span>Copied</span>`;
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          btn.classList.remove("copied");
          btn.innerHTML = `${COPY_ICON}<span>Copy</span>`;
        }, 1800);
      } catch {
        // Clipboard access failed silently
      }
    });
    return btn;
  }

  function appendMessageMeta(bodyEl, { role, timestamp, isError, getTextFn }) {
    const meta = document.createElement("div");
    meta.className = "message-meta";

    if (timestamp) {
      const timeEl = document.createElement("span");
      timeEl.className = "message-time";
      timeEl.textContent = formatTime(timestamp);
      meta.appendChild(timeEl);
    }

    if (role === "assistant" && !isError) {
      meta.appendChild(createCopyButton(getTextFn));
    }

    if (meta.childNodes.length > 0) {
      bodyEl.appendChild(meta);
    }
  }

  function appendMessageElement({
    role,
    content,
    timestamp,
    isError = false,
    isLoading = false,
  }) {
    const row = document.createElement("div");
    row.className = `message-row ${role}` + (isError ? " error" : "");

    const body = document.createElement("div");
    body.className = "message-body";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    if (isLoading) {
      const loadingWrap = document.createElement("div");
      loadingWrap.className = "loading-wrap";
      loadingWrap.setAttribute("aria-label", "Generating answer");

      const dots = document.createElement("div");
      dots.className = "typing-indicator";
      dots.innerHTML = "<span></span><span></span><span></span>";

      const label = document.createElement("span");
      label.textContent = "Thinking...";

      loadingWrap.appendChild(dots);
      loadingWrap.appendChild(label);
      bubble.appendChild(loadingWrap);
    } else {
      bubble.textContent = content;
    }

    body.appendChild(bubble);

    if (!isLoading) {
      appendMessageMeta(body, {
        role,
        timestamp,
        isError,
        getTextFn: () => bubble.textContent || "",
      });
    }

    if (role === "assistant") {
      row.appendChild(createAvatar(role));
      row.appendChild(body);
    } else {
      row.appendChild(body);
      row.appendChild(createAvatar(role));
    }

    chatMessages.appendChild(row);
    scrollToBottom();
    return { row, bubble, body };
  }

  function renderCurrentChat() {
    const activeSession = getSessionById(currentSessionId);
    chatMessages.innerHTML = "";

    if (!activeSession || activeSession.messages.length === 0) {
      welcomeScreen.hidden = false;
      activeChatLabel.textContent = "New conversation";
    } else {
      welcomeScreen.hidden = true;
      activeChatLabel.textContent = activeSession.title;
      activeSession.messages.forEach((msg) => appendMessageElement(msg));
    }

    renderHistory();
    scrollToBottom();
  }

  function scrollToBottom() {
    chatViewport.scrollTop = chatViewport.scrollHeight;
  }

  // ------------------------------------------------------------------------
  // Session Management
  // ------------------------------------------------------------------------

  function startNewChat() {
    if (isSending) return;
    currentSessionId = generateId();
    renderCurrentChat();
    if (isMobileViewport()) {
      closeMobileSidebar();
    }
    messageInput.focus();
  }

  function selectSession(sessionId) {
    if (isSending) return;
    if (!getSessionById(sessionId)) return;

    currentSessionId = sessionId;
    renderCurrentChat();
    if (isMobileViewport()) {
      closeMobileSidebar();
    }
    messageInput.focus();
  }

  function deleteSession(sessionId) {
    if (isSending) return;
    sessions = sessions.filter((s) => s.id !== sessionId);
    saveSessions();

    if (currentSessionId === sessionId) {
      currentSessionId = generateId();
    }
    renderCurrentChat();
  }

  function clearAllSessions() {
    if (isSending) return;
    sessions = [];
    saveSessions();
    currentSessionId = generateId();
    renderCurrentChat();
  }

  // ------------------------------------------------------------------------
  // Composer Helpers
  // ------------------------------------------------------------------------

  function autoResizeInput() {
    messageInput.style.height = "auto";
    messageInput.style.height = Math.min(messageInput.scrollHeight, 160) + "px";
  }

  function updateSendButtonState() {
    const hasText = messageInput.value.trim().length > 0;
    sendBtn.disabled = isSending || !hasText;
  }

  // ------------------------------------------------------------------------
  // Backend API Integration: POST /chat
  // ------------------------------------------------------------------------

  async function sendMessage(rawText) {
    const message = rawText.trim();
    if (!message || isSending) return;

    isSending = true;
    updateSendButtonState();

    let session = getSessionById(currentSessionId);
    const now = Date.now();
    if (!session) {
      session = {
        id: currentSessionId,
        title: createTitleFromMessage(message),
        createdAt: now,
        updatedAt: now,
        messages: [],
      };
      sessions.unshift(session);
    }

    const userMsg = {
      role: "user",
      content: message,
      timestamp: now,
    };
    session.messages.push(userMsg);
    session.updatedAt = now;
    saveSessions();

    welcomeScreen.hidden = true;
    activeChatLabel.textContent = session.title;
    appendMessageElement(userMsg);
    renderHistory();

    messageInput.value = "";
    autoResizeInput();
    updateSendButtonState();

    const loadingUI = appendMessageElement({
      role: "assistant",
      content: "",
      isLoading: true,
    });

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message,
          session_id: currentSessionId,
        }),
      });

      if (!response.ok) {
        let detail = "";
        try {
          const errJson = await response.json();
          if (errJson && errJson.detail) {
            detail = `: ${errJson.detail}`;
          }
        } catch {
          // Ignore non-JSON error payload
        }
        throw new Error(`Server error ${response.status}${detail}`);
      }

      const data = await response.json();
      const answerText =
        typeof data.answer === "string" && data.answer.trim().length > 0
          ? data.answer
          : "No answer returned by the server.";

      const replyTime = Date.now();
      session.messages.push({
        role: "assistant",
        content: answerText,
        timestamp: replyTime,
      });
      session.updatedAt = replyTime;
      saveSessions();

      loadingUI.bubble.textContent = answerText;
      appendMessageMeta(loadingUI.body, {
        role: "assistant",
        timestamp: replyTime,
        isError: false,
        getTextFn: () => loadingUI.bubble.textContent || "",
      });
      renderHistory();
    } catch (error) {
      const errorTime = Date.now();
      const errorMessage = `Error: ${error.message}`;

      session.messages.push({
        role: "assistant",
        content: errorMessage,
        timestamp: errorTime,
        isError: true,
      });
      session.updatedAt = errorTime;
      saveSessions();

      loadingUI.row.classList.add("error");
      loadingUI.bubble.textContent = errorMessage;
      appendMessageMeta(loadingUI.body, {
        role: "assistant",
        timestamp: errorTime,
        isError: true,
        getTextFn: () => "",
      });
      renderHistory();
    } finally {
      isSending = false;
      updateSendButtonState();
      scrollToBottom();
      messageInput.focus();
    }
  }

  // ------------------------------------------------------------------------
  // Event Listeners
  // ------------------------------------------------------------------------

  sidebarToggleBtn.addEventListener("click", toggleSidebar);
  sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
  sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  newChatBtn.addEventListener("click", startNewChat);
  headerNewChatBtn.addEventListener("click", startNewChat);
  clearHistoryBtn.addEventListener("click", clearAllSessions);

  suggestionCards.forEach((card) => {
    card.addEventListener("click", () => {
      const prompt = card.getAttribute("data-prompt") || "";
      sendMessage(prompt);
    });
  });

  messageInput.addEventListener("input", () => {
    autoResizeInput();
    updateSendButtonState();
  });

  messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!sendBtn.disabled) {
        sendMessage(messageInput.value);
      }
    }
  });

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(messageInput.value);
  });

  window.addEventListener("resize", () => {
    if (!isMobileViewport()) {
      closeMobileSidebar();
    }
  });

  // Initialize
  renderCurrentChat();
  updateSendButtonState();
})();
