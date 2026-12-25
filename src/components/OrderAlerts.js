import React, { useCallback, useEffect, useRef, useState } from 'react';
import api from '../utils/api';
import './OrderAlerts.css';

export default function OrderAlerts({ userId, onArrival }) {
  const preference = 'akf_order_sound_' + userId;
  const [enabled, setEnabled] = useState(() => localStorage.getItem(preference) === 'on');
  const [alerts, setAlerts] = useState([]);
  const [offline, setOffline] = useState(false);
  const [soundError, setSoundError] = useState('');
  const [acceptError, setAcceptError] = useState('');
  const [saving, setSaving] = useState(false);
  const player = useRef(null);
  const revision = useRef(0);
  const current = alerts[0];
  const currentId = current?.id;

  useEffect(() => {
    let active = true;
    let checking = false;
    let previous = new Set();
    async function check() {
      if (checking) return;
      checking = true;
      const version = revision.current;
      try {
        const { data } = await api.get('/orders/alerts', { silent: true });
        if (!active || version !== revision.current) return;
        if (!Array.isArray(data.alerts)) throw new Error('Invalid alert response');
        if (data.alerts.some(order => !previous.has(order.id))) onArrival();
        previous = new Set(data.alerts.map(order => order.id));
        setAlerts(data.alerts);
        setOffline(false);
      } catch {
        if (active) setOffline(true);
      } finally {
        checking = false;
      }
    }
    check();
    const timer = setInterval(check, 5000);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [onArrival]);

  const play = useCallback(async () => {
    const clip = player.current;
    try {
      clip.currentTime = 0;
      await clip.play();
      setSoundError('');
    } catch (error) {
      if (error.name !== 'AbortError') {
        setSoundError('Sound unavailable. Check browser permissions and try Test sound.');
      }
    }
  }, []);

  useEffect(() => {
    const clip = player.current;
    if (!enabled || !currentId) return;
    if (clip.paused) play();
    const repeat = setInterval(play, 15000);
    return () => {
      clearInterval(repeat);
      clip.pause();
    };
  }, [enabled, currentId, play]);

  function toggle() {
    localStorage.setItem(preference, enabled ? 'off' : 'on');
    if (enabled) {
      player.current.pause();
      setSoundError('');
    } else {
      // Start playback within the click so mobile browsers unlock this element.
      play();
    }
    setEnabled(!enabled);
  }

  async function accept() {
    setSaving(true);
    setAcceptError('');
    try {
      await api.put('/orders/alerts/' + currentId + '/accept', {}, { silent: true });
      revision.current += 1;
      setAlerts(list => list.filter(order => order.id !== currentId));
    } catch {
      setAcceptError('Could not accept this order. Please retry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="order-alerts" aria-label="Paid order alerts">
      <audio ref={player} src="/new-order.wav" preload="auto" />
      <div className="order-alerts-controls">
        <strong>Paid order alerts</strong>
        <button type="button" aria-pressed={enabled} onClick={toggle}>
          {enabled ? 'Mute alerts' : 'Enable sound'}
        </button>
        {enabled && <button type="button" onClick={play}>Test sound</button>}
        {offline && <span role="status">Connection lost. Retrying…</span>}
        {soundError && <span role="status">{soundError}</span>}
      </div>
      {current && (
        <div className="order-alerts-card">
          <div role="alert">
            <strong>New paid order #{current.orderNumber}</strong>
            <div>{current.currency || 'INR'} {Number(current.total).toLocaleString('en-IN')}
              {alerts.length > 1 && ' · ' + (alerts.length - 1) + ' more waiting'}
            </div>
          </div>
          <button type="button" disabled={saving} onClick={accept}>
            {saving ? 'Accepting…' : 'Accept order'}
          </button>
          <small>Accepting stops this alert for the team. Fulfilment status stays unchanged.</small>
          {acceptError && <span role="status">{acceptError}</span>}
        </div>
      )}
    </section>
  );
}
