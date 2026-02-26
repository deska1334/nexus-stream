import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const socket = io("http://localhost:5000");

const servers = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

function App() {
  const [room, setRoom] = useState("");
  const localVideoRef = useRef();
  const [remoteStreams, setRemoteStreams] = useState([]);
  const peerConnections = useRef({});
  const localStream = useRef(null);

  const startShare = async () => {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    localStream.current = stream;
    localVideoRef.current.srcObject = stream;

    socket.emit("join-room", room);
  };

  useEffect(() => {

    socket.on("user-joined", async (id) => {
      const pc = new RTCPeerConnection(servers);
      peerConnections.current[id] = pc;

      localStream.current.getTracks().forEach(track =>
        pc.addTrack(track, localStream.current)
      );

      pc.onicecandidate = e => {
        if (e.candidate) {
          socket.emit("ice-candidate", { room, candidate: e.candidate });
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("offer", { room, offer });
    });

    socket.on("offer", async ({ offer, from }) => {
      const pc = new RTCPeerConnection(servers);
      peerConnections.current[from] = pc;

      pc.ontrack = e => {
        setRemoteStreams(prev => [...prev, e.streams[0]]);
      };

      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit("answer", { room, answer });
    });

    socket.on("answer", async ({ answer, from }) => {
      await peerConnections.current[from].setRemoteDescription(answer);
    });

    socket.on("ice-candidate", async ({ candidate, from }) => {
      await peerConnections.current[from].addIceCandidate(candidate);
    });

  }, [room]);

  return (
    <div style={{ background: "black", color: "cyan", minHeight: "100vh", padding: "40px" }}>
      <h1>NEXUS STREAM PRO</h1>

      <input
        placeholder="Room ID"
        value={room}
        onChange={(e) => setRoom(e.target.value)}
      />

      <button onClick={startShare}>START STREAM</button>

      <h2>My Screen</h2>
      <video ref={localVideoRef} autoPlay muted width="600" />

      <h2>Other Streams</h2>
      {remoteStreams.map((stream, index) => (
        <video
          key={index}
          autoPlay
          width="600"
          ref={(video) => {
            if (video) video.srcObject = stream;
          }}
        />
      ))}
    </div>
  );
}

export default App;