"use strict";
// Server-side password policy for registration, reset and change.
// 8–200 characters, at least one letter and one digit, not a well-known
// password, not built from the person's email or name, and not a single
// repeated/sequential pattern. Returns an error key or "" when acceptable.

const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "qwerty", "qwerty12", "qwerty123", "qwertyuiop",
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321", "12341234", "11223344", "123123123",
  "abc12345", "abcd1234", "1q2w3e4r", "1q2w3e4r5t", "zaq12wsx", "iloveyou", "admin123", "administrator", "welcome1",
  "letmein1", "monkey123", "dragon123", "football1", "baseball1", "sunshine1", "princess1", "master123", "superman1",
  "parol123", "parol1234", "parolim1", "parolim123", "salom123", "salom1234", "toshkent", "tashkent1", "uzbekistan",
  "o'zbekiston", "ozbekiston", "verius123", "verius2026", "qomus123", "huquq123", "advokat1", "advokat123",
  "пароль123", "йцукенгшщз", "qwerty1234", "asdfghjk", "asdf1234", "zxcvbnm1", "1qaz2wsx", "q1w2e3r4"
]);

function isSequence(p) {
  const s = p.toLowerCase();
  if (/^(.)\1+$/.test(s)) return true;
  let up = 0, down = 0;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (d === 1) up++; else if (d === -1) down++;
  }
  return up === s.length - 1 || down === s.length - 1;
}

function passwordProblem(password, context = {}) {
  const p = String(password || "");
  if (p.length < 8) return "short";
  if (p.length > 200) return "long";
  if (!/\p{L}/u.test(p) || !/\p{N}/u.test(p)) return "mix";
  const lower = p.toLowerCase();
  if (COMMON.has(lower) || isSequence(p)) return "common";
  const local = String(context.email || "").toLowerCase().split("@")[0];
  const names = [local, context.firstName, context.lastName].map(x => String(x || "").toLowerCase()).filter(x => x.length >= 4);
  if (names.some(n => lower.includes(n))) return "personal";
  return "";
}

const MESSAGES = {
  uz: {
    short: "Parol kamida 8 belgidan iborat bo‘lishi kerak.",
    long: "Parol 200 belgidan oshmasligi kerak.",
    mix: "Parolda kamida bitta harf va bitta raqam bo‘lishi kerak.",
    common: "Bu parol juda oddiy va oson topiladi. Boshqa parol tanlang.",
    personal: "Parolda emailingiz yoki ismingizni ishlatmang."
  },
  ru: {
    short: "Пароль должен содержать не менее 8 символов.",
    long: "Пароль не должен превышать 200 символов.",
    mix: "Пароль должен содержать хотя бы одну букву и одну цифру.",
    common: "Этот пароль слишком простой и легко подбирается. Выберите другой.",
    personal: "Не используйте в пароле свой email или имя."
  },
  en: {
    short: "The password must be at least 8 characters long.",
    long: "The password must not exceed 200 characters.",
    mix: "The password must contain at least one letter and one digit.",
    common: "This password is too common and easy to guess. Choose another one.",
    personal: "Do not use your email or name in the password."
  }
};

function passwordMessage(problem, lang) {
  const m = MESSAGES[lang] || MESSAGES.uz;
  return m[problem] || m.short;
}

module.exports = { passwordProblem, passwordMessage };
