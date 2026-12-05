/*
 * Stand-in for @paypal/react-paypal-js. Renders a PayPal-styled button that
 * runs the page's own createOrder / onApprove callbacks with a simulated,
 * already-approved sandbox order – no PayPal script, no real payment.
 */
import React, { useState } from 'react';

let orderSeq = 0;

export const PayPalScriptProvider = ({ children }) => <>{children}</>;
export const usePayPalScriptReducer = () => [{ options: {}, isPending: false, isResolved: true, isRejected: false }, () => {}];
export const FUNDING = { PAYPAL: 'paypal', CARD: 'card', VENMO: 'venmo' };

export const PayPalButtons = ({ createOrder, onApprove, onError, disabled, className }) => {
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    if (busy || disabled) return;
    setBusy(true);
    let amount = '0.00';
    let currency = 'USD';
    try {
      const actions = {
        order: {
          create: (o) => {
            const unit = o?.purchase_units?.[0]?.amount || {};
            amount = String(unit.value ?? '0.00');
            currency = unit.currency_code || 'USD';
            return Promise.resolve(`DEMO-ORDER-${Date.now()}-${++orderSeq}`);
          },
        },
      };
      const orderID = createOrder ? await createOrder({}, actions) : `DEMO-ORDER-${Date.now()}`;
      // pretend the buyer approved the payment in the PayPal popup
      await new Promise((r) => setTimeout(r, 600));
      const details = {
        id: orderID,
        status: 'COMPLETED',
        purchase_units: [{ amount: { value: amount, currency_code: currency } }],
        payer: { payer_id: 'DEMOPAYER01', email_address: 'buyer@demo.selectstart.gg', name: { given_name: 'Demo', surname: 'Buyer' } },
      };
      if (onApprove) await onApprove({ orderID, payerID: 'DEMOPAYER01' }, { order: { capture: () => Promise.resolve(details), get: () => Promise.resolve(details) } });
    } catch (e) {
      console.error(e);
      if (onError) onError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      className={`${className || ''} btn`}
      onClick={pay}
      disabled={disabled || busy}
      title="Demo payment – no real money is charged"
      style={{ background: '#ffc439', color: '#111', fontWeight: 700, borderRadius: 4, minWidth: 150, border: 0 }}
    >
      {busy ? 'Processing…' : (
        <>
          <span style={{ color: '#003087' }}>Pay</span>
          <span style={{ color: '#009cde' }}>Pal</span>
          <small style={{ fontWeight: 400, marginLeft: 6 }}>(demo)</small>
        </>
      )}
    </button>
  );
};
export const BraintreePayPalButtons = PayPalButtons;
export const PayPalMarks = () => null;
export const PayPalMessages = () => null;
export const PayPalHostedFieldsProvider = ({ children }) => <>{children}</>;
export const PayPalHostedField = () => null;
