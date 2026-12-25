import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const path = '/orders/interakt-test';

function usePrivateTests() {
  const { user } = useAuth();
  const [access, setAccess] = useState(null);
  useEffect(() => {
    if (!['admin', 'super_admin'].includes(user?.role)) return;
    let active = true;
    api.get(path, { silent: true }).then(({ data }) => {
      if (active) setAccess({ user, data });
    }).catch(() => setAccess(null));
    return () => { active = false; };
  }, [user]);
  return access && access.user === user ? access.data : null;
}

export function CartTest({ items }) {
  const config = usePrivateTests();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!config?.cartReady) return null;

  async function run(event) {
    event.preventDefault();
    if (busy) return;
    const field = event.currentTarget.elements.testCode;
    const code = field.value.trim();
    field.value = '';
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.post(path + '/cart', {
        code,
        items: items.map(({ productId, weight, quantity, bundleId, bundleType, comboId }) =>
          ({ productId, weight, quantity, bundleId, bundleType, comboId })),
      });
      setMessage(`${data.orderNumber} · Subtotal ₹${data.subtotal}. Interakt accepted the test message.`);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Check WhatsApp before retrying.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Private test order</summary>
      <p>Check cart prices and send one WhatsApp to ••••{config.ending}. No payment or order will be recorded.</p>
      <form onSubmit={run}>
        <label>Test code <input name="testCode" type="password" autoComplete="off" required disabled={busy} /></label>
        <button type="submit" className="btn btn-outline" disabled={busy}>{busy ? 'Sending…' : 'Run test'}</button>
      </form>
      <p role="status">{message}</p>
    </details>
  );
}

export default function InteraktTest() {
  const config = usePrivateTests();
  const [kind, setKind] = useState('confirmed');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!config) return null;

  async function send() {
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.post(path, { kind });
      setMessage(data.message);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Check Interakt for delivery before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="interakt-test">
      {!config.ready && <p>Configure INTERAKT_API_KEY and INTERAKT_TEST_PHONE.</p>}
      <summary>Test Interakt · ₹100 sample order</summary>
      {config?.ready && <>
        <p>No order or payment will be recorded. Live WhatsApp messages to the number ending in <strong>{config.ending}</strong> may incur messaging charges.</p>
        <div>
          <select aria-label="Interakt test type" value={kind} disabled={busy}
            onChange={e => { setKind(e.target.value); setMessage(''); }}>
            <option value="confirmed">Order confirmation</option>
            <option value="team">New order alert</option>
            <option value="shipped">Shipping update</option>
            <option value="started">Checkout started</option>
            <option value="completed">Checkout completed</option>
            <option value="failed">Checkout failed</option>
            <option value="event">Order placed campaign event</option>
          </select>
          <button type="button" disabled={busy} onClick={send}>
            {busy ? 'Sending…' : kind === 'event' ? 'Send live event' : 'Send test message'}
          </button>
        </div>
        {kind === 'event' && <p><strong>This event can trigger live campaigns and affect Interakt reporting.</strong></p>}
      </>}
      <p role="status">{message}</p>
    </details>
  );
}
