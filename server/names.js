// Username / map-name filter: blocks slurs, profanity and reserved names
// (also catches simple look-alikes such as "n00b" style substitutions).
"use strict";
const BLOCK = ["fuck", "shit", "cunt", "bitch", "nigg", "nigr", "fag", "rape", "nazi", "hitler", "porn", "dick", "cock",
  "pussy", "whore", "slut", "kike", "spic", "chink", "retard", "penis", "vagina", "anal", "cum", "jizz", "molest", "pedo"];
const RESERVED = ["admin", "administrator", "moderator", "mod", "system", "server", "support", "staff", "warroom", "guest", "anthropic", "official", "null", "undefined"];
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i" };

function squash(s) {
  return String(s).toLowerCase().split("").map((c) => LEET[c] || c).join("").replace(/[^a-z]/g, "");
}
function badWords(s) {
  const q = squash(s);
  return BLOCK.some((w) => q.includes(w));
}
function checkName(name) {
  if (!/^[A-Za-z0-9_\-]{3,20}$/.test(name)) return "Usernames are 3-20 letters, numbers, _ or -.";
  if (badWords(name)) return "Please choose a different username.";
  const q = squash(name);
  if (RESERVED.some((r) => q === r || q.startsWith(r + "guest") || /^guest\d*$/.test(String(name).toLowerCase()))) return "That username is reserved.";
  return null;
}
module.exports = { checkName, badWords, squash };
