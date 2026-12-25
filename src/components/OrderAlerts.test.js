import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import api from '../utils/api';
import OrderAlerts from './OrderAlerts';

jest.mock('../utils/api', () => ({ get: jest.fn(), put: jest.fn() }));
const order = { id: 9, orderNumber: 'AKF009', total: 320 };
const tick = async ms => {
  await act(async () => { jest.advanceTimersByTime(ms); });
};
beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  api.get.mockResolvedValue({ data: { alerts: [] } });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('announces arrival, repeats after 15 seconds and stops when accepted', async () => {
  const arrival = jest.fn();
  render(<OrderAlerts userId={1} onArrival={arrival} />);
  await tick(0);
  fireEvent.click(screen.getByText('Enable sound'));
  await tick(0);
  const play = HTMLMediaElement.prototype.play;
  expect(play).toHaveBeenCalledTimes(1);
  const data = { alerts: [order] };
  api.get.mockResolvedValue({ data });
  await tick(5000);
  expect(screen.getByRole('alert').textContent).toContain('AKF009');
  expect(play).toHaveBeenCalledTimes(2);
  await tick(14999);
  expect(play).toHaveBeenCalledTimes(2);
  await tick(1);
  expect(play).toHaveBeenCalledTimes(3);
  expect(arrival).toHaveBeenCalledTimes(1);
  api.put.mockResolvedValue({});
  fireEvent.click(screen.getByText('Accept order'));
  await tick(0);
  expect(api.put).toHaveBeenCalledWith('/orders/alerts/9/accept', {}, { silent: true });
  data.alerts = [];
  await tick(16000);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(play).toHaveBeenCalledTimes(3);
});

test('muting keeps orders visible and a remote acceptance clears the banner', async () => {
  api.get.mockResolvedValue({ data: { alerts: [order] } });
  render(<OrderAlerts userId={2} onArrival={jest.fn()} />);
  await tick(0);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Enable sound'));
  await tick(0);
  fireEvent.click(screen.getByText('Mute alerts'));
  const count = HTMLMediaElement.prototype.play.mock.calls.length;
  await tick(16000);
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(count);
  expect(screen.getByRole('alert')).toBeTruthy();
  api.get.mockResolvedValue({ data: { alerts: [] } });
  await tick(5000);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('blocked audio and an unsuccessful acceptance leave the queue available', async () => {
  localStorage.setItem('akf_order_sound_3', 'on');
  HTMLMediaElement.prototype.play.mockRejectedValueOnce(new Error('blocked'));
  api.get.mockResolvedValue({ data: { alerts: [order, { ...order, id: 10, orderNumber: 'AKF010' }] } });
  api.put.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
  render(<OrderAlerts userId={3} onArrival={jest.fn()} />);
  await tick(0);
  expect(screen.getByText(/Sound unavailable/)).toBeTruthy();
  fireEvent.click(screen.getByText('Test sound'));
  await tick(0);
  expect(screen.queryByText(/Sound unavailable/)).toBeNull();
  fireEvent.click(screen.getByText('Accept order'));
  await tick(0);
  expect(screen.getByText(/Could not accept/)).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('AKF009');
  fireEvent.click(screen.getByText('Accept order'));
  await tick(0);
  expect(screen.getByRole('alert').textContent).toContain('AKF010');
});
