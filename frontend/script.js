const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const send = document.getElementById("send");

function addMsg(text, sender = "bot") {
  const div = document.createElement("div");
  div.className = sender === "user" ? "msg user" : "msg";
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

function reply(cmd) {
  const q = cmd.toLowerCase().trim();
  if (!q) return;
  if (q.includes("time")) {
    return "Current time: " + new Date().toLocaleTimeString();
  }
  if (q.includes("date")) {
    return "Today's date: " + new Date().toLocaleDateString();
  }
  if (q.includes("hello") || q.includes("hi") || q.includes("jarvis")) {
    return "J.A.R.V.I.S online. How can I assist you?";
  }
  return "Command received: " + cmd + " — System ready.";
}

function sendMessage() {
  const text = input.value.trim();
  if (!text) return;
  addMsg(text, "user");
  input.value = "";
  setTimeout(() => {
    addMsg(reply(text), "bot");
  }, 250);
}

send.addEventListener("click", sendMessage);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendMessage();
});

addMsg("J.A.R.V.I.S mobile interface initialized.", "bot");

