const $ = (selector) => document.querySelector(selector);
const fileInput = $("#fileInput");
const documentList = $("#documentList");
const toast = $("#toast");
const themeKey = "company-knowledge-theme-v1";
const themeToggle = $("#themeToggle");
function setTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
  themeToggle.querySelector(".theme-icon").textContent = dark ? "☀" : "☾";
  themeToggle.querySelector(".theme-label").textContent = dark ? "Light mode" : "Dark mode";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#111713" : "#f7f7f4";
}
setTheme(localStorage.getItem(themeKey) || "light");
themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(theme);
  try { localStorage.setItem(themeKey, theme); } catch { /* Theme still applies for this visit. */ }
});
const micButton = $("#micButton");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      const input = $("#questionInput");
      input.value = transcript;
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    }
  };
  recognition.onerror = (event) => notify(event.error === "not-allowed" ? "Allow microphone access to use voice input." : "Could not hear that. Please try again.", true);
  recognition.onend = () => micButton.classList.remove("listening");
} else {
  micButton.disabled = true;
  micButton.title = "Voice input is not supported in this browser.";
}
micButton.addEventListener("click", () => {
  if (!recognition) return;
  try { micButton.classList.add("listening"); recognition.start(); }
  catch { micButton.classList.remove("listening"); notify("Microphone is already listening."); }
});
let toastTimer;
const trashIcon = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 6h11M8 6V4h4v2m-6 0 .7 10h6.6L14 6M8.5 9v4.5m3-4.5v4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const historyKey = "northstar-chat-history-v1";
let chats = [];
let activeChatId = null;
try {
  const saved = JSON.parse(localStorage.getItem(historyKey) || "{}");
  if (Array.isArray(saved.chats)) chats = saved.chats.filter((chat) => chat.id && Array.isArray(chat.messages));
  activeChatId = chats.some((chat) => chat.id === saved.activeChatId) ? saved.activeChatId : null;
} catch {
  // The chat can still be used when browser storage is unavailable.
}

function saveHistory() {
  try {
    const savedChats = chats.map((chat) => ({ ...chat, messages: chat.messages.filter((message) => !message.pending) }));
    localStorage.setItem(historyKey, JSON.stringify({ chats: savedChats, activeChatId }));
  } catch {
    notify("Browser storage is full or unavailable. This chat may not survive a refresh.", true);
  }
}

function renderRecentChats() {
  const list = $("#recentChats");
  list.innerHTML = chats.length ? [...chats].sort((a, b) => b.updatedAt - a.updatedAt).map((chat) =>
    `<div class="sidebar-entry"><button class="recent-chat${chat.id === activeChatId ? " selected" : ""}" data-chat-id="${escapeHtml(chat.id)}" title="${escapeHtml(chat.title)}">${escapeHtml(chat.title)}</button><button class="delete-entry" data-delete-chat="${escapeHtml(chat.id)}" aria-label="Delete chat" title="Delete chat">${trashIcon}</button></div>`
  ).join("") : '<div class="empty-library">Your chats will appear here.</div>';
  list.querySelectorAll(".recent-chat").forEach((button) => button.addEventListener("click", () => {
    activeChatId = button.dataset.chatId;
    saveHistory();
    renderConversation();
  }));
  list.querySelectorAll("[data-delete-chat]").forEach((button) => button.addEventListener("click", () => {
    if (!confirm("Delete this chat from your recent chats?")) return;
    const id = button.dataset.deleteChat;
    chats = chats.filter((chat) => chat.id !== id);
    if (activeChatId === id) activeChatId = null;
    saveHistory();
    renderConversation();
    notify("Chat deleted.");
  }));
}

function renderConversation() {
  const chat = chats.find((item) => item.id === activeChatId);
  $("#messages").innerHTML = "";
  $("#welcome").style.display = chat?.messages.length ? "none" : "block";
  if (chat) for (const message of chat.messages) {
    const node = addMessage(message.role, message.content, Boolean(message.pending));
    if (message.role === "assistant" && !message.pending) renderSources(node, message.sources || []);
  }
  $(".send-button").disabled = Boolean(chat?.messages.some((message) => message.pending));
  renderRecentChats();
}

function notify(message, isError = false) {
  toast.textContent = message;
  toast.className = `toast show${isError ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = "toast"; }, 3200);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function updateDocuments(names, replace = false) {
  const existing = replace ? [] : [...documentList.querySelectorAll(".document-name")].map((node) => node.textContent);
  const unique = [...new Set([...existing, ...names])];
  documentList.innerHTML = unique.length ? unique.map((name) => {
    const type = name.toLowerCase().endsWith(".pdf") ? "pdf" : "txt";
    return `<div class="document-row sidebar-entry"><span class="file-type ${type === "txt" ? "txt" : ""}">${type.toUpperCase()}</span><span class="document-name" title="${escapeHtml(name)}">${escapeHtml(name)}</span><button class="delete-entry" data-delete-document="${escapeHtml(name)}" aria-label="Delete document" title="Delete document">${trashIcon}</button></div>`;
  }).join("") : '<div class="empty-library">Your sources will show up here.</div>';
  documentList.querySelectorAll("[data-delete-document]").forEach((button) => button.addEventListener("click", async () => {
    const name = button.dataset.deleteDocument;
    if (!confirm(`Delete all indexed chunks named "${name}" from Pinecone?`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(name)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete document.");
      const remaining = [...documentList.querySelectorAll(".document-name")].map((node) => node.textContent).filter((item) => item !== name);
      updateDocuments(remaining, true);
      notify("Document deleted from Pinecone.");
    } catch (error) {
      notify(error.message || "Could not delete document.", true);
      button.disabled = false;
    }
  }));
}

async function addFiles(files) {
  if (!files?.length) return;
  const form = new FormData();
  [...files].forEach((file) => form.append("files", file));
  const addButton = $("#addDocumentTop");
  addButton.disabled = true;
  notify("Indexing documents…");
  try {
    const response = await fetch("/api/documents", { method: "POST", body: form });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Upload failed (HTTP ${response.status}). Check the server terminal.`);
    updateDocuments(result.files);
    notify(`Added ${result.files.length} document${result.files.length === 1 ? "" : "s"} · ${result.chunks} chunks indexed`);
  } catch (error) {
    const message = error instanceof TypeError
      ? "Cannot reach the server. Run npm run dev and open http://localhost:3000."
      : error.message || "Could not index those documents.";
    notify(message, true);
  } finally {
    addButton.disabled = false;
    fileInput.value = "";
  }
}

function formatAnswer(value) {
  const raw = Array.isArray(value) ? value.map((part) => part.text || "").join("\n") : String(value ?? "");
  return escapeHtml(raw).replace(/\[([0-9]+)\]/g, '<sup class="inline-citation">[$1]</sup>').replace(/\n/g, "<br>");
}

function addMessage(role, content, loading = false) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  if (role === "assistant") {
    node.innerHTML = `<div class="message-avatar">✳</div><div class="message-body">${loading ? '<div class="answer-label">ASSISTANT</div><div class="loading-dots"><span></span><span></span><span></span></div>' : `<div class="answer-label">ASSISTANT</div><p>${formatAnswer(content)}</p>`}</div>`;
  } else {
    node.innerHTML = `<div class="message-body">${escapeHtml(content)}</div>`;
  }
  $("#messages").append(node);
  $("#conversation").scrollTop = $("#conversation").scrollHeight;
  return node;
}

function renderSources(message, sources) {
  if (!sources.length) return;
  const details = document.createElement("details");
  details.className = "answer-sources";
  details.innerHTML = `<summary>Sources (${sources.length})</summary><div class="source-list">${sources.map((source) =>
    `<article class="source-card"><div class="source-card-head">[${source.id}] ${escapeHtml(source.name)}${source.page ? ` · Page ${source.page}` : ""}</div><p>${escapeHtml(source.excerpt)}${source.excerpt.length >= 260 ? "…" : ""}</p></article>`
  ).join("")}</div>`;
  message.querySelector(".message-body").append(details);
}

async function ask(question) {
  const clean = question.trim();
  if (!clean) return;
  let chat = chats.find((item) => item.id === activeChatId);
  if (chat?.messages.some((message) => message.pending)) return;
  if (!chat) {
    chat = { id: crypto.randomUUID(), title: clean, updatedAt: Date.now(), messages: [] };
    chats.push(chat);
    activeChatId = chat.id;
  }
  chat.messages.push({ role: "user", content: clean });
  const pending = { role: "assistant", content: "", pending: true };
  chat.messages.push(pending);
  chat.updatedAt = Date.now();
  saveHistory();
  renderConversation();
  try {
    const response = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: clean }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not get an answer.");
    pending.content = result.answer;
    pending.sources = result.sources || [];
  } catch (error) {
    pending.content = error.message || "Something went wrong. Check your connection and setup.";
  } finally {
    delete pending.pending;
    chat.updatedAt = Date.now();
    saveHistory();
    if (activeChatId === chat.id) renderConversation();
    else renderRecentChats();
  }
}

$("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#questionInput");
  const question = input.value;
  input.value = "";
  input.style.height = "auto";
  ask(question);
});
$("#questionInput").addEventListener("input", (event) => {
  event.target.style.height = "auto";
  event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
});
$("#addDocumentTop").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => addFiles(event.target.files));
$("#newChat").addEventListener("click", () => {
  activeChatId = null;
  saveHistory();
  renderConversation();
  $("#questionInput").focus();
});

$("#homeLink").addEventListener("click", () => {
  activeChatId = null;
  saveHistory();
});

renderConversation();

fetch("/api/health").then((response) => response.json()).then((health) => {
  if (!health.configured) notify("Add your Gemini and Pinecone keys to .env to get started.", true);
  else fetch("/api/documents").then(async (response) => {
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load documents.");
    updateDocuments(result.files, true);
  }).catch((error) => notify(`Could not load the document library. ${error.message}`, true));
}).catch(() => notify("Start the local server to connect to your knowledge base.", true));
