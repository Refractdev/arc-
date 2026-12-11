# Cinema Room: direct peer sessions

Cinema Room uses a direct WebRTC data channel for playback state, readiness, reactions, and short whispers. PeerJS Cloud is used only to broker the initial connection; it does not store room history or relay the room's data. There is no Arc account, authentication service, or database dependency.

The host chooses a title and creates a temporary 12-character code. A guest enters the code or opens the invite link. The host's browser must stay open for the room to exist. The code acts as the invite, so share it only with the person joining. Rooms support two devices.

The two devices each resolve and play their own source. Only the title snapshot and player controls are synchronized; video, audio, source choices, subtitles, and quality settings stay on each device. Both devices need access to the same title in their own catalogs. Reactions and whispers exist only while the session is open. Completed ticket stubs are stored in local storage on the device that saves them.

Playback snapshots use the sender's wall clock and estimate clock offset when a snapshot arrives. Peer-to-peer connectivity depends on browser and network NAT traversal; some restrictive networks may be unable to connect. If the host closes the tab, the room ends.
