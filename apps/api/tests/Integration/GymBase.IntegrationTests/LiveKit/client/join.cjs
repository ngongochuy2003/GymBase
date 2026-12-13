// Client LiveKit nhỏ thay cho điện thoại trong test (xem LiveKitThat.cs). Dùng: node join.cjs <url> <token>
// In ra từng dòng: JOINED <phòng> <identity>, RECONNECTING, RECONNECTED, DISCONNECTED <lý do>, ERROR <thông báo>.
// Đọc stdin: dòng "leave" thì rời phòng đàng hoàng; kill tiến trình thì đứt đột ngột như mất mạng.
const { Room } = require('@livekit/rtc-node');

const [url, token] = process.argv.slice(2);
const room = new Room();
room.on('disconnected', (lyDo) => {
  console.log('DISCONNECTED ' + lyDo);
  process.exit(0);
});
room.on('reconnecting', () => console.log('RECONNECTING'));
room.on('reconnected', () => console.log('RECONNECTED'));

(async () => {
  try {
    await room.connect(url, token, { autoSubscribe: true, dynacast: false });
    console.log('JOINED ' + room.name + ' ' + room.localParticipant.identity);
  } catch (e) {
    console.log('ERROR ' + (e && e.message ? e.message : e));
    process.exit(2);
  }
})();

process.stdin.on('data', async (d) => {
  if (String(d).trim() === 'leave') {
    await room.disconnect();
    console.log('LEFT');
    process.exit(0);
  }
});
