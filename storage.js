const fs = require('fs');
const path = require('path');

const SCORES_FILE  = path.join(__dirname, 'data_scores.json');
const USERS_FILE   = path.join(__dirname, 'data_users.json');
const WALLETS_FILE = path.join(__dirname, 'data_wallets.json');

function loadJSON(file, fallback) {
    try {
        if (fs.existsSync(file)) {
            return JSON.parse(fs.readFileSync(file, 'utf8'));
        }
    } catch (e) {
        console.error(`Failed to load ${file}:`, e.message);
    }
    return fallback;
}

function saveJSON(file, data) {
    try {
        fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
        console.error(`Failed to save ${file}:`, e.message);
    }
}

function loadScores() {
    const raw = loadJSON(SCORES_FILE, {});
    return new Map(Object.entries(raw));
}

function saveScores(scoresMap) {
    const raw = Object.fromEntries(scoresMap);
    saveJSON(SCORES_FILE, raw);
}

function loadUsers() {
    return loadJSON(USERS_FILE, {});
}

function saveUsers(usersObj) {
    saveJSON(USERS_FILE, usersObj);
}

function loadWallets() {
    return loadJSON(WALLETS_FILE, {});
}

function saveWallets(walletsObj) {
    saveJSON(WALLETS_FILE, walletsObj);
}

module.exports = { loadScores, saveScores, loadUsers, saveUsers, loadWallets, saveWallets };