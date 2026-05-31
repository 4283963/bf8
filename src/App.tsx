import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import VideoList from "@/pages/VideoList";
import Upload from "@/pages/Upload";
import VideoPlay from "@/pages/VideoPlay";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<VideoList />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/play/:id" element={<VideoPlay />} />
      </Routes>
    </Router>
  );
}
