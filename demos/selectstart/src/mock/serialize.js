/*
 * Shared Eloquent-like serializers used by several handler modules.
 * Each mirrors a relation definition in ss_v2/app/*.php.
 */
import { db } from './db.js';

export const pickCols = (row, cols) => {
  if (!row) return null;
  if (!cols) return { ...row };
  const o = {};
  cols.forEach((c) => (o[c] = row[c] === undefined ? null : row[c]));
  return o;
};

/** UserDetail (+ group: id,name,type) – User::$with = ['details'] */
export function userDetails(userId) {
  const d = db.find('user_details', userId);
  if (!d) return null;
  const g = d.group_id ? db.find('groups', d.group_id) : null;
  return { ...d, group: g ? pickCols(g, ['id', 'name', 'type']) : null };
}

/** A users row (password/remember_token hidden) with selected columns + details. */
export function userWith(userOrId, cols = ['id', 'username', 'state', 'email']) {
  const u = typeof userOrId === 'object' ? userOrId : db.find('users', userOrId);
  if (!u) return null;
  const base = cols ? pickCols(u, cols) : { ...u };
  delete base.password;
  delete base.remember_token;
  base.details = userDetails(u.id);
  return base;
}

/** Full user row (all columns except hidden) + details. */
export const userFull = (u) => userWith(u, null);

export const country = (id) => (id ? db.find('countries', id) : null);

/** Tag rows for a pivot (post_tags/service_tags/board_tags) incl. Laravel pivot object. */
export function tagsFor(pivotTable, fk, id, cols) {
  return db
    .where(pivotTable, { [fk]: id })
    .map((p) => {
      const t = db.find('tags', p.tag_id);
      if (!t) return null;
      const row = cols ? pickCols(t, cols) : { ...t };
      row.pivot = { [fk]: Number(id), tag_id: t.id };
      return row;
    })
    .filter(Boolean);
}

/** Does the user have role slug ('admin' | 'moderator' | 'writer')? Admins pass every check. */
export function hasRole(user, ...slugs) {
  if (!user) return false;
  const roles = db.where('user_roles', { user_id: user.id }).map((r) => db.find('roles', r.role_id)?.slug);
  return roles.includes('admin') || slugs.some((s) => roles.includes(s));
}

export function rolesOf(user) {
  if (!user) return [];
  return db
    .where('user_roles', { user_id: user.id })
    .map((r) => db.find('roles', r.role_id))
    .filter(Boolean)
    .map((r) => ({ ...r, pivot: { user_id: user.id, role_id: r.id } }));
}

/** Store an uploaded file object (from the adapter) and return its URL (a data: URL). */
export function storeUpload(file) {
  if (!file) return null;
  if (typeof file === 'string') return file; // already a path / url / data url
  return file.dataUrl || null;
}
