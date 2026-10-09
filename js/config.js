// Site-wide settings you might want to change.
window.TB_CONFIG = {
  // Where the game files come from (Ultimate Game Stash).
  GAME_LIST_URL: "https://raw.githubusercontent.com/bubbls/ugs-singlefile/main/game.js",
  GAME_FILE_URLS: [
    "https://raw.githubusercontent.com/bubbls/ugs-singlefile/main/UGS-Files/",
    "https://cdn.jsdelivr.net/gh/bubbls/ugs-singlefile@main/UGS-Files/",
  ],

  // Default Wisp servers for the proxy (run by MercuryWorkshop, who make Scramjet).
  WISP_SERVERS: [
    { name: "Mercury Workshop", url: "wss://wisp.mercurywork.shop/" },
    { name: "Anura", url: "wss://anura.pro/" },
  ],
};
