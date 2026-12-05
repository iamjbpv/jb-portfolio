/*
 * AuthController (/auth/*) + UserController::ban (/user/ban/{id}).
 *
 * Demo login: any seeded/registered user, by email OR username, with the `password`
 * column (seed users: "demo1234"). Passwords are stored in plain text in the mock DB.
 */
import { db, now, session } from '../db.js';
import { route, abort, respond, validationError } from '../http.js';
import { userFull, hasRole } from '../serialize.js';
import { authPayload, hasStopWord, stopWordMessage } from './general.js';

const ci = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
const isEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v ?? ''));

/** Response of login / apilogin: { status_code, user (Auth::user()), access_token, token_type } */
function tokenResponse(user) {
  return { status_code: 200, user: userFull(user), access_token: `${user.id}|demo-token`, token_type: 'Bearer' };
}

/** Find a (non soft-deleted) user by email or username. */
const findLogin = (login) => db.first('users', (u) => !u.deleted_at && (ci(u.email, login) || ci(u.username, login)));

// ------------------------------------------------------------------ /auth
route.get('/auth', (req) => authPayload(req.user.id), { auth: true });

// The demo shell redirects "Sign in with Twitch" back with #access_token=...; ApiLogin.js JSON.parse()s this string.
route.get('/auth/twitch', () =>
  JSON.stringify({ sub: 'twitch-demo-1', email: 'twitch.player@demo.selectstart.gg', email_verified: true, preferred_username: 'TwitchPlayer' })
);

route.post('/auth/login', (req) => {
  const { email, password } = req.body;
  // PHP wraps validation in try/catch, so a validation failure is a 500 "* error in login"
  if (!email || !password) return respond({ message: '* error in login', error: {} }, 500);
  const user = findLogin(email);
  if (!user || String(user.password) !== String(password)) return respond({ message: '* invalid credentials' }, 500);
  session.login(user.id);
  return tokenResponse(user);
}, { guest: true });

// Social login: log in by linked account; otherwise by matching email (links the account);
// otherwise `false`, which makes ApiLogin.js send the visitor to /register prefilled.
route.post('/auth/apilogin', (req) => {
  const { type, email } = req.body;
  const uid = req.body.account_id ?? req.body.id;
  const linked = uid != null ? db.first('user_linked_accounts', { type, uid: String(uid) }) : null;
  let user = linked ? db.find('users', linked.user_id) : null;
  if (!user && email) {
    user = db.first('users', (u) => ci(u.email, email));
    if (user && uid != null) db.insert('user_linked_accounts', { user_id: user.id, type, uid: String(uid) });
  }
  if (!user) return false;
  if (user.deleted_at) db.update('users', { id: user.id }, { deleted_at: null });
  session.login(user.id);
  return tokenResponse(user);
}, { guest: true });

route.post('/auth/register', (req) => {
  const { email, username, password, linked } = req.body;
  const trashed = db.first('users', (u) => u.deleted_at && ci(u.email, email));
  const errors = {};
  const pwErr = !password ? 'The password field is required.' : String(password).length < 8 ? 'The password must be at least 8 characters.' : null;
  if (pwErr) errors.password = [pwErr];
  if (!trashed) {
    if (!email) errors.email = ['The email field is required.'];
    else if (!isEmail(email)) errors.email = ['The email must be a valid email address.'];
    else if (String(email).length > 64) errors.email = ['The email may not be greater than 64 characters.'];
    else if (db.exists('users', (u) => ci(u.email, email))) errors.email = ['The email has already been taken.'];
    if (!username) errors.username = ['The username field is required.'];
    else if (String(username).length < 6) errors.username = ['The username must be at least 6 characters.'];
    else if (String(username).length > 32) errors.username = ['The username may not be greater than 32 characters.'];
    else if (db.exists('users', (u) => ci(u.username, username))) errors.username = ['The username has already been taken.'];
    else if (hasStopWord(username, 'user')) errors.username = [stopWordMessage('username', 'user')];
  }
  if (Object.keys(errors).length) validationError(errors);

  // Registration is auto-verified in the demo (PHP would send a verification mail).
  const data = { email, username, password: String(password), deleted_at: null, email_verified_at: now() };
  let user;
  if (trashed) user = db.update('users', { id: trashed.id }, data)[0];
  else {
    user = db.insert('users', { email_verified_at: null, state: null, remember_token: null, ...data });
    // rows the UI expects every user to have
    db.insert('user_details', { user_id: user.id, is_influencer: 0, is_verified: 0, type: null, photo: null, badge_id: null, group_id: null, level: 1 });
    db.insert('wallets', { user_id: user.id, freezed: 0, available: 0, total: 0 });
  }
  if (linked && typeof linked === 'object')
    db.insert('user_linked_accounts', { user_id: user.id, type: linked.type ?? null, uid: linked.account_id != null ? String(linked.account_id) : null });
  session.login(user.id);
  return true;
}, { guest: true });

route.post('/auth/logout', () => {
  session.logout();
  return { message: 'Logged Out' };
}, { auth: true });

route.post('/auth/resend', () => true, { auth: true }); // email is a no-op

route.post('/auth/verify', (req) => {
  const user = db.find('users', req.body.id ?? req.user.id);
  if (!user) abort(404);
  if (user.email_verified_at) return 'Email already verified!';
  db.update('users', { id: user.id }, { email_verified_at: now() }); // hash check skipped in the demo
  return 'Your email has been verified.';
}, { auth: true });

route.post('/auth/forgot', (req) => {
  const user = db.first('users', (u) => ci(u.email, req.body.email));
  if (!user) return respond({ message: '* email not found' }, 500);
  return { message: 'reset instruction sent to email!' };
}, { guest: true });

// Password reset: there are no real reset tokens in the demo, so any token is accepted.
route.post('/auth/reset', (req) => {
  const { email, token, password, password_confirmation: confirm } = req.body;
  const errors = {};
  if (!email) errors.email = ['The email field is required.'];
  if (!token) errors.token = ['The token field is required.'];
  if (!password) errors.password = ['The password field is required.'];
  else if (password !== confirm) errors.password = ['The password confirmation does not match.'];
  if (Object.keys(errors).length) validationError(errors);
  const user = db.first('users', (u) => !u.deleted_at && ci(u.email, email));
  if (!user) return respond({ message: '* invalid token' }, 500);
  db.update('users', { id: user.id }, { password: String(password) });
  session.login(user.id);
  return userFull(db.find('users', user.id));
}, { guest: true });

// ------------------------------------------------------------------ /user/ban/{id}  (role:moderator)
route.put('/user/ban/{id}', (req) => {
  if (!hasRole(req.user, 'moderator')) abort(403, 'not authorize');
  const u = db.find('users', req.params.id);
  if (!u) abort(404);
  const banned = u.state === 'banned';
  const state = banned ? 'public' : 'banned';
  db.update('users', { id: u.id }, { state });
  db.update('posts', { user_id: u.id }, { state: banned ? 'public' : 'private' });
  db.update('post_coms', { user_id: u.id }, { state: banned ? 'public' : 'private' });
  return { state };
}, { auth: true });
