# Arc

Arc is a local first streaming catalog and player. Cinema Room is account free and synchronizes playback between two devices over a direct WebRTC data channel, using a temporary invite code.

## Development

- Install dependencies with `npm install` or `bun install`.
- Run the app with `npm run dev`.
- Build with `npm run build`.

Cinema Room requires the host tab to remain open. PeerJS Cloud brokers the initial connection; room messages are sent peer to peer.
