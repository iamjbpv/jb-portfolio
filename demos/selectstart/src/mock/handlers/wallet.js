/*
 * WalletController (ss_v2/app/Http/Controllers/WalletController.php) – /wallet routes (auth).
 */
import { db } from '../db.js';
import { route } from '../http.js';

// show: the user's wallet row, or Laravel's empty body when there is none
route.get('/wallet', (req) => {
  const w = db.first('wallets', { user_id: req.user.id });
  return w ? { ...w } : '';
}, { auth: true });

/*
 * store: add funds after PayPal approval. AddFund/TopUp post
 * { type:'addFunds', type_id:<order id>, status:'COMPLETED', amount, account_id }.
 * Nothing is verified with PayPal in PHP either; a repeated order id (type_id) is ignored.
 */
route.post('/wallet', (req) => {
  const uid = req.user.id;
  const typeId = req.input('type_id') ?? `DEMO-${Date.now()}`;
  if (db.exists('transactions', { type_id: typeId })) return true;
  const amount = Number(req.input('amount')) || 0;
  const status = String(req.input('status') ?? 'COMPLETED');
  let w = db.first('wallets', { user_id: uid });
  if (status === 'COMPLETED') {
    if (w) db.update('wallets', { id: w.id }, { available: Number(w.available) + amount, total: Number(w.total) + amount });
    else w = db.insert('wallets', { user_id: uid, freezed: 0, available: amount, total: amount });
  }
  if (!w) w = db.insert('wallets', { user_id: uid, freezed: 0, available: 0, total: 0 });
  db.insert('transactions', {
    user_id: uid, wallet_id: w.id, type: 'add_funds', type_id: typeId, extra_id: null,
    account_id: req.input('account_id') ?? null, amount, fee: 0, total: amount, status: status.toLowerCase(),
  });
  return true;
}, { auth: true });
