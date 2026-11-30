import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Agendamentos from "./pages/agendamentos.jsx";
import Cadastro from "./components/quadras/Cadastro.jsx";
import Home from "./components/quadras/Home.jsx";
import Login from "./components/quadras/Login.jsx";
import AdminLogin from "./components/quadras/AdminLogin.jsx";
import AdminCadastro from "./components/quadras/AdminCadastro.jsx";
import Logout from "./components/quadras/Logout.jsx";
import Sobre from "./components/quadras/sobre.jsx";
import Torneios from "./pages/Torneios.jsx";
import InscricaoTorneio from "./pages/InscricaoTorneio.jsx";
import Pagamento from "./pages/pagamento.jsx";
import PagamentoRetorno from "./pages/PagamentoRetorno.jsx";
import RecuperarSenha from "./components/quadras/recuperarSenha.jsx";
import TorneioDetalhes from "./pages/TorneioDetalhes";
import Quadras from "./pages/Home.jsx";

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import QuadraDetalhes from "./pages/QuadraDetalhes.jsx";
import Administrador from "./pages/Administrador.jsx";
import AdminModulo from "./pages/AdminModulo.jsx";
import AgendarHorario from "./pages/AgendarHorario.jsx";
import UnifiedMenu from "./components/UnifiedMenu.jsx";
import RotaAdministrativa from "./components/RotaAdministrativa.jsx";
import NaoEncontrada from "./pages/NaoEncontrada.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <UnifiedMenu />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/quadra" element={<QuadraDetalhes />} />
        <Route path="/quadra/:id" element={<QuadraDetalhes />} />
        <Route path="/agendamentos" element={<Agendamentos />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/home" element={<Home />} />
        <Route path="/quadras" element={<Quadras />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/cadastro" element={<AdminCadastro />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="/sobre" element={<Sobre />} />
        <Route path="/torneios" element={<Torneios />} />
        <Route path="/inscricao/:id" element={<InscricaoTorneio />} />
        <Route path="/pagamento" element={<Pagamento />} />
        <Route path="/pagamento/retorno" element={<PagamentoRetorno />} />
        {/* O formulário de cartão próprio foi removido: o cartão é digitado no Stripe */}
        <Route
          path="/pagamentoCartao"
          element={<Navigate to="/pagamento" replace />}
        />
        <Route path="/recuperarSenha" element={<RecuperarSenha />} />
        <Route path="/torneio/:id" element={<TorneioDetalhes />} />
        <Route
          path="/administrador"
          element={
            <RotaAdministrativa>
              <Administrador />
            </RotaAdministrativa>
          }
        />
        <Route
          path="/administrador/:modulo"
          element={
            <RotaAdministrativa>
              <AdminModulo />
            </RotaAdministrativa>
          }
        />
        <Route path="/agendar-horario" element={<AgendarHorario />} />
        {/* Qualquer outro endereço: página de "não encontrada" */}
        <Route path="*" element={<NaoEncontrada />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
