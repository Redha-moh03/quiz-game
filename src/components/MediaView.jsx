import { useState } from "react";
import { mediaUrl } from "../api.js";

// an uploaded file is a picture or a sound: try the picture first, fall back to a player
export default function MediaView({ id, className }) {
  const [audio, setAudio] = useState(false);
  return audio ? <audio controls src={mediaUrl(id)} /> : <img className={className} src={mediaUrl(id)} alt="" onError={() => setAudio(true)} />;
}
