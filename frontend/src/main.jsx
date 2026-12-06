import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { getToken } from "./services/api";
import "./index.css";

import Login from "./components/Login";
import Layout from "./components/Layout";
import Liste from "./components/Liste";
import Detail from "./components/Detail";
import NotFound from "./components/NotFound";
import Stats from "./components/Stats";
import TableauDeBord from "./components/TableauDeBord";
import MaFiche from "./components/MaFiche";

// garde : pas de jeton → on renvoie au login
function Privee({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <Privee>
            <Layout />
          </Privee>
        }
      >
        <Route path="/" element={<Liste />} />
        <Route path="/fiches/:id" element={<Detail />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/tableau-de-bord" element={<TableauDeBord />} />
        <Route path="/ma-fiche" element={<MaFiche />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  </BrowserRouter>
);