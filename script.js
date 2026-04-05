const STORAGE_KEY = "tic-tac-toe-arena-state";
const MAX_HISTORY = 12;
const BOT_NAME = "Computer Bot";

const modeCards = Array.from(document.querySelectorAll(".mode-card"));
const playerForm = document.getElementById("player-form");
const playerXInput = document.getElementById("player-x");
const playerOInput = document.getElementById("player-o");
const playerXLabel = document.getElementById("label-player-x");
const playerOLabel = document.getElementById("label-player-o");
const statusText = document.getElementById("status");
const modeHeading = document.getElementById("mode-heading");
const modePill = document.getElementById("mode-pill");
const resetBoardButton = document.getElementById("reset-board");
const clearHistoryButton = document.getElementById("clear-history");
const cells = Array.from(document.querySelectorAll(".cell"));
const historyList = document.getElementById("history-list");

const scoreLabelX = document.getElementById("score-label-x");
const scoreLabelO = document.getElementById("score-label-o");
const winsX = document.getElementById("wins-x");
const winsO = document.getElementById("wins-o");
const roleX = document.getElementById("role-x");
const roleO = document.getElementById("role-o");
const drawCount = document.getElementById("draw-count");
const matchCount = document.getElementById("match-count");

const onlinePanel = document.getElementById("online-panel");
const onlineStatus = document.getElementById("online-status");
const hostRoomButton = document.getElementById("host-room");
const joinRoomButton = document.getElementById("join-room");
const roomCodeInput = document.getElementById("room-code");
const copyRoomButton = document.getElementById("copy-room");
const firstTurnSelect = document.getElementById("first-turn");
const presenceDot = document.getElementById("presence-dot");
const presenceText = document.getElementById("presence-text");

const modeLabels = {
  local: {
    heading: "Friend Nearby",
    pill: "Local",
    playerX: "Player X",
    playerO: "Player O",
  },
  bot: {
    heading: "Computer Bot",
    pill: "Bot",
    playerX: "Your Name",
    playerO: "Bot Name",
  },
  online: {
    heading: "Online Friend",
    pill: "Online",
    playerX: "Host Player",
    playerO: "Guest Player",
  },
};

const winLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

let state = {
  mode: "local",
  players: {
    local: { X: "Player X", O: "Player O" },
    bot: { X: "Player", O: BOT_NAME },
    online: { X: "Host", O: "Guest" },
  },
  stats: {
    local: { X: 0, O: 0, draw: 0, matches: [] },
    bot: { X: 0, O: 0, draw: 0, matches: [] },
    online: { X: 0, O: 0, draw: 0, matches: [] },
  },
};

let board = Array(9).fill("");
let currentPlayer = "X";
let roundFinished = true;
let peer = null;
let connection = null;
let onlineRole = null;
let mySymbol = null;
let onlineReady = false;
let onlineStarterPreference = "X";
let onlineStarter = "X";

const getModeStats = () => state.stats[state.mode];
const getModePlayers = () => state.players[state.mode];

const saveState = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
};

const updatePresence = (isOnline, text) => {
  presenceDot.classList.toggle("online", isOnline);
  presenceDot.classList.toggle("offline", !isOnline);
  presenceText.textContent = text;
};

const loadState = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return;
  }

  try {
    const parsed = JSON.parse(saved);
    if (parsed?.players && parsed?.stats) {
      state = {
        mode: ["local", "bot", "online"].includes(parsed.mode) ? parsed.mode : "local",
        players: {
          local: {
            X: parsed.players.local?.X?.trim?.() || "Player X",
            O: parsed.players.local?.O?.trim?.() || "Player O",
          },
          bot: {
            X: parsed.players.bot?.X?.trim?.() || "Player",
            O: parsed.players.bot?.O?.trim?.() || BOT_NAME,
          },
          online: {
            X: parsed.players.online?.X?.trim?.() || "Host",
            O: parsed.players.online?.O?.trim?.() || "Guest",
          },
        },
        stats: {
          local: normalizeStats(parsed.stats.local),
          bot: normalizeStats(parsed.stats.bot),
          online: normalizeStats(parsed.stats.online),
        },
      };
    }
  } catch (error) {
    console.error("Unable to load saved records.", error);
  }
};

function normalizeStats(stats) {
  return {
    X: Number(stats?.X) || 0,
    O: Number(stats?.O) || 0,
    draw: Number(stats?.draw) || 0,
    matches: Array.isArray(stats?.matches) ? stats.matches.slice(0, MAX_HISTORY) : [],
  };
}

const normalizeName = (value, fallback) => {
  const clean = value.trim().replace(/\s+/g, " ");
  return clean || fallback;
};

const formatWins = (count) => `${count} win${count === 1 ? "" : "s"}`;
const formatDraws = (count) => `${count} draw${count === 1 ? "" : "s"}`;
const formatMatches = (count) => `${count} recorded match${count === 1 ? "" : "es"}`;

const updateInputsForMode = () => {
  const labels = modeLabels[state.mode];
  const players = getModePlayers();

  modeCards.forEach((card) => {
    card.classList.toggle("active", card.dataset.mode === state.mode);
  });

  modeHeading.textContent = labels.heading;
  modePill.textContent = labels.pill;
  playerXLabel.textContent = labels.playerX;
  playerOLabel.textContent = labels.playerO;
  playerXInput.value = players.X === "Player X" || players.X === "Player" || players.X === "Host" ? "" : players.X;
  playerOInput.value =
    state.mode === "bot"
      ? players.O === BOT_NAME
        ? BOT_NAME
        : players.O
      : players.O === "Player O" || players.O === "Guest"
        ? ""
        : players.O;

  playerOInput.disabled = state.mode === "bot";
  if (state.mode === "bot") {
    playerOInput.value = BOT_NAME;
  }

  onlinePanel.classList.toggle("hidden", state.mode !== "online");
};

const updateScoreboard = () => {
  const players = getModePlayers();
  const stats = getModeStats();

  scoreLabelX.textContent = players.X;
  scoreLabelO.textContent = players.O;
  winsX.textContent = formatWins(stats.X);
  winsO.textContent = formatWins(stats.O);
  roleX.textContent = `${players.X} plays as X`;
  roleO.textContent = `${players.O} plays as O`;
  drawCount.textContent = formatDraws(stats.draw);
  matchCount.textContent = formatMatches(stats.matches.length);
};

const renderHistory = () => {
  const stats = getModeStats();
  historyList.innerHTML = "";

  if (!stats.matches.length) {
    historyList.innerHTML = '<li class="empty-state">No matches recorded yet for this mode.</li>';
    return;
  }

  stats.matches.forEach((match) => {
    const item = document.createElement("li");
    item.className = "history-item";

    const title = document.createElement("p");
    title.className = "history-result";
    title.textContent = match.result;

    const meta = document.createElement("p");
    meta.className = "history-meta";
    meta.textContent = `${match.players} • ${match.modeLabel} • ${match.playedAt}`;

    item.append(title, meta);
    historyList.appendChild(item);
  });
};

const renderBoard = () => {
  cells.forEach((cell, index) => {
    const value = board[index];
    cell.textContent = value;
    cell.className = "cell";

    if (value) {
      cell.classList.add("filled", value.toLowerCase());
    }
  });
};

const setStatusForTurn = () => {
  const players = getModePlayers();

  if (state.mode === "online") {
    if (!onlineReady) {
      statusText.textContent = "Create or join a room, then wait for both players to connect.";
      return;
    }

    if (currentPlayer === mySymbol) {
      statusText.textContent = `Your turn (${currentPlayer})`;
    } else {
      statusText.textContent = `${players[currentPlayer]}'s turn (${currentPlayer})`;
    }
    return;
  }

  statusText.textContent = `${players[currentPlayer]}'s turn (${currentPlayer})`;
};

const startRound = (shouldBroadcast = true) => {
  if (state.mode === "online" && (!connection || onlineRole === "host")) {
    onlineStarter = pickStarter();
  }

  board = Array(9).fill("");
  currentPlayer = onlineStarter === "O" && state.mode === "online" ? "O" : "X";
  if (state.mode !== "online") {
    currentPlayer = "X";
  }
  roundFinished = false;
  renderBoard();
  setStatusForTurn();

  if (state.mode === "online" && shouldBroadcast) {
    sendOnline({
      type: "start-round",
      playerX: state.players.online.X,
      playerO: state.players.online.O,
      starter: onlineStarter,
      board,
      currentPlayer,
    });
  }

  if (state.mode === "bot" && currentPlayer === "O") {
    scheduleBotMove();
  }
};

const recordMatch = (winner) => {
  const players = getModePlayers();
  const stats = getModeStats();
  let result = "Draw game";

  if (winner === "X" || winner === "O") {
    stats[winner] += 1;
    result = `${players[winner]} won this round`;
  } else {
    stats.draw += 1;
  }

  stats.matches.unshift({
    result,
    players: `${players.X} vs ${players.O}`,
    modeLabel: modeLabels[state.mode].heading,
    playedAt: new Date().toLocaleString(),
  });

  stats.matches = stats.matches.slice(0, MAX_HISTORY);
  saveState();
  updateScoreboard();
  renderHistory();
};

const getWinner = () => {
  for (const [a, b, c] of winLines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { symbol: board[a], line: [a, b, c] };
    }
  }

  if (board.every(Boolean)) {
    return { symbol: "draw", line: [] };
  }

  return null;
};

const finishRound = (winnerInfo, shouldRecord = true) => {
  roundFinished = true;

  if (winnerInfo.symbol === "draw") {
    statusText.textContent = "It is a draw. Press New Round to play again.";
    if (shouldRecord) {
      recordMatch("draw");
    }
    return;
  }

  winnerInfo.line.forEach((index) => {
    cells[index].classList.add("win");
  });

  statusText.textContent = `${getModePlayers()[winnerInfo.symbol]} wins the round. Press New Round to continue.`;
  if (shouldRecord) {
    recordMatch(winnerInfo.symbol);
  }
};

const applyMove = (index, symbol, shouldBroadcast = true) => {
  if (roundFinished || board[index] || currentPlayer !== symbol) {
    return;
  }

  board[index] = symbol;
  renderBoard();

  const winnerInfo = getWinner();
  if (winnerInfo) {
    finishRound(winnerInfo, true);

    if (state.mode === "online" && shouldBroadcast) {
      sendOnline({
        type: "move",
        index,
        symbol,
        board,
        currentPlayer,
        winner: winnerInfo,
      });
    }
    return;
  }

  currentPlayer = currentPlayer === "X" ? "O" : "X";
  setStatusForTurn();

  if (state.mode === "online" && shouldBroadcast) {
    sendOnline({
      type: "move",
      index,
      symbol,
      board,
      currentPlayer,
      winner: null,
    });
  }

  if (state.mode === "bot" && currentPlayer === "O") {
    scheduleBotMove();
  }
};

const handleCellClick = (index) => {
  if (roundFinished) {
    return;
  }

  if (state.mode === "online") {
    if (!onlineReady) {
      statusText.textContent = "Connect the room first.";
      return;
    }

    if (mySymbol !== currentPlayer) {
      statusText.textContent = "Wait for your online friend to play.";
      return;
    }
  }

  applyMove(index, currentPlayer, true);
};

const chooseBotMove = () => {
  const bot = "O";
  const human = "X";

  for (const line of winLines) {
    const marks = line.map((index) => board[index]);
    if (marks.filter((mark) => mark === bot).length === 2 && marks.includes("")) {
      return line[marks.indexOf("")];
    }
  }

  for (const line of winLines) {
    const marks = line.map((index) => board[index]);
    if (marks.filter((mark) => mark === human).length === 2 && marks.includes("")) {
      return line[marks.indexOf("")];
    }
  }

  const preferred = [4, 0, 2, 6, 8, 1, 3, 5, 7];
  return preferred.find((index) => !board[index]);
};

const scheduleBotMove = () => {
  window.setTimeout(() => {
    if (state.mode !== "bot" || roundFinished || currentPlayer !== "O") {
      return;
    }
    const move = chooseBotMove();
    if (typeof move === "number") {
      applyMove(move, "O", false);
    }
  }, 450);
};

const resetOnlineConnection = () => {
  onlineReady = false;
  mySymbol = null;
  onlineRole = null;
  onlineStarterPreference = firstTurnSelect.value;
  onlineStarter = onlineStarterPreference === "random" ? "X" : onlineStarterPreference;

  if (connection) {
    connection.close();
    connection = null;
  }

  if (peer) {
    peer.destroy();
    peer = null;
  }

  updatePresence(false, "Friend offline");
};

const sendOnline = (payload) => {
  if (connection?.open) {
    connection.send(payload);
  }
};

const updateOnlineStatus = (text) => {
  onlineStatus.textContent = text;
};

const pickStarter = () => {
  if (onlineStarterPreference === "random") {
    return Math.random() < 0.5 ? "X" : "O";
  }
  return onlineStarterPreference === "O" ? "O" : "X";
};

const generateRoomCode = () => {
  return `TTT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
};

const applyOnlinePlayers = (payload) => {
  state.players.online.X = normalizeName(payload.playerX || state.players.online.X, "Host");
  state.players.online.O = normalizeName(payload.playerO || state.players.online.O, "Guest");
  saveState();
  updateInputsForMode();
  updateScoreboard();
  renderHistory();
};

const bindConnection = (conn, role) => {
  connection = conn;
  onlineRole = role;
  mySymbol = role === "host" ? "X" : "O";

  connection.on("open", () => {
    onlineReady = role === "host" ? false : true;

    if (role === "host") {
      updateOnlineStatus(`Room connected. Share code ${peer.id} and start playing.`);
      sendOnline({
        type: "sync-state",
        playerX: state.players.online.X,
        playerO: state.players.online.O,
        starter: onlineStarter,
        board,
        currentPlayer,
      });
    } else {
      updateOnlineStatus(`Joined room ${roomCodeInput.value.trim().toUpperCase()}. Waiting for host sync.`);
      sendOnline({
        type: "player-joined",
        playerO: state.players.online.O,
      });
    }
  });

  connection.on("data", (message) => {
    if (!message?.type) {
      return;
    }

    if (message.type === "player-joined" && onlineRole === "host") {
      state.players.online.O = normalizeName(message.playerO || "Guest", "Guest");
      onlineReady = true;
      updatePresence(true, `${state.players.online.O} is online`);
      saveState();
      updateInputsForMode();
      updateScoreboard();
      updateOnlineStatus(`Friend joined room ${peer.id}. ${state.players.online.X} is X and ${state.players.online.O} is O.`);
      startRound(true);
      return;
    }

    if (message.type === "sync-state") {
      applyOnlinePlayers(message);
      onlineStarter = message.starter === "O" ? "O" : "X";
      board = Array.isArray(message.board) ? message.board.slice(0, 9) : Array(9).fill("");
      currentPlayer = message.currentPlayer === "O" ? "O" : "X";
      onlineReady = true;
      roundFinished = board.some(Boolean) ? false : roundFinished;
      renderBoard();
      setStatusForTurn();
      updatePresence(true, `${state.players.online.X} is online`);
      updateOnlineStatus(`Connected. ${state.players.online.X} is X and ${state.players.online.O} is O.`);
      return;
    }

    if (message.type === "start-round") {
      applyOnlinePlayers(message);
      onlineStarter = message.starter === "O" ? "O" : "X";
      board = Array.isArray(message.board) ? message.board.slice(0, 9) : Array(9).fill("");
      currentPlayer = message.currentPlayer === "O" ? "O" : "X";
      roundFinished = false;
      renderBoard();
      setStatusForTurn();
      return;
    }

    if (message.type === "move") {
      board = Array.isArray(message.board) ? message.board.slice(0, 9) : board;
      currentPlayer = message.currentPlayer === "O" ? "O" : "X";
      renderBoard();

      if (message.winner) {
        finishRound(message.winner, true);
      } else {
        roundFinished = false;
        setStatusForTurn();
      }
      return;
    }

    if (message.type === "leaving") {
      onlineReady = false;
      roundFinished = true;
      updatePresence(false, "Friend left the website");
      updateOnlineStatus("Your friend left the website or closed the tab.");
      statusText.textContent = "Online friend disconnected.";
    }
  });

  connection.on("close", () => {
    onlineReady = false;
    roundFinished = true;
    updatePresence(false, "Friend offline");
    updateOnlineStatus("Connection closed. Host again or join a new room.");
    statusText.textContent = "Online friend disconnected.";
  });

  connection.on("error", () => {
    onlineReady = false;
    updatePresence(false, "Friend offline");
    updateOnlineStatus("Online connection failed. Try hosting or joining again.");
  });
};

const hostOnlineRoom = () => {
  resetOnlineConnection();

  if (typeof Peer === "undefined") {
    updateOnlineStatus("Online mode could not load. Check internet and reload the page.");
    return;
  }

  state.players.online.X = normalizeName(playerXInput.value, state.players.online.X || "Host");
  state.players.online.O = normalizeName(playerOInput.value, "Guest");
  saveState();
  updateInputsForMode();
  updateScoreboard();
  onlineStarterPreference = firstTurnSelect.value;
  onlineStarter = pickStarter();

  const roomCode = generateRoomCode();
  roomCodeInput.value = roomCode;
  updateOnlineStatus(`Creating room ${roomCode}...`);
  updatePresence(false, "Waiting for friend to join");

  peer = new Peer(roomCode);

  peer.on("open", (id) => {
    onlineRole = "host";
    mySymbol = "X";
    board = Array(9).fill("");
    currentPlayer = onlineStarter;
    roundFinished = true;
    renderBoard();
    statusText.textContent = "Room ready. Send the room code to your friend and wait for them to join.";
    updateOnlineStatus(`Room ${id} created. Share this code with your friend.`);
  });

  peer.on("connection", (conn) => {
    bindConnection(conn, "host");
  });

  peer.on("error", () => {
    updateOnlineStatus("Could not host this room. Try again for a new code.");
  });
};

const joinOnlineRoom = () => {
  resetOnlineConnection();

  if (typeof Peer === "undefined") {
    updateOnlineStatus("Online mode could not load. Check internet and reload the page.");
    return;
  }

  const roomCode = roomCodeInput.value.trim();
  if (!roomCode) {
    updateOnlineStatus("Enter the host room code first.");
    return;
  }

  state.players.online.O = normalizeName(playerOInput.value, state.players.online.O || "Guest");
  saveState();
  updateInputsForMode();
  updateScoreboard();
  onlineStarterPreference = firstTurnSelect.value;
  updatePresence(false, "Connecting to host");

  updateOnlineStatus(`Joining room ${roomCode}...`);
  peer = new Peer();

  peer.on("open", () => {
    onlineRole = "guest";
    mySymbol = "O";
    const conn = peer.connect(roomCode);
    bindConnection(conn, "guest");
  });

  peer.on("error", () => {
    updateOnlineStatus("Could not join this room. Check the code and try again.");
  });
};

const clearCurrentModeHistory = () => {
  state.stats[state.mode] = { X: 0, O: 0, draw: 0, matches: [] };
  saveState();
  updateScoreboard();
  renderHistory();
  startRound(state.mode !== "online");
};

const switchMode = (mode) => {
  if (state.mode === mode) {
    return;
  }

  if (state.mode === "online") {
    resetOnlineConnection();
    updateOnlineStatus("Choose host or join to play with a distant friend.");
  }

  state.mode = mode;
  saveState();
  updateInputsForMode();
  updateScoreboard();
  renderHistory();
  board = Array(9).fill("");
  roundFinished = true;
  renderBoard();

  if (mode === "online") {
    updatePresence(false, "Friend offline");
    statusText.textContent = "Set names, then host or join a room.";
  } else {
    startRound(false);
  }
};

playerForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (state.mode === "local") {
    state.players.local.X = normalizeName(playerXInput.value, "Player X");
    state.players.local.O = normalizeName(playerOInput.value, "Player O");
  }

  if (state.mode === "bot") {
    state.players.bot.X = normalizeName(playerXInput.value, "Player");
    state.players.bot.O = BOT_NAME;
  }

  if (state.mode === "online") {
    state.players.online.X = normalizeName(playerXInput.value, "Host");
    state.players.online.O = normalizeName(playerOInput.value, "Guest");
  }

  saveState();
  updateInputsForMode();
  updateScoreboard();
  renderHistory();

  if (state.mode === "online") {
    statusText.textContent = "Now host a room or join your friend's room code.";
    return;
  }

  startRound(false);
});

modeCards.forEach((card) => {
  card.addEventListener("click", () => switchMode(card.dataset.mode));
});

resetBoardButton.addEventListener("click", () => {
  if (state.mode === "online" && !onlineReady) {
    statusText.textContent = "Connect the online room first.";
    return;
  }
  startRound(true);
});

clearHistoryButton.addEventListener("click", clearCurrentModeHistory);
hostRoomButton.addEventListener("click", hostOnlineRoom);
joinRoomButton.addEventListener("click", joinOnlineRoom);

copyRoomButton.addEventListener("click", async () => {
  const roomCode = roomCodeInput.value.trim();
  if (!roomCode) {
    updateOnlineStatus("Create a room code first.");
    return;
  }

  try {
    await navigator.clipboard.writeText(roomCode);
    updateOnlineStatus(`Room code ${roomCode} copied.`);
  } catch (error) {
    updateOnlineStatus("Could not copy automatically. Please copy the room code manually.");
  }
});

firstTurnSelect.addEventListener("change", () => {
  onlineStarterPreference = firstTurnSelect.value;
});

cells.forEach((cell, index) => {
  cell.addEventListener("click", () => handleCellClick(index));
});

window.addEventListener("beforeunload", () => {
  sendOnline({ type: "leaving" });
  resetOnlineConnection();
});

loadState();
onlineStarterPreference = firstTurnSelect.value;
updateInputsForMode();
updateScoreboard();
renderHistory();
renderBoard();

if (state.mode === "online") {
  updatePresence(false, "Friend offline");
  statusText.textContent = "Set names, then host or join a room.";
  updateOnlineStatus("Choose host or join to play with a distant friend.");
} else {
  startRound(false);
}
