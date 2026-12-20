"use strict";
// Data-subject rights: a signed-in user can download everything VERIUS keeps
// about them (JSON) and delete their own account. Pure functions over the
// account snapshot so they work with both the file store and the Postgres store.

const SECRET_USER_FIELDS = /(hash|token|code|attempts|sendlog)/i;

function exportUserData(db, userId) {
  const user = (db.users || []).find(u => u.id === userId);
  if (!user) return null;
  const profile = {};
  for (const [k, v] of Object.entries(user)) if (!SECRET_USER_FIELDS.test(k)) profile[k] = v;
  const mine = list => (Array.isArray(list) ? list : []).filter(x => x && x.userId === userId);
  return {
    exportedAt: new Date().toISOString(),
    service: "VERIUS",
    profile,
    cases: mine(db.cases),
    documents: mine(db.documents),
    conversations: mine(db.conversations),
    notifications: mine(db.notifications),
    consents: mine(db.consents),
    lawyerRequests: mine(db.lawyerRequests),
    advokatWorkspace: db.settings && db.settings.advokatWorkspaces ? db.settings.advokatWorkspaces[userId] || null : null,
    activity: mine(db.auditLogs).map(({ action, createdAt }) => ({ action, createdAt }))
  };
}

// Removes the user and every record linked to them. Audit entries are kept for
// security, but detached from the person (userId cleared, meta dropped).
// Returns false for unknown users and refuses the owner account.
function deleteUserData(db, userId) {
  const user = (db.users || []).find(u => u.id === userId);
  if (!user || user.role === "owner") return false;
  const notMine = list => (Array.isArray(list) ? list : []).filter(x => !x || x.userId !== userId);
  db.users = db.users.filter(u => u.id !== userId);
  for (const key of ["sessions", "cases", "documents", "conversations", "notifications", "consents", "lawyerRequests"]) db[key] = notMine(db[key]);
  if (db.settings) {
    for (const key of ["advokatWorkspaces", "advokatWorkspaceVersions"]) {
      if (db.settings[key] && typeof db.settings[key] === "object") delete db.settings[key][userId];
    }
  }
  db.auditLogs = (Array.isArray(db.auditLogs) ? db.auditLogs : []).map(l => (l && l.userId === userId ? { ...l, userId: null, meta: {} } : l));
  return true;
}

module.exports = { exportUserData, deleteUserData };
